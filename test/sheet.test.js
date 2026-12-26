// The Google Sheet version: what the site sends to the sheet's script, and what it does with the answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isSheet, sheet, sheetStore } from '../public/sheet.js';
import { ACC, BOX, BULK, fakeSheet } from './helpers.js';

const open = async (sh, key = 'sample-key', get = sh.get) => { const s = sheet('https://script.test', key, { get }); return sheetStore(s, await s.open()); };

test('records go into the sheet and come back, with the name kept with the key', async () => {
  const sh = fakeSheet(), a = await open(sh), no = await a.createAccession(ACC);
  await a.act(no, 'clear', '', 1);
  await a.saveBulk(no, BULK, undefined);
  assert.equal(await a.createBox(no, BOX), 'KMU-BOX-001');
  const seen = await (await open(sh)).getAccession(no);
  assert.equal(seen.acc.updated_by, 'Sample Admin');
  assert.equal(seen.boxes[0].container_id, 'KMU-BOX-001');
  assert.ok(seen.log.length >= 3);
});

test('lists a page asks for together travel in one request', async () => {
  const sh = fakeSheet(), a = await open(sh);
  sh.log.length = 0;
  await Promise.all([a.listAccessions(), a.listBoxes(), a.listRecords('job'), a.listRecords('volunteer')]);
  assert.ok(sh.log.length <= 2, sh.log.join(' | '));
});

test('two people at once: new numbers never collide, and an older copy never overwrites a newer one', async () => {
  const sh = fakeSheet(), a = await open(sh), b = await open(sh), no = await a.createAccession(ACC);
  sh.before = () => b.createAccession(ACC);
  assert.equal(await a.createAccession(ACC), '2026.003');
  sh.before = () => b.updateAccession(no, { ...ACC, source_name: 'From B' }, 1);
  await assert.rejects(a.updateAccession(no, { ...ACC, source_name: 'From A' }, 1), /someone else/i);
  assert.equal((await a.getAccession(no)).acc.source_name, 'From B');
});

test('a wrong key, a page that is not the script, and a lost connection are explained', async () => {
  const sh = fakeSheet();
  await assert.rejects(open(sh, 'nope'), /no longer works/);
  await assert.rejects(open(sh, 'sample-key', async () => new Response('<html>Sign in</html>')), /did not answer/);
  const a = await open(sh, 'sample-key', (u, o) => { if (JSON.parse(o.body).action === 'commit') throw new TypeError('offline'); return sh.get(u, o); });
  await assert.rejects(a.createAccession(ACC), /check whether it was saved/);
  assert.ok(isSheet('https://script.google.com/macros/s/AKf-x_1/exec') && !isSheet('https://script.google.com.evil.test/macros/s/a/exec') && !isSheet('owner/repo'));
});

test('photos go through the script and are read back', async () => {
  globalThis.FileReader ||= class { async readAsDataURL(b) { this.result = 'data:;base64,' + Buffer.from(await b.arrayBuffer()).toString('base64'); this.onload(); } };
  const sh = fakeSheet(), a = await open(sh), no = await a.createAccession(ACC);
  await a.addPhoto(no, 'x.jpg', new Blob(['picture']));
  const [p] = await a.photos(no);
  assert.equal(Buffer.from(sh.pictures.get(p.id), 'base64').toString(), 'picture');
  assert.match(await a.photoUrl(p), /^blob:/);
  await a.removePhoto(p);
  assert.equal((await a.photos(no)).length, 0);
});
