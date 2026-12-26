// Stage 6, Description: the list of descriptions, one record, and its form. Approved ones go to the collection pages.
import { h } from './preact.js';
import { COLLECTIONS, FORMS, LEVELS, RIGHTS, collectionName } from './fields.js';
import { wantedText } from './heading-lists.js';
import { catalogActions } from './core.js';
import { hiddenBecause } from './collections.js';
import { CATALOG_CSV, practice, recordsPlace } from './store.js';
import { Photos } from './forms.js';
import { ask, mayGoPublic, plural, toast, when } from './ui.js';

const TONE = { Draft: ['#ECEEF2', '#33383D'], 'Submitted for review': ['#F3E3C3', '#4A3A12'], Approved: ['#DDEFE2', '#1D4A2A'], 'Sent back': ['#F6DADA', '#5A1818'] };
const LEVEL = { Fonds: 'l-fonds', Series: 'l-series', 'Sub-series': 'l-series', File: 'l-file', Item: 'l-item' };
const pill = (text, [bg, fg]) => h('span', { class: 'pill', style: { background: bg, color: fg } }, text);
const button = (label, onClick, main) => h('button', { type: 'button', class: main ? 'btn main' : 'btn', onClick }, label);
const link = (label, onClick) => h('button', { type: 'button', class: 'lnk', onClick }, label);
const depth = (r) => r.identifier.split('/').length - 2;
const approvedMap = (all) => new Map(all.filter((r) => r.published).map((r) => { const p = JSON.parse(r.published); return [p.objectid, p]; }));

function where(rec, map) {
  if (!rec.published) return 'Not on the public pages';
  const why = hiddenBecause(map.get(rec.objectid), map);
  return why ? `Kept off the public pages: ${why}` : 'On the public pages from their next update';
}

export function describePages(app, nav) {
  const st = app.state, { store } = app.props, all = st.cat, wait = h('p', { class: 'note' }, st.problem || 'Opening the records…');
  const intro = h('p', { class: 'lead' }, 'Describe from the top down: the collection first, then its series and files. Item level is rare. A level inherits everything above it, so do not repeat it. When an archivist approves a description, it joins the public collection pages at their next update, but only if it and every level above it are marked Public.');
  if (!all) return h('div', { class: 'stack' }, h('h2', { class: 'serif' }, 'Describe records'), wait);
  return st.screen === 'desc' ? list() : one();

  function list() {
    const map = approvedMap(all), waiting = all.filter((r) => r.status === 'Submitted for review').length;
    const built = st.built, newer = built ? [...map.values()].filter((p) => p.approved_at > built.at && !hiddenBecause(p, map)).length : 0;
    return h('div', { class: 'stack' }, h('h2', { class: 'serif' }, 'Describe records'), intro,
      h('div', { class: 'panel' },
        h('p', null, h('strong', null, `${plural(map.size, 'approved description')}, ${waiting} waiting for review. `),
          built ? `The public pages were last built ${when(built.at)}${newer ? `, so ${plural(newer, 'newer approval')} ${newer === 1 ? 'is' : 'are'} not there yet.` : '.'}` : 'The collection pages have not been built yet.'),
        h('div', { class: 'save-bar' }, button('Open the collection pages', nav('cb', { page: 'home' })),
          !practice && !recordsPlace && button('Update the collection pages', async () => { try { await store.rebuild(); toast('The rebuild has started. The collection pages change when it finishes.'); } catch (e) { toast(e.message); } }),
          link('Descriptions (CSV)', () => store.exportCsv(...CATALOG_CSV).catch((e) => toast(e.message || 'The download did not finish.')))),
        recordsPlace && h('p', { class: 'note' }, 'Approved descriptions marked Public join the public pages at their next update.'),
        practice && h('p', { class: 'note' }, 'In this practice copy the collection pages are a snapshot of the made-up records, so new approvals do not appear in them. On the real site a rebuild adds them.')),
      COLLECTIONS.map(([code, label]) => {
        const rows = all.filter((r) => r.collection_code === code);
        return h('section', { class: 'panel', key: code }, h('h3', { class: 'serif' }, label),
          !rows.length ? h('div', { class: 'save-bar' }, h('span', { class: 'note' }, 'Not described yet. Start with the collection itself.'), button('Describe this collection', nav('form', { under: code.toLowerCase(), rid: '' })))
            : h('ul', { class: 'tree' }, rows.map((r) => h('li', { key: r.objectid, style: { paddingLeft: `${depth(r) * 20}px` } },
              h('span', { class: 'level ' + LEVEL[r.level] }, r.level), h('span', { class: 'grow' }, link(r.title, nav('form', { rid: r.objectid, under: '' })), h('span', { class: 'ref' }, r.identifier, ' · ' + r.access_level.toLowerCase())),
              pill(r.status, TONE[r.status]), r.level !== 'Item' && link('+ Add under this', nav('form', { under: r.objectid, rid: '' }))))));
      }));
  }

  function one() {
    const back = nav('desc'), map = approvedMap(all), rec = st.rid && all.find((r) => r.objectid === st.rid);
    const parent = all.find((r) => r.objectid === (rec ? rec.part_of : st.under)), code = COLLECTIONS.find((c) => c[0].toLowerCase() === st.under)?.[0];
    const crumbs = [];
    for (let p = parent; p; p = all.find((r) => r.objectid === p.part_of)) crumbs.unshift(p);
    const head = (title) => [link('‹ All descriptions', back), h('h2', { class: 'serif' }, title),
      crumbs.length > 0 && h('p', { class: 'crumbs' }, 'Under: ', crumbs.map((p, i) => [i > 0 && ' › ', link(p.title, nav('form', { rid: p.objectid, under: '' }))]))];
    if (!rec && !parent && !(code && !st.rid)) return h('div', { class: 'stack' }, head('Description'), h('p', null, 'There is no such description. Pick one from the list.'));
    const sheets = all.filter((r) => r.record_type === 'Contact sheet' && r.objectid !== st.rid).map((r) => [r.objectid, `${r.identifier.split('/').at(-1)} · ${r.title}`]);
    const form = (values, fonds, extra) => app.makeForm(`cat-${st.rid || 'new-' + st.under}-${rec?.version || 0}-${st.round || 0}`, { kind: 'catalog', rec: rec || null, values, choices: { sheet_id: sheets },
      locked: fonds ? ['level', 'record_code'] : rec ? ['level'] : [], parent: rec ? st.rid : null, cancel: rec ? () => app.setState({ editing: false }) : back,
      photoTitle: 'Scan or photo', photoNote: 'The first picture is the one shown on the collection pages. It is made smaller when saved. Keep the full-size master file on the archive drive.', ...extra });
    if (!rec || st.editing) {
      const fonds = rec ? rec.level === 'Fonds' : !parent;
      const next = !fonds && parent && LEVELS[Math.min(LEVELS.indexOf(parent.level) + (parent.level === 'Series' ? 2 : 1), 4)];
      const values = rec || (fonds ? { level: 'Fonds', record_code: code, title: collectionName(code), access_level: 'Staff only' } : { level: next, access_level: parent.access_level === 'Public' ? 'Staff only' : parent.access_level, language: parent.language, rightsstatement: parent.rightsstatement });
      return h('div', { class: 'stack narrow' }, head(rec ? `Edit: ${rec.title}` : fonds ? `Describe the ${collectionName(code)}` : 'Describe a level'),
        rec?.published && h('p', { class: 'panel' }, 'The approved wording stays on the collection pages until an archivist approves your changes. If you change it from Public, its pictures are blocked at once and its page comes off at the next update.'),
        form(values, fonds, { label: rec ? 'Save changes' : 'Save description', again: !rec && !fonds, againLabel: 'Save and describe the next one',
          save: (v, version) => (rec ? store.updateCatalog(rec.objectid, v, version) : store.createCatalog(st.under, v)),
          saved: (id, v, again) => { toast('Saved.'); app.lastLevel = v.level; if (again) { app.setState({ round: (st.round || 0) + 1 }); app.load(); scrollTo(0, 0); } else { app.setState({ screen: 'form', rid: id, under: '', editing: false }); if (rec) app.load(); } } }));
    }
    const act = (a) => async () => {
      let note = '';
      if (a.note) { const got = await ask({ title: a.label, label: a.note, ok: a.label, required: true }); if (!got) return; note = got.note; }
      if (a.key === 'approve' && !(await mayGoPublic(rec))) return;
      app.change(() => store.actCatalog(rec.objectid, a.key, note, rec.version), 'Saved.');
    };
    const show = (f) => ({ rightsstatement: Object.fromEntries(RIGHTS)[rec.rightsstatement], sheet_id: rec.sheet_id && (all.find((r) => r.objectid === rec.sheet_id)?.title || rec.sheet_id), record_code: '', level: '', wanted: wantedText('catalog', rec.wanted) }[f.name] ?? rec[f.name]);
    const kids = all.filter((r) => r.part_of === rec.objectid);
    return h('div', { class: 'stack narrow' }, head(rec.title),
      h('div', { class: 'save-bar' }, h('span', { class: 'level ' + LEVEL[rec.level] }, rec.level), h('span', { class: 'ref' }, rec.identifier), pill(rec.status, TONE[rec.status]), h('span', { class: 'note' }, where(rec, map))),
      h('div', { class: 'save-bar' }, catalogActions(rec).map((a) => button(a.label, act(a), a.main)), button('Edit', () => app.setState({ editing: true })),
        rec.level !== 'Item' && button('+ Add under this', nav('form', { under: rec.objectid, rid: '' }))),
      h(Photos, { key: rec.objectid + rec.version, store, parent: rec.objectid, title: 'Scan or photo' }),
      FORMS.catalog.map((s) => { const rows = s.fields.filter(show); return rows.length > 0 && h('section', { class: 'panel' }, h('h3', null, s.title), h('dl', { class: 'facts' }, rows.map((f) => [h('dt', null, f.label), h('dd', null, show(f))]))); }),
      kids.length > 0 && h('section', { class: 'panel' }, h('h3', null, 'Under this'), h('ul', { class: 'tree' }, kids.map((r) => h('li', { key: r.objectid }, h('span', { class: 'level ' + LEVEL[r.level] }, r.level), h('span', { class: 'grow' }, link(r.title, nav('form', { rid: r.objectid, under: '' }))), pill(r.status, TONE[r.status]))))),
      h('section', { class: 'panel' }, h('h3', null, 'History'), h('ul', { class: 'history' }, (st.catlog || []).map((l) => h('li', { key: l.id }, `${when(l.at)} · ${l.action}${l.notes ? ': ' + l.notes : ''} · ${l.by}`)))));
  }
}
