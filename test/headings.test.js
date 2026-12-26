// The lists of subject headings, with made-up headings and a stand-in for the Library of Congress.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGoogle } from './fake-google.js';
import { administrationFor } from '../public/administrations.js';
import { ACC, BOX } from './helpers.js';
import { checkPublic } from '../tools/fetch-public.mjs';
import { readLines } from '../sheet/headings.js';

const ok = (r) => { assert.equal(r?.ok, true, JSON.stringify(r)); return r.result; };
const LC = { heading: 'Labor unions', uri: 'http://id.loc.gov/authorities/subjects/sh85136516', source: 'LC', use_for: 'Trade-unions' };
function ready() {
  const g = fakeGoogle(); g.answers.push('Test Admin', ''); g.run('setupSignIn()');
  const call = (...c) => g.form(c)[0], no = ok(call('createAccession', ACC)); ok(call('act', no, 'clear', '', 1)); const box = ok(call('createBox', no, BOX));
  ok(call('saveStaff', { name: 'S', email: 's@example.org', role: 'staff' }));
  const add = (kind, names, more) => ok(call('addHeadings', { kind, items: names.map((heading) => (typeof heading === 'string' ? { heading } : heading)), ...more }));
  const list = (kind) => ok(call('listHeadings')).filter((h) => h.kind === kind), one = (kind, name) => list(kind).find((h) => h.heading === name);
  return { g, call, box, add, list, one, folder: (data) => call('createRecord', 'folder', box, data), rec: (id) => ok(call('getRecord', 'folder', id)).rec };
}

test('the tab and the new columns are made once, with the sub-themes the form had before', () => {
  const g = fakeGoogle(); g.tabs.delete('Subject headings'); for (const t of ['Folders', 'Tapes and discs', 'Descriptions']) { const grid = g.tabs.get(t).grid, keep = grid[1].map((c, i) => (['lcsh', 'wanted'].includes(c) || (t === 'Descriptions' && /theme/.test(c)) ? -1 : i)).filter((i) => i >= 0); g.tabs.get(t).grid.forEach((r, i) => { grid[i] = keep.map((k) => r[k]); }); }
  assert.deepEqual(g.ask({ what: 'public' }).error, 'empty');
  g.answers.push('Test Admin', ''); g.run('setupSignIn()'); const before = g.tabs.get('Folders').grid[1].length;
  const all = ok(g.form(['listHeadings'])[0]); assert.deepEqual([all.length, all[0].kind, all[0].id, all.filter((x) => x.kind === 'location').length], [106, 'sub_theme', 'H-0001', 100]); assert.equal(g.tabs.get('Folders').grid[1].length, before + 2); assert.equal(g.tabs.get('Descriptions').grid[1].at(-1), 'wanted');
  ok(g.form(['listHeadings'])[0]); g.run('checkSetup()'); assert.equal(g.tabs.get('Folders').grid[1].length, before + 2); assert.equal(ok(g.form(['listHeadings'])[0]).length, 106);
});
test('only admins change the lists, and staff can read them', () => {
  const { g, call } = ready(); g.user = 's@example.org'; assert.equal(ok(call('listHeadings')).length, 106);
  for (const c of [['addHeadings', {}], ['saveHeading', 'H-0001', {}, 1], ['removeHeading', 'H-0001'], ['settleWanted', 'theme', 'x'], ['listHeadingUse'], ['searchLc', 'lcsh', 'x'], ['matchLc', 'lcsh', ['x']]]) assert.equal(call(...c).error, 'role', c[0]);
});
test('adding many: repeats, clashes and wrong ones are told apart', () => {
  const { call, add, one } = ready();
  const r = add('theme', ['Theme A', { heading: 'Theme B', use_for: 'Bee; theme a' }, 'THEME  a', 'x;y', '<b>']); assert.deepEqual([r.added, r.already, r.wrong.length], [['Theme A', 'Theme B'], ['Theme A'], 2]); assert.equal(one('theme', 'Theme B').use_for, 'Bee');
  add('sub_theme', ['Sub X'], { broader: 'theme a' }); add('sub_theme', ['Sub X'], { broader: 'Theme B' }); assert.equal(one('sub_theme', 'Sub X').broader, 'Theme A; Theme B');
  assert.equal(call('addHeadings', { kind: 'sub_theme', items: [{ heading: 'Q' }], broader: 'Nope' }).ok, false);
  for (const bad of [{ kind: 'nope', items: [{ heading: 'Q' }] }, { kind: 'theme', items: [] }, { kind: 'theme' }]) assert.equal(call('addHeadings', bad).ok, false);
  assert.equal(add('lcsh', ['No address']).wrong.length, 1); assert.equal(add('lcsh', [{ ...LC, uri: 'http://evil.example/sh1' }]).wrong.length, 1); add('lcsh', [LC], { related: 'Theme A' }); assert.deepEqual([one('lcsh', 'Labor unions').source, one('lcsh', 'Labor unions').related], ['LC', 'Theme A']);
  assert.deepEqual(readLines('A\tB; C\tn\n\n D | E \n').map((x) => [x.heading, x.use_for, x.note]), [['A', 'B; C', 'n'], ['D', 'E', '']]);
});
test('the forms: headings from the list only, sub-themes under their theme, and missing ones do not stop saving', () => {
  const { call, folder, add, rec } = ready(); add('theme', [{ heading: 'Theme A', use_for: 'Old A' }, 'Theme B']); add('sub_theme', ['Sub A'], { broader: 'Theme A' }); add('people', ['Sample, Ana']);
  assert.match(folder({ theme: 'Nope' }).errors.theme, /Not on the list: Nope/); assert.equal(folder({}).errors.theme, 'Fill this in.'); assert.match(folder({ theme: 'Theme B', sub_theme: 'Sub A' }).errors.sub_theme, /sits under Theme A/); assert.ok(folder({ theme: 'Theme A; Theme B' }).errors.theme);
  const id = ok(folder({ theme: 'old a', sub_theme: 'Sub A', people: 'sample, ana' })); assert.deepEqual([rec(id).theme, rec(id).people], ['Theme A', 'Sample, Ana']);
  const w = ok(folder({ wanted: 'theme: Theme C\npeople: Someone, New\nnotes: x' })); assert.deepEqual([rec(w).theme, rec(w).wanted], ['', 'theme: Theme C\npeople: Someone, New']);
  const asked = ok(call('listHeadingUse')).waiting; assert.deepEqual(asked.map((x) => [x.kind, x.word, x.count]), [['theme', 'Theme C', 1], ['people', 'Someone, New', 1]]);
  assert.equal(add('theme', ['Theme C']).records, 1); assert.deepEqual([rec(w).theme, rec(w).wanted, rec(w).version], ['Theme C', 'people: Someone, New', 1]);
  ok(call('settleWanted', 'people', 'someone new', '')); assert.equal(rec(w).wanted, '');
  const v = ok(folder({ theme: 'Theme A', wanted: 'people: A. Sample' })); ok(call('settleWanted', 'people', 'A. Sample', ok(call('listHeadings')).find((h) => h.kind === 'people').id)); assert.deepEqual([rec(v).people, rec(v).wanted], ['Sample, Ana', '']);
});
test('words from before the lists may stay, but new ones may not', () => {
  const { g, call, folder, add, rec } = ready(); add('theme', ['Theme A']); const id = ok(folder({ theme: 'Theme A' })); const t = g.tabs.get('Folders'); t.grid.at(-1)[t.grid[1].indexOf('people')] = 'Free Words';
  ok(call('updateRecord', 'folder', id, { ...rec(id), notes: 'x' }, 1)); assert.equal(rec(id).people, 'Free Words'); assert.ok(call('updateRecord', 'folder', id, { ...rec(id), people: 'Free Words; Other' }, 2).errors.people);
});
test('renaming, replacing and removing follow into the records and the other headings', () => {
  const { call, folder, add, rec, one } = ready(); add('theme', ['Theme A', 'Theme B']); add('sub_theme', ['Sub A'], { broader: 'Theme A' }); const id = ok(folder({ theme: 'Theme A', sub_theme: 'Sub A' })), id2 = ok(folder({ theme: 'Theme B' }));
  const a = one('theme', 'Theme A'); assert.equal(ok(call('saveHeading', a.id, { heading: 'Theme New' }, a.version)).records, 1); assert.deepEqual([rec(id).theme, rec(id2).theme, one('sub_theme', 'Sub A').broader, one('theme', 'Theme New').use_for], ['Theme New', 'Theme B', 'Theme New', 'Theme A']);
  assert.equal(call('saveHeading', a.id, { heading: 'x' }, a.version).ok, false, 'an old copy'); ok(call('updateRecord', 'folder', id, { theme: 'Theme A', sub_theme: 'Sub A' }, 1)); assert.equal(rec(id).theme, 'Theme New', 'a form that was open keeps working');
  assert.match(call('removeHeading', a.id).message, /Pick the heading/); const b = one('theme', 'Theme B'); assert.equal(ok(call('removeHeading', a.id, b.id)).records, 1); assert.deepEqual([rec(id).theme, one('theme', 'Theme B').use_for, one('sub_theme', 'Sub A').broader, one('theme', 'Theme New')], ['Theme B', 'Theme New; Theme A', 'Theme B', undefined]);
  add('theme', ['Spare']); ok(call('removeHeading', one('theme', 'Spare').id)); assert.equal(one('theme', 'Spare'), undefined);
});
test('researchers get only shown headings on approved Public records, and names only when approved with the new form', () => {
  const { g, call, add, one } = ready(), top = { title: 'S', access_level: 'Public' }; const feed = () => { const f = g.ask({ what: 'public' }); if (f.approved.length) checkPublic(f); return f; };
  add('theme', ['Theme A', 'Theme B', 'Unused']); add('sub_theme', ['Sub A'], { broader: 'Theme B' }); add('lcsh', [LC], { related: 'Theme A; Unused' }); add('people', ['Sample, Ana', 'Hidden, Bo', 'Private, Cy']);
  const b = one('people', 'Hidden, Bo'); ok(call('saveHeading', b.id, { shown: 'No' }, b.version));
  const id = ok(call('createCatalog', 'KMU', { ...top, theme: 'Theme A', sub_theme: '', lcsh: 'Labor unions', people: 'Sample, Ana; Hidden, Bo', wanted: 'people: Secret, Name' })); ok(call('actCatalog', id, 'submit', '', 1)); ok(call('actCatalog', id, 'approve', '', 2));
  ok(call('createCatalog', 'KMU', { title: 'D', level: 'Series', record_code: 'A', access_level: 'Staff only', people: 'Private, Cy' }));
  let f = feed(); assert.deepEqual([f.approved[0].theme, f.approved[0].people, f.headings.map((h) => h.heading).sort(), f.headings.find((h) => h.kind === 'lcsh').related], ['Theme A', 'Sample, Ana', ['Labor unions', 'Sample, Ana', 'Theme A'], 'Theme A']);
  for (const no of ['Hidden', 'Secret', 'Private', 'Unused', 'wanted']) assert.ok(!JSON.stringify(f).includes(no), no);
  const a = one('people', 'Sample, Ana'); ok(call('saveHeading', a.id, { heading: 'Sample, Anna' }, a.version)); assert.equal(feed().approved[0].people, 'Sample, Anna');
  ok(call('updateCatalog', id, { ...ok(call('getCatalog', id)).rec, sub_theme: 'Sub A', theme: 'Theme A; Theme B' }, 3)); assert.equal(feed().approved[0].sub_theme, '', 'not before it is approved');
  ok(call('actCatalog', id, 'approve', '', 4)); f = feed(); assert.equal(f.headings.find((h) => h.kind === 'sub_theme').broader, 'Theme B');
  const t = g.tabs.get('Descriptions'), at = t.grid[1].indexOf('published'), line = t.grid.slice(2).find((r) => r[at]), p = JSON.parse(line[at]); delete p.wanted; line[at] = JSON.stringify(p); f = feed(); assert.deepEqual([f.approved[0].people, f.headings], ['', []]);
});
test('the Library of Congress: only the typed words are sent, and only real headings come back', () => {
  const { g, call } = ready(), hit = (aLabel, uri, more, vLabel = '') => ({ aLabel, vLabel, uri: 'http://id.loc.gov/authorities/' + uri, more });
  assert.match(call('searchLc', 'lcsh', 'x').message, /did not answer/); g.asked.length = 0;
  g.lc = (u) => ({ hits: u.pathname.includes('subjects') ? [hit('Labor unions', 'subjects/sh2002006173', { collections: ['http://id.loc.gov/authorities/subjects/collection_Subdivisions'] }), hit('Labor unions', 'subjects/sh85136516', { variantLabels: ['Trade-unions', 'Organized labor'], broaders: ['Labor movement'] })]
    : [hit('Kilusang Mayo Uno (Organization)', 'names/n90654420', { rdftypes: ['CorporateName', 'Authority'], variantLabels: ['KMU'] }), hit('Some title', 'names/n1', { rdftypes: ['Title'] })] });
  const found = ok(call('searchLc', 'lcsh', 'labor & unions')); assert.deepEqual(found.map((x) => [x.heading, x.uri, x.use_for]), [['Labor unions', LC.uri, 'Trade-unions; Organized labor']]); assert.ok(g.asked.every((u) => u.startsWith('https://id.loc.gov/authorities/subjects/suggest2?q=labor%20%26%20unions&')));
  assert.deepEqual([ok(call('searchLc', 'people', 'KMU')).length, ok(call('searchLc', 'organizations', 'KMU')).length], [0, 1]); assert.deepEqual(ok(call('matchLc', 'lcsh', ['organized labor', 'nothing'])).map((x) => x?.heading ?? null), ['Labor unions', null]); assert.equal(call('searchLc', 'theme', 'x').ok, false);
});
test('a photo: people, organizations and places each from their own list, and folder notes sort themselves out', () => {
  const { g, call, folder, add, rec, one } = ready(), cat = (id) => ok(call('getCatalog', id)).rec;
  add('people', ['Sample, Ana', 'Sample Union']); add('theme', ['Theme A']); add('organizations', ['Sample Alliance']); assert.equal(add('organizations', ['Sample Union']).wrong.length, 1, 'one name, one list');
  const f = ok(folder({ theme: 'Theme A', people: 'Sample, Ana; Sample Union; sample alliance' })); assert.equal(rec(f).people, 'Sample, Ana; Sample Union; Sample Alliance');
  const id = ok(call('createCatalog', 'KMU', { title: 'S', access_level: 'Public', date: '1984', people: 'Sample, Ana; Sample Union; Sample Alliance', location: 'manila, metro manila', wanted: 'people: New Group\nlocation: Sample Street', notes: 'Pencil note' }));
  assert.deepEqual([cat(id).people, cat(id).organizations, cat(id).location, cat(id).administration, cat(id).notes], ['Sample, Ana; Sample Union', 'Sample Alliance', 'Manila, Metro Manila', 'Ferdinand E. Marcos', 'Pencil note']);
  assert.ok(call('createCatalog', 'EILER', { title: 'S', access_level: 'Public', location: 'Nowhere' }).errors.location);
  const u = one('people', 'Sample Union'); ok(call('saveHeading', u.id, { kind: 'organizations', heading: 'Sample Union (KMU)' }, u.version));
  assert.deepEqual([cat(id).people, cat(id).organizations, rec(f).people], ['Sample, Ana', 'Sample Alliance; Sample Union (KMU)', 'Sample, Ana; Sample Union (KMU); Sample Alliance']);
  add('organizations', ['New Group']); add('location', ['Sample Street']); assert.deepEqual([cat(id).organizations, cat(id).location, cat(id).wanted], ['Sample Alliance; Sample Union (KMU); New Group', 'Manila, Metro Manila; Sample Street', '']);
  ok(call('actCatalog', id, 'submit', '', cat(id).version)); ok(call('actCatalog', id, 'approve', '', cat(id).version));
  const t = g.tabs.get('Descriptions'), at = t.grid[1].indexOf('published'), line = t.grid.slice(2).find((r) => r[at]); line[at] = line[at].replace('Sample Street', 'Typed Before');
  const out = g.ask({ what: 'public' }); checkPublic(out); assert.deepEqual([out.approved[0].organizations, out.approved[0].location, out.approved[0].administration, 'notes' in out.approved[0]], ['Sample Alliance; Sample Union (KMU); New Group', 'Manila, Metro Manila; Typed Before', 'Ferdinand E. Marcos', false]); assert.ok(!JSON.stringify(out).includes('Pencil'));
});
test('the presidential administration follows the date', () => {
  const is = (date, said = '') => administrationFor(date, said);
  for (const [date, who] of [['1970-01-26', 'Ferdinand E. Marcos'], ['1986', 'Ferdinand E. Marcos; Corazon C. Aquino'], ['1986-05-01', 'Corazon C. Aquino'], ['1965', 'Diosdado Macapagal'], ['1965-12', 'Diosdado Macapagal; Ferdinand E. Marcos'], ['197X', 'Ferdinand E. Marcos'], ['1986/1992', 'Ferdinand E. Marcos; Corazon C. Aquino; Fidel V. Ramos'], ['2024', 'Ferdinand R. Marcos Jr.'], ['1925', ''], ['', '']]) assert.equal(is(date), who, date);
  assert.equal(is('1986', 'Corazon C. Aquino'), 'Corazon C. Aquino'); assert.equal(is('1990', 'Ferdinand E. Marcos'), 'Corazon C. Aquino'); assert.equal(is('', 'Fidel V. Ramos'), 'Fidel V. Ramos'); assert.equal(is('', 'Someone'), ''); assert.equal(is('1965', 'Ferdinand E. Marcos'), 'Ferdinand E. Marcos');
});
