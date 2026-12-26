// Inventory Search: one box that looks through every inventory. For admins.
import { h } from './preact.js';
import { COLLECTIONS, collectionName, fieldsOf } from './fields.js';
import { plain } from './heading-lists.js';
import { LISTED, nameOfRecord } from './waiting.js';
import { bar, button, chips, head, link, need, note, pickOne, table } from './parts.js';
import { plural } from './ui.js';

const LEVELS = [['accession', 'Accessions'], ['bulk', 'Bulk counts'], ['box', 'Boxes'], ['folder', 'Folders'], ['item', 'Items']];
const WORDS = { accession: 'Accession', bulk: 'Bulk count', box: 'Box', folder: 'Folder', sheet: 'Contact sheet', print: 'Photograph', av: 'Tape or disc', object: 'Item' };
const SHOWN = 200;
// Every saved field of a record is searched: the answers on its form, and what the system adds, such as its
// accession, its box, its status and who last changed it. Accents, capitals and punctuation do not matter.
const ADDED = { accession_no: 'Accession', container_id: 'Box', parent: 'In box', status: 'Status', objectid: 'Description', stage_path: 'Stages', box_stage: 'Stage of the box', removed_why: 'Why it was removed', updated_by: 'Changed by', updated_at: 'Changed on' };
function entry(kind, form, id, code, r, title) {
  const asked = Object.fromEntries(fieldsOf(form).map((f) => [f.name, f]));
  // A choice is found by what is saved and by the words the form shows for it.
  const words = (name, v) => { const pick = Array.isArray(asked[name]?.options) && asked[name].options.find((o) => Array.isArray(o) && o[0] === v); return pick ? `${pick[1]} (${v})` : String(v); };
  const parts = [['ID', id], ['Collection', `${collectionName(code)} ${code}`], ...Object.entries(r).filter(([name, v]) => v !== '' && v != null && !['id', 'version', 'collection_code', 'boxes_done', 'boxes_counted'].includes(name))
    .map(([name, v]) => [asked[name]?.label || ADDED[name] || name.replaceAll('_', ' '), words(name, v)])];
  const said = parts.map(([label, value]) => [label, value, ` ${plain(value)} `]);
  return { kind, level: LISTED.includes(kind) && kind !== 'folder' ? 'item' : kind, id, code, title, said, all: said.map((x) => x[2]).join('') };
}
function everything({ list, boxes, recs, bulk }) {
  const code = (no) => list.find((a) => a.accession_no === no)?.collection_code || '';
  return [...list.map((a) => entry('accession', 'accession', a.accession_no, a.collection_code, a, a.source_name)),
    ...bulk.map((b) => entry('bulk', 'bulk', b.accession_no, code(b.accession_no), b, b.rough_extent)),
    ...boxes.map((b) => entry('box', 'box', b.container_id, b.collection_code, b, b.contents_summary)),
    ...LISTED.flatMap((k) => recs[k].filter((r) => r.status !== 'Removed').map((r) => entry(k, k, r.id, r.collection_code, r, nameOfRecord(r))))];
}
const openIt = (nav, r) => (r.kind === 'accession' ? nav('acc', { aid: r.id }) : r.kind === 'bulk' ? nav('manifest', { mStage: 2, aid: r.id, mTab: 'bulk', mMsg: '' }) : r.kind === 'box' ? nav('folders', { x: r.id }) : nav('entry', { x: `${r.kind}-${r.id}` }));

export function searchPage(app, nav) {
  const title = 'Inventory Search';
  if (app.props.role !== 'admin') return h('div', { class: 'stack narrow' }, head({ title }), note('Only admins can open this page.'));
  const { st, recs, boxes, list } = app.data();
  if (!boxes || !st.bulk || LISTED.some((k) => !recs[k])) return need(app);
  const q = st.q || '', coll = st.qc || '', level = st.ql || '', words = q.split(/\s+/).filter(Boolean).map((w) => plain(w));
  const asked = words.length > 0 || coll || level;
  const found = asked ? everything({ list, boxes, recs, bulk: st.bulk }).filter((r) => (!coll || r.code === coll) && words.every((w) => r.all.includes(w))) : [];
  const shown = found.filter((r) => !level || r.level === level);
  // Which answers the words were found in, so it is clear why a record is listed.
  const why = (r) => r.said.filter(([label, , p]) => label !== 'ID' && label !== 'Collection' && words.some((w) => p.includes(w))).slice(0, 2).map(([label, value]) => h('div', null, h('span', { class: 'note' }, `${label}: `), value.length > 90 ? value.slice(0, 90) + '…' : value));
  return h('div', { class: 'stack' }, head({ title, lead: 'Looks through every field of every inventory: accessions, bulk counts, boxes, folders and single items.' }),
    h('div', { class: 'save-bar end' }, h('label', { class: 'fld grow' }, 'Search for', h('input', { type: 'search', value: q, autocomplete: 'off', placeholder: 'A word, a name, a year or a box number', onInput: (e) => app.setState({ q: e.target.value }) })),
      pickOne('Collection', coll, [['', 'All collections'], ...COLLECTIONS], (v) => app.setState({ qc: v })), asked && button('Clear', () => app.setState({ q: '', qc: '', ql: '' }))),
    chips([['', 'All'], ...LEVELS].map(([k, label]) => ({ label: asked ? `${label} (${found.filter((r) => !k || r.level === k).length})` : label, on: level === k, go: () => app.setState({ ql: k }) }))),
    !asked ? note('Type something, or pick a collection or a level.') : [note(plural(shown.length, 'record') + ' found.' + (shown.length > SHOWN ? ` The first ${SHOWN} are shown. Add a word to narrow it down.` : '')),
      shown.length > 0 && table(['Record', 'Level', 'Collection', 'What it is', 'Found in'], shown.slice(0, SHOWN).map((r) => [link(r.id, openIt(nav, r)), WORDS[r.kind], collectionName(r.code), r.title, why(r)]), 820)]);
}
