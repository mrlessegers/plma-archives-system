// The rules for everything below and around the box: folder and item lists, arrangement, preservation, digitization,
// photo indexing, job orders, volunteers, guides, locations, researchers and requests.
// Used by the website's server and by the practice copy, like public/core.js. Every record here has an `id` and a `parent`.
import { COLLECTIONS, DAYS, DECISIONS, SLOTS, WEB_FORMS, check, fieldsOf, nameErrors, stageName } from './fields.js';
import { GUIDES, SITES } from './defaults.js';
import { nameOfRecord } from './waiting.js';
import { makeArrangement, seriesTree } from './arrangement.js';

// `parent` is what a record hangs on: a box ID, a collection code, a job, or nothing.
export const KINDS = {
  folder: { label: 'Folder', on: 'box' }, sheet: { label: 'Contact sheet', on: 'box' }, av: { label: 'Tape or disc', on: 'box' }, object: { label: 'Item', on: 'box' }, print: { label: 'Photograph', on: 'box' },
  treat: { label: 'Preservation work', on: 'box' }, digi: { label: 'Digitization', on: 'box' },
  survey: { label: 'Box survey' }, plan: { label: 'Processing plan' }, place: { label: 'Arrangement entry' }, file: { label: 'Final file' },
  job: { label: 'Job order' }, report: { label: 'Report' }, volunteer: { label: 'Volunteer' }, site: { label: 'Location' }, guide: { label: 'Guide' },
  researcher: { label: 'Researcher' }, request: { label: 'Request' }, home: { label: 'Home page' }, collection: { label: 'Collection' }, flag: { label: 'Flag' },
  policy: { label: 'Access policy' }, term: { label: 'Donor term' }, retrieval: { label: 'Retrieval' }, permission: { label: 'Permission' }, copy: { label: 'Copy request' }, takedown: { label: 'Takedown' }, sent: { label: 'Entry from the website' },
  post: { label: 'Post' }, program: { label: 'Public program' }, manual: { label: 'Manual chapter' },
};
export const ITEM_KINDS = ['folder', 'sheet', 'print', 'av', 'object'];
export const NUMBERED = ['sheet', 'print', 'av', 'object']; // these share one run of numbers in a box
const NUMBERS = { term: 'TERM-', retrieval: 'OUT-', permission: 'PM-', copy: 'CP-', takedown: 'TD-' };
const pad = (n, w) => String(n).padStart(w, '0');
export const list = (v) => (v || '').split('; ').filter(Boolean);
export const parse = (v, or) => { try { return v ? JSON.parse(v) : or; } catch { return or; } };
export const weekday = (date) => DAYS[(new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7];

// Which kind an ID belongs to, so photos can be attached to it.
export function kindOf(id) {
  if (/^[A-Z]+-BOX-\d{3}-F\d+$/.test(id)) return ['folder'];
  if (/^[A-Z]+-BOX-\d{3}-P\d+$/.test(id)) return ['treat'];
  if (/^[A-Z]+-BOX-\d{3}-D\d+$/.test(id)) return ['digi'];
  if (/^[A-Z]+-BOX-\d{3}-\d{4}$/.test(id)) return NUMBERED;
  if (/^JO-\d+-R\d+$/.test(id)) return ['report'];
  if (/^JO-\d+$/.test(id)) return ['job'];
  if (/^g\d+$/.test(id)) return ['guide'];
  if (/^MC-\d+$/.test(id)) return ['manual'];
  if (/^NW-\d+$/.test(id)) return ['post'];
  if (/^PP-\d+$/.test(id)) return ['program'];
  return [];
}

// ---- The arrangement project follows the NYU Accessioning, Arrangement and Description Manual.
export const PREP = [['Set up the workspace', 'Clean table, no mixing with other collections. Gloves, pencils, out cards, spacers, folders and empty cartons ready.'], ['Orient', 'Accession and call numbers match the records, and every box is located.'], ['Read the documentation', 'Accession record, deed of gift, restrictions, copyright, donor correspondence, notes from acquisition.'], ['Understand prior work', 'Legacy inventories, earlier finding aids, catalog records, and anything already separated out.'], ['Talk to whoever acquired it', 'An admin or the person who brought it in: custodial history, appraisal decisions, restrictions, languages, anything unusual.'], ['Note your positionality', 'Your standpoint shapes what you notice. Write down how you will represent the creator and the people in the records.'], ['Do brief research', 'Main activities of the creator, the period, people and places. A few hours at most.']];
export const FINISH = [['Rehouse only as needed', 'Replace broken boxes and folders. Score folders. Fill boxes so nothing slumps.'], ['Folder labels', 'Title and date at the upper left; box.folder at the upper right.'], ['Separate restricted material', 'A box of its own with a pink RESTRICTED label, and each folder marked until the date.'], ['Separate audiovisual and digital media', 'Move to their own boxes and fill in a separation sheet for each removal.'], ['Missing material', 'Add a note at the lowest level of description. Do not delete the listing.'], ['Box labels and barcodes', 'Remove old labels. Two barcodes on each box and one on the offsite list.'], ['Update locations', 'Box and shelf locations recorded in the system.'], ['Approval', 'An archivist approves the descriptions, and those marked Public join the public pages.']];
export const LEVELS_OF_WORK = [
  { n: '1', title: 'Level 1 · collection level', desc: 'Collection record. Container list is optional.', arr: 'None. Folder loose items in broad groups only.', av: 'Housed, counted and described at collection level.' },
  { n: '2', title: 'Level 2 · by box', desc: 'Collection record with a box list, or a box list under each series.', arr: 'Rough sort of the groups to unite each series.', av: 'Arranged roughly, counted, housed, each piece listed.' },
  { n: '3', title: 'Level 3 · folders', desc: 'Multilevel record with a folder list, or ranges of alike boxes.', arr: 'Groups go to series and sub-series, and become files in date order.', av: 'Arranged in series, counted and housed; described after digitization.' },
];
// Hours for each linear foot, by level and by the condition and order of the material.
export const HOURS = { 1: { poor: [1, 3], avg: [1, 2], exc: [1, 1] }, 2: { poor: [4, 8], avg: [3, 6], exc: [2, 4] }, 3: { poor: [9, 14], avg: [7, 11], exc: [5, 8] } };
export const RATINGS = [['Physical condition', 'State of the materials and how fast they may decline in this storage.'], ['Quality of housing', 'Boxes and folders: archival, suited to the contents, clearly labeled.'], ['Physical access', 'How well the arrangement lets people reach the material.'], ['Intellectual access', 'How good and how findable the description is.'], ['Research value', 'Combined interest and quality, rated for the whole collection.']];
const WEB_SHORT = 200, WEB_LONG = 1500, WEB_EACH = 5, WEB_DAY = 40; // the longest answers, and how many forms a day from one address and from everyone
const PLAN_ALWAYS = ['prep', 'finish', 'ratings', 'created_by_whom', 'gaps'];
const PLACE = ['goes_to', 'to_check', 'see_also', 'note', 'working_folder', 'staging_box', 'moved_by', 'moved_on', 'file'];
const PLAN_OTHER = ['storage'];
const PLAN_DRAFT = ['level', 'order_state', 'feet', 'order_note', 'series'];
export { seriesTree };

export function planActions(p) {
  if (!p || p.status === 'Draft') return [{ key: 'submit', label: 'Submit the plan for approval', main: true }];
  if (p.status === 'Submitted') return [{ key: 'approve', label: 'Approve the plan (admin)', main: true }, { key: 'sendback', label: 'Send back', note: 'What should change in the plan?' }];
  return [{ key: 'reopen', label: 'Change the approved plan', note: 'What is changing, and why? The plan needs approval again.' }];
}
export function recordActions(kind, r) {
  if ([...ITEM_KINDS, 'treat', 'digi'].includes(kind)) return r.status === 'Removed' ? [{ key: 'restore', label: 'Put it back' }] : [{ key: 'remove', label: 'Remove from the list', note: 'Why is it being removed? The entry is kept, and its number is not used again.' }];
  if (kind === 'researcher') return { Waiting: [{ key: 'approve', label: 'Approve', main: true }], Approved: [{ key: 'end', label: 'End access', note: 'Why is access ending?' }], Ended: [{ key: 'approve', label: 'Approve again' }] }[r.status];
  if (['sent', 'request'].includes(kind) && r.status === 'Binned') return [{ key: 'restore', label: 'Put it back', main: true }];
  if (kind === 'sent') return r.status === 'Waiting' ? [{ key: 'accept', label: r.kind === 'Donation offer' ? 'Take it in' : 'Accept', main: true }, { key: 'decline', label: 'Decline', note: 'Why? Only admins see this note.' }] : r.status === 'Declined' ? [{ key: 'reopen', label: 'Put it back to waiting' }] : [];
  if (kind === 'flag') return r.status === 'Open' ? [{ key: 'settle', label: 'Settle this flag', main: true, note: 'What was decided or done?' }] : [{ key: 'reopen', label: 'Open it again', note: 'Why is it open again?' }];
  if (kind === 'request') return r.status === 'Open' ? [{ key: 'close', label: 'Mark as answered', main: true }] : [{ key: 'open', label: 'Open it again' }];
  if (kind === 'job') return { Open: [{ key: 'cancel', label: 'Cancel this job', note: 'Why is it cancelled?' }], 'In progress': [{ key: 'release', label: 'Put it back to open', note: 'Why? The next volunteer sees this note.' }], 'Needs review': [{ key: 'approve', label: 'Accept final report and close job', main: true }, { key: 'sendback', label: 'Send back with a note', note: 'What still needs doing?' }], Done: [], Cancelled: [] }[r.status];
  if (PUBLISHED.includes(kind)) {
    return { Draft: [{ key: 'publish', label: 'Publish on the website', main: true }, { key: 'remove', label: 'Delete' }], Published: [{ key: 'unpublish', label: 'Take it off the website' }], Removed: [{ key: 'restore', label: 'Put it back as a draft' }] }[r.status];
  }
  return [];
}
// PLMA's periods. A form that was declined or never answered goes to the waste bin after a year, and an accepted research or
// visit request after three years. Six months later what is in the bin is deleted for good. Only admins see the bin, and can
// put an entry back until then. Takedowns are kept for good.
export const KEEP_DAYS = 365, KEEP_REQUEST_DAYS = 1095, BIN_DAYS = 183, EMPTY_BIN = true;
export const daysBefore = (today, days) => new Date(Date.parse(today + 'T00:00:00Z') - days * 864e5).toISOString().slice(0, 10);
const REQUESTS = ['Research request', 'Archives visit'];
// `kind` is 'sent', a form from the website, or 'request', an entry under Research requests.
export function binDue(kind, r, today) {
  let from, keep = KEEP_REQUEST_DAYS;
  if (kind === 'request') { if (!['Open', 'Answered'].includes(r.status)) return false; from = r.date_asked; }
  else if (r.kind === 'Takedown request') return false;
  else if (r.status === 'Waiting') { from = r.received_at; keep = KEEP_DAYS; }
  else if (r.status === 'Declined') { from = r.decided_on; keep = KEEP_DAYS; }
  else if (r.status === 'Accepted' && REQUESTS.includes(r.kind)) from = r.decided_on;
  else return false;
  const since = [from, r.restored_on].map((d) => String(d || '').slice(0, 10)).sort().pop();
  return /^\d{4}-\d{2}-\d{2}$/.test(since) && since <= daysBefore(today, keep);
}
export const PUBLISHED = ['post', 'program']; // written as drafts, and public once published
export const canWork = (v) => v?.standing === 'Active' && v.agreement === 'Signed';
export const isClear = (job, jobs) => !job.after || !jobs.some((j) => j.id === job.after && !['Done', 'Cancelled'].includes(j.status));
// A report is missing when the promised session has passed and nothing was sent for it.
export const reportDue = (job, today) => job.status === 'In progress' && !!job.next_date && job.next_date < today;
export const isOverdue = (job, today) => !!job.due && job.due < today && !['Done', 'Cancelled'].includes(job.status);

export function makeRecords({ repo, who, now, Refused, log, valid, changed, sameVersion, inventoryOpen, insertNumbered, core }) {
  const stamp = () => ({ updated_by: who, updated_at: now().toISOString() }), day = () => now().toISOString().slice(0, 10);
  const wrong = (errors) => new Refused('Some answers need fixing.', { errors });
  const known = (kind) => { if (!Object.hasOwn(KINDS, kind)) throw new Refused('Not found.', { status: 404 }); };
  const event = (kind, id, action, notes = '') => ({ op: 'insert', kind: 'event', id: crypto.randomUUID(), data: { parent: `${kind}:${id}`, at: now().toISOString(), action, notes, by: who } });
  const need = async (kind, id) => {
    const r = await repo.get(kind, String(id || ''));
    if (!r) throw new Refused(`${KINDS[kind].label} ${id || ''} was not found.`, { status: 404 });
    return r;
  };
  const box = async (id) => { const b = await repo.get('box', String(id || '')); if (!b) throw new Refused(`There is no box ${id || ''}.`, { status: 404 }); return b; };
  // Lists open once the accession is cleared. Preservation work also goes on while it is in quarantine.
  const boxOpen = async (kind, id) => { const b = await box(id); if (kind !== 'treat') await inventoryOpen(b.accession_no); return b; };
  const add = (kind, id, parent, data) => ({ op: 'insert', kind, id, data: { id, parent, ...data, ...stamp() } });
  const update = (kind, r, data) => ({ op: 'update', kind, id: r.id, version: r.version, data: { ...data, ...stamp() } });
  const highest = (rows, re) => Math.max(0, ...rows.map((r) => Number(r.id.match(re)?.[1] || 0)));
  const all = async (kind) => {
    let saved = await repo.list(kind);
    if (kind === 'job') saved = saved.map((j) => ({ ...j, stage: stageName(j.stage) }));
    const base = { guide: GUIDES, site: SITES }[kind];
    return base ? [...base.map((d) => saved.find((r) => r.id === d.id) || { parent: '', version: 0, ...d }), ...saved.filter((r) => !base.some((d) => d.id === r.id))] : saved;
  };

  const boxChild = {
    async create(kind, parent, data) {
      const b = await boxOpen(kind, parent);
      await covers(kind, b, data);
      if (kind === 'folder') data = { ...data, encoded_by: data.encoded_by || who, encode_date: data.encode_date || day() };
      const next = { folder: async () => `${b.container_id}-F${pad(highest(await repo.list('folder', parent), /-F(\d+)$/) + 1, 2)}`,
        treat: async () => `${b.container_id}-P${pad(highest(await repo.list('treat', parent), /-P(\d+)$/) + 1, 2)}`,
        digi: async () => `${b.container_id}-D${pad(highest(await repo.list('digi', parent), /-D(\d+)$/) + 1, 2)}` }[kind]
        // Contact sheets, photographs, tapes and objects in one box share one run of numbers.
        || (async () => `${b.container_id}-${pad(highest((await Promise.all(NUMBERED.map((k) => repo.list(k, parent)))).flat(), /-(\d{4})$/) + 1, 4)}`);
      return insertNumbered(next, (id) => [add(kind, id, parent, { collection_code: b.collection_code, accession_no: b.accession_no, ...data, status: 'Listed' }), log(b.accession_no, { folder: 'Folder listed', treat: 'Preservation work', digi: data.files ? 'Digitized' : 'Queued for digitization' }[kind] || 'Item listed', id)]);
    },
    async update(kind, before, data) {
      if (kind === 'folder') data = { ...data, encoded_by: data.encoded_by || before.encoded_by || '', encode_date: data.encode_date || before.encode_date || '' };
      const b = await boxOpen(kind, before.parent), what = changed(kind, before, data);
      await covers(kind, b, data);
      if (what.length) await repo.commit([update(kind, before, data), log(b.accession_no, `${KINDS[kind].label} edited`, `${before.id}. Changed: ${what.join(', ')}`)]);
    },
  };
  const covers = async (kind, b, data) => {
    if (data.folder_id && (await repo.get('folder', data.folder_id))?.parent !== b.container_id) throw wrong({ folder_id: 'Pick a folder in this box.' });
    if (!('covers' in data) || data.covers === b.container_id) return;
    const kids = (await Promise.all(ITEM_KINDS.map((k) => repo.list(k, b.container_id)))).flat();
    if (!kids.some((r) => r.id === data.covers)) throw wrong({ covers: 'Pick the box or something listed in it.' });
  };
  // What a flag can be put on: an accession, a box, something listed in a box, or a description.
  const findAbout = async (id) => {
    for (const kind of ['accession', 'box', ...ITEM_KINDS, 'catalog']) {
      const r = await repo.get(kind, id);
      if (r && r.status !== 'Removed') return { accession_no: r.accession_no || '', row: { about_kind: kind, about_title: nameOfRecord(kind === 'accession' ? { title: r.source_name } : r), collection_code: r.collection_code || '' } };
    }
    return null;
  };
  const aboutOf = async (id) => { const about = await findAbout(id); if (!about) throw wrong({ about: 'There is no such record.' }); return about; };
  const checkAccess = async (kind, data) => {
    if (kind === 'term' && !(await repo.get('accession', data.accession_no))) throw wrong({ accession_no: 'There is no such accession.' });
    if (kind === 'retrieval' && !(await repo.get('box', data.box))) throw wrong({ box: 'There is no such box.' });
  };
  const checkJob = async (data, id) => {
    const errors = {};
    if (!(await all('site')).some((s) => s.id === data.site)) errors.site = 'Pick a location from the list.';
    if (data.after && (data.after === id || !(await repo.get('job', data.after)))) errors.after = 'Pick another job.';
    for (let j = data.after, i = 0; j && i < 20; i++) { const x = await repo.get('job', j); if (x?.after === id && id) errors.after = 'These two jobs would wait for each other.'; j = x?.after; }
    const names = (await all('guide')).map((g) => g.id);
    if (list(data.guides).some((g) => !names.includes(g))) errors.guides = 'Pick from the list.';
    if (data.give_to && !canWork(await repo.get('volunteer', data.give_to))) errors.give_to = 'This volunteer needs a signed agreement and active standing first.';
    if (Object.keys(errors).length) throw wrong(errors);
  };
  const oneEmail = async (kind, data, id) => {
    if ((await repo.list(kind)).some((r) => r.id !== id && r.email.toLowerCase() === data.email.toLowerCase())) throw wrong({ email: 'Someone with this email is already on the list.' });
  };
  const numbered = (kind, prefix, width, data, extra = {}, action = 'Added') => insertNumbered(
    async () => prefix + pad(highest(await repo.list(kind), /(\d+)$/) + 1, width), (id) => [add(kind, id, '', { ...data, ...extra }), event(kind, id, action)]);

  // Everything one plan needs: the boxes, their surveys, what is listed in them, and where each group and file goes.
  const planParts = async (code) => {
    const [boxes, surveys, places, allFiles, folders, ...rest] = await Promise.all([repo.list('box'), repo.list('survey', code), repo.list('place', code), repo.list('file', code), repo.list('folder'), ...NUMBERED.map((k) => repo.list(k))]);
    const here = (rows) => rows.filter((r) => r.collection_code === code && r.status !== 'Removed');
    return { boxes: boxes.filter((b) => b.collection_code === code), surveys, places, allFiles, files: allFiles.filter((f) => f.status !== 'Removed'), folders: here(folders), items: rest.flatMap((rows, i) => here(rows).map((r) => ({ ...r, kind: NUMBERED[i] }))) };
  };
  const realCode = (code) => { if (!COLLECTIONS.some((c) => c[0] === code)) throw new Refused('There is no such collection.', { status: 404 }); };

  // What an entry from the website becomes when an admin accepts it: the kind of record, and its answers.
  const fromWebsite = (r) => {
    const contact = [r.email, r.phone].filter(Boolean).join(', '), lines = (...all) => all.filter(([, v]) => v).map(([label, v]) => (label ? `${label}: ${v}` : v)).join('\n'), sent = r.received_at.slice(0, 10);
    const [what] = Object.entries(WEB_FORMS).find(([, w]) => w.kind === r.kind) || [];
    if (what === 'donation') return []; // nothing is made yet: the admin goes on to the intake form
    if (what === 'volunteer') return ['volunteer', { name: r.name, email: r.email, phone: r.phone, days: r.days, sign_in: 'No', agreement: 'Pending', standing: 'Active', notes: lines(['Applied on the website', sent], ['Organization', r.affiliation], ['Would like to help with', r.interests], ['Why', r.purpose]) }];
    if (what === 'researcher') return ['researcher', { name: r.name, email: r.email, affiliation: r.affiliation, purpose: r.purpose, agreement: 'Not yet signed', notes: lines(['Registered on the website', sent], ['Mobile', r.phone], ['Records in mind', r.records]) }];
    if (what === 'takedown') return ['takedown', { kind: 'Takedown request', date_received: sent, from_name: r.name, contact, relation: r.relation, about: r.about, reason: r.purpose, removed: 'Not yet', decision: 'Waiting', notes: lines(['Organization', r.affiliation]) }];
    if (!what) throw new Refused('This entry does not say what it is.');
    return ['request', { kind: what === 'visit' ? 'Archives visit' : 'Research', visit_on: r.visit_on, researcher: r.name, contact, date_asked: sent, channel: 'Online form', reproduction: 'None', handled_by: who,
      purpose: lines(['', r.purpose], ['Organization', r.affiliation], ['Records in mind', r.records], ['Asks for', r.wants], ['Office', r.place], ['Another day', r.visit_other], ['Visitors', r.visitors]) }];
  };

  const arrange = makeArrangement({ repo, who, day, Refused, update, add, event, planParts, realCode, valid, core });

  return {
    arrange,
    // From the forms on the public pages, where nobody signs in. Nothing here says what is already on file, and there is a
    // limit for each day. Takedowns have a limit of their own, so that a flood of other entries cannot shut them out.
    async receiveWeb(what, input) {
      if (typeof what !== 'string' || !Object.hasOwn(WEB_FORMS, what)) throw new Refused('Not found.', { status: 404 });
      const w = WEB_FORMS[what], form = 'web_' + what, { data, errors } = check(form, input);
      for (const f of fieldsOf(form)) { const most = f.type === 'area' ? WEB_LONG : WEB_SHORT; if (!errors[f.name] && data[f.name].length > most) errors[f.name] = `Keep this under ${most} characters.`; }
      for (const k of ['visit_on', 'visit_other']) if (data[k] && !errors[k] && data[k] < day()) errors[k] = 'Pick a day that is still to come.';
      if (data.visitors && !errors.visitors && !(Number(data.visitors) >= 1 && Number(data.visitors) <= 200)) errors.visitors = 'Use a number from 1 to 200.';
      if (Object.keys(errors).length) throw wrong(errors);
      const rows = await repo.list('sent'), same = rows.find((r) => r.status === 'Waiting' && r.kind === w.kind && Object.keys(data).every((k) => (r[k] || '') === data[k]));
      if (same) return same.id; // the button was pressed twice
      const since = new Date(now().getTime() - 864e5).toISOString(), recent = rows.filter((r) => r.received_at > since);
      if (recent.filter((r) => r.email.toLowerCase() === data.email.toLowerCase()).length >= WEB_EACH || recent.filter((r) => (r.kind === 'Takedown request') === (what === 'takedown')).length >= WEB_DAY) throw new Refused('The archive has received too many forms today. Please try again tomorrow.');
      return numbered('sent', 'WEB-', 4, data, { kind: w.kind, status: 'Waiting', received_at: now().toISOString(), became: '', note: '', decided_by: '', decided_on: '' }, 'Sent from the website');
    },
    listRecords: async (kind) => { known(kind); return (await all(kind)).sort((x, y) => (x.id < y.id ? -1 : 1)); },
    async getRecord(kind, id) {
      known(kind);
      const rec = (await all(kind)).find((r) => r.id === id) || (await need(kind, id));
      return { rec, log: (await repo.list('event', `${kind}:${id}`)).sort((x, y) => (x.at < y.at ? -1 : 1)) };
    },
    async createRecord(kind, parent, input) {
      known(kind);
      if (KINDS[kind].on === 'box') return boxChild.create(kind, parent, valid(kind, input));
      const data = ['plan', 'report', 'survey', 'home', 'place', 'file'].includes(kind) ? null : valid(kind, input);
      if (kind === 'job') {
        await checkJob(data);
        return numbered('job', 'JO-', 3, data, { status: data.give_to ? 'In progress' : 'Open', holder: data.give_to, assigned: data.give_to ? 'yes' : '', next_date: '', next_slot: '', pct: '0', hand_by: '', hand_note: '', items: '' }, data.give_to ? 'Assigned' : 'Posted');
      }
      if (kind === 'collection') throw new Refused('A new collection starts with its first intake.');
      if (kind === 'sent') throw new Refused('These come from the forms on the public pages.');
      if (kind === 'flag') {
        const about = await aboutOf(data.about);
        if ((await repo.list('flag', data.about)).some((f) => f.status === 'Open' && f.flag === data.flag)) throw wrong({ flag: 'It already has this flag.' });
        return insertNumbered(async () => 'FL-' + pad(highest(await repo.list('flag'), /^FL-(\d+)$/) + 1, 3), (id) => [add('flag', id, data.about, { ...data, status: 'Open', ...about.row, flagged_by: who, flagged_on: day(), settled_by: '', settled_on: '', settled_note: '' }),
          event('flag', id, 'Flagged', `${data.flag}: ${data.reason}`), ...(about.accession_no ? [log(about.accession_no, `Flagged: ${data.flag}`, `${data.about}: ${data.reason}`)] : [])]);
      }
      if (kind === 'volunteer') { await oneEmail(kind, data); return numbered('volunteer', 'V-', 3, data); }
      if (kind === 'researcher') { await oneEmail(kind, data); return numbered('researcher', 'R-', 3, data, { status: 'Waiting' }); }
      if (kind === 'request') {
        const year = data.date_asked.slice(0, 4), re = new RegExp(`^REF-${year}-(\\d+)$`);
        return insertNumbered(async () => `REF-${year}-${pad(highest(await repo.list('request'), re) + 1, 3)}`, (id) => [add('request', id, '', { ...data, status: 'Open' }), event('request', id, 'Logged')]);
      }
      if (NUMBERS[kind]) {
        await checkAccess(kind, data);
        return numbered(kind, NUMBERS[kind], 3, data, {}, 'Logged');
      }
      if (kind === 'manual') return numbered(kind, 'MC-', 3, data);
      if (PUBLISHED.includes(kind)) return numbered(kind, kind === 'post' ? 'NW-' : 'PP-', 3, data, { status: 'Draft', published_on: '' });
      if (kind === 'guide') return insertNumbered(async () => 'g' + (highest(await all('guide'), /^g(\d+)$/) + 1), (id) => [add('guide', id, '', data), event('guide', id, 'Added')]);
      if (kind === 'site') return insertNumbered(async () => 'site' + (highest(await all('site'), /^site(\d+)$/) + 1), (id) => [add('site', id, '', data), event('site', id, 'Added')]);
      throw new Refused('Not found.', { status: 404 });
    },
    async updateRecord(kind, id, input, version) {
      known(kind);
      if (kind === 'home' || kind === 'policy') {
        const data = valid(kind, input), before = await repo.get(kind, kind);
        if (before) sameVersion(before, version);
        await repo.commit([before ? update(kind, before, data) : add(kind, kind, '', data), event(kind, kind, before ? 'Edited' : 'Added')]);
        return kind;
      }
      if (['plan', 'report', 'survey', 'place', 'file', 'sent'].includes(kind)) throw new Refused('Not found.', { status: 404 });
      // A guide or a location that nobody has changed yet is saved for the first time.
      const base = { guide: GUIDES, site: SITES }[kind]?.find((d) => d.id === id), saved = await repo.get(kind, id);
      if (!saved && !base) await need(kind, id);
      const data = valid(kind, input, saved);
      if (!saved) { await repo.commit([add(kind, id, '', data), event(kind, id, 'Edited', 'Changed: ' + changed(kind, base, data).join(', '))]); return id; }
      sameVersion(saved, version);
      if (saved.status === 'Removed') throw new Refused('Put it back on the list before changing it.');
      if (KINDS[kind].on === 'box') { await boxChild.update(kind, saved, data); return id; }
      if (NUMBERS[kind]) await checkAccess(kind, data);
      if (kind === 'volunteer' || kind === 'researcher') await oneEmail(kind, data, id);
      if (kind === 'flag') {
        if (saved.status !== 'Open') throw new Refused('This flag is settled. Open it again first.');
        data.about = saved.about;
        if ((await repo.list('flag', saved.parent)).some((f) => f.id !== id && f.status === 'Open' && f.flag === data.flag)) throw wrong({ flag: 'It already has this flag.' });
      }
      if (kind === 'collection') {
        const { new_name } = nameErrors(data.name, id), old = saved.name;
        if (new_name) throw wrong({ name: new_name });
        // Locations name the collections they keep, so they follow.
        const kept = (await repo.list('site')).filter((s) => list(s.kept_here).includes(old));
        if (old !== data.name) await repo.commit([update(kind, saved, data), event(kind, id, 'Renamed', `${old} is now ${data.name}`), ...kept.map((s) => update('site', s, { kept_here: list(s.kept_here).map((n) => (n === old ? data.name : n)).join('; ') }))]);
        return id;
      }
      if (kind === 'job') {
        if (['Done', 'Cancelled'].includes(saved.status)) throw new Refused('This job is closed.');
        await checkJob(saved.give_to === data.give_to ? { ...data, give_to: '' } : data, id);
        if (data.give_to !== saved.give_to) {
          if (saved.status === 'Needs review') throw wrong({ give_to: 'Review the final report first.' });
          if (data.give_to) Object.assign(data, { holder: data.give_to, assigned: 'yes', status: 'In progress', next_date: '', next_slot: '' });
          else if (saved.assigned) Object.assign(data, { holder: '', assigned: '', status: 'Open', next_date: '', next_slot: '' });
        }
      }
      const what = changed(kind, saved, data);
      if (what.length) await repo.commit([update(kind, saved, data), event(kind, id, 'Edited', 'Changed: ' + what.join(', '))]);
      return id;
    },
    async actRecord(kind, id, key, input = {}, version) {
      known(kind);
      if (kind === 'job' && ['claim', 'progress', 'handover', 'final', 'attach'].includes(key)) return jobStep(id, key, input, version);
      const r = await need(kind, id), a = (recordActions(kind, r) || []).find((x) => x.key === key), note = String(input?.note || '').trim().slice(0, 4000);
      if (!a) throw new Refused('That step is not open for this record.');
      if (a.note && !note) throw new Refused('Write a short note first.', { errors: { note: a.note } });
      sameVersion(r, version);
      if (KINDS[kind].on === 'box') {
        if (key === 'remove' && r.objectid) throw new Refused(`It is already described as ${r.objectid}. Take care of that description first.`);
        return void await repo.commit([update(kind, r, { status: key === 'remove' ? 'Removed' : 'Listed', removed_why: note }), log(r.accession_no, key === 'remove' ? 'Removed from a list' : 'Put back on a list', `${id}${note ? ': ' + note : ''}`)]);
      }
      if (['sent', 'request'].includes(kind) && key === 'restore') return void await repo.commit([update(kind, r, { status: r.was || 'Waiting', was: '', binned_on: '', restored_on: day() }), event(kind, id, a.label)]);
      if (kind === 'sent') {
        let became = '';
        if (key === 'accept') {
          const [to, answers] = fromWebsite(r);
          if (to) try { became = await this.createRecord(to, '', answers); } catch (e) { if (!e.errors) throw e; throw new Refused(`It could not be accepted. ${Object.values(e.errors)[0]}`); }
        }
        await repo.commit([update(kind, r, { status: { accept: 'Accepted', decline: 'Declined', reopen: 'Waiting' }[key], became, note, decided_by: key === 'reopen' ? '' : who, decided_on: key === 'reopen' ? '' : day() }), event(kind, id, a.label, became || note)]);
        return became;
      }
      if (PUBLISHED.includes(kind)) {
        const status = { publish: 'Published', unpublish: 'Draft', remove: 'Removed', restore: 'Draft' }[key];
        return void await repo.commit([update(kind, r, { status, published_on: status === 'Published' ? day() : '' }), event(kind, id, a.label)]);
      }
      if (kind === 'researcher' && key === 'approve') {
        if (r.agreement !== 'Signed') throw new Refused('The terms of use must be signed before approval.');
        if (r.access_until && r.access_until < day()) throw new Refused('The access end date has passed. Edit it first.');
      }
      if (kind === 'flag') {
        const on = key === 'settle', about = await findAbout(r.about), acc = about?.accession_no;
        return void await repo.commit([update(kind, r, { status: on ? 'Settled' : 'Open', settled_by: on ? who : '', settled_on: on ? day() : '', settled_note: on ? note : '' }), event(kind, id, a.label, note), ...(acc ? [log(acc, on ? `Flag settled: ${r.flag}` : `Flag opened again: ${r.flag}`, `${r.about}: ${note}`)] : [])]);
      }
      const data = kind === 'job' ? { cancel: { status: 'Cancelled' }, release: { status: 'Open', holder: '', assigned: '', give_to: '', next_date: '', next_slot: '', hand_by: 'an admin', hand_note: note }, approve: { status: 'Done', pct: '100', closed_at: day() }, sendback: { status: 'In progress', next_date: '', next_slot: '', back_note: note } }[key]
        : { status: { approve: 'Approved', end: 'Ended', close: 'Answered', open: 'Open' }[key] };
      await repo.commit([update(kind, r, data), event(kind, id, a.label, note)]);
    },

    // Run by the script once a day. Says how many entries it moved.
    async tidy() {
      const ops = [];
      for (const kind of ['sent', 'request']) {
        for (const r of (await repo.list(kind)).filter((x) => binDue(kind, x, day()))) ops.push(update(kind, r, { status: 'Binned', was: r.status, binned_on: day() }), event(kind, r.id, 'Moved to the waste bin'));
      }
      if (ops.length) await repo.commit(ops);
      return ops.length / 2;
    },

    // ---- Arrangement
    async getPlan(code) { realCode(code); const [plan, parts, log] = await Promise.all([repo.get('plan', code), planParts(code), repo.list('event', `plan:${code}`)]); return { plan, ...parts, log: log.sort((x, y) => (x.at < y.at ? -1 : 1)) }; },
    async saveSurvey(boxNo, input, version) {
      const b = await box(boxNo), data = valid('survey', input), before = await repo.get('survey', boxNo);
      if (before) sameVersion(before, version);
      await repo.commit([before ? update('survey', before, data) : add('survey', boxNo, b.collection_code, data), event('survey', boxNo, before ? 'Survey edited' : 'Surveyed')]);
    },
    async savePlan(code, input, version) {
      realCode(code);
      const p = await repo.get('plan', code), data = {};
      if (p) sameVersion(p, version);
      for (const [k, v] of Object.entries(input || {})) {
        if (typeof v !== 'string' || v.length > 60000) throw new Refused('The plan could not be read.');
        if (PLAN_ALWAYS.includes(k)) data[k] = v;
        else if (PLAN_DRAFT.includes(k)) { if (p && p.status !== 'Draft') throw new Refused('The plan is locked. Send it back or reopen it to change this part.'); data[k] = v; }
        else if (k === 'assign') { if (p?.status !== 'Approved') throw new Refused('An admin must approve the plan before anything is assigned.'); data[k] = v; }
      }
      if (data.series !== undefined) {
        const s = parse(data.series, null);
        if (!Array.isArray(s) || s.length > 60 || s.some((n) => !/^\w{1,24}$/.test(n.id) || !String(n.title || '').trim() || (n.parent && !s.some((x) => x.id === n.parent && !x.parent)))) throw new Refused('Every series needs a title, and a sub-series needs a series above it.');
        data.series = JSON.stringify(s.map(({ id, parent, title, first }) => ({ id, parent: parent || '', title: String(title).trim().slice(0, 300), ...(/^[1-9]\d?$/.test(first || '') && { first: String(first) }) })));
        const [places, files] = await Promise.all([repo.list('place', code), repo.list('file', code)]), now = seriesTree(data), was = seriesTree(p);
        if (places.some((x) => x.moved_on && was.some((n) => n.id === x.goes_to) && !now.some((n) => n.id === x.goes_to))) throw new Refused('Groups are already moved to this series, so it cannot be removed.');
        if (files.some((f) => f.status !== 'Removed' && was.find((n) => n.id === f.series)?.tag !== now.find((n) => n.id === f.series)?.tag)) throw new Refused('Final files already carry these series numbers, so the order cannot change. Add new series at the end.');
      }
      if (data.level !== undefined && !HOURS[data.level]) throw new Refused('Pick a level of processing.');
      if (data.assign !== undefined) { const t = seriesTree(p).map((n) => n.id); if (Object.values(parse(data.assign, {})).some((n) => !t.includes(n))) throw new Refused('Pick a series from the plan.'); }
      if (!Object.keys(data).length) return;
      await repo.commit([p ? update('plan', p, data) : add('plan', code, '', { status: 'Draft', ...data })]);
    },
    async actPlan(code, key, note = '', version) {
      realCode(code);
      const p = await repo.get('plan', code), a = planActions(p).find((x) => x.key === key);
      note = String(note).trim().slice(0, 4000);
      if (!p || !a) throw new Refused('That step is not open for this plan.');
      if (a.note && !note) throw new Refused('Write a short note first.');
      sameVersion(p, version);
      if (key === 'submit') {
        const { boxes, surveys } = await planParts(code), why = boxes.find((b) => surveys.some((s) => s.id === b.container_id && s.decision && s.decision !== DECISIONS[0] && !s.decision_reason));
        if (!boxes.length) throw new Refused('There are no boxes to arrange yet.');
        if (why) throw new Refused(`Say why ${why.container_id} is not simply kept.`);
        if (!p.level) throw new Refused('Pick a level of processing.');
        if (p.level !== '1' && !parse(p.series, []).length) throw new Refused('Add at least one series.');
      }
      const status = { submit: 'Submitted', approve: 'Approved', sendback: 'Draft', reopen: 'Draft' }[key];
      await repo.commit([update('plan', p, { status, ...(key === 'approve' ? { approved_by: who, approved_at: day() } : {}) }), event('plan', code, a.label, note)]);
    },
    // Makes a draft description for each series in the approved plan, under the collection.
    async describeSeries(code) {
      realCode(code);
      const p = await repo.get('plan', code), top = code.toLowerCase(), ids = {};
      if (p?.status !== 'Approved') throw new Refused('An admin must approve the plan first.');
      if (!(await repo.get('catalog', top))) throw new Refused('Describe the collection itself first, in Description.');
      let made = 0;
      for (const n of seriesTree(p)) {
        const parent = n.parent ? ids[n.parent] : top, id = `${parent}_${n.code}`.toLowerCase();
        ids[n.id] = id;
        if (await repo.get('catalog', id)) continue;
        await core().createCatalog(parent, { level: n.parent ? 'Sub-series' : 'Series', record_code: n.code, title: n.title, access_level: 'Staff only' });
        made++;
      }
      return made;
    },

    // ---- Photo indexing. The inventory entry and its description are linked in one step.
    async indexPhoto(sourceId, under, input) {
      let kind = kindOf(sourceId)[0] || 'sheet';
      if (kind !== 'folder' && (await repo.get('print', sourceId))) kind = 'print';
      const src = await need(kind, sourceId), sheet = kind === 'sheet';
      if (src.status === 'Removed') throw new Refused('This entry was removed from the list.');
      if (src.objectid) throw new Refused(`This ${KINDS[kind].label.toLowerCase()} is already described as ${src.objectid}.`);
      const parent = await repo.get('catalog', String(under));
      if (!parent || parent.collection_code !== src.collection_code) throw new Refused('Pick a series in the same collection first.');
      const data = { ...input, level: sheet ? 'File' : 'Item', record_type: sheet ? 'Contact sheet' : 'Photographic print', legacy_id: src.legacy_id || '', current_location: sourceId, digitization_status: 'Scanned' };
      return core().createCatalog(parent.objectid, data, { source_id: sourceId, also: (id) => (kind !== 'folder' ? [update(kind, src, { objectid: id })] : []) });
    },
    // What to write in a record's log when a photo is added to it, or null when there is no such record.
    async photoOwner(id) {
      for (const kind of kindOf(id)) { const r = await repo.get(kind, id); if (r) return r.accession_no ? { accession_no: r.accession_no } : { record: `${kind}:${id}` }; }
      const step = /^(g\d+)-step-\d+$/.exec(id);
      if (step && (await all('guide')).some((g) => g.id === step[1])) return { record: `guide:${step[1]}` };
      return null;
    },
  };

  async function jobStep(id, key, input, version) {
    const j = await need('job', id);
    if (key === 'attach') {
      if (['Done', 'Cancelled'].includes(j.status)) throw new Refused('This job is closed.');
      const item = String(input.item || '').trim().slice(0, 200), items = list(j.items);
      if (!item || items.includes(item)) return;
      return void await repo.commit([update('job', j, { items: [...items, item].join('; ') }), event('job', id, 'Added to the job', item)]);
    }
    sameVersion(j, version);
    if (key === 'claim') {
      const v = await repo.get('volunteer', String(input.volunteer || '')), errors = {};
      if (j.status !== 'Open') throw new Refused('Someone already has this job.');
      if (!canWork(v)) throw new Refused('Only an active volunteer with a signed confidentiality agreement can claim work.');
      if (!isClear(j, await repo.list('job'))) throw new Refused(`This job opens after ${j.after} is done.`);
      session(j, input.date, input.slot, errors, ['date', 'slot']);
      if (Object.keys(errors).length) throw new Refused(Object.values(errors)[0], { errors });
      return void await repo.commit([update('job', j, { status: 'In progress', holder: v.id, assigned: '', next_date: input.date, next_slot: input.slot }), event('job', id, 'Claimed', `${v.name}, ${input.date}, ${input.slot}`)]);
    }
    if (j.status !== 'In progress') throw new Refused('Reports are for a job in progress.');
    const data = valid(key, input), v = await need('volunteer', j.holder), errors = {};
    if (data.date_worked > new Date(now().getTime() + 864e5).toISOString().slice(0, 10)) errors.date_worked = 'This date has not come yet.';
    if (key === 'progress') session(j, data.next_date, data.next_slot, errors, ['next_date', 'next_slot'], data.date_worked);
    if (Object.keys(errors).length) throw wrong(errors);
    const type = { progress: 'Progress', handover: 'Handover', final: 'Final' }[key], pct = key === 'final' ? '100' : data.pct;
    const next = { progress: { next_date: data.next_date, next_slot: data.next_slot, pct, back_note: '' }, final: { status: 'Needs review', next_date: '', next_slot: '', pct, back_note: '' },
      handover: { status: 'Open', holder: '', assigned: '', give_to: '', next_date: '', next_slot: '', pct, back_note: '', hand_by: v.name, hand_note: `Start from ${data.start_from}. Left: ${data.remaining}. ${data.instructions}`, title: /\(continued\)$/.test(j.title) ? j.title : j.title + ' (continued)' } }[key];
    return insertNumbered(async () => `${id}-R${pad(highest(await repo.list('report', id), /-R(\d+)$/) + 1, 2)}`, (rid) => [add('report', rid, id, { ...data, pct, type, volunteer: v.id, volunteer_name: v.name }), update('job', j, next), event('job', id, `${type} report`, `${v.name}, ${data.hours} hours, ${pct}% done`)]);
  }
  function session(j, date, slot, errors, [d, s], from = day()) {
    const days = list(j.days), slots = list(j.slots);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || isNaN(new Date(date)) || date < from) errors[d] = 'Pick a date that has not passed.';
    else if (days.length && !days.includes(weekday(date))) errors[d] = `This job can be done on ${days.join(', ')}. ${date} is a ${weekday(date)}.`;
    if (!(slots.length ? slots : SLOTS).includes(slot)) errors[s] = 'Pick a time from the list.';
  }
}

// CSV columns for each kind of record.
export function recordCols(kind) {
  const forms = kind === 'report' ? ['progress', 'handover', 'final'] : kind === 'plan' || kind === 'place' ? [] : [kind];
  const extra = { job: ['status', 'holder', 'next_date', 'next_slot', 'pct', 'items', 'hand_by', 'hand_note', 'closed_at'], report: ['type', 'volunteer', 'volunteer_name', 'pct'], plan: ['status', ...PLAN_DRAFT, ...PLAN_ALWAYS, 'assign', ...PLAN_OTHER, 'approved_by', 'approved_at'], place: PLACE, file: ['series', 'number', 'status', 'objectid'], sheet: ['status', 'objectid'], print: ['status', 'objectid'], volunteer: [], site: [], guide: [], home: [], collection: [], survey: [], policy: [], term: [], retrieval: [], permission: [], copy: [], takedown: [], request: ['status', 'was', 'binned_on', 'restored_on'], sent: ['kind', 'status', 'received_at', 'became', 'note', 'decided_by', 'decided_on', 'was', 'binned_on', 'restored_on'], manual: [], post: ['status', 'published_on'], program: ['status', 'published_on'], flag: ['status', 'about_kind', 'about_title', 'collection_code', 'flagged_by', 'flagged_on', 'settled_by', 'settled_on', 'settled_note'] }[kind] || ['status'];
  return ['id', 'parent', ...extra, ...forms.flatMap((f) => fieldsOf(f).map((x) => x.name)), 'updated_by', 'updated_at'].filter((c, i, a) => a.indexOf(c) === i);
}
