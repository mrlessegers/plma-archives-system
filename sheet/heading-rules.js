// The lists of subject headings: adding, changing, and putting them right in the records. Runs in the Sheet's script.
// Records hold the words of a heading, so a changed heading is changed in every record too. Only admins get here.
import { HEADINGS, TWIN, finder, findFor, kindsOf, fitsUnder, headingFields, plain, readWanted, settle, waiting, words, writeWanted } from '../public/heading-lists.js';

const HELD = ['folder', 'print', 'av', 'catalog'], MAX = 500, LONG = 200;
const LC = /^https?:\/\/id\.loc\.gov\/authorities\/(subjects|names)\/[a-z]+\d+$/;
const SEEN = ['id', 'version', 'kind', 'heading', 'source', 'uri', 'use_for', 'broader', 'related', 'note', 'shown'];
const tidy = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const same = (a, b) => plain(a) === plain(b);
const swap = (list, old, now) => [...new Set(words(list).map((w) => (same(w, old) ? now : w)).filter(Boolean))].join('; ');

// `remove(kind, ids)` deletes rows. `rewrite(kind, change)` puts what change(row) gives into the tab, without a new version,
// so nobody's open form is refused. A form that still holds the old words is put right when it is saved.
export function makeHeadings({ repo, remove, rewrite, who, newId, now = () => new Date() }) {
  const refuse = (message, errors) => { throw Object.assign(new Error(message), { status: 422, errors }); };
  const all = () => repo.list('heading'), stamp = () => ({ updated_by: who, updated_at: now().toISOString() });
  const event = (id, action, notes = '') => ({ op: 'insert', kind: 'event', id: newId(), data: { parent: 'heading:' + id, at: now().toISOString(), action, notes, by: who } });
  const change = (r, data) => ({ op: 'update', kind: 'heading', id: r.id, version: r.version, data: { ...data, ...stamp() } });
  const need = (id) => repo.get('heading', String(id || '')) || refuse('That heading is not on the list any more. Reload the page.');
  const realKind = (kind) => { if (!Object.hasOwn(HEADINGS, String(kind))) refuse('Pick a kind of heading.'); return kind; };

  // An approved description is changed in its approved wording as well: an admin decides on headings, and approves them this way.
  const everywhere = (turn) => HELD.reduce((n, form) => {
    rewrite(form, (r) => {
      const out = turn(form, r) || {};
      if (r.published) { let p; try { p = JSON.parse(r.published); } catch { p = null; } const q = p && turn(form, p); if (q) out.published = JSON.stringify({ ...p, ...q }); }
      if (!Object.keys(out).length) return null;
      n++;
      return out;
    });
    return n;
  }, 0);
  const settleAll = () => { const find = finder(all()); return everywhere((form, r) => settle(form, r, find)); };
  const replaceIn = (kind, old, now) => everywhere((form, r) => {
    const out = {};
    headingFields(form).filter((f) => kindsOf(f).includes(kind)).forEach((f) => { const next = swap(r[f.name], old, now); if (words(r[f.name]).some((w) => same(w, old)) && next !== r[f.name]) out[f.name] = next; });
    return Object.keys(out).length ? out : null;
  });

  // A name that turns out to be an organization, or the other way round, goes to that question where a form asks for both.
  const moveIn = (from, to, name) => everywhere((form, r) => {
    const fields = headingFields(form), old = fields.find((f) => f.heads === from && !kindsOf(f).includes(to)), next = fields.find((f) => f.heads === to);
    if (!old || !next || !words(r[old.name]).includes(name)) return null;
    return { [old.name]: words(r[old.name]).filter((w) => w !== name).join('; '), [next.name]: [...new Set([...words(r[next.name]), name])].join('; ') };
  });

  // What an admin may write about a heading. `rows` is the whole list, and `mine` the heading that is being changed.
  const checked = (kind, input, rows, find, mine) => {
    const text = (k) => tidy(input?.[k]), errors = {}, uses = (list) => [...new Set(words(tidy(list)))];
    const d = { kind, heading: text('heading'), source: HEADINGS[kind].sources.includes(text('source')) ? text('source') : HEADINGS[kind].sources[0], uri: text('uri'), use_for: '', broader: '', related: '', note: text('note'), shown: text('shown') === 'No' ? 'No' : 'Yes' };
    if (!d.heading) errors.heading = 'Fill this in.'; else if (d.heading.length > LONG || /[;<>]/.test(d.heading)) errors.heading = `Use up to ${LONG} letters, without ; < or >.`;
    if (d.source === 'LC' && !LC.test(d.uri)) errors.heading = 'Pick this heading from the Library of Congress search.';
    if (d.source === 'PLMA') d.uri = '';
    if (mine?.source === 'LC' && d.source === 'LC' && mine.uri === d.uri && mine.heading !== d.heading) errors.heading = 'An LC heading keeps the wording of the Library of Congress.';
    const taken = (w) => { const h = find(kind, w) || (TWIN[kind] && find(TWIN[kind], w)); return h && h.id !== mine?.id ? h : null; }, dup = d.heading && taken(d.heading);
    if (dup) errors.heading = dup.kind !== kind ? `This is already on the list of ${HEADINGS[dup.kind].many.toLowerCase()}. Change it there.` : same(dup.heading, d.heading) ? 'This heading is already on the list.' : `This is already another spelling of "${dup.heading}".`;
    const other = uses(input?.use_for).filter((w) => !same(w, d.heading));
    const clash = other.map((w) => [w, taken(w)]).find(([, h]) => h);
    if (clash) errors.use_for = `"${clash[0]}" already belongs to "${clash[1].heading}".`;
    if (/[<>]/.test(other.join() + d.note) || other.join('; ').length > 2000 || d.note.length > 2000) errors.note = 'Keep the note and the other spellings short, without < or >.';
    d.use_for = other.join('; ');
    if (kind === 'sub_theme') { const up = uses(input?.broader).map((w) => [w, find('theme', w)]), off = up.find(([, h]) => !h); if (off) errors.broader = `"${off[0]}" is not a general theme on the list.`; else d.broader = [...new Set(up.map(([, h]) => h.heading))].join('; '); }
    const near = uses(input?.related), lost = near.find((w) => !rows.some((h) => same(h.heading, w)));
    if (lost) errors.related = `"${lost}" is not on the list.`; else d.related = near.map((w) => rows.find((h) => same(h.heading, w)).heading).filter((w) => w !== d.heading).join('; ');
    return { d, errors };
  };

  return {
    listHeadings: () => all().map((h) => Object.fromEntries(SEEN.map((k) => [k, h[k] ?? '']))),

    // How many records use each heading, and which missing ones staff asked for.
    listHeadingUse() {
      const find = finder(all()), uses = {}, asked = new Map();
      HELD.forEach((form) => repo.list(form).filter((r) => r.status !== 'Removed').forEach((r) => {
        const fields = headingFields(form), kinds = Object.fromEntries(headingFields(form).map((f) => [f.name, f.heads])), id = r.id || r.objectid;
        new Set(fields.flatMap((f) => words(r[f.name]).map((w) => findFor(find, f, w)?.id))).forEach((x) => { if (x) uses[x] = (uses[x] || 0) + 1; });
        readWanted(r.wanted).forEach(([f, word]) => {
          if (!kinds[f]) return;
          const key = kinds[f] + '|' + plain(word), one = asked.get(key) || { kind: kinds[f], word, count: 0, records: [], themes: [], by: r.updated_by };
          one.count++;
          if (one.records.length < 5) one.records.push(id);
          words(r.theme).forEach((t) => { if (!one.themes.includes(t)) one.themes.push(t); });
          asked.set(key, one);
        });
      }));
      return { uses, waiting: [...asked.values()] };
    },

    // Adds many at once. What is already there is left alone, and a sub-theme that is there gets one more theme above it.
    addHeadings({ kind, items, broader = '', related = '' } = {}) {
      realKind(kind);
      if (!Array.isArray(items) || !items.length || items.length > MAX) refuse(`Add 1 to ${MAX} headings at a time.`);
      const rows = all(), ops = new Map(), added = [], already = [], wrong = [];
      let find = finder(rows), next = Math.max(0, ...rows.map((r) => Number(r.id.match(/^H-(\d+)$/)?.[1] || 0)));
      const base = checked(kind, { heading: '\u2026', source: 'PLMA', broader, related }, rows, find).errors;
      if (base.broader || base.related) refuse(base.broader || base.related);
      items.forEach((item) => {
        const name = tidy(item?.heading), there = name && find(kind, name);
        if (there) {
          const more = words(tidy(broader)).filter((b) => !fitsUnder(there, [b]));
          if (more.length && !ops.has(there.id)) { ops.set(there.id, [change(there, { broader: [...words(there.broader), ...more].join('; ') }), event(there.id, 'Edited', 'Also under: ' + more.join('; '))]); }
          return void already.push(there.heading);
        }
        // Another spelling that is taken is left out here, so that one clash does not stop the heading.
        const free = words(tidy(item?.use_for)).filter((w) => !find(kind, w) && !(TWIN[kind] && find(TWIN[kind], w))).join('; ');
        const { d, errors } = checked(kind, { ...item, use_for: free, broader, related }, rows, find);
        if (Object.keys(errors).length) return void wrong.push({ heading: name.slice(0, LONG), why: Object.values(errors)[0] });
        const id = 'H-' + String(++next).padStart(4, '0');
        ops.set(id, [{ op: 'insert', kind: 'heading', id, data: { id, ...d, ...stamp() } }, event(id, 'Added', d.heading)]);
        rows.push({ id, ...d }); find = finder(rows); added.push(d.heading);
      });
      if (ops.size) repo.commit([...ops.values()].flat());
      return { added, already, wrong, records: added.length ? settleAll() : 0 };
    },

    saveHeading(id, input, version) {
      const before = need(id), rows = all(), kind = TWIN[before.kind] && input?.kind === TWIN[before.kind] ? input.kind : before.kind, { d, errors } = checked(kind, { ...before, ...input }, rows, finder(rows), before);
      if (before.version !== Number(version)) refuse('Someone else changed this heading while you had it open. Reload the page and try again.');
      if (Object.keys(errors).length) refuse('Some answers need fixing.', errors);
      const renamed = before.heading !== d.heading;
      // The old words stay as another spelling, so that they still lead to this heading.
      if (renamed && !same(before.heading, d.heading) && input.forget !== 'Yes') d.use_for = [...words(d.use_for).filter((w) => !same(w, before.heading)), before.heading].join('; ');
      repo.commit([change(before, d), event(id, renamed ? 'Renamed' : 'Edited', (renamed ? `${before.heading} is now ${d.heading}` : d.heading) + (kind !== before.kind ? `, now under ${HEADINGS[kind].many}` : '')),
        ...(renamed ? rows.filter((r) => r.id !== id).map((r) => pointers(r, before, d.heading)).filter(Boolean) : [])]);
      const named = renamed ? replaceIn(before.kind, before.heading, d.heading) : 0, moved = kind !== before.kind ? moveIn(before.kind, kind, d.heading) : 0;
      return { records: Math.max(named, moved) + settleAll() };
    },

    // Takes a heading off the list. When records use it, another one must take its place.
    removeHeading(id, into) {
      const h = need(id), to = into ? need(into) : null;
      if (to && (to.id === h.id || to.kind !== h.kind)) refuse('Pick another heading of the same kind.');
      if (!to && this.listHeadingUse().uses[h.id]) refuse(`Records use "${h.heading}". Pick the heading that takes its place.`);
      const rows = all().filter((r) => r.id !== h.id), point = (r) => pointers(r, h, to ? to.heading : '');
      const kept = to && change(to, { ...(point(to)?.data || {}), use_for: [...new Set([...words(to.use_for), h.heading, ...words(h.use_for)])].filter((w) => !same(w, to.heading)).join('; ') });
      // The list still has both while the records change, so if Google stops halfway, doing it again finishes the work.
      const records = to ? replaceIn(h.kind, h.heading, to.heading) : 0;
      remove('heading', new Set([h.id]));
      repo.commit([...(kept ? [kept] : []), ...rows.filter((r) => r.id !== to?.id).map(point).filter(Boolean), event(h.id, 'Removed', h.heading + (to ? `, replaced by ${to.heading}` : ''))]);
      return { records: records + settleAll() };
    },

    // A missing heading that staff asked for: it is another spelling of one on the list, or (without an id) not needed.
    settleWanted(kind, word, id) {
      realKind(kind); word = tidy(word);
      if (!word) refuse('Pick a heading.');
      if (id) {
        const h = need(id);
        if (h.kind !== kind && h.kind !== TWIN[kind]) refuse('Pick a heading of the same kind.');
        if (!finder(all())(h.kind, word)) repo.commit([change(h, { use_for: [...words(h.use_for), word.replace(/[<>]/g, '')].join('; ') }), event(h.id, 'Edited', 'Other spelling: ' + word)]);
        return { records: settleAll() };
      }
      return { records: everywhere((form, r) => {
        const mine = headingFields(form).filter((f) => f.heads === kind).map((f) => f.name);
        if (!mine.some((f) => waiting(r, f).some((w) => same(w, word)))) return null;
        return { wanted: writeWanted(readWanted(r.wanted).filter(([f, w]) => !(mine.includes(f) && same(w, word)))) };
      }) };
    },
  };

  // The themes above a heading and the related ones are kept as words, so they follow a change too.
  function pointers(r, old, now) {
    const data = {};
    if (old.kind === 'theme' && r.kind === 'sub_theme' && words(r.broader).some((w) => same(w, old.heading))) data.broader = swap(r.broader, old.heading, now);
    if (words(r.related).some((w) => same(w, old.heading))) data.related = swap(r.related, old.heading, now);
    return Object.keys(data).length ? change(r, data) : null;
  }
}

// What the public pages get: only headings on these records that an admin shows, and only links between those.
// `approved` are the records as they go out, `wording` the full approved text of each. Names count only when they were
// approved with the present form, because the one before said that only staff see them.
export function publicHeadings(all, approved, wording) {
  const kinds = Object.keys(HEADINGS), open = new Map(all.filter((h) => h.heading && h.shown !== 'No').map((h) => [h.kind + '|' + h.heading, h])), sent = new Map(), hidden = new Set(all.filter((h) => h.kind === 'location' && h.shown === 'No').map((h) => h.heading));
  approved.forEach((r) => {
    const p = wording(r.objectid), fresh = Object.hasOwn(p, 'wanted');
    kinds.forEach((k) => {
      const on = fresh ? [...new Set(words(p[k]))].filter((w) => open.has(k + '|' + w)) : [];
      // A place from before the list stays as it was typed, unless an admin keeps it for staff only.
      if (k === 'location') r[k] = words(p[k]).filter((w) => !hidden.has(w)).join('; '); else r[k] = on.join('; ');
      on.forEach((w) => sent.set(k + '|' + w, open.get(k + '|' + w)));
    });
  });
  [...sent.values()].filter((h) => h.kind === 'sub_theme').forEach((h) => words(h.broader).forEach((w) => { if (open.has('theme|' + w)) sent.set('theme|' + w, open.get('theme|' + w)); }));
  const names = new Set([...sent.values()].map((h) => h.heading)), only = (v) => words(v).filter((w) => names.has(w)).join('; ');
  return [...sent.values()].map((h) => ({ kind: h.kind, heading: h.heading, use_for: h.use_for, note: h.note, broader: words(h.broader).filter((w) => sent.has('theme|' + w)).join('; '), related: only(h.related), source: h.source || (h.kind === 'lcsh' ? 'LC' : 'PLMA'), uri: h.uri }));
}

const NAMED = { people: ['PersonalName', 'FamilyName'], organizations: ['CorporateName', 'ConferenceName'], location: ['Geographic'] };
// One answer of the Library of Congress suggest service, as headings that can go on a list.
export function fromLc(kind, answer) {
  return (Array.isArray(answer?.hits) ? answer.hits : []).map((x) => {
    const more = x.more || {}, list = (k) => (Array.isArray(more[k]) ? more[k].map(tidy).filter(Boolean) : []);
    return { heading: tidy(x.aLabel || x.suggestLabel), uri: tidy(x.uri), source: 'LC', found: tidy(x.vLabel), use_for: [...new Set(list('variantLabels'))].map((w) => w.replace(/;/g, ',')).slice(0, 12).join('; '), broader: list('broaders').slice(0, 6).join('; '),
      off: list('collections').some((c) => /Subdivisions$/.test(c)) || (NAMED[kind] && !list('rdftypes').some((t) => NAMED[kind].includes(t))) || list('rdftypes').includes('DeprecatedAuthority') };
  }).filter((h) => !h.off && h.heading && !/[;<>]/.test(h.heading) && LC.test(h.uri)).map(({ off, ...h }) => h);
}
