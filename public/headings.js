// The Subject headings page of the public finding aids: which headings it lists, and the records under each.
// It is given only the records that anyone may see, and works from those. A heading that none of them uses is left out.
export const HEADING_FIELDS = ['theme', 'sub_theme', 'lcsh', 'people', 'organizations', 'location'];
const GROUPS = [['themes', 'Themes and sub-themes', ['theme', 'sub_theme']], ['lc', 'Library of Congress Subject Headings', ['lcsh']], ['people', 'Personalities', ['people']], ['organizations', 'Organizations', ['organizations']], ['places', 'Places', ['location']], ['topics', 'Other subjects', ['subject']]];

export const terms = (v) => [...new Set(String(v ?? '').split(';').map((x) => x.trim()).filter(Boolean))];
const plain = (v) => v.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const byName = (a, b) => plain(a.name).localeCompare(plain(b.name), 'en');

// `records` have { url, title, identifier, date, kind } and the text of each field. `list` is the authority list:
// [{ kind, heading, use_for, note, broader, related, source, uri }]. Gives the groups for the page, and the address of each heading.
export function headingsPage(records, list) {
  const known = new Map(list.map((h) => [h.kind + '|' + h.heading, h])), used = new Map(), taken = new Set();
  const add = (kind, name) => {
    const key = kind + '|' + name;
    if (!used.has(key)) {
      const base = `${kind.replace('_', '-')}-${plain(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'heading'}`;
      let id = base; for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id); used.set(key, { kind, name, id, records: [] });
    }
    return used.get(key);
  };
  for (const r of records) {
    for (const kind of HEADING_FIELDS) for (const name of terms(r[kind])) if (known.has(kind + '|' + name)) add(kind, name).records.push(r);
    for (const name of terms(r.subject)) add('subject', name).records.push(r);
  }
  // The theme above a sub-theme is listed too, so that nobody is sent to a heading that is not there.
  for (const h of [...used.values()]) if (h.kind === 'sub_theme') for (const name of terms(known.get('sub_theme|' + h.name).broader)) if (known.has('theme|' + name)) add('theme', name);

  const link = (kind, name) => { const h = used.get(kind + '|' + name); return h && { name, id: h.id }; };
  const groups = GROUPS.map(([id, title, kinds]) => {
    const rows = [...used.values()].filter((h) => kinds.includes(h.kind)).flatMap((h) => {
      const a = known.get(h.kind + '|' + h.name) || {}, below = [...used.values()].filter((x) => h.kind === 'theme' && x.kind === 'sub_theme' && terms(known.get('sub_theme|' + x.name).broader).includes(h.name));
      const row = { name: h.name, id: h.id, sub: h.kind === 'sub_theme', note: a.note || '', also: terms(a.use_for).join('; '), broader: h.kind === 'sub_theme' ? terms(a.broader).map((n) => link('theme', n)).filter(Boolean) : [],
        narrower: below.map((x) => ({ name: x.name, id: x.id })).sort(byName), related: [...new Set([...terms(a.related), ...list.filter((x) => used.has(x.kind + '|' + x.heading) && terms(x.related).includes(h.name)).map((x) => x.heading)])].filter((n) => n !== h.name).map((n) => [h.kind, ...HEADING_FIELDS].map((k) => link(k, n)).find(Boolean)).filter(Boolean),
        source: h.kind === 'subject' ? 'TGM' : a.source || (h.kind === 'lcsh' ? 'LC' : 'PLMA'), uri: a.uri || '',
        count: h.records.length, records: h.records.map(({ url, title, identifier, date, kind }) => ({ url, title, identifier, date, kind })) };
      return [row, ...terms(a.use_for).filter((n) => !used.has(h.kind + '|' + n)).map((name) => ({ name, see: { name: h.name, id: h.id } }))];
    }).sort(byName);
    const letters = [];
    for (const row of rows) {
      const first = plain(row.name)[0].toUpperCase(), letter = /[A-Z]/.test(first) ? first : '0-9';
      const last = letters.find((l) => l.letter === letter) || letters[letters.push({ letter, rows: [] }) - 1];
      last.rows.push(row);
    }
    return { id, title, count: rows.filter((r) => !r.see).length, letters };
  });
  const ids = Object.fromEntries([...HEADING_FIELDS, 'subject'].map((kind) => [kind, Object.fromEntries([...used.values()].filter((h) => h.kind === kind).map((h) => [h.name, h.id]))]));
  return { groups, ids };
}
