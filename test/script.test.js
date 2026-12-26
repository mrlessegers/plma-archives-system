// The script of the Google Sheet, tried with stand-ins for Google. Run `node tools/build-form.mjs` first; `npm test` does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeCore } from '../public/core.js';
import { collectionFiles } from '../public/collections.js';
import { fakeGoogle } from './fake-google.js';
import { ACC, BULK, BOX } from './helpers.js';

const CLIENT = '1-a.apps.googleusercontent.com', KEY = { accession: 'accession_no', bulk: 'accession_no', box: 'container_id', catalog: 'objectid' };
const samples = JSON.parse(fs.readFileSync(new URL('sheet-samples.json', import.meta.url))).db;
const token = (g, id, email, more) => { g.tokens[id] = { aud: CLIENT, iss: 'https://accounts.google.com', email, email_verified: 'true', exp: String(Math.floor(g.clock() / 1000) + 3600), ...more }; return id; };
// The made-up descriptions of the practice copy, most of them approved.
const PRACTICE = { catalog: ['catalog', 'objectid'], catalog_log: ['history', 'id'] };
for (const { path, data } of JSON.parse(fs.readFileSync(new URL('../practice/sample-descriptions.json', import.meta.url)))) {
  const [folder, id] = path.split('/'), [kind, key] = PRACTICE[folder] || [], row = { ...data, [key]: data[key] || id };
  if (kind) samples[kind] = [...samples[kind].filter((r) => r[key] !== row[key]), row];
}
// One admin in the Sheet and one staff member, both signed in on the website too.
function ready() {
  const g = fakeGoogle();
  g.answers.push('Test Admin', CLIENT); g.run('setupSignIn()');
  assert.equal(g.form(['saveStaff', { name: 'Test Staff', email: 'Staff@Example.org', role: 'staff' }])[0].ok, true);
  const login = (id, email) => { const s = g.post({ fn: 'signIn', idToken: token(g, id, email) }).session; const web = (...calls) => { const a = g.post({ session: s, calls }); return a.results || a; }; return Object.assign((...c) => { const r = web(c)[0]; return r; }, { s, web }); };
  return { g, admin: login('a.a.a', 'owner@example.org'), staff: login('b.b.b', 'staff@example.org') };
}
const ok = (r) => { assert.equal(r?.ok, true, JSON.stringify(r)); return r.result; };
const DESC = { title: 'Sample', access_level: 'Public', date: '1986', extent: '1 box', creator: 'Sample', description: 'Sample', abstract: 'Sample', language: 'Filipino' };
const PIC = '/9j/' + Buffer.from('made-up picture').toString('base64');
function fill(g) {
  for (const [kind, rows] of Object.entries(samples)) {
    const names = g.run(`open('${kind}').names`), t = g.tabs.get(g.run(`TABS['${kind}'][0]`));
    rows.forEach((r) => t.grid.push(names.map((n) => String(r[n] ?? ''))));
  }
  g.run('opened = null');
}

test('sign-in: only people on the list, with a good note from Google', () => {
  const { g, admin } = ready(), no = (id, email, more) => g.post({ fn: 'signIn', idToken: token(g, id, email, more) });
  const me = g.post({ fn: 'signIn', idToken: 'a.a.a' });
  assert.deepEqual([me.name, me.role], ['Test Admin', 'admin']); assert.match(me.session, /^[0-9a-f]{64}$/); assert.match(me.ends, /^\d{4}-.*Z$/);
  assert.ok(![...g.props].flat().join().includes(me.session), 'the session itself is not kept');
  assert.match(no('c.c.c', 'other@example.org').message, /other@example.org is not on the staff list/);
  for (const more of [{ aud: 'other' }, { iss: 'evil' }, { email_verified: 'false' }, { exp: '1' }]) assert.equal(no('d.d.d', 'owner@example.org', more).error, 'signin');
  for (const idToken of ['x.y.z', '', null, {}, 'a.a.a&x=1', '__proto__']) assert.equal(g.post({ fn: 'signIn', idToken }).ok, false);
  for (const email of ['__proto__', 'constructor', '']) assert.equal(no('e.e.e', email).error, 'signin');
  for (const session of [undefined, null, '', {}, '0'.repeat(64), 'staff', 'google_client_id']) assert.equal(g.post({ session, calls: [['me']] }).error, 'signin');
  assert.equal(g.post({ calls: [['listStaff']] }).error, 'signin'); assert.equal(g.raw('nope').error, 'invalid'); assert.equal(g.post({ key: 'plma_' + '0'.repeat(64), action: 'hello' }).error, 'signin');
  assert.equal(ok(admin('me')).name, 'Test Admin');
  g.post({ fn: 'signOut', session: admin.s }); assert.equal(admin.web(['me']).error, 'signin');
});
test('sessions end after seven days, and old ones are forgotten', () => {
  const { g, admin } = ready();
  g.clock = () => Date.now() + 8 * 864e5; assert.equal(admin.web(['me']).error, 'signin');
  g.post({ fn: 'signIn', idToken: token(g, 'a.a.a', 'owner@example.org') }); assert.equal([...g.props.keys()].filter((k) => k.startsWith('sess_')).length, 1);
});
test('staff accounts: admins only, never without an admin, and changes count at once', () => {
  const { g, admin, staff } = ready();
  for (const c of [['listStaff'], ['saveStaff', { name: 'x', email: 'x@x.org', role: 'admin' }], ['removeStaff', 'owner@example.org']]) assert.equal(staff(...c).error, 'role');
  assert.equal(admin('removeStaff', 'owner@example.org').ok, false); assert.equal(admin('saveStaff', { name: 'Test Admin', email: 'owner@example.org', role: 'staff' }).ok, false);
  for (const p of [null, {}, { name: 'A', email: 'nope', role: 'staff' }, { name: '<b>', email: 'a@a.org', role: 'staff' }, { name: 'A', email: 'a@a.org', role: 'boss' }, { name: 'test staff', email: 'a@a.org', role: 'staff' }]) assert.equal(admin('saveStaff', p).ok, false);
  ok(admin('saveStaff', { name: 'Test Staff', email: 'staff@example.org', role: 'admin' })); assert.equal(ok(staff('listStaff')).length, 2);
  ok(admin('removeStaff', 'staff@example.org')); assert.equal(staff.web(['me']).error, 'signin');
  g.user = 'visitor@example.org'; assert.equal(g.form(['me']).error, 'signin'); g.run('setupSignIn()'); assert.match(g.alerts.at(-1), /Only an admin/);
});
test('what staff may and may not do', () => {
  const { staff, admin } = ready(), no = ok(staff('createAccession', ACC));
  assert.equal(staff('act', no, 'decline', 'x', 1).error, 'role'); ok(staff('act', no, 'clear', '', 1)); ok(staff('saveBulk', no, BULK, null));
  const box = ok(staff('createBox', no, BOX));
  ok(admin('addHeadings', { kind: 'theme', items: [{ heading: 'Sample' }] }));
  ok(staff('createRecord', 'folder', box, { theme: 'Sample', photo_count: '12', year: '198X' }));
  const id = ok(staff('createCatalog', 'KMU', DESC));
  ok(staff('actCatalog', id, 'submit', null, 1)); assert.equal(staff('actCatalog', id, 'approve', '', 2).error, 'role'); ok(admin('actCatalog', id, 'approve', '', 2));
  for (const c of [['createRecord', 'volunteer', '', {}], ['updateRecord', 'home', 'home', {}], ['actRecord', 'job', 'JO-001', 'cancel', { note: 'x' }, 1], ['actRecord', 'job', 'JO-001', ['claim'], {}, 1], ['listRecords', 'researcher'], ['getRecord', 'request', 'x'], ['exportRows', 'researcher'], ['actPlan', 'KMU', 'approve', '', 1]]) assert.equal(staff(...c).error, 'role', c.join());
  assert.equal(staff('createRecord', ['volunteer'], '', {}).ok, false);
  ok(admin('createRecord', 'volunteer', '', { name: 'Volunteer A', email: 'a@example.org', agreement: 'Signed', standing: 'Active' }));
  for (const r of [ok(staff('listRecords', 'volunteer'))[0], ok(staff('getRecord', 'volunteer', 'V-001')).rec, ok(staff('exportRows', 'volunteer')).rows[0]]) { assert.equal(r.name, 'Volunteer A'); assert.equal(r.email, ''); }
  assert.equal(ok(admin('listRecords', 'volunteer'))[0].email, 'a@example.org');
});
test('the script and the site give the same answers for every made-up record', async () => {
  const { g, admin } = ready(); fill(g);
  const by = { history: 'objectid' }, list = async (kind, of) => structuredClone(samples[kind] || []).filter((r) => !of || r[by[kind] || (KEY[kind] || kind === 'log' ? 'accession_no' : 'parent')] === of);
  const core = makeCore({ list, get: async (k, id) => (await list(k)).find((r) => r[KEY[k] || 'id'] === id) || null, boxNumbers: async (c) => (await list('box')).filter((b) => b.collection_code === c).map((b) => Number(b.box_no)) }, 'x');
  const calls = [['listAccessions'], ['listBoxes'], ['listCatalog'], ...['folder', 'sheet', 'av', 'object', 'job', 'report', 'volunteer', 'guide', 'site', 'treat', 'digi', 'plan', 'survey', 'researcher', 'request', 'home'].map((k) => ['listRecords', k]), ...samples.accession.map((a) => ['getAccession', a.accession_no]), ['getPlan', 'KMU'], ['getCatalog', samples.catalog[0].objectid]];
  const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x === '' || x === null || x === undefined ? undefined : typeof x === 'number' ? String(x) : x)));
  const got = admin.web(...calls);
  for (const [i, [name, ...args]] of calls.entries()) assert.deepEqual(plain(ok(got[i])), plain(await core[name](...args)), name + args);
  const before = g.reads; admin.web(['listBoxes'], ['listBoxes'], ['listAccessions']); assert.equal(g.reads - before, 4, 'each tab is opened once, and the list of collections');
});
test('saving: names, versions, mistakes, and two people at once', () => {
  const { g, admin, staff } = ready(), no = ok(admin('createAccession', { ...ACC, source_name: '+63 912', updated_by: 'Someone Else' })), row = () => ok(admin('getAccession', no)).acc;
  assert.equal(row().source_name, '+63 912'); assert.equal(row().updated_by, 'Test Admin'); assert.equal(row().created_by, 'Test Admin');
  assert.ok(admin('createAccession', {}).errors.collection_code); assert.equal(admin('getAccession', '1999.001').error, 'refused');
  ok(staff('updateAccession', no, { ...ACC, source_name: 'New', extent_received: '9 boxes' }, 1)); assert.equal(row().source_name, '+63 912'); assert.match(admin('updateAccession', no, { ...ACC, source_name: 'Old' }, 1).message, /Someone else saved/);
  assert.equal(row().version, 2); assert.equal(row().updated_by, 'Test Staff');
  ok(admin('act', no, 'note', 'Hello', null)); assert.equal(ok(admin('getAccession', no)).log.at(-1).notes, 'Hello');
  assert.match(admin('act', no, 'note', null, null).message, /short note/);
  for (const c of [['constructor'], ['toString'], ['__proto__'], ['approved'], ['logPhoto', {}, 'x'], ['photoOwner', 'g1'], ['getAccession'], ['getAccession', {}], ['listRecords', 'constructor'], ['exportRows', 'photo'], []]) assert.equal(admin(...c).ok, false, c.join());
  assert.equal(admin.web().error, 'invalid'); assert.equal(g.post({ session: admin.s, calls: Array(41).fill(['me']) }).error, 'invalid');
  g.lockFree = false; assert.equal(admin('createAccession', ACC).error, 'busy'); assert.equal(admin.web(['listBoxes']).error, 'busy'); g.lockFree = true;
  g.failWrite = true; const bad = admin('createAccession', ACC); assert.equal(bad.error, 'failed'); assert.ok(!JSON.stringify(bad).includes('secret'));
});
test('photos: kept in the owner\'s folder, and logged', () => {
  const { g, admin, staff } = ready(), no = ok(admin('createAccession', ACC));
  assert.equal(staff('addPhoto', no, 'a.jpg', 'PHN2Zz4=').ok, false); assert.equal(staff('addPhoto', 'nothing', 'a.jpg', PIC).error, 'refused'); assert.equal(g.files.size, 0);
  const p = ok(staff('addPhoto', no, 'a.jpg', PIC)); assert.equal(ok(admin('photoData', p.id)), PIC);
  assert.deepEqual(ok(admin('photos', no)), [{ id: p.id, name: 'a.jpg', parent: no }]);
  g.user = 'staff@example.org'; assert.match(g.form(['photoData', p.id])[0].message, /website/); assert.match(g.form(['addPhoto', no, 'b', PIC])[0].message, /website/); g.user = 'owner@example.org';
  ok(admin('removePhoto', p.id)); assert.equal(admin('photoData', p.id).ok, false); assert.ok([...g.files.values()].at(-1).trashed);
  assert.deepEqual(ok(admin('getAccession', no)).log.map((l) => l.action), ['Received', 'Photo added', 'Photo removed']);
});
test('the public feed: approved Public records only, and never an empty answer by mistake', () => {
  const { g } = ready(), cat = g.tabs.get('Descriptions'), col = (n) => cat.grid[1].indexOf(n);
  assert.equal(g.ask({ what: 'config' }).clientId, CLIENT); assert.equal(g.ask({ what: 'config' }).version, '22'); assert.equal(g.ask({ what: 'nope' }).ok, false);
  assert.equal(g.ask({ what: 'public' }).error, 'empty');
  fill(g);
  const all = samples.catalog.filter((r) => r.published).map((r) => JSON.parse(r.published)), feed = g.ask({ what: 'public' });
  assert.ok(feed.approved.length > 3 && feed.approved.length < samples.catalog.length);
  assert.deepEqual(collectionFiles(feed.approved), collectionFiles(all));
  for (const r of feed.approved) { assert.equal(r.access_level, 'Public'); assert.equal(Object.keys(r).length, 32); assert.ok(Object.values(r).every((v) => typeof v === 'string')); }
  for (const secret of ['restriction', 'current_location', 'updated_by', 'wanted', 'status']) assert.ok(!JSON.stringify(feed).includes(`"${secret}`), secret);
  // A picture is sent only while its record is shown.
  const shown = feed.approved.at(-1).objectid, hidden = samples.catalog.find((r) => !feed.approved.some((a) => a.objectid === r.objectid)).objectid;
  const pic = ok(g.form(['addPhoto', shown, 'a.jpg', PIC])[0]).id, other = ok(g.form(['addPhoto', hidden, 'b.jpg', PIC])[0]).id;
  assert.deepEqual(g.ask({ what: 'public' }).pictures[shown] !== undefined, true); assert.ok(!(hidden in g.ask({ what: 'public' }).pictures));
  assert.equal(g.ask({ what: 'picture', id: pic }).data, PIC); assert.equal(g.ask({ what: 'picture', id: other }).ok, false); assert.equal(g.ask({ what: 'picture' }).ok, false);
  // A limit typed into the tab hides the record at once.
  const line = cat.grid.find((r) => r[col('objectid')] === shown); line[col('access_level')] = 'Staff only';
  assert.ok(!g.ask({ what: 'public' }).approved.some((r) => r.objectid === shown)); assert.equal(g.ask({ what: 'picture', id: pic }).ok, false);
  line[col('published')] = '{broken'; assert.equal(g.ask({ what: 'public' }).error, 'unreadable');
  line[col('published')] = cat.grid.slice(2).find((r) => r !== line && r[col('published')])[col('published')]; assert.equal(g.ask({ what: 'public' }).error, 'unreadable', 'the wording of another record');
  cat.grid.slice(2).forEach((r) => { r[col('published')] = ''; }); assert.deepEqual(g.ask({ what: 'public' }), { ok: true, approved: [], headings: [], pictures: {} });
});
test('typing in the tabs: history, a new version, and back to review', () => {
  const { g, admin } = ready(); fill(g); g.run('openArchive()');
  const cat = g.tabs.get('Descriptions'), c = (n) => cat.grid[1].indexOf(n), i = cat.grid.findIndex((r) => r[c('status')] === 'Approved'), id = cat.grid[i][c('objectid')], v = Number(cat.grid[i][c('version')]) || 1;
  g.edit('Descriptions', i + 1, c('title') + 1, [['New title']]);
  const { rec, log } = ok(admin('getCatalog', id)); assert.deepEqual([rec.title, rec.status, rec.version, rec.updated_by], ['New title', 'Submitted for review', v + 1, 'Test Admin']); assert.equal(log.at(-1).action, 'Edited in the Sheet'); assert.equal(log.at(-1).notes, 'Changed: title');
  const box = g.tabs.get('Boxes'), n = g.tabs.get('Accession log').grid.length; g.edit('Boxes', 3, box.grid[1].indexOf('shelf_location') + 1, [['A1'], ['A2']]);
  assert.equal(g.tabs.get('Accession log').grid.length, n + 2);
  g.edit('Boxes', 30, box.grid[1].indexOf('shelf_location') + 1, [['A9']]); assert.match(g.toasts.at(-1), /no ID/);
  g.edit('Boxes', 3, 1, [[box.grid[2][0]]]); assert.match(g.toasts.at(-1), /filled in by the forms/);
  g.edit('Photos', 3, 1, [['x']]); assert.match(g.toasts.at(-1), /filled in by the forms/); g.edit('Read me', 1, 1, [['x']]);
});
test('the people that a "... by" question offers: names only, each once', () => {
  const { admin, staff } = ready(), add = (name, standing) => ok(admin('createRecord', 'volunteer', '', { name, email: { 'Test Staff': 'staff', 'Vol A': 'a', 'Vol B': 'b' }[name] + '@example.org', agreement: 'Signed', standing }));
  add('Vol B', 'Active'); add('Vol A', 'Left'); add('Test Staff', 'Active');
  assert.deepEqual(ok(staff('listPeople')), [{ name: 'Test Admin', group: 'Staff' }, { name: 'Test Staff', group: 'Staff' }, { name: 'Vol B', group: 'Volunteers' }, { name: 'Vol A', group: 'No longer active' }]);
});
test('an intake can start a new collection, which then works like the others', () => {
  const { g, admin, staff } = ready(), start = (name, code, more) => staff('createAccession', { ...ACC, ...more, new_collection: { name, code } });
  assert.deepEqual(Object.keys(start('', 'K1', { method: '' }).errors).sort(), ['method', 'new_code', 'new_name']); for (const [n, c, k] of [['KMU collection', 'XY', 'new_name'], ['Sample', 'KMU', 'new_code'], ['Sample', 'BROWSE', 'new_code'], ['A <b>', 'AB', 'new_name'], ['A; B', 'AB', 'new_name']]) assert.deepEqual(Object.keys(start(n, c).errors), [k], n + c);
  assert.equal(ok(admin('listRecords', 'collection')).length, 0, 'nothing is saved while something is wrong'); assert.equal(ok(admin('listAccessions')).length, 0);
  const no = ok(start('  Sample   Union Collection ', 'suc')), acc = ok(staff('getAccession', no)).acc; assert.equal(acc.collection_code, 'SUC'); assert.deepEqual(ok(staff('listRecords', 'collection')).map((c) => [c.id, c.name]), [['SUC', 'Sample Union Collection']]);
  assert.deepEqual(Object.keys(start('Sample Union Collection', 'SUC').errors).sort(), ['new_code', 'new_name']); ok(staff('createAccession', { ...ACC, collection_code: 'SUC' })); assert.ok(staff('createAccession', { ...ACC, collection_code: 'NOPE' }).errors.collection_code);
  ok(staff('act', no, 'clear', '', acc.version)); assert.equal(ok(staff('createBox', no, BOX)), 'SUC-BOX-001'); ok(staff('createRecord', 'folder', 'SUC-BOX-001', { holds: 'Photographs', theme: '', event_detail: 'x', photo_count: '3', wanted: 'theme: Sample' }));
  assert.equal(ok(staff('getPlan', 'SUC')).id ?? 'SUC', 'SUC'); assert.equal(staff('getPlan', 'NOPE').ok, false);
  const site = ok(admin('createRecord', 'site', '', { name: 'S', address: 'S', kept_here: 'KMU Collection; Sample Union Collection' })), put = (who, name) => who('updateRecord', 'collection', 'SUC', { name }, ok(admin('listRecords', 'collection'))[0].version);
  assert.equal(put(staff, 'Other').ok, false); assert.ok(put(admin, 'KMU Collection').errors.name); ok(put(admin, 'New Name')); assert.equal(ok(admin('getRecord', 'site', site)).rec.kept_here, 'KMU Collection; New Name'); assert.equal(admin('createRecord', 'collection', '', { name: 'X' }).ok, false);
  const id = ok(staff('createCatalog', 'SUC', { ...DESC, title: 'Sample fonds' })); assert.equal(id, 'suc'); assert.ok(!g.get({ what: 'public' }).includes('New Name'), 'nothing about it is public before its description is');
  ok(admin('actCatalog', id, 'submit', '', 1)); ok(admin('actCatalog', id, 'approve', '', 2)); const out = collectionFiles(g.ask({ what: 'public' }).approved); assert.deepEqual(out.collections.filter((c) => c.described).map((c) => [c.slug, c.name]), [['suc', 'Sample fonds']]);
  const again = ok(staff('createAccession', ACC)); ok(staff('updateAccession', again, { ...ACC, new_collection: { name: 'Third Sample', code: 'TS' } }, 1)); assert.equal(ok(staff('getAccession', again)).acc.collection_code, 'TS');
});
test('volunteers change their own contact details, skills and days, and nothing else about themselves', () => {
  const { g, admin, staff } = ready(), person = { name: 'Vol One', email: 'vol@example.org', agreement: 'Signed', standing: 'Active', sign_in: 'Yes', notes: 'Kept' }, id = ok(admin('createRecord', 'volunteer', '', person));
  g.run("set('google_client_id', '" + CLIENT + "')");
  const { session } = g.post({ fn: 'signIn', idToken: token(g, 'd.d.d', 'vol@example.org') }), vol = (...call) => g.post({ session, calls: [call] }).results[0], now = () => ok(admin('getRecord', 'volunteer', id)).rec;
  ok(vol('saveProfile', { phone: '0900 000 0000', other_contact: 'Sample', skills: 'Inventory; Description', days: 'Mon; Sat' }, now().version));
  const after = now(); assert.deepEqual([after.phone, after.skills, after.days, after.name, after.email, after.agreement, after.standing, after.sign_in, after.notes], ['0900 000 0000', 'Inventory; Description', 'Mon; Sat', 'Vol One', 'vol@example.org', 'Signed', 'Active', 'Yes', 'Kept']);
  for (const [k, v] of Object.entries({ standing: 'Active', agreement: 'Signed', sign_in: 'Yes', email: 'x@example.org', name: 'X', notes: 'x', role: 'admin', id: 'V-009' })) assert.equal(vol('saveProfile', { phone: '1', [k]: v }, now().version).ok, false, k);
  assert.equal(vol('saveProfile', { days: 'Someday' }, now().version).ok, false); assert.equal(vol('saveProfile', { phone: '2' }, 1).ok, false, 'an old copy');
  assert.equal(now().phone, after.phone); assert.equal(admin('saveProfile', { phone: '3' }, 1).ok, false); assert.equal(vol('updateRecord', 'volunteer', id, person, now().version).ok, false);
  assert.equal(ok(staff('listRecords', 'volunteer'))[0].phone, '', 'staff do not see it'); const me = ok(vol('listRecords', 'volunteer'))[0]; assert.deepEqual([me.phone, me.email, me.notes], [after.phone, '', '']);
});
test('a volunteer sign-in: job orders and inventory, and nothing else', () => {
  const { g, admin } = ready(); fill(g);
  const person = { name: 'Vol One', email: 'Vol@Example.org', agreement: 'Pending', standing: 'Active', sign_in: 'Yes' }, id = ok(admin('createRecord', 'volunteer', '', person)), other = ok(admin('createRecord', 'volunteer', '', { ...person, name: 'Vol Two', email: 'two@example.org', agreement: 'Signed' }));
  const change = (more) => { const { rec } = ok(admin('getRecord', 'volunteer', id)); ok(admin('updateRecord', 'volunteer', id, { ...person, ...more }, rec.version)); };
  assert.match(g.post({ fn: 'signIn', idToken: token(g, 'c.c.c', 'vol@example.org') }).message, /cannot sign in yet/);
  change({ agreement: 'Signed' }); const { session, role, name } = g.post({ fn: 'signIn', idToken: token(g, 'd.d.d', 'vol@example.org') }); assert.deepEqual([role, name], ['volunteer', 'Vol One']);
  const vol = (...c) => { const a = g.post({ session, calls: [c] }); return a.results ? a.results[0] : a; }, no = (...c) => assert.equal(vol(...c).error, 'role', c.join(' '));
  // Every call the script knows is either on the short list or refused.
  const names = JSON.parse(g.run('JSON.stringify(Object.keys(CALLS).concat(Object.keys(OWN_CALLS)))')), may = JSON.parse(g.run('JSON.stringify(Object.keys(FOR_VOLUNTEERS))')); names.filter((n) => !may.includes(n)).forEach((n) => no(n, 'KMU', 'x', 'x'));
  for (const n of ['createCatalog', 'getPlan', 'arrange', 'exportRows', 'listStaff', 'createAccession', 'updateAccession', 'act', 'setStage', 'importRows']) assert.ok(names.includes(n) && !may.includes(n), n);
  for (const k of ['researcher', 'request', 'treat', 'plan', 'place', 'file', 'photo', 'event', 'home']) no('listRecords', k);
  const box = ok(vol('listBoxes'))[0], accs = ok(vol('listAccessions')), acc = accs.find((a) => a.accession_no === box.accession_no); assert.ok(accs.every((a) => a.source_name === '' && a.deed_of_gift === '')); const one = ok(vol('getAccession', acc.accession_no)); assert.deepEqual([one.acc.source_name, one.acc.custodial_history, one.log], ['', '', []]);
  no('photos', acc.accession_no); assert.deepEqual(ok(vol('photos', box.container_id)).filter((p) => p.parent !== box.container_id), []); no('addPhoto', acc.accession_no, 'x', PIC); no('addPhoto', 'g1-step-1', 'x', PIC); const pic = ok(vol('addPhoto', box.container_id, 'x', PIC)); ok(vol('photoData', pic.id)); const theirs = ok(admin('addPhoto', box.container_id, 'y', PIC)); no('removePhoto', theirs.id); ok(vol('removePhoto', pic.id)); const secret = ok(admin('addPhoto', acc.accession_no, 'z', PIC)); no('photoData', secret.id);
  const vols = ok(vol('listRecords', 'volunteer')); assert.ok(vols.every((v) => !v.email)); assert.deepEqual(vols.filter((v) => v.you).map((v) => v.id), [id]); no('getRecord', 'volunteer', id); no('updateRecord', 'volunteer', id, person, 1);
  assert.match(admin('createRecord', 'volunteer', '', { ...person, name: 'test staff', email: 'three@example.org' }).message, /has this name/); assert.match(admin('updateRecord', 'volunteer', id, { ...person, name: 'Vol Two' }, 1).message, /has this name/);
  assert.match(admin('saveStaff', { name: 'Vol One', email: 'four@example.org', role: 'staff' }).message, /has this name/);
  ok(admin('addHeadings', { kind: 'theme', items: [{ heading: 'Open theme' }] })); ok(admin('addHeadings', { kind: 'people', items: [{ heading: 'Hidden name' }] }));
  const hidden = ok(admin('listHeadings')).find((x) => x.heading === 'Hidden name'); ok(admin('saveHeading', hidden.id, { ...hidden, shown: 'No' }, hidden.version));
  const heads = ok(vol('listHeadings')).map((x) => x.heading); assert.ok(heads.includes('Open theme') && !heads.includes('Hidden name'));
  const papers = { holds: 'Documents', folder_title: 'Sample', doc_type: 'Letters', doc_count: '2', time_value: 'Permanent', retention_period: 'Permanent', theme: 'Open theme' }, fid = ok(admin('createRecord', 'folder', box.container_id, { ...papers, restrictions: 'Staff words' })), rec = ok(vol('getRecord', 'folder', fid)).rec;
  assert.equal(rec.restrictions, ''); assert.ok(ok(vol('listRecords', 'folder')).every((r) => !r.restrictions));
  ok(vol('updateRecord', 'folder', fid, { ...rec, doc_count: '3', restrictions: 'Overwritten' }, rec.version)); const after = ok(admin('getRecord', 'folder', fid)).rec; assert.deepEqual([after.doc_count, after.restrictions], ['3', 'Staff words']);
  // Digitization and photo indexing: their own drafts, up to review.
  const digi = ok(vol('createRecord', 'digi', box.container_id, { covers: box.container_id, priority: '3. Prints and documents', target: 'Still image: FADGI 3-star, TIFF', quality: 'Not checked yet' })); no('actRecord', 'digi', digi, 'remove', { note: 'x' }, 1);
  const all = ok(vol('listCatalog')); assert.ok(all.length > 1 && all.every((r) => !r.own && !r.description && !r.published && !r.restriction_reason && !r.current_location && (r.level !== 'Item' || !r.title)));
  const theirsC = all[0].objectid; no('getCatalog', theirsC); no('updateCatalog', theirsC, {}, 1); no('actCatalog', theirsC, 'submit', '', 1); no('photos', theirsC);
  const print = ok(vol('createRecord', 'print', box.container_id, { description: 'Sample' })), under = all.find((r) => r.level === 'Fonds' && r.collection_code === box.collection_code).objectid;
  const said = { record_code: '09001', title: 'Sample print', description: 'Sample', creator: 'Sample', date: '1986', extent: '1 photographic print', language: 'Filipino', access_level: 'Staff only', theme: 'Open theme', restriction_reason: 'Sample', abstract: 'Not theirs to set' }, mine = ok(vol('indexPhoto', print, under, said));
  const get = () => ok(vol('getCatalog', mine)).rec; assert.equal(get().own, 'Yes'); assert.equal(ok(admin('getCatalog', mine)).rec.abstract, ''); assert.match(vol('actCatalog', mine, 'submit', '', get().version).message, /scan first/); ok(vol('addPhoto', mine, 'x', PIC));
  ok(vol('updateCatalog', mine, { ...said, title: 'Better title', current_location: 'x' }, get().version)); assert.deepEqual([ok(admin('getCatalog', mine)).rec.title, ok(admin('getCatalog', mine)).rec.current_location], ['Better title', print]);
  ok(vol('actCatalog', mine, 'submit', '', get().version)); no('updateCatalog', mine, said, get().version); no('addPhoto', mine, 'x', PIC); no('actCatalog', mine, 'approve', '', get().version); no('actCatalog', mine, 'withdraw', '', get().version);
  ok(admin('actCatalog', mine, 'sendback', 'Check the date', get().version)); assert.equal(ok(vol('getCatalog', mine)).log.at(-1).notes, 'Check the date'); ok(vol('updateCatalog', mine, said, get().version));
  const job = ok(admin('createRecord', 'job', '', { title: 'Sample', collection_code: 'KMU', stage: '2. Inventory', instructions: 'Do it', site: 'plma', focal: 'S' })), when = new Date(g.clock() + 864e5).toISOString().slice(0, 10), v = () => ok(vol('getRecord', 'job', job)).rec.version;
  no('updateRecord', 'job', job, {}, 1); no('actRecord', 'job', job, 'cancel', {}, 1); no('actRecord', 'job', job, 'claim', { volunteer: other, date: when, slot: '9:00 to 12:00' }, v()); no('actRecord', 'job', job, 'final', {}, v());
  ok(vol('actRecord', 'job', job, 'claim', { volunteer: id, date: when, slot: '9:00 to 12:00' }, v())); const today = new Date(g.clock()).toISOString().slice(0, 10);
  const report = vol('actRecord', 'job', job, 'progress', { date_worked: today, hours: '2', pct: '50', done: 'x', left_at: 'x', next_date: when, next_slot: '9:00 to 12:00' }, v()); ok(report); const seen = ok(vol('listRecords', 'report')); assert.ok(seen.length && seen.every((r) => r.parent === job));
  change({ agreement: 'Signed', standing: 'Paused' }); assert.equal(vol('listBoxes').error, 'signin', 'a paused volunteer is out at once');
});
test('the menu, the first admin and the setup check', () => {
  const g = fakeGoogle(); g.props.set('key_old', '{}'); g.run('onOpen()');
  for (const f of Object.values(g.menus)) assert.equal(g.run(`Object.prototype.hasOwnProperty.call(globalThis, '${f}')`), true, f);
  assert.equal(g.form(['me']).error, 'signin'); assert.equal(g.post({ fn: 'signIn', idToken: 'a.a.a' }).error, 'setup');
  g.answers.push('Ana', ''); g.run('setupSignIn()'); assert.match(g.alerts.at(-1), /You are an admin now/); assert.equal(ok(g.form(['me'])[0]).role, 'admin'); assert.ok(!g.props.has('key_old'));
  g.answers.push('nonsense'); g.run('setupSignIn()'); assert.match(g.alerts.at(-1), /not a Client ID/); assert.equal(g.ask({ what: 'config' }).clientId, '');
  g.run('openStaff()'); const way = JSON.parse(g.alerts.at(-1).match(/open\("staff", (.*)\)<\/script>$/)[1]);
  assert.equal(ok(g.post({ session: way.session, calls: [['me']] }).results[0]).name, 'Ana'); g.clock = () => Date.now() + 13 * 36e5; assert.equal(g.post({ session: way.session, calls: [['me']] }).error, 'signin'); g.clock = () => Date.now();
  g.user = 'x</script>@y.org'; g.run('openArchive()'); assert.match(g.alerts.at(-1), /not on the staff list/); assert.equal(g.alerts.at(-1).split('</script>').length, 2); g.user = 'owner@example.org';
  g.run('checkSetup()'); assert.match(g.alerts.at(-1), /Everything works/); g.tabs.get('Boxes').grid[1][0] = 'oops'; g.run('checkSetup()'); assert.match(g.alerts.at(-1), /Boxes/);
});

test('what waits for approval, and flags: staff may flag, only admins see the lists and settle', () => {
  const { g, admin, staff } = ready(); fill(g);
  const box = ok(admin('listBoxes'))[0], waiting = () => ok(admin('listWaiting')), on = (page) => waiting().flagged.filter((r) => r.page === page);
  assert.equal(staff('listWaiting').error, 'role');
  const before = waiting();
  const fid = ok(staff('createRecord', 'flag', '', { about: box.container_id, flag: 'For Disposal', reason: 'Sample reason' }));
  assert.equal(fid, 'FL-001');
  assert.match(JSON.stringify(staff('createRecord', 'flag', '', { about: box.container_id, flag: 'For Disposal', reason: 'Again' })), /already has this flag/);
  assert.equal(staff('createRecord', 'flag', '', { about: 'NOPE', flag: 'Quarantine', reason: 'x' }).ok, false);
  assert.equal(staff('createRecord', 'flag', '', { about: box.container_id, flag: 'Quarantine', reason: '' }).ok, false);
  const row = on('disposal').find((r) => r.flag === fid); assert.deepEqual([row.id, row.kind, row.why, row.collection_code], [box.container_id, 'box', 'Sample reason', box.collection_code]);
  assert.equal(staff('actRecord', 'flag', fid, 'settle', { note: 'x' }, row.version).error, 'role');
  assert.equal(admin('actRecord', 'flag', fid, 'settle', { note: '' }, row.version).ok, false, 'a note is needed');
  ok(admin('actRecord', 'flag', fid, 'settle', { note: 'Kept after all' }, row.version));
  assert.ok(!on('disposal').some((r) => r.flag === fid)); assert.equal(waiting().settled[0].settled_note, 'Kept after all');
  assert.equal(ok(admin('listBoxes')).length, ok(staff('listBoxes')).length, 'nothing is removed');
  const all = ok(admin('listCatalog')), draft = all.find((r) => r.status === 'Draft');
  ok(admin('actCatalog', draft.objectid, 'submit', '', draft.version));
  assert.equal(waiting().approval.length, before.approval.length + 1);
  const sent = ok(admin('getCatalog', draft.objectid)).rec; ok(admin('actCatalog', draft.objectid, 'sendback', 'Fix the date', sent.version));
  assert.ok(on('corrections').some((r) => r.id === draft.objectid));
  ok(admin('createRecord', 'flag', '', { about: draft.objectid, flag: 'For Further Research', reason: 'Who is shown?' }));
  assert.ok(on('research').some((r) => r.id === draft.objectid && r.kind === 'catalog'));
});

test('the Access pages: numbered records, private to admins, and old stage 8 jobs count as Access', () => {
  const { g, admin, staff } = ready(); fill(g);
  const box = ok(admin('listBoxes'))[0], acc = ok(admin('listAccessions'))[0];
  const made = { retrieval: { box: box.container_id, researcher: 'Sample', taken_on: '2026-12-01', taken_by: 'S', condition_out: 'Good' }, permission: { researcher: 'Sample', date_asked: '2026-12-01', records: 'x', purpose: 'x', decision: 'Waiting' },
    copy: { researcher: 'Sample', date_asked: '2026-12-01', kind: 'Copy', records: 'x', purpose: 'x', answer: 'Waiting' }, takedown: { kind: 'Takedown request', date_received: '2026-12-01', from_name: 'Sample', about: 'x', reason: 'x', removed: 'Not yet', decision: 'Waiting' }, term: { accession_no: acc.accession_no, restriction: 'x', ends_on: '2027-01-01' } };
  const ids = Object.entries(made).map(([kind, v]) => ok(admin('createRecord', kind, '', v)));
  assert.deepEqual(ids, ['OUT-001', 'PM-001', 'CP-001', 'TD-001', 'TERM-001']);
  for (const kind of ['retrieval', 'permission', 'copy', 'takedown']) { assert.equal(staff('listRecords', kind).error, 'role', kind); assert.equal(staff('createRecord', kind, '', made[kind]).error, 'role', kind); }
  assert.equal(staff('createRecord', 'term', '', made.term).error, 'role'); assert.equal(ok(staff('listRecords', 'term')).length, 1);
  assert.equal(admin('createRecord', 'retrieval', '', { ...made.retrieval, box: 'NOPE' }).ok, false);
  ok(admin('updateRecord', 'policy', 'policy', { text: 'Sample policy' })); const p = ok(admin('listRecords', 'policy'))[0];
  ok(admin('updateRecord', 'policy', 'policy', { text: 'Newer' }, p.version)); assert.equal(ok(admin('listRecords', 'policy'))[0].text, 'Newer');
  assert.deepEqual(ok(admin('listWaiting')).approval.filter((r) => ['permission', 'takedown'].includes(r.group)).map((r) => r.id).sort(), ['PM-001', 'TD-001']);
  const job = ok(admin('createRecord', 'job', '', { title: 'Sample', collection_code: 'KMU', stage: '7. Access', instructions: 'x', site: 'plma', focal: 'S' }));
  const t = g.tabs.get('Job orders'), col = t.grid[1].indexOf('stage'); t.grid.find((r) => r[0] === job)[col] = '8. Reference';
  assert.equal(ok(admin('listRecords', 'job')).find((j) => j.id === job).stage, '7. Access');
});

test('the forms on the public pages: anyone may send, only admins see and accept, and nothing else opens', () => {
  const { g, admin, staff } = ready(); fill(g);
  const agree = 'Yes, PLMA may use these answers to reply to me', me = { name: 'Sample Person', email: 'person@example.org', phone: '+63 900 000 0000', agree }, soon = new Date(g.clock() + 9 * 864e5).toISOString().slice(0, 10);
  const send = (form, values, more) => g.post({ fn: 'send', form, values: { ...me, ...values }, ...more }), number = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(Object.keys(r).sort(), ['number', 'ok']); return r.number; };
  const vols = ok(admin('listRecords', 'volunteer')).length;
  const v = number(send('volunteer', { purpose: '=1+1', days: 'Mon; Tue', interests: 'Scanning', sign_in: 'Yes', status: 'Accepted' }));
  assert.equal(v, 'WEB-0001'); assert.equal(number(send('volunteer', { purpose: '=1+1', days: 'Mon; Tue', interests: 'Scanning' })), v, 'pressed twice');
  const r = number(send('researcher', { purpose: 'A thesis' })), q = number(send('research', { purpose: 'A strike', wants: 'A copy' })), a = number(send('visit', { purpose: 'To see prints', place: 'PLMA Office', visit_on: soon, visitors: '2' }));
  const t = number(send('takedown', { email: 'other@example.org', about: 'PH PLMA/KMU', purpose: 'I am in it' }));
  // What is refused.
  assert.ok(send('volunteer', { purpose: 'x', agree: '' }).errors.agree); assert.ok(send('visit', { purpose: 'x', place: 'Elsewhere', visit_on: '2020-01-01', visitors: '0' }).errors.visit_on);
  assert.ok(send('research', { purpose: 'x'.repeat(1501) }).errors.purpose); assert.equal(send('research', { purpose: 'x' }, { trap: 'x' }).ok, false);
  for (const form of ['sent', 'accession', 'constructor', '', null, ['research']]) assert.equal(send(form, { purpose: 'x' }).ok, false, String(form));
  for (const values of [null, [], 'x', { purpose: 'x'.repeat(30000) }]) assert.equal(g.post({ fn: 'send', form: 'research', values }).ok, false);
  number(send('research', { purpose: 'five' })); assert.match(send('research', { purpose: 'six' }).message, /too many/, 'five a day from one address');
  // Nobody but an admin sees them, and the public feed does not have them.
  assert.equal(staff('listRecords', 'sent').error, 'role'); assert.equal(staff('actRecord', 'sent', v, 'accept', {}, 1).error, 'role'); assert.equal(g.post({ calls: [['listRecords', 'sent']] }).error, 'signin');
  assert.ok(!g.get({ what: 'public' }).includes('person@example.org')); assert.equal(admin('createRecord', 'sent', '', me).ok, false); assert.equal(admin('updateRecord', 'sent', v, me, 1).ok, false);
  assert.equal(ok(admin('listRecords', 'volunteer')).length, vols, 'nothing is made before an admin accepts');
  assert.equal(ok(admin('listWaiting')).approval.filter((x) => x.group === 'sent').length, 6);
  const accept = (id) => { ok(admin('actRecord', 'sent', id, 'accept', {}, 1)); return ok(admin('listRecords', 'sent')).find((x) => x.id === id).became; }, find = (kind, id) => ok(admin('listRecords', kind)).find((x) => x.id === id);
  const vol = find('volunteer', accept(v)); assert.deepEqual([vol.name, vol.sign_in, vol.agreement, vol.days], ['Sample Person', 'No', 'Pending', 'Mon; Tue']); assert.match(vol.notes, /=1\+1/);
  assert.equal(find('researcher', accept(r)).status, 'Waiting');
  const asked = find('request', accept(q)); assert.deepEqual([asked.kind, asked.channel, asked.contact, asked.handled_by], ['Research', 'Online form', 'person@example.org, +63 900 000 0000', 'Test Admin']);
  const visit = find('request', accept(a)); assert.deepEqual([visit.kind, visit.visit_on], ['Archives visit', soon]); assert.match(visit.purpose, /PLMA Office/);
  const down = find('takedown', accept(t)); assert.deepEqual([down.from_name, down.decision, down.removed, down.contact.split(',')[0]], ['Sample Person', 'Waiting', 'Not yet', 'other@example.org']);
  assert.equal(admin('actRecord', 'sent', v, 'accept', {}, 2).ok, false, 'only once');
  // The same person again: a clear answer, and the entry stays.
  g.clock = () => Date.now() + 2 * 864e5;
  const again = number(send('researcher', { purpose: 'Another thesis' })), late = g.form(['actRecord', 'sent', again, 'accept', {}, 1])[0];
  assert.match(late.message, /already on the list/); assert.equal(g.form(['listRecords', 'sent'])[0].result.find((x) => x.id === again).status, 'Waiting');
  assert.equal(g.form(['actRecord', 'sent', again, 'decline', { note: '' }, 1])[0].ok, false); assert.equal(g.form(['actRecord', 'sent', again, 'decline', { note: 'Twice' }, 1])[0].ok, true);
  // A flood of other forms does not shut out a takedown.
  for (let i = 0; i < 45; i++) send('research', { email: `p${i}@example.org`, purpose: 'x' });
  assert.match(send('research', { email: 'late@example.org', purpose: 'x' }).message, /too many/); number(send('takedown', { email: 'late@example.org', about: 'x', purpose: 'x' }));
});

test('a sheet from version 14 gets the new tab and columns once', () => {
  const { g, admin } = ready(); ok(admin('listRecords', 'request'));
  const names = (kind) => g.run(`open('${kind}').names`);
  for (const n of ['kind', 'visit_on', 'contact']) assert.ok(names('request').includes(n), n);
  assert.equal(names('takedown').filter((n) => n === 'contact').length, 1); assert.ok(names('sent').includes('received_at'));
  g.run("PropertiesService.getScriptProperties().setProperty('layout', '14')"); const before = names('takedown').length; ok(admin('listRecords', 'takedown')); assert.equal(names('takedown').length, before);
});

test('staff and volunteers never learn who people outside the team are', () => {
  const { staff, admin } = ready(), no = ok(admin('createAccession', { ...ACC, source_name: 'Made-up Donor', immediate_source: 'Made-up Relative', custodial_history: 'Made-up House' }));
  const seen = () => JSON.stringify([staff('listAccessions'), staff('getAccession', no), staff('exportRows', 'accession'), staff('listRecords', 'flag')]);
  ok(staff('createRecord', 'flag', '', { about: no, flag: 'For Corrections', reason: 'Made-up reason' }));
  assert.doesNotMatch(seen(), /Made-up (Donor|Relative|House)/); assert.match(seen(), /Kept by admins/);
  const acc = ok(staff('getAccession', no)).acc;
  ok(staff('updateAccession', no, { ...acc, extent_received: '2 boxes' }, acc.version));
  const kept = ok(admin('getAccession', no)).acc;
  assert.deepEqual([kept.source_name, kept.immediate_source, kept.custodial_history, kept.extent_received], ['Made-up Donor', 'Made-up Relative', 'Made-up House', '2 boxes']);
  for (const kind of ['researcher', 'request', 'takedown', 'sent', 'copy', 'permission', 'retrieval']) for (const call of [['listRecords', kind], ['exportRows', kind]]) assert.equal(staff(...call).error, 'role', call.join());
});

test('old forms and requests go to the waste bin, and leave it for good six months later', () => {
  const { g, admin, staff } = ready(), ago = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  admin('me');
  const put = (kind, row) => { const names = g.run(`open('${kind}').names`); g.tabs.get(g.run(`TABS['${kind}'][0]`)).grid.push(names.map((n) => String(row[n] ?? ''))); g.run('opened = null'); };
  const sent = (id, more) => put('sent', { id, kind: 'Volunteer', name: 'Made-up ' + id, email: id + '@example.org', status: 'Waiting', received_at: ago(400) + 'T00:00:00.000Z', version: '1', ...more });
  sent('WEB-0001'); sent('WEB-0002', { status: 'Declined', decided_on: ago(366) }); sent('WEB-0003', { status: 'Declined', decided_on: ago(30) });
  sent('WEB-0004', { kind: 'Takedown request', received_at: ago(2000) }); sent('WEB-0005', { status: 'Accepted', decided_on: ago(2000) });
  sent('WEB-0006', { kind: 'Research request', status: 'Accepted', decided_on: ago(1100) }); sent('WEB-0007', { kind: 'Archives visit', status: 'Accepted', decided_on: ago(1000) });
  put('request', { id: 'REF-2000-001', researcher: 'Made-up', date_asked: ago(1100), status: 'Answered', version: '1' }); put('request', { id: 'REF-2000-002', researcher: 'Made-up', date_asked: ago(100), status: 'Open', version: '1' });
  const states = (kind) => Object.fromEntries(ok(admin('listRecords', kind)).map((r) => [r.id, r.status]));
  const nextDay = () => { g.props.delete('tidied'); admin('me'); };
  nextDay();
  assert.deepEqual(states('sent'), { 'WEB-0001': 'Binned', 'WEB-0002': 'Binned', 'WEB-0003': 'Declined', 'WEB-0004': 'Waiting', 'WEB-0005': 'Accepted', 'WEB-0006': 'Binned', 'WEB-0007': 'Accepted' });
  assert.deepEqual(states('request'), { 'REF-2000-001': 'Binned', 'REF-2000-002': 'Open' });
  assert.equal(staff('actRecord', 'sent', 'WEB-0001', 'restore', {}, 2).error, 'role');
  ok(admin('actRecord', 'sent', 'WEB-0001', 'restore', {}, 2)); nextDay(); assert.equal(states('sent')['WEB-0001'], 'Waiting');
  const age = (kind, id) => { const t = g.tabs.get(g.run(`TABS['${kind}'][0]`)), names = g.run(`open('${kind}').names`); t.grid.find((r) => r.includes(id))[names.indexOf('binned_on')] = ago(184); g.run('opened = null'); };
  age('sent', 'WEB-0002'); age('request', 'REF-2000-001'); nextDay();
  assert.deepEqual(Object.keys(states('sent')), ['WEB-0001', 'WEB-0003', 'WEB-0004', 'WEB-0005', 'WEB-0006', 'WEB-0007']);
  assert.deepEqual(Object.keys(states('request')), ['REF-2000-002']);
});

test('the manual: admins write it, and each chapter says who may read it', () => {
  const { g, admin, staff } = ready(), add = (title, audience) => ok(admin('createRecord', 'manual', '', { title, position: '1', audience, body: '<p>Made-up <script>x()</script>text</p>' }));
  const all = add('For all', 'Everyone'), some = add('For staff', 'Staff and admins'), few = add('For admins', 'Admins only');
  const pic = ok(admin('addPhoto', few, 'Made-up', PIC)), ids = (r) => r.map((x) => x.id);
  assert.deepEqual(ids(ok(staff('listRecords', 'manual'))), [all, some]); assert.doesNotMatch(JSON.stringify(ok(staff('listRecords', 'manual'))), /script/);
  for (const c of [['getRecord', 'manual', few], ['exportRows', 'manual'], ['photos', few], ['photoData', pic.id], ['addPhoto', all, 'x', PIC], ['removePhoto', pic.id], ['createRecord', 'manual', '', {}], ['updateRecord', 'manual', all, {}, 1]]) assert.equal(staff(...c).error, 'role', c[0]);
  ok(admin('createRecord', 'volunteer', '', { name: 'Vol Read', email: 'read@example.org', sign_in: 'Yes', agreement: 'Signed', standing: 'Active' }));
  const { session } = g.post({ fn: 'signIn', idToken: token(g, 'e.e.e', 'read@example.org') }), vol = (...call) => g.post({ session, calls: [call] }).results[0];
  assert.deepEqual(ids(ok(vol('listRecords', 'manual'))), [all]); ok(vol('photos', all));
  for (const c of [['photos', some], ['photoData', pic.id], ['addPhoto', all, 'x', PIC], ['updateRecord', 'manual', all, {}, 1]]) assert.equal(vol(...c).error, 'role', c[0]);
});

const FORM = { name: 'Made-up Sender', email: 'sender@example.org', purpose: 'A secret made-up reason.', agree: 'Yes, PLMA may use these answers to reply to me' };

test('email notices: admins hear that a form came in, without what was in it', () => {
  const { g, admin } = ready(), send = (email) => g.post({ fn: 'send', form: 'volunteer', values: { ...FORM, email } });
  const no = send('sender@example.org').number;
  assert.equal(g.mail.length, 1); assert.equal(g.mail[0].to, 'owner@example.org');
  assert.match(g.mail[0].body, new RegExp(`admin/#sent-${no}`)); assert.doesNotMatch(JSON.stringify(g.mail), /secret|Sender|sender@/);
  send('sender@example.org'); assert.equal(g.mail.length, 1, 'pressed twice');
  g.failMail = true; assert.equal(send('second@example.org').ok, true, 'a form still arrives when no email can be sent'); g.failMail = false;
  g.props.set('noticed', JSON.stringify({ day: new Date(g.clock()).toISOString().slice(0, 10), count: 20 }));
  send('third@example.org'); assert.equal(g.mail.length, 1, 'no more than 20 a day');
  g.props.delete('noticed'); g.props.set('notices', 'off'); send('fourth@example.org'); assert.equal(g.mail.length, 1);
  assert.equal(ok(admin('listRecords', 'sent')).length, 4);
});

test('the reading room: an approved researcher reads what is open to researchers and nothing else', () => {
  const { g, admin } = ready(), day = (n) => new Date(g.clock() + n * 864e5).toISOString().slice(0, 10);
  const put = (kind, row) => { const names = g.run(`open('${kind}').names`); g.tabs.get(g.run(`TABS['${kind}'][0]`)).grid.push(names.map((n) => String(row[n] ?? ''))); g.run('opened = null'); };
  const record = (objectid, part_of, level, access, live = access) => put('catalog', { objectid, part_of, access_level: live, version: '1', status: 'Approved', published: JSON.stringify({ objectid, part_of, level, access_level: access, identifier: objectid, title: 'Made-up ' + objectid, archival_history: 'From a made-up donor', restriction_reason: 'why closed' }) });
  record('pub', '', 'Fonds', 'Public'); record('res', 'pub', 'File', 'Approved researchers'); record('staff', 'pub', 'File', 'Staff only'); record('under', 'staff', 'Item', 'Public'); record('closed', 'pub', 'File', 'Approved researchers', 'Staff only'); record('loosened', 'pub', 'File', 'Staff only', 'Public');
  const researcher = (id, email, more) => put('researcher', { id, name: 'Made-up ' + id, email, status: 'Approved', agreement: 'Signed', version: '1', ...more });
  researcher('R-001', 'ok@example.org'); researcher('R-002', 'late@example.org', { access_until: day(-1) }); researcher('R-003', 'wait@example.org', { status: 'Waiting' }); researcher('R-004', 'unsigned@example.org', { agreement: 'Not yet signed' });
  const signIn = (i, email) => g.post({ fn: 'signIn', idToken: token(g, `r.r.${i}`, email) });
  for (const [i, email] of ['late@example.org', 'wait@example.org', 'unsigned@example.org'].entries()) assert.equal(signIn(i, email).error, 'signin', email);
  const me = signIn(9, 'ok@example.org'); assert.equal(me.role, 'researcher');
  const got = g.post({ fn: 'research', session: me.session });
  assert.deepEqual(got.records.map((r) => r.objectid).sort(), ['pub', 'res']);
  assert.deepEqual(got.records.map((r) => r.archival_history).sort(), ['', 'From a made-up donor']);
  assert.doesNotMatch(JSON.stringify(got), /why closed/);
  const file = ok(admin('addPhoto', 'staff', 'Made-up', PIC));
  assert.equal(g.post({ fn: 'researchPicture', session: me.session, id: file.id }).ok, false);
  const open = ok(admin('addPhoto', 'res', 'Made-up', PIC));
  assert.equal(g.post({ fn: 'researchPicture', session: me.session, id: open.id }).data, PIC);
  for (const call of [['listAccessions'], ['listRecords', 'manual'], ['listRecords', 'collection'], ['photos', 'res'], ['me'], ['createRecord', 'flag', '', {}]]) assert.equal(g.post({ session: me.session, calls: [call] }).error, 'role', call[0]);
  ok(admin('actRecord', 'researcher', 'R-001', 'end', { note: 'Made up' }, 1));
  assert.equal(g.post({ fn: 'research', session: me.session }).error, 'signin');
});

test('volunteer days: morning and afternoon are saved, and a day saved before without a time stays', () => {
  const { g, admin } = ready();
  assert.equal(g.post({ fn: 'send', form: 'volunteer', values: { ...FORM, days: 'Mon AM; Sat PM' } }).ok, true);
  const id = ok(admin('createRecord', 'volunteer', '', { name: 'Vol Times', email: 'times@example.org', sign_in: 'No', agreement: 'Signed', standing: 'Active', days: 'Mon; Tue PM' }));
  assert.equal(ok(admin('getRecord', 'volunteer', id)).rec.days, 'Mon; Tue PM');
  assert.equal(admin('createRecord', 'volunteer', '', { name: 'Vol Wrong', email: 'w@example.org', sign_in: 'No', agreement: 'Signed', standing: 'Active', days: 'Mon EVE' }).ok, false);
});
