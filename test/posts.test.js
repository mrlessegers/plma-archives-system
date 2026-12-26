import { guideHtml, guideLines } from '../public/richtext.js';
// News, announcements and public programs, with made-up entries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGoogle } from './fake-google.js';
import { cleanHtml } from '../public/richtext.js';
import { checkPublic, fetchPublic } from '../tools/fetch-public.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ok = (r) => { assert.equal(r?.ok, true, JSON.stringify(r)); return r.result; };

test('formatted text keeps the usual tags and nothing that can run or load', () => {
  const dirty = '<h1 onclick="x()">A</h1><script>steal()</script><p style="x">B <b>bold</p><img src="https://example.org/t.gif"><img data-photo="abc" src="blob:x" alt="c>d"><a href="javascript:alert(1)">no</a><a href="https://example.org/?a=1&b=2">yes</a><iframe src="//x"></iframe><style>p{}</style><!-- c --> 1 < 2';
  const clean = cleanHtml(dirty);
  assert.equal(clean, '<h2>A</h2><p>B <strong>bold</strong></p><img data-photo="abc" alt="c&gt;d">no</a><a href="https://example.org/?a=1&amp;b=2" rel="noopener noreferrer">yes</a> 1 &lt; 2'.replace('no</a>', 'no'));
  assert.equal(cleanHtml(clean), clean);
  assert.equal(cleanHtml('<ul><li>one<li>two</ul><p><br></p>'), '<ul><li>one</li><li>two</li></ul><p><br></p>');
  assert.equal(cleanHtml('<p><br></p>'), '');

  assert.doesNotMatch(cleanHtml('<scr<script>x</script>ipt>alert(1)<img data-photo="a" onerror=x><svg onload=y>'), /<script|<svg|onerror|onload/);
});

test('only an admin writes posts and programs, and only published ones are public', () => {
  const g = fakeGoogle(); g.answers.push('Test Admin', ''); g.run('setupSignIn()');
  const call = (...c) => g.form(c)[0];
  ok(call('saveStaff', { name: 'S', email: 's@example.org', role: 'staff' }));
  const news = ok(call('createRecord', 'post', '', { type: 'News', date: '2026-01-02', title: 'Sample news', body: '<p>Made up<script>x</script></p>' }));
  assert.equal(news, 'NW-001');
  assert.equal(call('createRecord', 'post', '', { type: 'News', date: '2026-01-02', title: 'Empty', body: '<script>x</script>' }).errors.body, 'Fill this in.');
  const program = ok(call('createRecord', 'program', '', { title: 'Sample forum', type: 'Forum or talk', date_start: '2026-02-01', details: '<p>Made up</p>' }));
  assert.equal(program, 'PP-001');
  assert.equal(call('createRecord', 'program', '', { title: 'X', type: 'Other', date_start: '2026-02-02', date_end: '2026-02-01', details: 'a' }).errors.date_end, 'This is before the first day.');
  g.user = 's@example.org';
  assert.equal(call('createRecord', 'post', '', {}).error, 'role');
  assert.equal(call('actRecord', 'post', news, 'publish', {}, 1).error, 'role');
  g.user = 'owner@example.org';
  ok(call('actRecord', 'post', news, 'publish', {}, 1));
  const rec = ok(call('getRecord', 'post', news)).rec;
  assert.equal(rec.status, 'Published');
  assert.equal(rec.body, '<p>Made up</p>');
});

test('what the Sheet publishes reaches the website files, with its photos', async () => {
  const g = fakeGoogle(); g.answers.push('Test Admin', ''); g.run('setupSignIn()');
  const call = (...c) => g.form(c)[0], add = (kind, data) => ok(call('createRecord', kind, '', data));
  // One made-up approved description, typed straight into its tab.
  const tab = g.tabs.get('Descriptions'), one = { objectid: 'kmu', collection_code: 'KMU', identifier: 'PH PLMA/KMU', level: 'Fonds', title: 'Made-up fonds', access_level: 'Public' };
  const row = { ...one, published: JSON.stringify(one) };
  tab.grid.push(tab.grid[1].map((c) => row[c] || ''));
  const id = add('post', { type: 'News', date: '2026-01-02', title: 'Sample news', body: '<p>Made up</p>' });
  const photo = ok(call('addPhoto', id, 'p', '/9j/AAAA'));
  add('program', { title: 'Draft only', type: 'Other', date_start: '2026-02-01', details: 'Not published' });
  assert.ok(!g.get({ what: 'public' }).includes('Sample news'), 'a draft is not public');
  assert.equal(g.ask({ what: 'picture', id: photo.id }).ok, false);
  ok(call('actRecord', 'post', id, 'publish', {}, 1));
  const feed = g.ask({ what: 'public' });
  assert.deepEqual([feed.posts.length, feed.programs, feed.posts[0].photos], [1, undefined, [photo.id]]);
  assert.equal(g.ask({ what: 'picture', id: photo.id }).ok, true);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'plma-'));
  await fetchPublic('http://sheet', folder, { get: async (address) => ({ ok: true, json: async () => g.ask(Object.fromEntries(new URL(address).searchParams)) }) });
  const saved = JSON.parse(fs.readFileSync(path.join(folder, 'approved.json')));
  assert.equal(saved.posts[0].title, 'Sample news');
  assert.ok(fs.existsSync(path.join(folder, 'media', photo.id + '.jpg')));
  fs.rmSync(folder, { recursive: true });
  assert.throws(() => checkPublic({ ...feed, posts: [{ ...feed.posts[0], notes: 'x' }] }), /not for the public/);
});

test('a how-to keeps its old steps, and takes formatted text', () => {
  assert.equal(guideHtml('Wash hands.\nUse <2 boxes'), '<ol><li>Wash hands.</li><li>Use &lt;2 boxes</li></ol>');
  assert.equal(guideHtml('<p>Read <script>x()</script>this</p>'), '<p>Read this</p>');
  assert.deepEqual(guideLines('<h2>Before</h2><ol><li>One</li><li><strong>Two</strong></li></ol>'), ['Before', 'One', 'Two']);
});
