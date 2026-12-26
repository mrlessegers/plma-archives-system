// Subject headings: the lists that admins keep, and how an answer is checked against them.
// Themes and sub-themes are PLMA's own words. LC Subject Headings come from the Library of Congress. Names and places can be either.
import { check, fieldsOf } from './fields.js';

export const HEADINGS = {
  theme: { label: 'General Theme', many: 'General themes', sources: ['PLMA'] },
  sub_theme: { label: 'Sub-Theme', many: 'Sub-themes', sources: ['PLMA'] },
  lcsh: { label: 'LC Subject Heading', many: 'LC Subject Headings', sources: ['LC'] },
  people: { label: 'Personality', many: 'Personalities', sources: ['PLMA', 'LC'] },
  organizations: { label: 'Organization', many: 'Organizations', sources: ['PLMA', 'LC'] },
  location: { label: 'Place', many: 'Places', sources: ['PLMA', 'LC'] },
};
export const words = (v) => String(v || '').split(';').map((x) => x.trim()).filter(Boolean);
export const plain = (s) => { const v = String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return v.replace(/[^a-z0-9]+/g, ' ').trim() || v.trim(); };
// People and organizations were one list before. Some questions still take both: `also` names the second list.
export const TWIN = { people: 'organizations', organizations: 'people' };
export const kindsOf = (f) => [f.heads, ...(f.also || [])];
export const headingFields = (form) => fieldsOf(form).filter((f) => f.type === 'heading');

// Headings that are missing from a list wait in the answer "wanted", one on each line: "people: Sample name".
export const readWanted = (v) => String(v || '').split('\n').map((l) => l.match(/^(\w+): *(.*\S)/)).filter(Boolean).map((m) => [m[1], m[2].replace(/;/g, ',').slice(0, 200)]);
export const writeWanted = (lines) => [...new Set(lines.map(([f, w]) => `${f}: ${w}`))].join('\n');
export const waiting = (rec, field) => readWanted(rec?.wanted).filter(([f]) => f === field).map(([, w]) => w);
export const wantedText = (form, v) => readWanted(v).map(([f, w]) => `${fieldsOf(form).find((x) => x.name === f)?.label || f}: ${w}`).join('\n');

// Finds a heading by its own words, or by one of its other spellings.
export function finder(all) {
  const by = new Map();
  all.forEach((h) => by.set(h.kind + '|' + plain(h.heading), h));
  all.forEach((h) => words(h.use_for).forEach((w) => { const k = h.kind + '|' + plain(w); if (!by.has(k)) by.set(k, h); }));
  return (kind, word) => by.get(kind + '|' + plain(word));
}
export const findFor = (find, f, word) => kindsOf(f).map((k) => find(k, word)).find(Boolean);
// The question that a word belongs to: an organization under "People" goes to "Organizations", when the form asks for both.
function rightField(form, f, word, find) {
  if (!TWIN[f.heads] || findFor(find, f, word)) return f;
  const other = headingFields(form).find((x) => x.heads === TWIN[f.heads]);
  return (other && find(other.heads, word) && other) || f;
}
export function rehome(form, rec, find) {
  const out = {};
  for (const f of headingFields(form)) for (const w of words(rec[f.name])) {
    const to = rightField(form, f, w, find);
    if (to === f) continue;
    out[f.name] = words(out[f.name] ?? rec[f.name]).filter((x) => x !== w).join('; ');
    out[to.name] = [...new Set([...words(out[to.name] ?? rec[to.name]), w])].join('; ');
  }
  return out;
}
// A sub-theme without a theme above it can go with any theme.
export const fitsUnder = (sub, themes) => !sub?.broader || !themes.length || words(sub.broader).some((b) => themes.some((t) => plain(t) === plain(b)));

// Moves a missing heading into its answer once it is on the list. Gives the changed answers, or null.
export function settle(form, rec, find) {
  const out = {}, left = [];
  for (const [name, word] of readWanted(rec.wanted)) {
    const asked = headingFields(form).find((x) => x.name === name), f = asked && rightField(form, asked, word, find), h = f && findFor(find, f, word);
    if (!h) { if (f) left.push([name, word]); continue; }
    const now = words(out[f.name] ?? rec[f.name]);
    if (!now.includes(h.heading) && (f.many || !now.length)) out[f.name] = [...now, h.heading].join('; ');
  }
  const wanted = writeWanted(left);
  return wanted === (rec.wanted || '') ? null : { ...out, wanted };
}

// The form's own checks, and then the lists: `all` is every heading, or a finder() made from them. An answer that was already saved may stay as it is.
export function checkWith(all, form, input, before) {
  const { data, errors } = check(form, input), fields = headingFields(form);
  if (!all || !fields.length) return { data, errors };
  const find = typeof all === 'function' ? all : finder(all);
  Object.assign(data, settle(form, data, find));
  Object.assign(data, rehome(form, data, find));
  for (const f of fields) {
    const old = words(before?.[f.name]), off = [], got = words(data[f.name]).map((w) => { const h = findFor(find, f, w); if (!h && !old.includes(w)) off.push(w); return h ? h.heading : w; });
    data[f.name] = [...new Set(got)].join('; ');
    if (off.length) errors[f.name] = `Not on the list: ${off.join('; ').slice(0, 200)}. Pick a heading, or ask an admin to add it.`;
    else if (!f.many && got.length > 1) errors[f.name] = 'Pick only one.';
  }
  const themes = words(data.theme);
  if (fields.some((f) => f.name === 'sub_theme') && !errors.sub_theme) {
    const bad = words(data.sub_theme).map((w) => find('sub_theme', w)).find((h) => h && !fitsUnder(h, themes) && !(words(before?.sub_theme).includes(h.heading) && before.theme === data.theme));
    if (bad) errors.sub_theme = `"${bad.heading}" sits under ${words(bad.broader).join(' or ')}.`;
  }
  return { data, errors };
}
