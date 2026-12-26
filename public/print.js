// Print Management: pick what to print, look at it, and print it on A4. Each printout is read fresh when it is opened.
import { h, Component } from './preact.js';
import { guideLines } from './richtext.js';
import { COLLECTIONS, FORMS, STAGE_NAMES, collectionName, fieldsOf } from './fields.js';
import { STAGES, canInventory, pathOf, stageNow } from './core.js';
import { GUIDES } from './defaults.js';
import { STAGE_INFO } from './overview.js';
import { HEADINGS } from './heading-lists.js';
import { APPROVALS, FLAG_PAGES, LISTED, nameOfRecord } from './waiting.js';
import { bar, button, head, link, note, panel, pickOne } from './parts.js';
import { careState, digiState } from './care.js';
import { plural, today } from './ui.js';

const live = (rows) => rows.filter((r) => r.status !== 'Removed');
const KIND_WORDS = { folder: 'Folder', sheet: 'Contact sheet', print: 'Photograph', av: 'Tape or disc', object: 'Item' };
const join = (...v) => v.filter(Boolean).join(', ');
const boxStage = (b, accs) => { const a = accs.find((x) => x.accession_no === b.accession_no); return a && canInventory(a) ? Math.min(Number(b.box_stage) || stageNow(a), STAGES.length) : 1; };
const person = (vols, id) => vols.find((v) => v.id === id)?.name || '';
// Every answer of one record, under the headings of its form.
const answers = (form, r) => FORMS[form].map((s) => ({ title: s.title, facts: s.fields.filter((f) => r[f.name]).map((f) => [f.label, f.name === 'collection_code' ? collectionName(r[f.name]) : r[f.name]]) })).filter((s) => s.facts.length);
const per = (codes, of) => codes.flatMap(([code, name]) => { const block = of(code); return block.length ? [{ heading: name }, ...block] : []; });
const count = (list, is) => String(list.filter(is).length);

function progress(d, codes) {
  const items = LISTED.flatMap((k) => live(d[k])), digi = live(d.digi), done = (b) => { const x = digi.filter((y) => y.parent === b.container_id); return x.length > 0 && x.every((y) => digiState(y) === 'done'); };
  const row = (code, name) => {
    const boxes = d.boxes.filter((b) => b.collection_code === code), accs = d.accessions.filter((a) => a.collection_code === code), cat = d.catalog.filter((r) => r.collection_code === code);
    return [name, String(accs.length), String(accs.reduce((n, a) => n + Number(a.boxes_counted || 0), 0)), String(boxes.length), count(boxes, (b) => items.some((r) => r.parent === b.container_id)), count(boxes, (b) => careState(b, d.treat) === 'safe'), count(boxes, done), count(cat, (r) => r.published), count(cat, (r) => !r.published)];
  };
  const stages = codes.map(([code, name]) => [name, ...STAGES.map((_, i) => count(d.boxes.filter((b) => b.collection_code === code), (b) => boxStage(b, d.accessions) === i + 1))]);
  const subs = codes.flatMap(([code, name]) => { const g = {}; d.boxes.filter((b) => b.collection_code === code).forEach((b) => (g[b.sub_collection || 'No sub-collection yet'] ||= []).push(b)); return Object.entries(g).map(([sub, bs]) => [name, sub, String(bs.length), STAGES[Math.min(...bs.map((b) => boxStage(b, d.accessions))) - 1], count(bs, (b) => careState(b, d.treat) === 'safe'), count(bs, done)]); });
  return [{ title: 'Totals', cols: ['Collection', 'Accessions', 'Boxes counted', 'Box forms', 'Boxes listed', 'Safe to handle', 'Digitized', 'Approved descriptions', 'Drafts and in review'], rows: codes.map(([c, n]) => row(c, n)) },
    { title: 'Boxes at each stage', cols: ['Collection', ...STAGES], rows: stages },
    { title: 'Sub-collections', cols: ['Collection', 'Sub-collection', 'Boxes', 'Earliest stage', 'Safe to handle', 'Digitized'], rows: subs }];
}

// key: [group, title, what it is, what to read, how to lay it out, options]
const PRINTS = {
  progress: ['Progress and processes', 'Progress report of the collections', 'How far each collection is: accessions, boxes, lists, preservation, scans and descriptions.', ['accessions', 'boxes', ...LISTED, 'treat', 'digi', 'catalog'], (d, o) => progress(d, o.codes), { coll: true, wide: true }],
  processes: ['Progress and processes', 'The processes', 'The seven stages, what each one is for, its standards, and where every accession is.', ['accessions', 'job'], (d, o) => [
    ...STAGES.map((name, i) => ({ title: `${i + 1}. ${name}`, text: [STAGE_INFO[i][0], STAGE_INFO[i][2], `Standards: ${STAGE_INFO[i][1]}`, `Job orders open at this stage: ${d.job.filter((j) => j.stage === STAGE_NAMES[i] && !['Done', 'Cancelled'].includes(j.status)).length}`].filter(Boolean) })),
    { title: 'Where each accession is', cols: ['Accession', 'Collection', 'Status', ...STAGES], rows: d.accessions.filter((a) => o.has(a.collection_code)).map((a) => { const path = pathOf(a), now = canInventory(a) ? stageNow(a) : 1; return [a.accession_no, collectionName(a.collection_code), a.status, ...STAGES.map((_, i) => (i === 0 ? (canInventory(a) ? 'Done' : 'Now') : path[i + 1] === 'done' ? 'Done' : path[i + 1] === 'skipped' ? 'Skipped' : now === i + 1 ? 'Now' : ''))]; }) }], { coll: true, wide: true }],
  howto: ['Progress and processes', 'How-To guides', 'The step by step guides, to pin up or hand out.', ['guide'], (d) => d.guide.map((g) => ({ title: g.title, sub: g.stage, steps: guideLines(g.steps), text: g.note ? [`PLMA rule: ${g.note}`] : [] }))],

  event: ['Volunteers and work', 'Event volunteer list', 'A sign-in sheet for an activity or event, with space for time and signature.', ['volunteer'], (d, o) => {
    const who = d.volunteer.filter((v) => v.standing !== 'Left' && !o.off?.[v.id]).sort((a, b) => a.name.localeCompare(b.name)), phone = !!o.phone;
    const rows = [...who.map((v) => [v.name, ...(phone ? [v.phone] : []), '', '', '']), ...Array.from({ length: 6 }, () => ['', ...(phone ? [''] : []), '', '', ''])];
    return [{ facts: [['Event or activity', o.what || ''], ['Date', o.date || ''], ['Place', o.place || '']] }, { cols: ['No.', 'Name', ...(phone ? ['Mobile number'] : []), 'Time in', 'Time out', 'Signature'], rows: rows.map((r, i) => [String(i + 1), ...r]), roomy: true }];
  }, { event: true, phone: true }],
  volunteers: ['Volunteers and work', 'Volunteer list', 'Everyone who volunteers: standing, training, usual days and hours given.', ['volunteer', 'report'], (d, o) => [{ cols: ['Name', 'Status', 'Agreement', 'Trained in', 'Usual days', 'Hours', ...(o.phone ? ['Mobile', 'Other contact', 'Email'] : [])], rows: d.volunteer.map((v) => [v.name, v.standing, v.agreement, v.skills, v.days, String(d.report.filter((r) => r.volunteer === v.id).reduce((n, r) => n + Number(r.hours || 0), 0)), ...(o.phone ? [v.phone, v.other_contact, v.email] : [])]) }], { phone: true, wide: true }],
  jobs: ['Volunteers and work', 'Job orders', 'Every open job order, with its instructions.', ['job', 'volunteer', 'site'], (d, o) => d.job.filter((j) => o.has(j.collection_code) && !['Done', 'Cancelled'].includes(j.status)).map((j) => ({ title: `${j.id} · ${j.title}`, facts: [['Status', j.status], ['Who', person(d.volunteer, j.holder) || 'Not claimed'], ['Collection', collectionName(j.collection_code)], ['Stage', j.stage], ['Covers', j.scope], ['Where', join(d.site.find((s) => s.id === j.site)?.name, j.room)], ['Focal person', join(j.focal, j.contact)], ['Days and times', join(j.days, j.slots)], ['Due', j.due]].filter((x) => x[1]), text: j.instructions.split('\n').filter(Boolean) })), { coll: true }],
  reports: ['Volunteers and work', 'Volunteer reports and hours', 'What volunteers reported, newest first.', ['report', 'volunteer'], (d) => [{ cols: ['Date worked', 'Volunteer', 'Job order', 'Kind', 'Hours', 'Done', 'What was done', 'Flags'], rows: [...d.report].sort((a, b) => (a.date_worked < b.date_worked ? 1 : -1)).map((r) => [r.date_worked, r.volunteer_name, r.parent, r.type, r.hours, r.pct + '%', r.done, join(r.flags, r.flag_notes)]) }], { wide: true }],

  accessions: ['Records and lists', 'Accession register', 'One line for every accession.', ['accessions'], (d, o) => [{ cols: ['Accession', 'Collection', 'Received', 'Source', 'How', 'Extent', 'Boxes', 'Status'], rows: d.accessions.filter((a) => o.has(a.collection_code)).map((a) => [a.accession_no, collectionName(a.collection_code), a.date_received, a.source_name, a.method, a.extent_received, `${a.boxes_done} of ${a.boxes_counted || '?'}`, a.status]) }], { coll: true, wide: true }],
  accrecords: ['Records and lists', 'Accession records in full', 'Every answer of every accession. To print one with its action log, open it under Accessions.', ['accessions'], (d, o) => d.accessions.filter((a) => o.has(a.collection_code)).flatMap((a) => [{ heading: `Accession ${a.accession_no} · ${a.status}` }, ...answers('accession', a)]), { coll: true }],
  boxes: ['Records and lists', 'Box list', 'Every box, where it is and what is in it.', ['boxes'], (d, o) => per(o.codes, (code) => { const rows = d.boxes.filter((b) => b.collection_code === code); return rows.length ? [{ cols: ['Box', 'Sub-collection', 'Format', 'Dates', 'Where', 'Condition', 'Contents'], rows: rows.map((b) => [b.container_id, b.sub_collection, b.main_format, join(b.date_earliest, b.date_latest), join(b.site, b.shelf_location), join(b.condition, b.hazards), b.contents_summary]) }] : []; }), { coll: true, wide: true }],
  boxlabels: ['Records and lists', 'Box labels', 'A label for each box, to cut out.', ['boxes'], (d, o) => [{ labels: d.boxes.filter((b) => o.has(b.collection_code)).map((b) => [b.container_id, collectionName(b.collection_code), [['Sub-collection', b.sub_collection], ['Format', b.main_format], ['Dates', join(b.date_earliest, b.date_latest)], ['Shelf', join(b.site, b.shelf_location)]].filter((x) => x[1])]) }], { coll: true }],
  lists: ['Records and lists', 'Folder and item lists', 'What is listed inside each box.', ['boxes', ...LISTED], (d, o) => d.boxes.filter((b) => o.has(b.collection_code)).map((b) => ({ title: `${b.container_id} · ${b.main_format}`, cols: ['ID', 'Kind', 'Title or description', 'Date', 'Number'], rows: LISTED.flatMap((k) => live(d[k]).filter((r) => r.parent === b.container_id).map((r) => [r.id, KIND_WORDS[k], nameOfRecord(r), r.date || join(r.year, r.month, r.day), r.photo_count || r.doc_count || ''])) })).filter((s) => s.rows.length), { coll: true }],
  preservation: ['Records and lists', 'Preservation work', 'The state of every box and the last work done on it.', ['boxes', 'treat'], (d, o) => [{ cols: ['Box', 'Format', 'Problems on the box form', 'State', 'Last work', 'Next check'], rows: d.boxes.filter((b) => o.has(b.collection_code)).map((b) => { const t = live(d.treat).filter((r) => r.parent === b.container_id).sort((x, y) => (x.date_done < y.date_done ? 1 : -1))[0]; return [b.container_id, b.main_format, join(b.condition, b.hazards), { work: 'Needs work', due: 'Check is due', new: 'Not checked yet', safe: 'Safe to handle' }[careState(b, d.treat)], t ? join(t.date_done, t.treatment) : '', t?.next_check || '']; }) }], { coll: true, wide: true }],
  digitization: ['Records and lists', 'Digitization record', 'Everything queued or scanned.', ['digi'], (d, o) => [{ cols: ['Entry', 'Covers', 'Priority', 'Capture target', 'Files', 'Date', 'By', 'State'], rows: live(d.digi).filter((r) => o.has(r.collection_code)).map((r) => [r.id, r.covers, r.priority, r.target, String((r.files || '').split('\n').filter((l) => l.trim()).length), r.date_digitized, r.digitized_by, { again: 'Do it again', queue: 'Waiting', check: 'Needs a check', done: 'Passed' }[digiState(r)]]) }], { coll: true, wide: true }],
  arrangement: ['Records and lists', 'Arrangement plan and files', 'The series of each collection and the final files in them.', ['plan', 'file'], (d, o) => per(o.codes, (code) => {
    const plan = d.plan.find((p) => p.id === code); let series = []; try { series = JSON.parse(plan?.series || '[]'); } catch { /* no series to show */ }
    if (!plan) return [];
    const files = live(d.file).filter((f) => f.parent === code), name = (s) => (s.parent ? '    ' : '') + s.title;
    return [{ facts: [['Plan', plan.status], ['Processing level', plan.level]].filter((x) => x[1]) }, { title: 'Series', cols: ['Series', 'Files'], rows: series.map((s) => [name(s), String(files.filter((f) => f.series === s.id).length)]) }, ...(files.length ? [{ title: 'Files', cols: ['Series', 'No.', 'Title', 'Dates', 'Extent', 'Box'], rows: files.map((f) => [series.find((s) => s.id === f.series)?.title || '', f.number, f.title, f.date, f.extent, f.storage_box]) }] : [])];
  }), { coll: true }],
  findingaid: ['Records and lists', 'Finding aid', 'The descriptions from the top down. Approved ones only, unless you include drafts.', ['catalog'], (d, o) => per(o.codes, (code) => d.catalog.filter((r) => r.collection_code === code && (o.drafts || r.published)).map((r) => { const p = o.drafts ? r : JSON.parse(r.published); return { title: `${r.level}: ${p.title}`, sub: join(r.identifier, p.date, o.drafts && r.status, p.access_level), facts: [['Extent', p.extent], ['Creator', p.creator], ['Scope and content', p.description || p.abstract]].filter((x) => x[1]) }; })), { coll: true, drafts: true }],
  headings: ['Records and lists', 'Subject headings', 'The lists of themes, LC headings, names and places.', ['headings'], (d) => Object.entries(HEADINGS).map(([kind, x]) => ({ title: x.many || kind, cols: ['Heading', 'Source', 'Other spellings', 'Note'], rows: d.headings.filter((r) => r.kind === kind).map((r) => [r.heading, r.source, r.use_for, r.note]) })).filter((s) => s.rows.length)],

  policy: ['Access and reference', 'Access policy and donor terms', 'The policy, and each donor\'s restrictions.', ['policy', 'term'], (d) => [...(d.policy[0] ? [{ title: 'Access policy', text: d.policy[0].text.split('\n').filter(Boolean), sub: d.policy[0].approved_by ? `Approved by ${d.policy[0].approved_by} ${d.policy[0].approved_on}` : 'Draft' }] : []), { title: 'Donor terms', cols: ['Accession', 'Restriction', 'Ends on', 'Or when'], rows: d.term.map((t) => [t.accession_no, t.restriction, t.ends_on, t.ending_event]) }]],
  retrieval: ['Access and reference', 'Retrieval and return', 'Boxes taken out, and how they came back.', ['retrieval'], (d) => [{ cols: ['No.', 'Box', 'For', 'Taken out', 'By', 'Condition', 'Returned', 'To', 'Condition'], rows: d.retrieval.map((r) => [r.id, r.box, r.researcher, r.taken_on, r.taken_by, r.condition_out, r.returned_on, r.returned_to, r.condition_back]) }], { wide: true }],
  permission: ['Access and reference', 'Special permission', 'Requests to see closed material, and the decisions.', ['permission'], (d) => d.permission.flatMap((r) => [{ heading: `${r.id} · ${r.researcher} · ${r.decision}` }, ...answers('permission', r)])],
  copy: ['Access and reference', 'Copies and publishing', 'Each request and its answer. A permission given prints as its letter.', ['copy'], (d) => [{ cols: ['No.', 'Who', 'Kind', 'Items', 'Asked', 'Answer'], rows: d.copy.map((r) => [r.id, r.researcher, r.kind, r.records, r.date_asked, r.answer]) }, ...d.copy.filter((r) => r.answer === 'Permission given').map((r) => ({ title: `Permission to publish · ${r.id}`, text: [`To: ${r.researcher}`, `PLMA gives permission for this one use: ${r.purpose}`, `Items: ${r.records}`, `Credit line: ${r.credit_line || 'Philippine Labor Movement Archive'}`, 'Signed: ______________________      Date: ______________'] }))]],
  takedown: ['Access and reference', 'Takedowns and appeals', 'The log of requests and decisions.', ['takedown'], (d) => [{ cols: ['No.', 'Kind', 'From', 'About', 'Received', 'Offline', 'Decision', 'Decided on'], rows: d.takedown.map((r) => [r.id, r.kind, r.from_name, r.about, r.date_received, r.removed, r.decision, r.decided_on]) }], { wide: true }],

  flags: ['Admin lists', 'Flagged items', 'Quarantine, further research, disposal and corrections.', ['waiting'], (d, o) => flagSections(d, o, FLAG_PAGES), { coll: true, wide: true }],
  ...Object.fromEntries(FLAG_PAGES.map((p) => ['flags-' + p[0], ['Admin lists', `Flagged: ${p[1]}`, '', ['waiting'], (d, o) => flagSections(d, o, [p]), { coll: true, wide: true, hidden: true }]])),
  approvals: ['Admin lists', 'Waiting for approval', 'Everything that waits for an admin.', ['waiting'], (d) => [{ cols: ['Kind', 'What waits', 'Collection', 'Sent by', 'Date'], rows: d.waiting.approval.map((r) => [Object.fromEntries(APPROVALS)[r.group], join(r.title, r.note), r.collection_code ? collectionName(r.collection_code) : '', r.by, r.at.slice(0, 10)]) }], { wide: true }],
  sites: ['Admin lists', 'Work locations', 'Addresses, hours and focal persons.', ['site'], (d) => d.site.map((s) => ({ title: s.name, facts: [['Address', s.address], ['Collections kept here', s.kept_here], ['Open hours', s.open_hours], ['Focal person', s.contact], ['Notes', s.notes]].filter((x) => x[1]) }))],
  researchers: ['Admin lists', 'Researchers', 'Who was approved, and until when.', ['researcher'], (d) => [{ cols: ['Name', 'Affiliation', 'Topic', 'Terms of use', 'Access ends', 'Status'], rows: d.researcher.map((r) => [r.name, r.affiliation, r.purpose, r.agreement, r.access_until, r.status]) }], { wide: true }],
  requests: ['Admin lists', 'Reference requests', 'Every research request, for reporting on use.', ['request'], (d) => [{ cols: ['Request', 'Date', 'Who asked', 'Looking for', 'Items', 'Copies', 'Handled by', 'Status'], rows: d.request.filter((r) => r.status !== 'Binned').map((r) => [r.id, r.date_asked, r.researcher, r.purpose, r.items_count, r.reproduction, r.handled_by, r.status]) }], { wide: true }],
  staff: ['Admin lists', 'Staff accounts', 'Who may sign in as staff or admin.', ['staff'], (d) => [{ cols: ['Name', 'Google account', 'Role'], rows: d.staff.map((s) => [s.name, s.email, s.role === 'admin' ? 'Admin' : 'Staff']) }]],

  blank: ['Blank forms', 'Blank forms', 'An empty form to fill in by hand when there is no computer, then type in later.', [], (d, o) => FORMS[o.form || 'box'].map((s) => ({ title: s.title, blank: s.fields.filter((f) => !f.auto && f.type !== 'wanted').map((f) => [f.label, f.type === 'area' ? 3 : 1, Array.isArray(f.options) && f.options.length < 14 ? f.options.map((x) => (Array.isArray(x) ? x[1] : x)) : null]) })), { form: true }],
};
function flagSections(d, o, pages) {
  return pages.map(([key, title]) => ({ title, cols: ['Record', 'Title', 'Collection', 'Why', 'Marked on', 'By'], rows: d.waiting.flagged.filter((r) => r.page === key && (!r.collection_code || o.has(r.collection_code))).map((r) => [r.id, r.title, r.collection_code ? collectionName(r.collection_code) : '', r.why, r.on, r.by]) }));
}
const BLANK_FORMS = [['accession', 'Accession record'], ['bulk', 'Bulk count'], ['box', 'Box form'], ['folder', 'Folder form'], ['sheet', 'Contact sheet'], ['print', 'Photograph'], ['av', 'Tape or disc'], ['object', 'Object, book or document'], ['treat', 'Preservation work'], ['digi', 'Digitization'], ['progress', 'Volunteer progress report'], ['request', 'Reference request'], ['volunteer', 'Volunteer sign-up']];

const READ = { accessions: (s) => s.listAccessions(), boxes: (s) => s.listBoxes(), catalog: (s) => s.listCatalog(), headings: (s) => s.listHeadings(), waiting: (s) => s.listWaiting(), staff: (s) => s.listStaff() };

const block = (s) => {
  if (s.heading) return h('h3', { class: 'p-part' }, s.heading);
  return h('section', { class: 'p-block' }, s.title && h('h4', null, s.title), s.sub && h('p', { class: 'p-sub' }, s.sub),
    s.facts && h('table', { class: 'a4t' }, h('tbody', null, s.facts.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, v))))),
    s.cols && (s.rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'a4t' + (s.roomy ? ' roomy' : '') }, h('thead', null, h('tr', null, s.cols.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', null, s.rows.map((r) => h('tr', null, r.map((c) => h('td', null, c))))))) : h('p', { class: 'p-sub' }, 'None.')),
    s.steps && h('ol', null, s.steps.map((x) => h('li', null, x))), s.text && s.text.map((x) => h('p', null, x)),
    s.labels && h('div', { class: 'slips' }, s.labels.map(([id, coll, rows]) => h('div', { class: 'slip' }, h('strong', null, id), h('div', null, coll), h('dl', null, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))))),
    s.blank && s.blank.map(([label, lines, options]) => h('div', { class: 'p-blank' }, h('span', null, label), options ? h('span', { class: 'p-boxes' }, options.map((x) => h('span', null, '☐ ' + x))) : Array.from({ length: lines }, () => h('span', { class: 'p-line' })))));
};

export class PrintPage extends Component {
  state = { data: null, key: '', coll: '', off: {}, what: '', date: today(), place: '', phone: false, drafts: false, form: 'box', problem: '' };
  componentDidMount() { this.read(); }
  componentDidUpdate() { this.read(); }
  async read(again) {
    const key = this.props.app.state.x, p = PRINTS[key];
    if (!p || (this.state.key === key && !again)) return;
    this.setState({ key, data: null, problem: '' });
    const { store } = this.props.app.props;
    try {
      const rows = await Promise.all(p[3].map((k) => (READ[k] ? READ[k](store) : store.listRecords(k))));
      if (this.state.key === key) this.setState({ data: Object.fromEntries(p[3].map((k, i) => [k, rows[i]])) });
    } catch (e) { this.setState({ problem: e.message }); }
  }
  render({ app, nav }, st) {
    if (app.props.role !== 'admin') return h('div', { class: 'stack narrow' }, head({ title: 'Print Management' }), note('Only admins can open this page.'));
    const p = PRINTS[app.state.x];
    if (!p) return this.menu(nav);
    const [, title, , , lay, o = {}] = p, codes = COLLECTIONS.filter(([c]) => !st.coll || c === st.coll), ready = st.data && st.key === app.state.x;
    const opts = { ...st, codes, has: (c) => codes.some(([x]) => x === c) };
    const formName = o.form && BLANK_FORMS.find(([k]) => k === st.form)[1], sections = ready ? lay(st.data, opts) : [];
    const set = (k) => (e) => this.setState({ [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    const field = (label, k, type = 'text') => h('label', { class: 'fld' }, label, h('input', { type, value: st[k], onInput: set(k) }));
    const tick = (label, k) => h('label', { class: 'p-tick' }, h('input', { type: 'checkbox', checked: st[k], onChange: set(k) }), label);
    return h('div', { class: 'stack' }, h('div', { class: 'noprint stack' }, link('‹ Print Management', nav('print', { x: '' })), h('h2', { class: 'serif' }, title),
      h('div', { class: 'save-bar end' }, o.coll && pickOne('Collection', st.coll, [['', 'All collections'], ...COLLECTIONS], (v) => this.setState({ coll: v })), o.form && pickOne('Which form', st.form, BLANK_FORMS, (v) => this.setState({ form: v })),
        o.event && [field('Event or activity', 'what'), field('Date', 'date', 'date'), field('Place', 'place')]),
      (o.phone || o.drafts) && h('div', { class: 'save-bar' }, o.phone && tick('Include contact details', 'phone'), o.drafts && tick('Include drafts, not approved yet', 'drafts')),
      o.event && ready && h('details', { class: 'panel' }, h('summary', null, 'Choose who is on the list'), h('div', { class: 'checks' }, st.data.volunteer.filter((v) => v.standing !== 'Left').map((v) => h('label', null, h('input', { type: 'checkbox', checked: !st.off[v.id], onChange: (e) => this.setState({ off: { ...st.off, [v.id]: !e.target.checked } }) }), v.name)))),
      st.problem ? h('p', { class: 'alert' }, st.problem, ' ', link('Try again', () => this.read(true))) : !ready ? note('Opening the records…') : bar(button('Print on A4', () => window.print(), true))),
      ready && h('div', { class: 'a4 printout' + (o.wide ? ' wide' : '') }, h('header', null, h('span', null, 'Philippine Labor Movement Archive'), h('strong', null, formName || title), h('span', null, join(o.coll && st.coll && collectionName(st.coll), o.form ? '' : `Printed ${today()}`))),
        sections.length ? sections.map(block) : h('p', null, 'There is nothing to print here yet.')));
  }
  menu(nav) {
    const groups = [...new Set(Object.values(PRINTS).map((p) => p[0]))];
    return h('div', { class: 'stack' }, head({ title: 'Print Management', lead: 'Pick what to print. You see it first, then press "Print on A4". To keep a PDF instead, choose "Save as PDF" in the printing window.' }),
      groups.map((g) => panel(g, h('div', { class: 'p-menu' }, Object.entries(PRINTS).filter(([, p]) => p[0] === g && !p[5]?.hidden).map(([key, p]) => h('button', { type: 'button', key, onClick: nav('print', { x: key }) }, h('strong', null, p[1]), h('span', { class: 'note' }, p[2])))))),
      note('Arrangement slips and folder labels are printed from the Arrangement page. An accession record with its action log prints from the record itself.'));
  }
}
