// The sync: only approved Public records may reach the public site, and any doubt leaves the site as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectionFiles } from '../public/collections.js';
import { PUBLIC_COLUMNS, checkPublic, fetchPublic } from '../tools/fetch-public.mjs';

const rec = (id, more = {}) => ({ objectid: id, part_of: id === 'kmu' ? '' : 'kmu', collection_code: 'KMU', identifier: 'PH PLMA/' + id, level: id === 'kmu' ? 'Fonds' : 'Series', title: 'Sample ' + id, access_level: 'Public', ...more });
const good = (n = 2, more) => ({ ok: true, approved: [rec('kmu'), ...Array.from({ length: n }, (_, i) => rec('kmu_' + i, more))], pictures: { kmu_0: 'abc' } });

test('a good list passes, with every column filled', () => {
  const { approved, items } = checkPublic(good());
  assert.equal(items, 2);
  assert.deepEqual(Object.keys(approved[0]), PUBLIC_COLUMNS);
});

test('anything doubtful stops the update without printing the record', () => {
  const bad = { 'an error': { ok: false }, 'an empty list': { ok: true, approved: [], pictures: {} }, 'a staff-only record': good(2, { access_level: 'Staff only' }), 'a private column': good(2, { restriction_reason: 'private words' }),
    'a missing parent': good(2, { part_of: 'gone' }), 'no title': good(2, { title: '' }), 'a number': good(2, { date: 5 }), 'a code that is no page': good(2, { collection_code: '../X' }), 'the code of another collection': good(2, { collection_code: 'BB' }), 'a strange ID': { ...good(), approved: [rec('../x')] }, 'a twin': { ...good(), approved: [rec('kmu'), rec('kmu')] }, 'a stray picture': { ...good(), pictures: { other: 'x' } } };
  for (const [why, answer] of Object.entries(bad)) assert.throws(() => checkPublic(answer), (e) => /^Nothing was changed/.test(e.message) && !/private words|Sample/.test(e.message), why);
});

test('losing most of the site needs a person to say yes', () => {
  assert.throws(() => checkPublic(good(4), 10), /from 10 records to 4/);
  assert.equal(checkPublic(good(4), 10, true).items, 4);
});

test('pictures are fetched, and an unchanged list says so', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'plma-')), asked = [];
  let live = {};
  const get = async (url) => { asked.push(url); return Response.json(url === 'live' ? live : url.includes('picture') ? { ok: true, data: '/9j/AAAA' } : good()); };
  assert.equal((await fetchPublic('s', folder, { live: 'live', get })).same, false);
  const saved = JSON.parse(fs.readFileSync(path.join(folder, 'approved.json')));
  assert.equal(saved.pictures.kmu_0, '/media/abc.jpg');
  assert.ok(fs.existsSync(path.join(folder, 'media/abc.jpg')));
  live = { source: saved.source, records: 2 }; asked.length = 0;
  assert.equal((await fetchPublic('s', folder, { live: 'live', onlyIfNew: true, get })).same, true);
  assert.equal(asked.length, 2, 'no pictures the second time');
});

test('the made-up records stay until the Sheet has its first public record, and never come back', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'plma-')), empty = { ok: true, approved: [], pictures: {} };
  const run = (live, answer) => fetchPublic('s', folder, { live: 'live', get: async (url) => (url === 'live' ? (live ? Response.json(live) : new Response('', { status: 503 })) : Response.json(url.includes('picture') ? { ok: true, data: '/9j/AAAA' } : answer)) });
  assert.deepEqual(await run({ records: 10 }, empty), { items: 0, same: false });
  assert.ok(fs.existsSync(path.join(folder, 'media'))); assert.equal(JSON.parse(fs.readFileSync(path.join(folder, 'approved.json'))).source, undefined);
  assert.equal((await run({ records: 10, source: 'practice' }, empty)).same, true);
  assert.equal((await run({ records: 10, source: 'practice' }, good(1))).items, 1);
  await assert.rejects(run({ records: 10, source: 'abc' }, empty), /no public records/);
  await assert.rejects(run(null, empty), /no public records/);
  await assert.rejects(run({ records: 10, source: 'practice' }, { ok: false }), /proper list/);
});

test('a name is public only when a public record uses it', async () => {
  const h = (kind, heading, more) => ({ kind, heading, use_for: '', note: '', broader: '', related: '', ...more });
  const list = [h('theme', 'Organizing'), h('sub_theme', 'Protest', { broader: 'Organizing' }), h('people', 'Halimbawa, Ana', { use_for: 'Ana H.' })];
  const answer = (headings, more) => ({ ...good(1, { sub_theme: 'Protest', people: 'Halimbawa, Ana', ...more }), headings });
  assert.equal(checkPublic(answer(list)).headings.length, 3); assert.deepEqual(checkPublic(good()).headings, []);
  for (const bad of [answer([...list, h('people', 'Lihim, Pangalan')]), answer(list, { people: 'Lihim, Pangalan' }), answer(list.slice(1)), answer([...list, list[2]]), answer([list[0], list[1], { ...list[2], related: 'Lihim, Pangalan' }]), answer([list[0], list[1], { ...list[2], private_note: 'x' }]), answer('x'), answer([list[0], list[1], { ...list[2], source: 'Wiki' }]), answer([{ ...list[0], source: 'LC' }, list[1], list[2]]), answer([list[0], list[1], { ...list[2], uri: 'https://example.org/authorities/x' }])])
    assert.throws(() => checkPublic(bad), (e) => /^Nothing was changed/.test(e.message) && !/Lihim|Ana/.test(e.message));
});

test('the headings page lists records, sub-themes and other spellings, and nothing from staff-only records', () => {
  const { approved, headings } = JSON.parse(fs.readFileSync(new URL('../practice/approved.json', import.meta.url)));
  const { headings: page, metadata } = collectionFiles(approved, new Map(), [...headings, { kind: 'people', heading: 'Only For Staff, Sample', use_for: 'Hidden Alias', note: '', broader: '', related: '' }]);
  assert.ok(!/Only For Staff|Hidden Alias/.test(JSON.stringify(page) + metadata));
  const rows = page.groups.flatMap((g) => g.letters.flatMap((l) => l.rows)), find = (n) => rows.find((r) => r.name === n);
  assert.deepEqual(find('SWF').see, { name: "Sample Workers' Federation", id: 'organizations-sample-workers-federation' });
  assert.equal(find('Protest').broader[0].name, 'Labor organizing'); assert.equal(find('Labor organizing').narrower[0].name, 'Protest');
  assert.deepEqual(find('Protest').related.map((r) => r.name), ['Demonstrations--Philippines']); assert.deepEqual([find('Protest').source, find('Demonstrations--Philippines').source], ['PLMA', 'LC']);
  assert.deepEqual(find('Halimbawa, Ana').records.map((r) => r.url), ['/items/kmu_ng_0118.html', '/items/kmu_ph_1_00043.html']);
  assert.equal(page.ids.people['Halimbawa, Ana'], 'people-halimbawa-ana'); assert.equal(new Set(rows.filter((r) => r.id).map((r) => r.id)).size, rows.filter((r) => r.id).length);
});
