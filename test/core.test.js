import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCore, toCsv } from '../public/core.js';
import worker from '../src/worker.js';
import { collectionFiles } from '../public/collections.js';
import { practiceRepo } from '../public/store.js';
import { TABLES } from '../src/worker.js';
import { site, read, ACC, BULK, BOX, step, memoryDb } from './helpers.js';

test('every form field has a column, and every column is known', () => {
  const { env } = site();
  for (const t of Object.values(TABLES)) {
    const real = env.DB.db.prepare(`PRAGMA table_info(${t.table})`).all().map((c) => c.name).filter((c) => c !== 'version');
    assert.deepEqual(real.sort(), [...t.cols].sort());
  }
});
test('visitors get the collection pages and nothing else', async () => {
  const { call } = site();
  const out = { c: {} };
  for (const p of ['/admin/', '/admin/archive.js', '/admin/api/accessions', '/admin/api/records/volunteer', '/admin/api/export/log.csv']) assert.equal((await call('GET', p, undefined, out)).status, 403, p);
  assert.equal((await call('GET', '/admin/', undefined, { c: { access: { getIdentity: async () => undefined } } })).status, 403);
  for (const p of ['/archive.js', '/index.html', '/api/accessions', '/adminx', '/%61dmin/api/accessions', '//admin/', '/collections/%2e%2e/archive.js']) assert.notEqual((await call('GET', p, undefined, out)).status, 200, p);
  assert.equal((await call('GET', '/', undefined, out)).headers.get('Location'), '/collections/');
  assert.equal((await call('GET', '/collections/', undefined, out)).status, 200, 'the collection pages are open');
  assert.equal((await call('GET', '/fonts/a.woff2', undefined, out)).status, 200);
  assert.equal((await call('POST', '/collections/', 'x', out)).status, 404);
  assert.equal((await call('GET', '/admin/')).status, 200);
});
test('writes from another website are refused', async () => {
  const { call } = site();
  assert.equal((await call('POST', '/admin/api/accessions', { data: ACC }, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await call('POST', '/admin/api/accessions', { data: ACC }, { header: '' })).status, 403);
});
test('the whole path: log, clear, count, box, edit, quarantine, release', async () => {
  const { call } = site(), P = '/admin/api/accessions/2026.001';
  assert.equal((await call('POST', '/admin/api/accessions', { data: ACC })).body.id, '2026.001');
  assert.equal((await call('POST', '/admin/api/accessions', { data: ACC })).body.id, '2026.002');
  assert.equal((await call('POST', P + '/boxes', { data: BOX })).status, 422, 'not cleared yet');
  assert.equal((await call('POST', P + '/actions', { key: 'clear', version: 1 })).status, 200);
  assert.equal((await call('PUT', P + '/bulk', { data: BULK })).status, 200);
  assert.equal((await call('POST', P + '/boxes', { data: BOX })).body.id, 'KMU-BOX-001');
  const dup = await call('POST', P + '/boxes', { data: BOX });
  assert.equal(dup.status, 422); assert.ok(dup.body.errors.box_no);
  let r = (await call('GET', P)).body;
  assert.equal(r.acc.status, 'Bulk inventoried'); assert.equal(r.next_box, 2); assert.equal(r.acc.updated_by, 'tester@example.org');
  assert.equal((await call('PUT', '/admin/api/boxes/KMU-BOX-001', { data: { ...BOX, box_no: '9', hazards: 'Mold' }, version: 1 })).status, 200);
  assert.equal((await call('PUT', '/admin/api/boxes/KMU-BOX-001', { data: BOX, version: 1 })).status, 409, 'old copy');
  assert.equal((await call('PUT', P, { data: { ...ACC, collection_code: 'BB' }, version: r.acc.version })).status, 422, 'boxes already numbered');
  assert.equal((await call('POST', P + '/actions', { key: 'quarantine', version: r.acc.version })).status, 422, 'needs a note');
  assert.equal((await call('POST', P + '/actions', { key: 'quarantine', note: 'Mold in box 1', version: r.acc.version })).status, 200);
  assert.equal((await call('PUT', '/admin/api/boxes/KMU-BOX-001', { data: BOX, version: 2 })).status, 422, 'held');
  r = (await call('GET', P)).body;
  assert.equal((await call('POST', P + '/actions', { key: 'release', note: 'Cleaned', version: r.acc.version })).status, 200);
  r = (await call('GET', P)).body;
  assert.equal(r.acc.status, 'Bulk inventoried'); assert.equal(r.boxes[0].box_no, '1');
  assert.deepEqual(r.log.map((l) => l.action).sort(), ['Bulk inventory done', 'Box edited', 'Box inventoried', 'Cleared for inventory', 'Quarantined', 'Received', 'Released from quarantine'].sort());
});
test('mold blocks clearing', async () => {
  const { call } = site();
  await call('POST', '/admin/api/accessions', { data: { ...ACC, condition_on_arrival: 'Mold' } });
  assert.equal((await call('POST', '/admin/api/accessions/2026.001/actions', { key: 'clear', version: 1 })).status, 422);
});
test('two saves at the same moment: one wins and nothing is half-written', async () => {
  const { env, call } = site();
  await call('POST', '/admin/api/accessions', { data: ACC });
  const rs = await Promise.all(['A', 'B'].map((n) => call('PUT', '/admin/api/accessions/2026.001', { data: { ...ACC, source_name: n }, version: 1 })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  assert.equal(env.DB.db.prepare("SELECT count(*) n FROM accession_log WHERE action='Edited'").get().n, 1);
  const many = await Promise.all([1, 2, 3].map(() => call('POST', '/admin/api/accessions', { data: ACC })));
  assert.equal(new Set(many.map((r) => r.body.id)).size, 3);
});
test('bad answers are refused by the server', async () => {
  const { call } = site();
  const bad = (await call('POST', '/admin/api/accessions', { data: { ...ACC, date_received: '2026-02-30', method: 'Stolen', source_name: ' ', condition_on_arrival: 'None seen; Mold' } })).body.errors;
  assert.deepEqual(Object.keys(bad).sort(), ['condition_on_arrival', 'date_received', 'method', 'source_name']);
  assert.equal((await call('POST', '/admin/api/accessions', '{oops')).status, 400);
  assert.equal((await call('GET', '/admin/api/accessions/%E0%A4%A')).status, 404);
});
test('photos save, log and delete; other files are refused', async () => {
  const { call } = site();
  await call('POST', '/admin/api/accessions', { data: ACC });
  assert.equal((await call('POST', '/admin/api/photos?parent=2026.001&name=a.jpg', 'PHN2Zz4=')).status, 422);
  assert.equal((await call('POST', '/admin/api/photos?parent=nope&name=a.jpg', '/9j/AAAA')).status, 404);
  const p = (await call('POST', '/admin/api/photos?parent=2026.001&name=a.jpg', '/9j/AAAA')).body;
  assert.equal((await call('GET', '/admin/api/photos/' + p.id)).body, '/9j/AAAA');
  assert.equal((await call('DELETE', '/admin/api/photos/' + p.id)).status, 200);
  assert.equal((await call('GET', '/admin/api/photos?parent=2026.001')).body.length, 0);
});
test('CSV files quote text and defuse spreadsheet formulas', () => {
  assert.equal(toCsv({ cols: ['a', 'b'], rows: [{ a: '=1+1', b: 'x, "y"' }] }), '\ufeffa,b\r\n\'=1+1,"x, ""y"""\r\n');
});
test('the practice copy follows the same rules', async () => {
  const db = memoryDb();
  const core = makeCore(practiceRepo(db), 'Practice user');
  const no = await core.createAccession(ACC);
  await assert.rejects(core.createBox(no, BOX));
  await core.act(no, 'clear', '', 1); await core.saveBulk(no, BULK); await core.createBox(no, BOX);
  await assert.rejects(core.createBox(no, BOX), (e) => !!e.errors.box_no);
  const r = await core.getAccession(no);
  assert.equal(r.boxes.length, 1); assert.equal(r.next_box, 2); assert.equal(r.log.length, 4);
});

test('stages: done, skipped, opened again, and boxes move on their own', async () => {
  const { call } = site(), P = '/admin/api/accessions/2026.001';
  await call('POST', '/admin/api/accessions', { data: ACC });
  assert.equal((await call('PUT', P + '/stage', { state: 'done', version: 1 })).status, 422, 'held until cleared');
  await call('POST', P + '/actions', { key: 'clear', version: 1 });
  assert.equal((await call('PUT', P + '/stage', { state: 'done', version: 1 })).status, 409, 'old copy');
  assert.equal((await call('PUT', P + '/stage', { state: 'done', version: 2 })).status, 200);
  assert.equal((await call('PUT', P + '/stage', { state: 'skipped', version: 3 })).status, 200);
  assert.equal((await call('GET', P)).body.acc.stage_path, '2:done; 3:skipped');
  assert.equal((await call('PUT', P + '/stage', { state: '', version: 4 })).status, 200);
  assert.equal((await call('GET', P)).body.acc.stage_path, '2:done');
  await call('POST', P + '/boxes', { data: BOX });
  assert.equal((await call('PUT', '/admin/api/boxes/KMU-BOX-001/stage', { stage: 4, version: 1 })).status, 200);
  assert.equal((await call('PUT', '/admin/api/boxes/KMU-BOX-001/stage', { stage: 9, version: 2 })).status, 422);
  const { body } = await call('GET', '/admin/api/boxes');
  assert.equal(body[0].box_stage, '4');
  assert.deepEqual((await call('GET', P)).body.log.slice(-1).map((l) => l.action), ['Box moved']);
});
test('the pages are built from the current screens.html', async () => {
  const before = read('public/screens.js');
  await import('../tools/build-screens.mjs');
  assert.equal(read('public/screens.js'), before, 'run "npm run build"');
});

const FONDS = { title: 'Sample fonds', access_level: 'Public' };
const SERIES = { level: 'Series', record_code: 'PH', title: 'Sample series', access_level: 'Public' };
const PRINT = { level: 'Item', record_code: '00042', record_type: 'Photographic print', title: 'Sample <b>print</b>', subject: 'Demonstrations; Labor unions', access_level: 'Public', restriction_reason: 'private reason', current_location: 'secret shelf' };
const approve = async (call, id) => { await step(call, id, 'submit'); return step(call, id, 'approve'); };
const pages = (env) => collectionFiles(env.DB.db.prepare("SELECT published FROM catalog WHERE published <> ''").all().map((r) => JSON.parse(r.published)));

test('descriptions: built from the top down, and only approved wording reaches the pages', async () => {
  const { env, call } = site(), add = (parent, data) => call('POST', '/admin/api/catalog', { parent, data });
  assert.equal((await add('kmu_ph', PRINT)).status, 404, 'no level above it');
  assert.equal((await add('KMU', FONDS)).body.id, 'kmu');
  assert.equal((await add('KMU', FONDS)).status, 422, 'a collection is described once');
  assert.equal((await add('kmu', SERIES)).body.id, 'kmu_ph');
  assert.ok((await add('kmu', { ...SERIES, record_code: 'ph' })).body.errors.record_code, 'code already used');
  assert.ok((await add('kmu_ph', { ...SERIES, record_code: 'X' })).body.errors.level, 'a series cannot sit in a series');
  assert.equal((await add('kmu_ph', PRINT)).body.id, 'kmu_ph_00042');
  assert.equal((await step(call, 'kmu_ph', 'approve')).status, 422, 'not submitted');
  await step(call, 'kmu_ph', 'submit');
  assert.equal((await step(call, 'kmu_ph', 'approve')).status, 422, 'the level above comes first');
  assert.equal(pages(env).items.length, 0);
  for (const id of ['kmu', 'kmu_ph', 'kmu_ph_00042']) assert.equal((await approve(call, id)).status, 200);
  const out = pages(env), item = out.items[1];
  assert.deepEqual(out.items.map((i) => [i.objectid, i.part_of, i.identifier]), [['kmu_ph', 'kmu', 'PH PLMA/KMU/PH'], ['kmu_ph_00042', 'kmu_ph', 'PH PLMA/KMU/PH/00042']]);
  assert.equal(item.title, 'Sample \u2039b\u203aprint\u2039/b\u203a'); assert.equal(item.subject, 'Demonstrations;Labor unions');
  assert.ok(!/private reason|secret shelf|tester@/.test(out.metadata + out.fonds), 'internal details stay out');
  // An edit waits for approval. A new restriction does not.
  let v = (await call('GET', '/admin/api/catalog/kmu_ph')).body.rec.version;
  await call('PUT', '/admin/api/catalog/kmu_ph', { data: { ...SERIES, title: 'New wording' }, version: v });
  assert.equal(pages(env).items[0].title, 'Sample series');
  assert.equal((await call('PUT', '/admin/api/catalog/kmu_ph', { data: SERIES, version: v })).status, 409, 'old copy');
  await call('PUT', '/admin/api/catalog/kmu_ph', { data: { ...SERIES, title: 'New wording', access_level: 'Staff only' }, version: v + 1 });
  assert.equal(pages(env).items.length, 0, 'the series and everything in it');
  assert.equal((await step(call, 'kmu_ph', 'withdraw', 'x')).status, 422, 'a record under it is still up');
  assert.equal((await step(call, 'kmu_ph_00042', 'withdraw', '')).status, 422, 'needs a note');
  assert.equal((await step(call, 'kmu_ph_00042', 'withdraw', 'Sample')).status, 200);
  assert.equal((await step(call, 'kmu_ph', 'sendback', 'Fix the title')).status, 200);
});
test('descriptions: contact sheets are scanned first, and prints point to real ones', async () => {
  const { env, call } = site(), add = (parent, data) => call('POST', '/admin/api/catalog', { parent, data });
  await add('BB', FONDS);
  const sheet = { level: 'File', record_code: 'NG0118', record_type: 'Contact sheet', title: 'Sample sheet', access_level: 'Staff only' };
  assert.ok((await add('bb', sheet)).body.errors.digitization_status);
  assert.equal((await add('bb', { ...sheet, digitization_status: 'Scanned' })).body.id, 'bb_ng0118');
  assert.ok((await add('bb', { ...PRINT, sheet_id: 'bb_nope' })).body.errors.sheet_id);
  assert.equal((await add('bb', { ...PRINT, sheet_id: 'bb_ng0118', frame_no: '07' })).status, 201);
  for (const id of ['bb', 'bb_ng0118', 'bb_00042']) await approve(call, id);
  const [print] = pages(env).items;
  assert.equal(print.objectid, 'bb_00042'); assert.equal(print.sheet_id, '', 'a staff only sheet is not named');
});
test('collection pictures are sent only for records on the pages', async () => {
  const { call } = site();
  await call('POST', '/admin/api/catalog', { parent: 'KMU', data: FONDS });
  const p = (await call('POST', '/admin/api/photos?parent=kmu&name=a.jpg', '/9j/AAAA')).body, url = `/collections/media/${p.id}.jpg`;
  assert.equal((await call('GET', url)).status, 404);
  await approve(call, 'kmu');
  const ok = await call('GET', url);
  assert.equal(ok.status, 200); assert.equal(ok.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await call('GET', url, undefined, { c: {} })).status, 200, 'open to visitors');
  const { rec } = (await call('GET', '/admin/api/catalog/kmu')).body;
  await call('PUT', '/admin/api/catalog/kmu', { data: { ...FONDS, access_level: 'Approved researchers' }, version: rec.version });
  assert.equal((await call('GET', url, undefined, { c: {} })).status, 404, 'no longer Public, so blocked at once');
  const page = await call('GET', '/collections/browse.html');
  assert.match(page.headers.get('Content-Security-Policy'), /script-src 'self'; style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch((await call('GET', '/admin/')).headers.get('Content-Security-Policy'), /unsafe/);
  assert.equal((await call('POST', '/admin/api/rebuild', {})).status, 422, 'no rebuild address yet');
});

test('the admin login is checked against the keys of Cloudflare Access', async (t) => {
  const { env, call } = site(), pair = () => crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const good = await pair(), other = await pair(), b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'), team = 'https://sample.cloudflareaccess.com', soon = Date.now() / 1000 + 600;
  const token = async (claims = {}, key = good, head = { alg: 'RS256', kid: 'k1' }) => { const text = `${b64(head)}.${b64({ iss: team, aud: ['tag'], exp: soon, email: 'admin@example.org', ...claims })}`; return `${text}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, Buffer.from(text))).toString('base64url')}`; };
  const jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1' };
  t.mock.method(globalThis, 'fetch', async (u) => { assert.equal(u, team + '/cdn-cgi/access/certs'); return Response.json({ keys: [jwk] }); });
  Object.assign(env, { ACCESS_TEAM: 'sample', ACCESS_AUD: 'tag' });
  const me = async (jwt) => { const r = await worker.fetch(new Request('https://x.test/admin/api/me', { headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {} }), env, {}); return r.status === 200 ? (await r.json()).who : r.status; };
  assert.equal(await me(await token()), 'admin@example.org');
  const whole = await token(), [h, , s] = whole.split('.');
  for (const [why, jwt] of [['none', ''], ['nonsense', 'a.b.c'], ['another key', await token({}, other)], ['another site', await token({ aud: ['other'] })], ['another team', await token({ iss: 'https://evil.cloudflareaccess.com' })], ['too old', await token({ exp: soon - 1200 })], ['no expiry', await token({ exp: undefined })], ['no email', await token({ email: undefined })],
    ['no signature kind', await token({}, good, { alg: 'none', kid: 'k1' })], ['changed after signing', `${h}.${b64({ iss: team, aud: ['tag'], exp: soon, email: 'evil@example.org' })}.${s}`]]) assert.equal(await me(jwt), 403, why);
  assert.equal((await call('GET', '/admin/api/me')).status, 403, 'the pretend login stops working once the real one is set');
});
