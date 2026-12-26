// What waits for an admin: records to approve, and records that are flagged. Worked out from what the forms already say,
// plus the flags that people add themselves. The script in the Sheet uses it too, so nothing here may touch a page.
import { FLAGS_FOR, collectionName, fieldsOf } from './fields.js';
import { readWanted } from './heading-lists.js';

export const APPROVALS = [['desc', 'Descriptions'], ['index', 'Photo indexing'], ['plan', 'Processing plans'], ['report', 'Final reports'], ['researcher', 'Researchers'], ['permission', 'Special permission'], ['takedown', 'Takedowns and appeals'], ['sent', 'From the website'], ['heading', 'Headings to add']];
export const FLAG_PAGES = [['quarantine', 'Quarantine', 'Material to keep apart until it is treated and staff confirm it is safe.'], ['research', 'For Further Research', 'Records with an open question: who, when, where, or whether it is a duplicate.'],
  ['disposal', 'For Disposal', 'Material that someone proposes not to keep. This is only a list to decide on. The system never removes anything by itself.'], ['corrections', 'For Corrections', 'Records with something wrong or missing that must be fixed.']];
const keyOf = (label) => FLAG_PAGES[FLAGS_FOR.indexOf(label)]?.[0];
// What the "Flag for staff" question on the forms means here.
const STAFF_FLAG = { 'Review for disposal': 'disposal', 'Possible duplicate': 'research', 'For reprocessing': 'corrections' };
const OPEN = (r) => r.status !== 'Removed';
export const LISTED = ['folder', 'sheet', 'print', 'av', 'object'];
export const HOLD_WANTED = [...LISTED, 'catalog'].filter((k) => fieldsOf(k).some((f) => f.type === 'wanted'));
export const nameOfRecord = (r) => String(r.title || r.folder_title || r.event_detail || r.theme || r.alt_title || r.label_text || r.description || r.contents_summary || '').slice(0, 160);

export const latestWork = (treats, box) => treats.filter((r) => r.parent === box && OPEN(r)).sort((a, b) => (a.date_done + a.id < b.date_done + b.id ? 1 : -1))[0];
const treated = (treats, box) => { const t = latestWork(treats, box); return !!t && !t.more_needed.startsWith('Yes'); };

// `all` holds the rows of every kind that is named in WAITING_NEEDS.
export const WAITING_NEEDS = ['accession', 'box', 'treat', ...LISTED, 'catalog', 'place', 'plan', 'researcher', 'job', 'flag', 'permission', 'takedown', 'sent'];
export function waitingFor(all) {
  const approval = [], flagged = [], settled = [];
  const ask = (group, r, id, title, more) => approval.push({ group, id, title, collection_code: r.collection_code || '', by: r.updated_by || '', at: r.updated_at || '', note: '', ...more });
  all.catalog.filter((r) => r.status === 'Submitted for review').forEach((r) => ask(r.source_id ? 'index' : 'desc', r, r.objectid, r.title, { note: r.level }));
  all.plan.filter((r) => r.status === 'Submitted').forEach((r) => ask('plan', { ...r, collection_code: r.id }, r.id, collectionName(r.id)));
  all.job.filter((r) => r.status === 'Needs review').forEach((r) => ask('report', r, r.id, r.title));
  all.researcher.filter((r) => r.status === 'Waiting').forEach((r) => ask('researcher', r, r.id, r.name, { note: r.agreement === 'Signed' ? '' : 'Terms of use not signed yet' }));
  all.permission.filter((r) => r.decision === 'Waiting').forEach((r) => ask('permission', r, r.id, r.researcher));
  all.takedown.filter((r) => r.decision === 'Waiting').forEach((r) => ask('takedown', r, r.id, `${r.kind}: ${r.from_name}`));
  all.sent.filter((r) => r.status === 'Waiting').forEach((r) => ask('sent', r, r.id, `${r.kind}: ${r.name}`, { by: 'The public pages', at: r.received_at, sent: r.kind }));
  // One line for each missing heading, however many records ask for it.
  const wanted = new Map();
  HOLD_WANTED.forEach((form) => all[form].filter(OPEN).forEach((r) => readWanted(r.wanted).forEach(([field, word]) => {
    const key = `${field}\n${word.toLowerCase()}`, f = fieldsOf(form).find((x) => x.name === field), one = wanted.get(key) || { r, word, label: f?.label || field, n: 0 };
    one.n++; wanted.set(key, one);
  })));
  wanted.forEach(({ r, word, label, n }) => ask('heading', r, word, word, { note: `${label}. Asked for by ${n} ${n === 1 ? 'record' : 'records'}` }));
  approval.sort((a, b) => (a.at < b.at ? -1 : 1));

  const flag = (page, kind, id, r, why, from, more) => flagged.push({ page, kind, id, title: nameOfRecord(r), collection_code: r.collection_code || '', why, from, by: r.updated_by || '', on: (r.updated_at || '').slice(0, 10), ...more });
  all.flag.forEach((r) => {
    const row = { flag: r.id, version: r.version, page: keyOf(r.flag), kind: r.about_kind, id: r.parent, title: r.about_title, collection_code: r.collection_code, why: r.reason, from: 'Flagged by a person', by: r.flagged_by, on: r.flagged_on, settled_by: r.settled_by, settled_on: r.settled_on, settled_note: r.settled_note };
    (r.status === 'Open' ? flagged : settled).push(row);
  });
  all.accession.filter((a) => a.status === 'Quarantined').forEach((a) => flag('quarantine', 'accession', a.accession_no, { ...a, title: a.source_name }, a.condition_on_arrival || 'Put in quarantine', 'Accession record'));
  all.box.filter((b) => /Mold|Pests/.test(b.hazards || '') && !treated(all.treat, b.container_id)).forEach((b) => flag('quarantine', 'box', b.container_id, b, `${b.hazards}. No finished preservation work yet`, 'Box form'));
  [['box', 'container_id', 'Box form'], ['av', 'id', 'AV form'], ['object', 'id', 'Object form'], ['print', 'id', 'Photograph form']].forEach(([kind, key, from]) => all[kind].filter((r) => OPEN(r) && STAFF_FLAG[r.staff_flag]).forEach((r) => flag(STAFF_FLAG[r.staff_flag], kind, r[key], r, r.staff_flag, from)));
  all.catalog.filter((r) => r.status === 'Sent back').forEach((r) => flag('corrections', 'catalog', r.objectid, r, 'Sent back by a reviewer. The reason is in its history', 'Description'));
  all.place.filter((p) => p.to_check && !p.moved_on).forEach((p) => { const r = LISTED.map((k) => all[k].find((x) => x.id === p.id)).find(Boolean) || {}; flag('research', 'arr', p.id, { ...r, collection_code: r.collection_code || p.parent, updated_by: p.updated_by, updated_at: p.updated_at }, ['Marked "to check" while sorting', p.note].filter(Boolean).join(': '), 'Arrangement'); });
  flagged.sort((a, b) => (a.on < b.on ? 1 : -1)); settled.sort((a, b) => (a.settled_on < b.settled_on ? 1 : -1));
  return { approval, flagged, settled: settled.slice(0, 200) };
}
