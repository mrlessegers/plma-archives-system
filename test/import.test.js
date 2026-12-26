// Importing old inventories, with made-up files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fakeGoogle } from './fake-google.js';
import { ACC, BOX } from './helpers.js';
import { fitRow, guess, headRow, boxNumber, likeness, readDate, unknownWords } from '../sheet/import-fit.js';
import { finder } from '../public/heading-lists.js';
import { parseCsv } from '../sheet/read-file.js';

const ok = (r) => { assert.equal(r?.ok, true, JSON.stringify(r)); return r.result; };
function ready() {
  const g = fakeGoogle(); g.answers.push('Test Admin', ''); g.run('setupSignIn()');
  const call = (...c) => g.form(c)[0], no = ok(call('createAccession', ACC)); ok(call('act', no, 'clear', '', 1)); ok(call('createBox', no, BOX));
  ok(call('addHeadings', { kind: 'theme', items: ['A', 'B', 'C', 'D', 'By hand', 'Changed'].map((heading) => ({ heading })) }));
  const send = (kind, rows, more) => ({ part: randomUUID(), batch: 'b'.repeat(8) + '-0000-0000-0000-000000000000', file: 'old.csv', accession: no, kind, rows, ...more });
  return { g, call, no, send, count: (k) => g.run(`open('${k}').rows().length`) };
}
const F = (theme, box = '1') => ({ box, data: { theme, photo_count: '3' } });

test('CSV: quotes, line breaks, other separators', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""\nz", 2 \r\n'), [['a', 'b'], ['x, "y"\nz', '2']]);
  assert.deepEqual(parseCsv('a;b;c\n1,5;2;\n'), [['a', 'b', 'c'], ['1,5', '2', '']]); assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
});
test('the headings of PLMA\'s older lists find their questions', () => {
  assert.deepEqual(guess('folder', ['Box No.', 'Record Group No.', 'General Theme', 'Particulars 1 (Sub-Theme)', 'Particulars 2 (Event Detail)', 'Personalities/Organizations of Note', 'No. of Photographs', 'Year', 'Month', 'Day', 'Label on Original Enclosure', 'Sorted By', 'Sort Date', 'Encoded By', 'Encode Date', 'Archivist Notes']),
    ['*box', 'record_group', 'theme', 'sub_theme', 'event_detail', 'people', 'photo_count', 'year', 'month', 'day', 'enclosure_label', 'sorted_by', 'sort_date', 'encoded_by', 'encode_date', 'notes']);
  assert.deepEqual(guess('folder', ['Box', 'Title', 'Type', 'Number', 'Status', 'Sorted By', 'Sort Date', 'Encoded By', 'Encode Date'], 'Documents'), ['*box', 'folder_title', 'doc_type', 'doc_count', 'monitoring', 'sorted_by', 'sort_date', 'encoded_by', 'encode_date']);
  assert.deepEqual(guess('sheet', ['Timestamp', 'Photo of Negative Sleeve', 'Title or Description', 'Total No. of Negative Strips', 'Next Step', 'Count']), ['', '*notes', 'label_text', 'strips', 'next_step', '*notes']);
  assert.deepEqual(guess('av', ['Timestamp', 'Email Address', 'Identify Box Name', 'Physical Media Format', 'Title / Label on Item', 'Alternative/Subtitle/Translated Title', 'Category/Content Type', 'Organization(s)/Union(s)/Alliance(s)', 'Key Figures/Speakers/Interviewees', 'Director/Producer/Videographer/Documentor', 'Date/Year', 'Location/Event Place', 'Duration/Runtime', 'Language/Dialect', 'Physical Condition', 'Condition/Preservation Notes', 'General Archival Remarks', 'Old Identifier']),
    ['', '', '*box', 'media_format', 'label_text', 'alt_title', 'content_type', 'organizations', 'people', 'maker', 'date', 'place', 'duration', 'language', 'condition', 'condition_notes', 'notes', 'legacy_id']);
  assert.equal(headRow([['PLMA list'], [], ['Box', 'Title', 'Year'], ['1', 'A', '']]), 2);
});
test('dates and box names', () => {
  for (const [a, b] of [['1986', '1986'], ['198X', '198X'], ['1980s', '198X'], ['May 1, 1986', '1986-05-01'], ['1 May 1986', '1986-05-01'], ['Aug 1986', '1986-08'], ['3/4/1986', '1986-03-04'], ['25/4/1986', '1986-04-25'], ['4/25/1986 10:30:00', '1986-04-25'], ['sometime', ''], ['86', ''], ['13/13/1986', '']]) assert.equal(readDate(a), b, a);
  assert.equal(readDate('3/4/1986', true), '1986-04-03');
  for (const [a, b] of [['Box 12', '12'], ['KMU-BOX-007', '7'], ['EILER A', ''], ['0', '']]) assert.equal(boxNumber(a), b, a);
});
test('a row: what does not fit goes to the notes, and a missing answer is a problem', () => {
  const heads = ['Box', 'Format', 'Title', 'Date', 'Condition', 'Problems', 'Extra'], plan = { kind: 'av', heads, map: ['*box', 'media_format', 'label_text', 'date', 'condition', 'problems', '*notes'], answers: {}, choices: {}, dayFirst: false, find: finder([]) };
  const r = fitRow(plan, ['Box 2', 'betamax', 'Rally\n1986', 'c. 1986', 'good', 'Record tab removed; odd', 'N/A']);
  assert.deepEqual([r.box, r.problems, r.data.media_format, r.data.date, r.data.condition], ['Box 2', [], 'Betamax', '1986', 'Good: clean, intact, no visible defects']); assert.equal(r.data.notes, 'Date: c. 1986\nProblems: Record tab removed; odd');
  const bad = ['Box 2', 'Beta tape', 'x', 'Feb 30, 1986', '', '', '']; assert.deepEqual(fitRow(plan, bad).problems, ['Physical media format: missing', 'Physical condition: missing']); assert.match(fitRow(plan, bad).data.notes, /Beta tape\nDate: Feb 30, 1986/);
  const [word] = unknownWords(plan, [bad, bad]); assert.deepEqual([word.word, word.times], ['Beta tape', 2]);
  assert.equal(fitRow({ ...plan, choices: { [word.key]: 'Betamax' }, answers: { condition: 'Good: clean, intact, no visible defects' } }, bad).problems.length, 0);
  assert.equal(likeness('av', 'B', { label_text: 'A  b!' }), likeness('av', 'B', { label_text: 'a B' }));
});
test('saving: numbers go on, history is written, a repeated part is saved once, nothing is overwritten', () => {
  const { call, send, count, no } = ready();
  ok(call('createRecord', 'folder', 'KMU-BOX-001', { theme: 'By hand' }));
  const p = send('folder', [F('A'), F('B')]); assert.deepEqual(ok(call('importRows', p)).ids, ['KMU-BOX-001-F02', 'KMU-BOX-001-F03']); assert.deepEqual(ok(call('importRows', p)).ids.length, 2); assert.equal(count('folder'), 3);
  assert.deepEqual(ok(call('importRows', send('sheet', [{ box: '1', data: { label_text: 'x', strips: '1' } }]))).ids, ['KMU-BOX-001-0001']); assert.deepEqual(ok(call('importRows', send('object', [{ box: '1', data: { object_type: 'Flag', description: 'x', condition: 'Good' } }]))).ids, ['KMU-BOX-001-0002']);
  const log = ok(call('getAccession', no)).log.filter((l) => l.action === 'Imported'); assert.equal(log[0].notes, '2 folders from "old.csv": KMU-BOX-001-F02 to KMU-BOX-001-F03'); assert.equal(log[0].by, 'Test Admin');
  const before = count('folder');
  for (const rows of [[F('A'), F('B', '9')], [F('A'), F('')], [F('A'), F('B', 'x')], [], [null], Array(201).fill(F('A'))]) assert.equal(call('importRows', send('folder', rows)).ok, false);
  assert.match(call('importRows', send('box', [{ box: '1', data: BOX }])).message, /already exists/); assert.equal(call('importRows', send('photo', [F('A')])).ok, false); assert.equal(call('importRows', null).ok, false); assert.equal(call('importRows', send('folder', [F('A')], { accession: '1999.001' })).ok, false);
  assert.equal(count('folder'), before);
  ok(call('importRows', send('box', [{ box: '2', data: { ...BOX, box_no: '5', access_limit: 'Approved researchers' } }]))); const b = ok(call('listBoxes'))[1]; assert.deepEqual([b.container_id, b.box_no, b.access_limit], ['KMU-BOX-002', '2', 'Staff only']);
});
test('undo: takes out the whole import, but not what someone has used since', () => {
  const { call, send, count } = ready();
  ok(call('importRows', send('box', [2, 3].map((n) => ({ box: String(n), data: BOX }))))); ok(call('importRows', send('folder', [F('A', '2'), F('B', '3'), F('C', '3'), F('D', '1')])));
  const folder = ok(call('getRecord', 'folder', 'KMU-BOX-002-F01')).rec; ok(call('updateRecord', 'folder', folder.id, { theme: 'Changed' }, folder.version)); ok(call('addPhoto', 'KMU-BOX-001-F01', 'a.jpg', '/9j/AAAA'));
  const [one] = ok(call('listImports')); assert.deepEqual([one.counts, one.file, one.undone], [{ box: 2, folder: 4 }, 'old.csv', '']);
  assert.deepEqual(ok(call('undoImport', one.batch)), { removed: 3, kept: ['KMU-BOX-002-F01', 'KMU-BOX-001-F01', 'KMU-BOX-002'] });
  assert.deepEqual([count('box'), count('folder')], [2, 2]); assert.equal(ok(call('listImports'))[0].kept, 3); assert.equal(call('importRows', send('folder', [F('A')])).ok, false, 'an undone import stays closed');
  assert.equal(call('undoImport', 'nope').ok, false);
});
test('only admins can import', () => {
  const { g, call, send } = ready(); ok(call('saveStaff', { name: 'S', email: 's@example.org', role: 'staff' })); g.user = 's@example.org';
  for (const c of [['importRows', send('folder', [F('A')])], ['listImports'], ['undoImport', 'x']]) assert.equal(call(...c).error, 'role');
});
test('themes and names: matched with the list, and the others wait for an admin', () => {
  const all = [{ id: '1', kind: 'theme', heading: 'Theme A', use_for: 'Old A' }, { id: '2', kind: 'people', heading: 'Sample, Ana', use_for: '' }, { id: '3', kind: 'people', heading: 'Union B', use_for: 'UB' }, { id: '4', kind: 'people', heading: 'Union C', use_for: '' }];
  const plan = { kind: 'folder', heads: ['Theme', 'People'], map: ['theme', 'people'], answers: { theme: 'Theme A' }, choices: {}, find: finder(all) };
  const r = fitRow(plan, ['old a', 'sample, ana; ub, Union C; Someone, New']); assert.deepEqual([r.data.theme, r.data.people, r.data.wanted, r.asked, r.problems], ['Theme A', 'Sample, Ana; Union B; Union C', 'people: Someone, New', ['Someone, New'], []]);
  const q = fitRow(plan, ['Theme Z', '']); assert.deepEqual([q.data.theme, q.data.wanted, q.problems], [undefined, 'theme: Theme Z', []]);
  const [w] = unknownWords(plan, [['Theme Z', '']]); assert.equal(fitRow({ ...plan, choices: { [w.key]: 'Theme A' } }, ['Theme Z', '']).data.theme, 'Theme A');
  assert.equal(guess('folder', ['Library of Congress Subject Headings'])[0], 'lcsh');
});

test('folders of documents: the time value may wait, and is not guessed', () => {
  const { g, call, send } = ready(), row = (data) => ({ box: '1', data: { holds: 'Documents', folder_title: 'Sample', ...data } });
  ok(call('importRows', send('folder', [row({}), row({ time_value: 'Permanent' })])));
  assert.deepEqual([...g.run("open('folder').rows().map((r) => r.time_value + '|' + r.retention_period)")], ['|', 'Permanent|Permanent']);
  assert.equal(call('importRows', send('folder', [{ box: '1', data: { holds: 'Documents' } }])).ok, false);
  const plan = { kind: 'folder', heads: ['Title', 'Time Value'], map: ['folder_title', 'time_value'], answers: { holds: 'Documents' }, choices: {}, find: finder([]) };
  assert.deepEqual([fitRow(plan, ['Sample', 'T']).data.time_value, fitRow(plan, ['Sample', '']).problems, fitRow(plan, ['', 'P']).problems], ['Temporary', [], ['Title: missing']]);
});

test('a Sheet from before gets the new folder columns at the end, and its rows stay as they are', () => {
  const { g, call } = ready(); ok(call('createRecord', 'folder', 'KMU-BOX-001', { theme: 'A', photo_count: '3', notes: 'Kept' }));
  const tab = g.tabs.get('Folders'), at = tab.grid[1].indexOf('holds'); tab.grid.forEach((r) => r.splice(at));
  const before = JSON.stringify(tab.grid); g.run("set('layout', '2')");
  const r = ok(call('listRecords', 'folder'));
  assert.equal(JSON.stringify(tab.grid.map((x) => x.slice(0, at))), before);
  assert.deepEqual([...tab.grid[1].slice(at)], ['holds', 'folder_title', 'doc_type', 'doc_count', 'time_value', 'retention_period', 'restrictions', 'monitoring', 'encoded_by', 'encode_date', 'entry_no']);
  assert.deepEqual([r[0].theme, r[0].notes, r[0].holds || ''], ['A', 'Kept', '']);
});

test('photographs with their own entry: a new tab, one run of numbers, import and undo', () => {
  const { g, call, send } = ready(), made = ['Individual photographs', 'Arrangement list', 'Final files'], columns = made.map((t) => [...g.tabs.get(t).grid[1]]); made.forEach((t) => g.tabs.delete(t)); g.run("set('layout', '3')");
  assert.equal(ok(call('createRecord', 'print', 'KMU-BOX-001', { description: 'Sample' })), 'KMU-BOX-001-0001');
  assert.deepEqual(made.map((t) => [...g.tabs.get(t).grid[1]]), columns); assert.ok(made.every((t) => g.tabs.get(t).grid[0].every(Boolean)), 'every column has a question');
  assert.deepEqual(guess('print', ['Box', 'Title', 'Caption', 'Date', 'Photographer']), ['*box', 'description', 'label_text', 'date', 'photographer']);
  const s = send('print', [{ box: '1', data: { description: 'Second', theme: 'A' } }]); assert.deepEqual(ok(call('importRows', s)).ids, ['KMU-BOX-001-0002']);
  assert.equal(ok(call('undoImport', s.batch)).removed, 1);
  ok(call('addPhoto', 'KMU-BOX-001-0001', 'a.jpg', '/9j/AAAA'));
});
