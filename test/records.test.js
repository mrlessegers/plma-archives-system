import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCore } from '../public/core.js';
import { practiceRepo } from '../public/store.js';
import { weekday, seriesTree } from '../public/records.js';
import { site, ACC, BULK, BOX, step, memoryDb } from './helpers.js';

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function ready() {
  const s = site(), { call } = s, P = '/admin/api/accessions/2026.001';
  await call('POST', '/admin/api/accessions', { data: ACC }); await call('POST', P + '/actions', { key: 'clear', version: 1 });
  await call('PUT', P + '/bulk', { data: BULK }); await call('POST', P + '/boxes', { data: BOX });
  const rec = (kind, id) => call('GET', `/admin/api/records/${kind}/${id}`).then((r) => r.body.rec);
  return { ...s, rec, add: (kind, parent, data) => call('POST', '/admin/api/records/' + kind, { parent, data }),
    act: async (kind, id, key, input) => call('POST', `/admin/api/records/${kind}/${id}`, { key, input, version: (await rec(kind, id)).version }) };
}
const B = 'KMU-BOX-001', FOLDER = { theme: 'Sample', photo_count: '12', year: '198X' }, SHEET = { label_text: 'Sample label', strips: '6' };
const JOB = { title: 'Sample job', collection_code: 'KMU', stage: '2. Inventory', instructions: 'Do it', site: 'plma', focal: 'Sample' };
const VOL = { name: 'Volunteer A', email: 'a@example.org', agreement: 'Signed', standing: 'Active' };
const SESSION = { date_worked: day(0), hours: '2.5', done: 'F01', left_at: 'Shelf' };

test('box lists: numbers, removal, and the accession log', async () => {
  const { call, add, act, rec } = await ready();
  assert.equal((await add('folder', B, FOLDER)).body.id, B + '-F01');
  assert.equal((await add('folder', B, FOLDER)).body.id, B + '-F02');
  assert.equal((await add('sheet', B, SHEET)).body.id, B + '-0001');
  assert.equal((await add('av', B, { media_format: 'VHS', condition: 'Good: clean, intact, no visible defects' })).body.id, B + '-0002', 'one run of numbers');
  assert.equal((await add('folder', 'KMU-BOX-999', FOLDER)).status, 404);
  assert.ok((await add('folder', B, { ...FOLDER, year: '86' })).body.errors.year);
  assert.equal((await act('folder', B + '-F01', 'remove', { note: '' })).status, 422);
  assert.equal((await act('folder', B + '-F01', 'remove', { note: 'Twice' })).status, 200);
  assert.equal((await add('folder', B, FOLDER)).body.id, B + '-F03', 'a number is not used again');
  const f = await rec('folder', B + '-F02');
  assert.equal((await call('PUT', `/admin/api/records/folder/${f.id}`, { data: { ...FOLDER, theme: 'New' }, version: f.version })).status, 200);
  assert.equal((await call('PUT', `/admin/api/records/folder/${f.id}`, { data: FOLDER, version: f.version })).status, 409);
  const log = (await call('GET', '/admin/api/accessions/2026.001')).body.log.map((l) => l.action);
  assert.ok(log.includes('Folder listed') && log.includes('Removed from a list'));
  assert.match((await call('GET', '/admin/api/export/folder.csv')).body, /KMU-BOX-001-F02/);
  assert.equal((await call('GET', '/admin/api/records/nope')).status, 404); assert.equal((await call('GET', '/admin/api/records/constructor')).status, 404);
  assert.equal((await call('POST', `/admin/api/photos?parent=${B}-F02&name=a.jpg`, '/9j/AAAA')).status, 201);
  // Quarantine closes the lists but not the treatment.
  const a = (await call('GET', '/admin/api/accessions/2026.001')).body.acc;
  await call('POST', '/admin/api/accessions/2026.001/actions', { key: 'quarantine', note: 'Mold', version: a.version });
  assert.equal((await add('folder', B, FOLDER)).status, 422);
  const T = { covers: B, condition: 'Poor', treatment: 'Isolated', more_needed: 'Yes, more treatment is needed', done_by: 'Sample', date_done: day(0) };
  assert.equal((await add('treat', B, T)).body.id, B + '-P01');
  assert.ok((await add('treat', B, { ...T, covers: 'KMU-BOX-002' })).body.errors.covers);
});
test('digitization: files need real checksums before a quality check', async () => {
  const { add } = await ready(), D = { covers: B, priority: '3. Prints and documents', target: 'Still image: FADGI 3-star, TIFF' };
  assert.equal((await add('digi', B, D)).body.id, B + '-D01');
  assert.ok((await add('digi', B, { ...D, quality: 'Passed' })).body.errors.files);
  assert.ok((await add('digi', B, { ...D, files: 'a.tif nothash', digitized_by: 'x', kept_at: 'x', date_digitized: day(0) })).body.errors.files);
  assert.equal((await add('digi', B, { ...D, files: `a b.tif ${'a'.repeat(64)}`, digitized_by: 'x', kept_at: 'x', date_digitized: day(0), quality: 'Passed' })).status, 201);
});
test('arrangement: nothing is assigned before an admin approves the plan', async () => {
  const { call, add } = await ready(), U = '/admin/api/plans/KMU';
  const plan = async () => (await call('GET', U)).body.plan, act = async (key, note) => call('POST', U + '/actions', { key, note, version: (await plan()).version });
  const save = async (data) => call('PUT', U, { data, version: (await plan())?.version });
  const series = JSON.stringify([{ id: 'a', title: 'Minutes' }, { id: 'b', title: 'Events' }, { id: 'c', parent: 'b', title: 'Strikes' }]);
  assert.equal((await save({ level: '2', order_note: 'As received', series })).status, 200);
  assert.equal((await act('submit')).status, 422, 'the box is not surveyed');
  assert.equal((await call('PUT', '/admin/api/surveys/' + B, { data: { outline: 'Letters', decision: 'Keep as it is' } })).status, 200);
  assert.equal((await save({ assign: '{}' })).status, 422);
  assert.equal((await act('submit')).status, 200);
  assert.equal((await save({ level: '3' })).status, 422, 'locked while it waits');
  assert.equal((await call('POST', U + '/series', {})).status, 422);
  assert.equal((await act('approve')).status, 200);
  assert.equal((await save({ assign: JSON.stringify({ [B]: 'zzz' }) })).status, 422);
  assert.equal((await save({ assign: JSON.stringify({ [B]: 'c' }) })).status, 200);
  assert.deepEqual(seriesTree(await plan()).map((n) => n.ref), ['Series I.', 'Series II.', 'Series II.A.']);
  assert.equal((await call('POST', U + '/series', {})).status, 422, 'the collection is not described yet');
  await call('POST', '/admin/api/catalog', { parent: 'KMU', data: { level: 'Fonds', record_code: 'KMU', title: 'KMU', access_level: 'Staff only' } });
  assert.equal((await call('POST', U + '/series', {})).body.made, 3);
  assert.equal((await call('POST', U + '/series', {})).body.made, 0, 'not made twice');
  assert.equal((await call('GET', '/admin/api/catalog/kmu_s2_a')).body.rec.current_location, B);
  assert.equal((await act('reopen', 'New series')).status, 200);
  assert.equal((await save({ series: '[{"id":"x","parent":"gone","title":"T"}]' })).status, 422);
  assert.equal((await call('GET', '/admin/api/plans/NOPE')).status, 404);
  void add;
});
test('photo indexing: the inventory entry, the scan and the review are tied together', async () => {
  const { call, add, rec } = await ready();
  await add('sheet', B, SHEET); await add('folder', B, FOLDER);
  await call('POST', '/admin/api/catalog', { parent: 'KMU', data: { level: 'Fonds', record_code: 'KMU', title: 'KMU', access_level: 'Staff only' } });
  const I = { record_code: 'NG0001', title: 'Sample sheet', access_level: 'Staff only', people: 'Sample Name' }, idx = (id, data, under = 'kmu') => call('POST', '/admin/api/index/' + id, { under, data });
  assert.equal((await idx(B + '-0001', I, 'bb')).status, 422);
  assert.ok((await idx(B + '-0001', { ...I, title: '' })).body.errors.title);
  assert.equal((await idx(B + '-0001', I)).body.id, 'kmu_ng0001');
  assert.equal((await idx(B + '-0001', { ...I, record_code: 'NG2' })).status, 422, 'already described');
  assert.equal((await rec('sheet', B + '-0001')).objectid, 'kmu_ng0001');
  assert.equal((await step(call, 'kmu_ng0001', 'submit')).status, 422, 'no scan yet');
  await call('POST', '/admin/api/photos?parent=kmu_ng0001&name=a.jpg', '/9j/AAAA');
  assert.equal((await step(call, 'kmu_ng0001', 'submit')).status, 200);
  assert.equal((await idx(B + '-F01', { ...I, record_code: '00001', sheet_id: 'kmu_ng0001', frame_no: '7' })).body.id, 'kmu_00001');
  assert.equal((await call('POST', `/admin/api/records/sheet/${B}-0001`, { key: 'remove', input: { note: 'x' }, version: 2 })).status, 422);
});
test('jobs: claim, report, hand over, finish, review', async () => {
  const { call, add, act, rec } = await ready();
  assert.equal((await add('volunteer', '', VOL)).body.id, 'V-001');
  assert.ok((await add('volunteer', '', { ...VOL, email: 'A@example.org' })).body.errors.email);
  await add('volunteer', '', { ...VOL, email: 'b@example.org', name: 'Volunteer B', agreement: 'Pending' });
  const d = day(3), wd = weekday(d), J = { ...JOB, days: wd, slots: '9:00 to 12:00' };
  assert.equal((await add('job', '', J)).body.id, 'JO-001');
  assert.equal((await add('job', '', { ...JOB, after: 'JO-001' })).body.id, 'JO-002');
  assert.ok((await add('job', '', { ...JOB, site: 'nowhere' })).body.errors.site); assert.ok((await add('job', '', { ...JOB, give_to: 'V-002' })).body.errors.give_to);
  const claim = (id, x) => act('job', id, 'claim', { volunteer: 'V-001', date: d, slot: '9:00 to 12:00', ...x });
  assert.equal((await claim('JO-001', { volunteer: 'V-002' })).status, 422, 'no agreement');
  assert.equal((await claim('JO-001', { date: day(4) })).status, 422, 'wrong weekday');
  assert.equal((await claim('JO-002')).status, 422, 'waits for the first job');
  assert.equal((await claim('JO-001')).status, 200); assert.equal((await claim('JO-001')).status, 422, 'taken');
  assert.ok((await act('job', 'JO-001', 'progress', { ...SESSION, pct: '40', next_date: day(4), next_slot: '9:00 to 12:00' })).body.errors.next_date);
  assert.equal((await act('job', 'JO-001', 'progress', { ...SESSION, pct: '40', next_date: d, next_slot: '9:00 to 12:00' })).body.id, 'JO-001-R01');
  assert.ok((await act('job', 'JO-001', 'handover', { ...SESSION, pct: '60' })).body.errors.instructions);
  assert.equal((await act('job', 'JO-001', 'handover', { ...SESSION, pct: '60', start_from: 'F02', remaining: 'F02 to F05', instructions: 'Keep the order' })).status, 200);
  let j = await rec('job', 'JO-001');
  assert.deepEqual([j.status, j.holder, j.title, j.pct], ['Open', '', 'Sample job (continued)', '60']); assert.match(j.hand_note, /Keep the order/);
  await claim('JO-001');
  assert.ok((await act('job', 'JO-001', 'final', { ...SESSION, closing: 'The focal person knows I am done' })).body.errors.closing);
  assert.equal((await act('job', 'JO-001', 'final', { ...SESSION, closing: 'All boxes and items are back where they belong; All rows are entered in this system; The focal person knows I am done' })).status, 200);
  assert.equal((await act('job', 'JO-001', 'approve')).status, 200);
  assert.equal((await rec('job', 'JO-001')).status, 'Done'); assert.equal((await claim('JO-002')).status, 200, 'now it is open');
  j = await rec('job', 'JO-001');
  assert.equal((await call('PUT', '/admin/api/records/job/JO-001', { data: { ...J, after: 'JO-002' }, version: j.version })).status, 422, 'closed');
  assert.equal((await act('job', 'JO-002', 'attach', { item: B })).status, 200); assert.equal((await rec('job', 'JO-002')).items, B);
  assert.equal((await call('GET', '/admin/api/records/report')).body.length, 3);
});
test('guides, locations, researchers, requests', async () => {
  const { call, add, act } = await ready(), G = '/admin/api/records/guide';
  assert.equal((await call('GET', G)).body.length, 10);
  assert.equal((await call('PUT', G + '/g1', { data: { title: 'New', stage: 'All', steps: 'One\nTwo' }, version: 0 })).status, 200);
  const all = (await call('GET', G)).body; assert.equal(all.length, 10); assert.equal(all.find((g) => g.id === 'g1').title, 'New');
  assert.equal((await add('guide', '', { title: 'T', stage: 'S', steps: 'x' })).body.id, 'g11');
  assert.equal((await call('POST', '/admin/api/photos?parent=g1-step-1&name=a.jpg', '/9j/AAAA')).status, 201); assert.equal((await call('POST', '/admin/api/photos?parent=g99-step-1&name=a.jpg', '/9j/AAAA')).status, 404);
  assert.equal((await add('site', '', { name: 'N', address: 'A' })).body.id, 'site1');
  const R = { name: 'R', email: 'r@example.org', purpose: 'P', agreement: 'Not yet signed' };
  assert.equal((await add('researcher', '', R)).body.id, 'R-001'); assert.equal((await act('researcher', 'R-001', 'approve')).status, 422);
  assert.equal((await add('request', '', { researcher: 'R', date_asked: '2026-12-01', channel: 'Email', purpose: 'P', handled_by: 'S' })).body.id, 'REF-2026-001');
  assert.equal((await act('request', 'REF-2026-001', 'close')).status, 200);
  assert.equal((await call('PUT', '/admin/api/records/home/home', { data: { intro: 'Hello' } })).status, 200); assert.equal((await call('GET', '/admin/api/records/home')).body[0].intro, 'Hello');
});
test('the practice copy follows the same rules', async () => {
  const core = makeCore(practiceRepo(memoryDb()), 'Practice user');
  await core.createRecord('volunteer', '', VOL);
  const id = await core.createRecord('job', '', JOB), get = async () => (await core.getRecord('job', id)).rec;
  await core.actRecord('job', id, 'claim', { volunteer: 'V-001', date: day(1), slot: '9:00 to 12:00' }, (await get()).version);
  await core.actRecord('job', id, 'progress', { ...SESSION, pct: '20', next_date: day(2), next_slot: '9:00 to 12:00' }, (await get()).version);
  assert.equal((await get()).pct, '20'); assert.equal((await core.getRecord('job', id)).log.length, 3);
  assert.equal((await core.listRecords('report'))[0].parent, id);
});

test('one box takes folders of photographs, folders of documents and single items', async () => {
  const { call, add, rec } = await ready(), papers = { holds: 'Documents', folder_title: 'Sample minutes', doc_type: 'Minutes', doc_count: '12', time_value: 'Temporary', retention_period: '5 years', monitoring: 'In progress' };
  assert.equal((await add('folder', B, FOLDER)).body.id, B + '-F01');
  assert.equal((await add('folder', B, papers)).body.id, B + '-F02');
  assert.equal((await add('object', B, { object_type: 'Document', description: 'Sample letter', condition: 'Good' })).body.id, B + '-0001');
  const f = await rec('folder', B + '-F02');
  assert.ok(f.encoded_by && f.encode_date);
  assert.equal((await call('PUT', `/admin/api/records/folder/${f.id}`, { data: { ...papers, doc_count: '13' }, version: f.version })).status, 200);
  assert.deepEqual([(await rec('folder', f.id)).doc_count, (await rec('folder', f.id)).encoded_by], ['13', f.encoded_by]);
  const no = (await add('folder', B, { holds: 'Documents' })).body.errors; assert.ok(no.folder_title && no.time_value && no.retention_period && !no.theme);
  assert.ok((await add('folder', B, { ...papers, retention_period: '' })).body.errors.retention_period);
  assert.equal((await rec('folder', (await add('folder', B, { ...papers, time_value: 'Permanent', retention_period: '' })).body.id)).retention_period, 'Permanent');
  assert.ok((await add('folder', B, { ...papers, holds: 'Photographs and documents' })).body.errors.theme);
});

test('a single photograph: its folder is in the same box, and it is indexed once', async () => {
  const { call, add, rec } = await ready(); await add('folder', B, FOLDER);
  assert.ok((await add('print', B, { description: 'Sample', folder_id: 'KMU-BOX-999-F01' })).body.errors.folder_id);
  const id = (await add('print', B, { description: 'Sample', folder_id: B + '-F01' })).body.id; assert.equal(id, B + '-0001');
  await call('POST', '/admin/api/catalog', { parent: 'KMU', data: { level: 'Fonds', record_code: 'KMU', title: 'KMU', access_level: 'Staff only' } });
  const index = () => call('POST', '/admin/api/index/' + id, { under: 'kmu', data: { record_code: '00001', title: 'Sample', access_level: 'Staff only' } });
  const done = await index(); assert.equal(done.status, 201, JSON.stringify(done.body));
  assert.equal((await rec('print', id)).objectid, done.body.id);
  const c = (await call('GET', '/admin/api/catalog/' + done.body.id)).body.rec; assert.deepEqual([c.level, c.record_type, c.source_id], ['Item', 'Photographic print', id]);
  assert.equal((await index()).status, 422, 'only once');
});
