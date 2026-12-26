// The rules of the accession and inventory stages. Used by the website's server and by the practice copy,
// so both behave the same. `repo` hides where records are kept:
//   get(kind, id), list(kind, accessionNo?), headings?() for the subject headings, commit([{ op:'insert'|'update', kind, id, data, version? }])
import { COLLECTIONS, LEVELS, checkCollection, fieldsOf } from './fields.js';
import { checkWith } from './heading-lists.js';
import { hiddenBecause } from './collections.js';
import { KINDS, makeRecords, recordCols } from './records.js';
import { WAITING_NEEDS, waitingFor } from './waiting.js';

export class Refused extends Error {
  constructor(message, extra = {}) { super(message); Object.assign(this, { status: 422 }, extra); }
}
const has = (list, v) => (list || '').split('; ').includes(v);
export const isHazard = (rec) => ['Mold', 'Pests'].some((h) => has(rec.condition_on_arrival, h));
const pad = (n) => String(n).padStart(3, '0');
export const boxId = (code, no) => `${code}-BOX-${pad(no)}`;

// What can be done next, by status. `main` is the recommended step.
export function actionsFor(acc) {
  const s = acc.status, out = [];
  if (s === 'Received') {
    if (!acc.condition_on_arrival) out.push({ key: 'edit', label: 'Record the condition check', main: true });
    else if (!isHazard(acc)) out.push({ key: 'clear', label: 'Clear for inventory', main: true });
    out.push({ key: 'quarantine', label: 'Quarantine', main: isHazard(acc) });
  }
  if (s === 'Quarantined') out.push({ key: 'release', label: 'Treated: release from quarantine', main: true, note: 'How was it treated, and who confirmed it is safe?' });
  if (s === 'Cleared' || s === 'Bulk inventoried') out.push({ key: 'quarantine', label: 'Quarantine', note: 'What was found, and where?' });
  if (s === 'Received' || s === 'Quarantined') out.push({ key: 'decline', label: 'Decline or return', note: 'Why is it being declined or returned?' });
  out.push({ key: 'note', label: 'Add a note', note: 'What should the next person know?' });
  return out;
}
// The seven processing stages. An accession keeps "2:done; 3:skipped"; stage 1 is done once it is cleared.
export const STAGES = ['Intake', 'Inventory', 'Arrangement', 'Preservation', 'Digitization', 'Description', 'Access'];
export const pathOf = (acc) => Object.fromEntries((acc.stage_path || '').split('; ').filter(Boolean).map((x) => x.split(':')));
export const stageNow = (acc) => { const p = pathOf(acc); return STAGES.findIndex((_, i) => i > 0 && !p[i + 1]) + 1 || STAGES.length + 1; };
export const canInventory = (acc) => acc.status === 'Cleared' || acc.status === 'Bulk inventoried';

// Descriptions: "published" holds the last approved wording, and only that reaches the collection pages.
export function catalogActions(rec) {
  const out = [], s = rec.status;
  if (s === 'Draft' || s === 'Sent back') out.push({ key: 'submit', label: 'Submit for review', main: true });
  if (s === 'Submitted for review') out.push({ key: 'approve', label: 'Approve', main: true }, { key: 'sendback', label: 'Send back', note: 'What should be fixed?' });
  if (rec.published) out.push({ key: 'withdraw', label: 'Take off the collection pages', note: 'Why is it being taken off?' });
  return out;
}

export function makeCore(repo, who, now = () => new Date()) {
  const log = (accession_no, action, notes = '') => {
    const at = now().toISOString();
    return { op: 'insert', kind: 'log', id: crypto.randomUUID(), data: { accession_no, at, action, notes, by: who } };
  };
  const history = (objectid, action, notes = '') => ({ op: 'insert', kind: 'history', id: crypto.randomUUID(), data: { objectid, at: now().toISOString(), action, notes, by: who } });
  const description = async (id) => {
    const r = await repo.get('catalog', id);
    if (!r) throw new Refused('There is no description with that ID.', { status: 404 });
    return r;
  };
  const realSheet = async (id, self) => {
    if (id && (id === self || (await repo.get('catalog', id))?.record_type !== 'Contact sheet')) throw new Refused('Some answers need fixing.', { errors: { sheet_id: 'Pick a contact sheet that is already described.' } });
  };
  const stamp = () => ({ updated_by: who, updated_at: now().toISOString() });
  const valid = (form, input, before) => {
    const { data, errors } = checkWith(repo.headings?.(), form, input, before);
    if (Object.keys(errors).length) throw new Refused('Some answers need fixing.', { errors });
    return data;
  };
  // An intake can start a new collection. Both are checked first and saved together.
  const intake = (input) => {
    const asked = input?.new_collection;
    if (!asked) return { data: valid('accession', input), more: [] };
    const { name, code, errors: wrong } = checkCollection(asked), { data, errors } = checkWith(null, 'accession', { ...input, collection_code: COLLECTIONS[0][0] });
    if (Object.keys({ ...wrong, ...errors }).length) throw new Refused('Some answers need fixing.', { errors: { ...wrong, ...errors } });
    return { data: { ...data, collection_code: code }, more: [{ op: 'insert', kind: 'collection', id: code, data: { id: code, parent: '', name, ...stamp() } }, { op: 'insert', kind: 'event', id: crypto.randomUUID(), data: { parent: `collection:${code}`, at: now().toISOString(), action: 'Added', notes: name, by: who } }] };
  };
  const accession = async (no) => {
    const a = await repo.get('accession', no);
    if (!a) throw new Refused(`There is no accession ${no}.`, { status: 404 });
    return a;
  };
  const changed = (form, before, after) => fieldsOf(form).filter((f) => (before[f.name] || '') !== after[f.name]).map((f) => f.label);
  const sameVersion = (rec, version) => {
    if (rec.version !== Number(version)) throw new Refused('Someone else saved this record while you had it open. Copy anything you need, reload, and enter your change again.', { status: 409 });
  };
  const inventoryOpen = async (no) => {
    const a = await accession(no);
    if (!canInventory(a)) throw new Refused(`Accession ${no} is ${a.status.toLowerCase()}, so its boxes are closed for now.`);
    return a;
  };
  // Another person may take the same number at the same moment, so try the next one.
  const insertNumbered = async (next, build) => {
    for (let i = 0; i < 5; i++) {
      const id = await next();
      try { await repo.commit(build(id)); return id; } catch (e) { if (!e.taken) throw e; }
    }
    throw new Refused('The next number could not be reserved. Try saving again.', { status: 409 });
  };

  const core = {
    async listAccessions() {
      const [accs, boxes, bulks] = await Promise.all([repo.list('accession'), repo.list('box'), repo.list('bulk')]);
      return accs.map((a) => ({ ...a,
        boxes_done: boxes.filter((b) => b.accession_no === a.accession_no).length,
        boxes_counted: Number(bulks.find((b) => b.accession_no === a.accession_no)?.box_count || 0),
      })).sort((x, y) => (x.accession_no < y.accession_no ? 1 : -1));
    },
    async getAccession(no) {
      const acc = await accession(no);
      const [logs, bulk, boxes, all] = await Promise.all([repo.list('log', no), repo.get('bulk', no), repo.list('box', no), repo.boxNumbers(acc.collection_code)]);
      const next = Math.max(0, ...all) + 1;
      return { acc, bulk, next_box: next,
        log: logs.sort((x, y) => (x.at < y.at ? -1 : 1)),
        boxes: boxes.sort((x, y) => Number(x.box_no) - Number(y.box_no)) };
    },
    async createAccession(input) {
      const { data, more } = intake(input);
      const year = data.date_received.slice(0, 4);
      return insertNumbered(async () => {
        const used = (await repo.list('accession')).map((a) => a.accession_no).filter((n) => n.startsWith(year + '.')).map((n) => Number(n.slice(5)));
        return `${year}.${pad(Math.max(0, ...used) + 1)}`;
      }, (no) => [
        { op: 'insert', kind: 'accession', id: no, data: { accession_no: no, ...data, status: 'Received', created_by: who, created_at: now().toISOString(), ...stamp() } },
        log(no, 'Received', data.extent_received), ...more,
      ]);
    },
    async updateAccession(no, input, version) {
      const before = await accession(no), { data, more } = intake(input);
      sameVersion(before, version);
      if (before.collection_code !== data.collection_code && (await repo.list('box', no)).length)
        throw new Refused('Some answers need fixing.', { errors: { collection_code: 'This cannot change, because its boxes are already numbered under this collection.' } });
      const what = changed('accession', before, data);
      if (!what.length) return no;
      await repo.commit([
        { op: 'update', kind: 'accession', id: no, version: before.version, data: { ...data, ...stamp() } },
        log(no, 'Edited', 'Changed: ' + what.join(', ')), ...more,
      ]);
      return no;
    },
    async act(no, key, note = '', version) {
      const a = await accession(no);
      note = String(note).trim().slice(0, 4000);
      const allowed = actionsFor(a).find((x) => x.key === key && key !== 'edit');
      if (!allowed) throw new Refused(`That step is not open while accession ${no} is ${a.status.toLowerCase()}.`);
      if (allowed.note && !note) throw new Refused('Write a short note first.', { errors: { note: allowed.note } });
      if (key === 'note') return void await repo.commit([log(no, 'Note', note)]);
      sameVersion(a, version);
      const bulk = key === 'release' ? await repo.get('bulk', no) : null;
      const [status, action] = {
        clear: ['Cleared', 'Cleared for inventory'],
        quarantine: ['Quarantined', 'Quarantined'],
        release: [bulk ? 'Bulk inventoried' : 'Cleared', 'Released from quarantine'],
        decline: ['Declined', 'Declined or returned'],
      }[key];
      await repo.commit([
        { op: 'update', kind: 'accession', id: no, version: a.version, data: { status, ...stamp() } },
        log(no, action, note || (key === 'clear' ? 'Condition: ' + a.condition_on_arrival : key === 'quarantine' ? 'Found on arrival: ' + (a.condition_on_arrival || 'not checked yet') : '')),
      ]);
    },
    // state: 'done', 'skipped', or '' to open the last finished stage again.
    async setStage(no, state, version) {
      const a = await inventoryOpen(no), now = stageNow(a);
      sameVersion(a, version);
      const n = state ? now : now - 1, p = pathOf(a);
      if (!['done', 'skipped', ''].includes(state) || n < 2 || n > STAGES.length) throw new Refused('That stage cannot be changed.');
      if (state) p[n] = state; else delete p[n];
      await repo.commit([
        { op: 'update', kind: 'accession', id: no, version: a.version, data: { stage_path: Object.entries(p).map((x) => x.join(':')).join('; '), ...stamp() } },
        log(no, `${STAGES[n - 1]} ${state || 'opened again'}`),
      ]);
    },
    async moveBox(id, stage, version) {
      const b = await repo.get('box', id);
      if (!b) throw new Refused(`There is no box ${id}.`, { status: 404 });
      await inventoryOpen(b.accession_no);
      sameVersion(b, version);
      if (!Number.isInteger(stage) || stage < 2 || stage > STAGES.length) throw new Refused('That stage cannot be changed.');
      await repo.commit([
        { op: 'update', kind: 'box', id, version: b.version, data: { box_stage: String(stage), ...stamp() } },
        log(b.accession_no, 'Box moved', `${id} is now at ${STAGES[stage - 1]}`),
      ]);
    },
    listBoxes: async () => (await repo.list('box')).sort((x, y) => (x.container_id < y.container_id ? -1 : 1)),
    async saveBulk(no, input, version) {
      const a = await inventoryOpen(no), data = valid('bulk', input), before = await repo.get('bulk', no);
      if (before) {
        sameVersion(before, version);
        const what = changed('bulk', before, data);
        if (what.length) await repo.commit([
          { op: 'update', kind: 'bulk', id: no, version: before.version, data: { ...data, ...stamp() } },
          log(no, 'Bulk inventory edited', 'Changed: ' + what.join(', ')),
        ]);
        return;
      }
      await repo.commit([
        { op: 'insert', kind: 'bulk', id: no, data: { accession_no: no, ...data, ...stamp() } },
        { op: 'update', kind: 'accession', id: no, version: a.version, data: { status: 'Bulk inventoried', ...stamp() } },
        log(no, 'Bulk inventory done', `${data.box_count} boxes counted`),
      ]);
    },
    async createBox(no, input) {
      const a = await inventoryOpen(no), data = valid('box', input), id = boxId(a.collection_code, data.box_no);
      const inUse = () => new Refused('Some answers need fixing.', { errors: { box_no: `${id} is already used. Pick another number.` } });
      if (await repo.get('box', id)) throw inUse();
      try {
        await repo.commit([
          { op: 'insert', kind: 'box', id, data: { container_id: id, accession_no: no, collection_code: a.collection_code, ...data, ...stamp() } },
          log(no, 'Box inventoried', id),
        ]);
      } catch (e) { if (e.taken) throw inUse(); throw e; }
      return id;
    },
    async updateBox(id, input, version) {
      const before = await repo.get('box', id);
      if (!before) throw new Refused(`There is no box ${id}.`, { status: 404 });
      await inventoryOpen(before.accession_no);
      const data = valid('box', { ...input, box_no: before.box_no });
      sameVersion(before, version);
      const what = changed('box', before, data);
      if (what.length) await repo.commit([
        { op: 'update', kind: 'box', id, version: before.version, data: { ...data, ...stamp() } },
        log(before.accession_no, 'Box edited', `${id}. Changed: ${what.join(', ')}`),
      ]);
      return id;
    },
    // ---- Descriptions (stage 6). The ID and the reference code are built from the level above.
    listCatalog: async () => (await repo.list('catalog')).sort((x, y) => (x.identifier < y.identifier ? -1 : 1)),
    async getCatalog(id) {
      const [rec, log] = await Promise.all([description(id), repo.list('history', id)]);
      return { rec, log: log.sort((x, y) => (x.at < y.at ? -1 : 1)) };
    },
    // `source_id` is the inventory entry a photo was indexed from, and `also(id)` adds steps to the same save.
    async createCatalog(parentId, input, { source_id = '', also = () => [] } = {}) {
      // The first description under a collection code is the collection itself.
      const code = COLLECTIONS.find((c) => c[0].toLowerCase() === parentId.toLowerCase())?.[0];
      const top = code && await repo.get('catalog', code.toLowerCase());
      const parent = code ? top : await description(parentId);
      const data = valid('catalog', parent ? input : { ...input, level: 'Fonds', record_code: code });
      const rank = (l) => LEVELS.indexOf(l);
      if (parent && rank(data.level) <= rank(parent.level)) throw new Refused('Some answers need fixing.', { errors: { level: `This must sit below a ${parent.level.toLowerCase()}.` } });
      await realSheet(data.sheet_id);
      const identifier = `${parent ? parent.identifier : 'PH PLMA'}/${data.record_code}`, id = identifier.slice(8).replaceAll('/', '_').toLowerCase();
      const taken = () => new Refused('Some answers need fixing.', { errors: { record_code: `${identifier} is already used.` } });
      if (await repo.get('catalog', id)) throw taken();
      try {
        await repo.commit([
          { op: 'insert', kind: 'catalog', id, data: { objectid: id, part_of: parent?.objectid || '', collection_code: parent ? parent.collection_code : code, identifier, ...data, source_id, status: 'Draft', published: '', ...stamp() } },
          history(id, 'Described', identifier), ...also(id),
        ]);
      } catch (e) { if (e.taken) throw taken(); throw e; }
      return id;
    },
    async updateCatalog(id, input, version) {
      const before = await description(id), data = valid('catalog', { ...input, level: before.level, record_code: before.record_code }, before);
      sameVersion(before, version);
      if (data.sheet_id !== before.sheet_id) await realSheet(data.sheet_id, id);
      const what = changed('catalog', before, data);
      if (!what.length) return id;
      // The approved wording stays up until the edit is approved, except that a new restriction applies at once.
      let { published } = before;
      if (published && data.access_level !== 'Public') published = JSON.stringify({ ...JSON.parse(published), access_level: data.access_level });
      const status = before.status === 'Approved' ? 'Submitted for review' : before.status;
      await repo.commit([
        { op: 'update', kind: 'catalog', id, version: before.version, data: { ...data, status, published, ...stamp() } },
        history(id, 'Edited', 'Changed: ' + what.join(', ')),
      ]);
      return id;
    },
    async actCatalog(id, key, note = '', version) {
      const r = await description(id), a = catalogActions(r).find((x) => x.key === key);
      note = String(note).trim().slice(0, 4000);
      if (!a) throw new Refused(`That step is not open while this description is "${r.status}".`);
      if (a.note && !note) throw new Refused('Write a short note first.', { errors: { note: a.note } });
      sameVersion(r, version);
      // Negatives and prints that come from Photo indexing need their scan before anyone reviews them.
      if (key === 'submit' && r.source_id && !(await repo.photoCount(id))) throw new Refused('Add the scan first. It is missing from this record.');
      const data = { status: { submit: 'Submitted for review', approve: 'Approved', sendback: 'Sent back', withdraw: 'Draft' }[key] };
      if (key === 'approve') {
        if (r.part_of && !(await description(r.part_of)).published) throw new Refused('Approve the level above it first. Descriptions are approved from the top down.');
        data.published = JSON.stringify({ ...Object.fromEntries(fieldsOf('catalog').map((f) => [f.name, r[f.name]])), objectid: id, part_of: r.part_of, collection_code: r.collection_code, identifier: r.identifier, approved_at: now().toISOString() });
      }
      if (key === 'withdraw') {
        if ((await repo.list('catalog')).some((x) => x.part_of === id && x.published)) throw new Refused('Take off the records under it first.');
        data.published = '';
      }
      await repo.commit([{ op: 'update', kind: 'catalog', id, version: r.version, data: { ...data, ...stamp() } }, history(id, { submit: 'Submitted for review', approve: 'Approved', sendback: 'Sent back', withdraw: 'Taken off the collection pages' }[key], note)]);
    },
    // The approved wording of every description, for the collection pages.
    approved: async () => (await repo.list('catalog')).filter((r) => r.published).map((r) => JSON.parse(r.published)),
    // True when a description, and every level above it, may be on the collection pages.
    async onPages(id) {
      const up = [];
      for (let next = id; next && up.length < LEVELS.length;) { const r = await repo.get('catalog', next); if (!r?.published) return false; up.push(JSON.parse(r.published)); next = r.part_of; }
      return up.length > 0 && !hiddenBecause(up[0], new Map(up.map((r) => [r.objectid, r])));
    },

    // Photos: `parent` is an accession number, a box ID or a description. The answer says whose log to write in.
    async photoParent(parent) {
      const acc = await repo.get('accession', parent);
      if (acc) return { accession_no: acc.accession_no };
      const box = await repo.get('box', parent);
      if (box) return { accession_no: box.accession_no };
      if (await repo.get('catalog', parent)) return { objectid: parent };
      const owner = await core.photoOwner(parent);
      if (owner) return owner;
      throw new Refused('There is no record to attach this photo to.', { status: 404 });
    },
    logPhoto: (owner, action, notes) => repo.commit([owner.objectid ? history(owner.objectid, action, notes) : owner.record ? { op: 'insert', kind: 'event', id: crypto.randomUUID(), data: { parent: owner.record, at: now().toISOString(), action, notes, by: who } } : log(owner.accession_no, action, notes)]),
    // For admins: what waits for approval, and what is flagged.
    async listWaiting() { const rows = await Promise.all(WAITING_NEEDS.map((k) => repo.list(k))); return waitingFor(Object.fromEntries(WAITING_NEEDS.map((k, i) => [k, rows[i]]))); },
    async exportRows(kind) {
      if (Object.hasOwn(KINDS, kind)) return { rows: await core.listRecords(kind), cols: recordCols(kind) };
      const rows = await repo.list(kind);
      if (kind === 'catalog') return { rows, cols: ['objectid', 'part_of', 'collection_code', 'identifier', 'source_id', 'status', ...fieldsOf('catalog').map((f) => f.name), 'updated_by', 'updated_at'] };
      const cols = kind === 'log' ? ['accession_no', 'at', 'action', 'notes', 'by'] : [
        ...(kind === 'box' ? ['container_id', 'accession_no', 'collection_code', 'box_stage'] : kind === 'bulk' ? ['accession_no'] : ['accession_no', 'status', 'stage_path']),
        ...fieldsOf(kind).map((f) => f.name), 'updated_by', 'updated_at'].filter((c, i, all) => all.indexOf(c) === i);
      return { cols, rows };
    },
  };
  return Object.assign(core, makeRecords({ repo, who, now, Refused, log, valid, changed, sameVersion, inventoryOpen, insertNumbered, core: () => core }));
}

export function toCsv({ cols, rows }) {
  // A leading = + - or @ would run as a formula when the file is opened in a spreadsheet.
  const cell = (v) => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\ufeff' + [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
