// Fits the rows of an old inventory to the questions of the forms: which column answers which question, how a cell has to be
// written, and what cannot be used. Nothing is dropped silently: what does not fit goes to the notes, or marks the row.
import { fieldsOf, holdsOf, isAsked, isRequired } from '../public/fields.js';
import { checkWith, findFor, plain, waiting, words, writeWanted } from '../public/heading-lists.js';

export const IMPORTS = {
  folder: { label: 'Folders of photographs or documents', one: 'folder', notes: 'notes' }, sheet: { label: 'Negatives, by contact sheet or sleeve', one: 'contact sheet', notes: 'notes' },
  print: { label: 'Individual photographs', one: 'photograph', notes: 'notes' },
  av: { label: 'Tapes and discs', one: 'tape or disc', notes: 'notes' }, object: { label: 'Objects, books and other items', one: 'item', notes: 'notes' }, box: { label: 'Boxes', one: 'box', notes: 'contents_summary' },
};
export const needed = (kind, holds) => questions(kind, holds).filter((f) => isRequired(f, { holds }) && !f.later);
export const BOX = '*box', NOTES = '*notes', SKIP = ''; // what a column can be besides the answer to a question

// Headings in PLMA's older lists that are worded differently from the forms.
const ALSO = {
  folder: { folder_title: ['title', 'folder title', 'folder', 'subject', 'description', 'contents'], doc_type: ['type', 'document type', 'type of document', 'types of documents', 'kind'], time_value: ['time value t p', 'value'], retention_period: ['retention', 'total retention', 'total retention period'], restrictions: ['condition', 'restrictions', 'restriction'], doc_count: ['number', 'no', 'no of documents', 'number of documents', 'count', 'quantity'], monitoring: ['status', 'monitoring', 'progress'], encoded_by: ['encoder'], entry_no: ['entry', 'entry number', 'entry id'], encode_date: ['date encoded', 'encoded date'], sort_date: ['date sorted'], photo_count: ['no of photographs', 'number of photographs', 'photos', 'no of photos', 'count', 'quantity'], theme: ['theme', 'subject'], lcsh: ['lcsh', 'lc subject heading', 'library of congress subject headings', 'subject headings'], people: ['personalities organizations of note', 'personalities', 'people'], enclosure_label: ['label', 'enclosure label'], notes: ['notes', 'remarks'], event_detail: ['event', 'event detail', 'description', 'title'], sub_theme: ['sub theme', 'particulars'] },
  sheet: { label_text: ['title or description', 'title', 'description', 'label', 'sleeve label'], strips: ['total no of negative strips', 'no of strips', 'strips', 'number of strips'], legacy_id: ['old id', 'id', 'identifier', 'objectid', 'old identifier'], date: ['date', 'year'], notes: ['notes', 'remarks'] },
  av: { media_format: ['physical media format', 'format', 'media', 'media format'], label_text: ['title label on item', 'title', 'label'], alt_title: ['alternative subtitle translated title', 'alternative title', 'subtitle'], content_type: ['category content type', 'category'], organizations: ['organization s union s alliance s', 'organizations', 'organization', 'union'], people: ['key figures speakers interviewees', 'speakers', 'people'], maker: ['director producer videographer documentor', 'director', 'producer', 'creator', 'videographer'], date: ['date year', 'date', 'year'], place: ['location event place', 'location', 'place', 'venue'], duration: ['duration runtime', 'duration', 'runtime', 'length'], language: ['language dialect', 'language'], condition: ['physical condition', 'condition'], condition_notes: ['condition preservation notes'], notes: ['general archival remarks', 'remarks', 'notes'], legacy_id: ['old identifier', 'identifier', 'id', 'old id'] },
  print: { description: ['title', 'description', 'content', 'subject'], label_text: ['caption', 'label', 'inscription', 'writing'], photo_format: ['format', 'type'], theme: ['theme'], people: ['personalities', 'people'], event_detail: ['event detail'], date: ['date', 'year'], photographer: ['creator'], legacy_id: ['old id', 'id', 'identifier', 'objectid', 'filename', 'photo no'], condition: ['physical condition'], notes: ['notes', 'remarks'] },
  object: { object_type: ['type', 'object type', 'kind'], label_text: ['title', 'name', 'item'], description: ['description'], maker: ['author', 'maker', 'creator', 'publisher'], date: ['date', 'year', 'period'], legacy_id: ['old identifier', 'identifier', 'id', 'old id', 'objectid'], pieces: ['count', 'quantity', 'copies'], condition: ['condition'], notes: ['notes', 'remarks'] },
  box: { sub_collection: ['sub collection', 'subcollection'], shelf_location: ['shelf', 'location', 'shelf location', 'room'], main_format: ['type', 'format', 'media'], container_type: ['container', 'container type'], contents_summary: ['contents', 'description', 'summary', 'title'], condition: ['condition'], quantity: ['quantity', 'count', 'no of items'], inventoried_by: ['inventoried by', 'encoded by'], date_inventoried: ['date inventoried', 'encode date'] },
};
const BOXES = ['box no', 'box', 'box number', 'box name', 'identify box name', 'box id', 'container id', 'container'];
const LEAVE_OUT = ['timestamp', 'email address', 'email', 'username'];

// Answers that an imported row may still miss. Nobody guesses them: the row is saved and marked.
export const forgive = (kind, data, errors) => { fieldsOf(kind).forEach((f) => { if (f.later && !data[f.name]) delete errors[f.name]; }); return errors; };

// The questions a column can answer. An imported box is always Staff only, so nobody is asked.
// `holds` is what the folders of a file hold.
export const questions = (kind, holds) => fieldsOf(kind).filter((f) => f.type !== 'wanted' && !['holds', 'folder_id'].includes(f.name) && isAsked(f, { holds }) && !(kind === 'box' && ['box_no', 'access_limit', 'listing_method'].includes(f.name)));

export function guess(kind, heads, holds) {
  const used = new Set(), fields = questions(kind, holds);
  const take = (t) => (used.has(t) ? '' : (used.add(t), t));
  const out = heads.map((h) => {
    const p = plain(h);
    if (LEAVE_OUT.includes(p) || !p) return p ? SKIP : NOTES;
    const f = fields.find((x) => plain(x.label) === p || plain(x.name) === p);
    return f ? take(f.name) : null;
  });
  heads.forEach((h, i) => { if (out[i] === null && BOXES.includes(plain(h))) out[i] = take(BOX) || null; });
  heads.forEach((h, i) => {
    if (out[i]) return;
    if (out[i] === SKIP && LEAVE_OUT.includes(plain(h))) return;
    const f = fields.find((x) => !used.has(x.name) && ALSO[kind][x.name]?.includes(plain(h)));
    out[i] = f ? take(f.name) : NOTES;
  });
  return out;
}

// The row of headings is the first one, near the top, that has the most cells filled in.
export function headRow(rows) {
  const filled = rows.slice(0, 10).map((r) => r.filter(Boolean).length);
  return Math.max(0, filled.indexOf(Math.max(...filled)));
}

const EMPTY = /^(n\/?\s?a\.?|none|nil|null|-+|\?+)$/i, UNDATED = /^(undated|u\.?d\.?|n\.?d\.?|no date|unknown)$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const month = (w) => MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1, two = (n) => String(n).padStart(2, '0');
// Gives 1986, 198X, 1986-05 or 1986-05-01, or '' when the words are not clearly a date.
export function readDate(v, dayFirst = false) {
  let m;
  if ((m = v.match(/^(\d{4}-\d{2}-\d{2})[T ]\d/))) return m[1];
  if (/^\d{3}[\dX]$|^\d{4}-\d{2}(-\d{2})?$/.test(v)) return v;
  if ((m = v.match(/^(\d{3})0'?s$/))) return m[1] + 'X';
  if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(\s|$)/))) {
    let [d, mo] = dayFirst ? [m[1], m[2]] : [m[2], m[1]];
    if (Number(mo) > 12) [d, mo] = [mo, d];
    return Number(mo) > 12 ? '' : `${m[3]}-${two(mo)}-${two(d)}`;
  }
  if ((m = v.match(/^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/)) && month(m[1])) return `${m[3]}-${two(month(m[1]))}-${two(m[2])}`;
  if ((m = v.match(/^(\d{1,2}) ([A-Za-z]{3,9})\.?,? (\d{4})$/)) && month(m[2])) return `${m[3]}-${two(month(m[2]))}-${two(m[1])}`;
  if ((m = v.match(/^([A-Za-z]{3,9})\.?,? (\d{4})$/)) && month(m[1])) return `${m[2]}-${two(month(m[1]))}`;
  return '';
}
const values = (f) => (f.options || []).map((o) => (Array.isArray(o) ? o[0] : o));
const option = (f, v) => values(f).find((o) => plain(o) === plain(v)) || f.short?.[plain(v)] || values(f).find((o) => o.includes(':') && plain(o.split(':')[0]) === plain(v));
export const choiceKey = (field, v) => field + '|' + plain(v);

// The words of one cell that are on the list of headings, and those that are not. Names are split at a comma only when
// every part is on the list, because a comma is also part of a name.
function fitHeadings(f, v, { find, choices }) {
  if (EMPTY.test(v)) return { on: [], off: [] };
  const known = (w) => findFor(find, f, w)?.heading || choices[choiceKey(f.name, w)];
  const on = [], off = [];
  for (const w of words(v.replace(/\s*\n\s*/g, '; '))) {
    const parts = known(w) ? [w] : w.split(',').map((x) => x.trim()).filter(Boolean);
    if (parts.every(known)) on.push(...parts.map(known)); else off.push(w);
  }
  return { on: [...new Set(on)], off };
}

// One cell as the form wants it: { value } or { left: true } when it does not fit.
function fitCell(f, v, { dayFirst, choices }) {
  if (f.options) {
    if (f.type === 'checks') {
      const parts = v.split(/[;,\n]/).map((x) => x.trim()).filter(Boolean), good = parts.map((p) => option(f, p));
      return { value: [...new Set(good.filter(Boolean))].join('; '), left: !EMPTY.test(v) && good.includes(undefined) };
    }
    const o = option(f, v) || choices[choiceKey(f.name, v)];
    return o ? { value: o } : { value: '', left: !EMPTY.test(v) };
  }
  if (EMPTY.test(v)) return { value: '' };
  if (f.type === 'year' || f.type === 'date') {
    if (UNDATED.test(v)) return { value: '' };
    const d = readDate(v, dayFirst) || (f.type === 'year' && readDate(v.replace(/^(c\.?|ca\.?|circa)\s*/i, '')));
    return d && valid(f.type, d) ? { value: d, left: /^c/i.test(v) } : { value: '', left: true };
  }
  if (f.type === 'int' || f.type === 'num') {
    const m = v.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/^(\d+(?:\.\d+)?)\s*(pcs?\.?|pieces?|photos?|photographs?|documents?|docs?\.?|prints?|strips?|items?|cm)?$/i);
    return m && (f.type === 'num' || /^\d{1,6}$/.test(m[1])) ? { value: m[1] } : { value: '', left: true };
  }
  return { value: f.type === 'area' ? v : v.replace(/\s*\n\s*/g, '; ') };
}
function valid(type, d) {
  if (type === 'date' && d.length !== 10) return false;
  if (d.length === 4) return true;
  const x = new Date(d.length === 7 ? d + '-01' : d);
  return !isNaN(x) && x.toISOString().startsWith(d);
}

// plan: { kind, heads, map, answers: { question: same answer for every row }, choices, dayFirst, find: finder() of the subject headings }
// Gives { box, data, problems: [text], moved: [heading], asked: [word] }. `moved` cells were put in the notes as they are, and
// `asked` are subject headings that are not on the list and wait for an admin.
export function fitRow(plan, cells) {
  const { kind, heads, map, answers } = plan, data = {}, moved = [], extra = [], wanted = [], fields = questions(kind, answers.holds), notes = IMPORTS[kind].notes;
  let box = '';
  heads.forEach((head, i) => {
    const to = map[i], v = (cells[i] || '').trim();
    if (!v || to === SKIP) return;
    if (to === BOX) { box = v; return; }
    const keep = () => { if (!EMPTY.test(v)) extra.push(`${head || 'Column ' + (i + 1)}: ${v}`); };
    if (to === NOTES) return keep();
    const f = fields.find((x) => x.name === to);
    if (f.type === 'heading') { const { on, off } = fitHeadings(f, v, plan); if (on.length) data[to] = [...new Set([...words(data[to]), ...on])].join('; '); off.forEach((w) => wanted.push([to, w])); return; }
    const { value, left } = fitCell(f, v, plan);
    if (value) data[to] = data[to] ? data[to] + '; ' + value : value;
    if (left) { keep(); moved.push(head); }
  });
  for (const f of fields) if (!data[f.name] && answers[f.name] && !wanted.some(([to]) => to === f.name)) data[f.name] = answers[f.name];
  if (kind === 'folder') data.holds = holdsOf(answers);
  if (data.time_value === 'Permanent') data.retention_period = 'Permanent';
  if (kind === 'object' && !data.description && data.label_text) data.description = data.label_text;
  if (extra.length) data[notes] = [data[notes], ...extra].filter(Boolean).join('\n');
  if (wanted.length) data.wanted = writeWanted(wanted);
  const { errors } = checkWith(plan.find, kind, { ...data, ...(kind === 'box' ? { box_no: '1', access_limit: 'Staff only', listing_method: 'Count only' } : {}) });
  forgive(kind, data, errors);
  return { box, data, moved, asked: wanted.map(([, w]) => w), problems: fields.filter((f) => errors[f.name]).map((f) => `${f.label}: ${errors[f.name] === 'Fill this in.' ? 'missing' : errors[f.name]}`) };
}

// The words in the file that are not on a form's list, so that someone can say what they mean.
export function unknownWords(plan, rows) {
  const out = new Map(), fields = questions(plan.kind, plan.answers?.holds);
  plan.map.forEach((to, i) => {
    const f = fields.find((x) => x.name === to);
    const add = (v) => { const key = choiceKey(to, v); out.set(key, { key, field: f, word: v, times: (out.get(key)?.times || 0) + 1 }); };
    if (f?.type === 'heading') return rows.forEach((r) => fitHeadings(f, (r[i] || '').trim(), { ...plan, choices: {} }).off.forEach(add));
    if (!f?.options || f.type === 'checks') return;
    rows.forEach((r) => { const v = (r[i] || '').trim(); if (v && !EMPTY.test(v) && !option(f, v)) add(v); });
  });
  return [...out.values()];
}

export const boxNumber = (name) => { const m = String(name).match(/(\d{1,3})(?!.*\d)/); return m && Number(m[1]) ? String(Number(m[1])) : ''; };

// Two records are probably the same when these answers match inside one box.
const SAME = { folder: ['theme', 'sub_theme', 'event_detail', 'year', 'month', 'day', 'enclosure_label', 'photo_count', 'folder_title', 'doc_type', 'doc_count'], sheet: ['label_text', 'legacy_id'], av: ['media_format', 'label_text', 'alt_title', 'legacy_id', 'date'], object: ['object_type', 'label_text', 'description', 'legacy_id', 'date'], print: ['label_text', 'description', 'legacy_id', 'date', 'event_detail'] };
export const likeness = (kind, box, r) => (kind === 'box' ? String(box) : [box, ...SAME[kind].map((n) => plain(r[n] || waiting(r, n).join(' ')))].join('|'));
