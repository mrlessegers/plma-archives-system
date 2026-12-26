// The online preview keeps its records in a private GitHub repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { githubStore, repository } from '../public/github.js';
import { ACC, BOX, BULK, fakeGithub } from './helpers.js';

const open = async (gh, token = 'github_pat_ok') => { const r = repository('o/r', token, { get: gh.get, now: () => Infinity }); return githubStore(r, await r.open()); };

test('records are saved as files in the repository and read back by someone else', async () => {
  const gh = fakeGithub(), a = await open(gh);
  assert.equal(await a.me(), 'sample-admin');
  const no = await a.createAccession(ACC);
  let { acc } = await a.getAccession(no);
  await a.act(no, 'clear', '', acc.version);
  await a.saveBulk(no, BULK, undefined);
  assert.equal(await a.createBox(no, BOX), 'KMU-BOX-001');
  const b = await open(gh), seen = await b.getAccession(no);
  assert.equal(seen.acc.updated_by, 'sample-admin');
  assert.equal(seen.boxes[0].container_id, 'KMU-BOX-001');
  assert.ok(seen.log.length >= 3);
  assert.match(gh.read('records/accession.json'), /^\{\n"2026\.001": /);
});

test('two people saving at once: different records both stay, the same record is refused', async () => {
  const gh = fakeGithub(), a = await open(gh), b = await open(gh), no = await a.createAccession(ACC);
  gh.beforePatch = () => b.createAccession({ ...ACC, source_name: 'Second donor' });
  await a.updateAccession(no, { ...ACC, source_name: 'Changed' }, 1);
  const list = await a.listAccessions();
  assert.deepEqual(list.map((x) => x.source_name).sort(), ['Changed', 'Second donor']);
  gh.beforePatch = () => b.updateAccession(no, { ...ACC, source_name: 'From B' }, 2);
  await assert.rejects(a.updateAccession(no, { ...ACC, source_name: 'From A' }, 2), /someone else/i);
  assert.equal((await b.getAccession(no)).acc.source_name, 'From B');
  // Two new accessions at the same moment get two numbers.
  gh.beforePatch = () => b.createAccession(ACC);
  const third = await a.createAccession(ACC);
  assert.equal((await b.listAccessions()).length, 4);
  assert.equal(third, '2026.004');
});

test('a wrong token, a repository it cannot open, and a public repository are refused', async () => {
  await assert.rejects(open(fakeGithub(), 'github_pat_no'), /no longer accepts/);
  await assert.rejects(open(fakeGithub({ isPrivate: false })), /public/);
  const gh = fakeGithub(), other = repository('o/other', 'github_pat_ok', { get: gh.get });
  await assert.rejects(other.open(), /cannot open the records repository/);
  await assert.rejects(repository('o/r#records', 'github_pat_ok', { get: gh.get }).open(), /no branch called records/);
});

test('photos are files of their own and can be removed', async () => {
  globalThis.FileReader ||= class { async readAsDataURL(b) { this.result = 'data:;base64,' + Buffer.from(await b.arrayBuffer()).toString('base64'); this.onload(); } };
  const gh = fakeGithub(), a = await open(gh), no = await a.createAccession(ACC);
  await a.addPhoto(no, 'x.jpg', new Blob(['picture']));
  const [p] = await a.photos(no);
  assert.equal(gh.read(`photos/${p.id}.jpg`), 'picture');
  assert.match(await a.photoUrl(p), /^blob:/);
  await a.removePhoto(p);
  assert.equal((await a.photos(no)).length, 0);
  assert.equal(gh.read(`photos/${p.id}.jpg`), undefined);
});
