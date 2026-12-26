// How-To guides, locations, and research requests.
import { h } from './preact.js';
import { recordActions } from './records.js';
import { PhotoBox, bar, button, csvLink, head, lines, link, need, note, panel, pill, table, tiles } from './parts.js';
import { mapUrl } from './jobs.js';
import { wayBack } from './program.js';
import { sentNote } from './admin-pages.js';
import { simple } from './access.js';
import { ask, plural, toast, today } from './ui.js';


export function howtoPage(app, nav) {
  const { st, recs } = app.data(), { store } = app.props, guides = recs.guide;
  if (!guides) return need(app);
  const edit = st.x.startsWith('edit-'), id = st.x.replace(/^edit-/, '') || 'g1', g = guides.find((x) => x.id === id), to = (x) => { app.setState({ screen: 'howto', x }); app.load(); };
  if (st.x === 'new' || (edit && g)) return h('div', { class: 'stack narrow' }, head({ back: ['Guides', nav('howto', { x: edit ? id : '' })], title: edit ? `Edit: ${g.title}` : 'New guide', lead: 'Write one step per line. Photos stay with the step number, so check them if you change the order.' }), simple(app, 'guide', edit ? g : null, {}, nav('howto', { x: edit ? id : '' }), { to }));
  const n = [...guides].sort((a, b) => (Number(a.id.slice(1)) - Number(b.id.slice(1))));
  return h('div', { class: 'stack' }, head({ back: wayBack(app), title: 'How-To guides', lead: 'Short PLMA versions of published guidance. Job orders attach the guides a volunteer must read first. The summaries are drafts for staff to check against the sources.', side: button('+ New guide', nav('howto', { x: 'new' })) }),
    h('div', { class: 'split' }, h('nav', { 'aria-label': 'Guides' }, n.map((x) => h('button', { type: 'button', class: 'choice' + (x.id === g?.id ? ' on' : ''), onClick: nav('howto', { x: x.id }) }, h('strong', null, x.title), h('span', { class: 'note' }, x.stage)))),
      g ? h('article', { class: 'panel', key: g.id }, note(g.stage), h('h3', { class: 'serif' }, g.title), h('div', null, button('Edit guide', nav('howto', { x: 'edit-' + g.id }))),
        h('ol', { class: 'guide' }, lines(g.steps).map((s, i) => h('li', { key: g.id + i }, h('span', { class: 'num' }, i + 1), h('div', { class: 'stack tight grow' }, h('span', null, s), h(PhotoBox, { store, parent: `${g.id}-step-${i + 1}`, add: !st.vol, label: 'Add a photo of this step' }))))),
        g.note && h('p', { class: 'hint-box' }, h('strong', null, 'PLMA rule: '), g.note),
        g.sources && h('div', { class: 'stack tight' }, h('strong', null, 'Based on'), lines(g.sources).map((s) => { const m = s.match(/^(.*?)\s*(https:\/\/\S+)$/); return m ? h('a', { href: m[2], target: '_blank', rel: 'noopener noreferrer' }, m[1] || m[2]) : h('span', null, s); }))) : h('p', null, 'There is no such guide.')));
}

export function sitesPage(app, nav) {
  const { st, recs } = app.data(), { store } = app.props, sites = recs.site, back = nav('sites');
  if (!sites) return need(app);
  const rec = sites.find((s) => s.id === st.x);
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['Locations', back], title: rec ? `Edit ${rec.name}` : 'Add a location', lead: rec ? 'Boxes keep the name they were saved with, so avoid renaming a location that already holds boxes.' : '' }), simple(app, 'site', rec || null, {}, back));
  return h('div', { class: 'stack' }, head({ back: wayBack(app), title: 'Locations', lead: 'Where the collections are kept and where volunteers report. Each job order names one of these places plus a room or table.', side: button('+ Add a location', nav('sites', { x: 'new' })) }),
    h('div', { class: 'cards wide' }, sites.map((s) => h('article', { class: 'card' }, h('strong', { class: 'big' }, s.name), h('span', null, s.address || 'No address yet. Use Edit to add it.'), s.address && h('a', { href: mapUrl(s.address), target: '_blank', rel: 'noopener noreferrer' }, 'Open pin in Google Maps'),
      h('span', null, `Collections kept here: ${s.kept_here || 'not filled in yet'}`), h('span', null, `Hours: ${s.open_hours || 'not filled in yet'}`), h('span', null, `Contact: ${s.contact || 'not filled in yet'}`), s.notes && h('p', { class: 'pre' }, s.notes), h('div', null, button('Edit', nav('sites', { x: s.id })))))), bar(csvLink(store, 'site', 'Locations (CSV)')));
}

export function referencePage(app, nav) {
  if (app.props.role !== 'admin') return h('div', { class: 'stack narrow' }, head({ title: 'Research requests' }), note('Only admins can open this page.'));
  const { st, recs, who } = app.data(), { store } = app.props, all = recs.request, back = nav('refs', { x: '' });
  if (!all) return need(app);
  const rec = all.find((r) => r.id === st.x);
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['Research requests', back], title: rec ? rec.id : 'Log a request' }), simple(app, 'request', rec || null, { date_asked: today(), handled_by: who }, back));
  const years = [...new Set(all.map((r) => r.date_asked.slice(0, 4)))].sort().reverse(), year = st.ry || years[0] || today().slice(0, 4), mine = all.filter((r) => r.date_asked.startsWith(year)).sort((a, b) => (a.id < b.id ? 1 : -1)), sum = (k) => mine.reduce((n, r) => n + Number(r[k] || 0), 0), f = st.rf || '';
  const used = {}; mine.forEach((r) => (r.records_used || '').split(/[;\n]/).map((x) => x.trim()).filter(Boolean).forEach((x) => { used[x] = (used[x] || 0) + 1; }));
  const top = Object.entries(used).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return h('div', { class: 'stack' }, head({ over: 'Reference', title: 'Research requests', lead: 'Log every research request, so you know who used what and can report on use.', side: button('+ Log a request', nav('refs', { x: 'new' }), true) }), sentNote(app, nav, ['Research request', 'Archives visit']),
    years.length > 1 && h('div', { class: 'chips' }, years.map((y) => h('button', { type: 'button', class: 'chip' + (y === year ? ' on' : ''), onClick: () => app.setState({ ry: y }) }, y))),
    tiles([{ n: mine.length, label: `Requests in ${year}`, on: !f, go: () => app.setState({ rf: '' }) }, { n: mine.filter((r) => r.status === 'Open').length, label: 'Still open', on: f === 'Open', go: () => app.setState({ rf: 'Open' }) }, { n: sum('items_count'), label: 'Items used' }, { n: mine.filter((r) => r.reproduction && r.reproduction !== 'None').length, label: 'With copies made' }, { n: Math.round(sum('minutes') / 6) / 10, label: 'Staff hours' }]),
    mine.length ? table(['Request', 'Who', 'Looking for', 'Copies', 'Handled by', 'Status', ''], mine.filter((r) => !f || r.status === f).map((r) => [h('span', null, link(r.id, nav('refs', { x: r.id })), h('br'), h('span', { class: 'note' }, r.date_asked)), r.researcher, [r.kind === 'Archives visit' && [pill(`Visit ${r.visit_on}`, 'teal'), ' '], r.purpose], r.reproduction, r.handled_by, pill(r.status, r.status === 'Open' ? 'amber' : 'green'), recordActions('request', r).map((a) => link(a.label, () => app.change(() => store.actRecord('request', r.id, a.key, {}, r.version), 'Saved.')))]), 860) : note('No requests yet.'),
    top.length > 0 && panel('Used most this year', h('ul', { class: 'history' }, top.map(([k, n]) => h('li', null, `${k}: ${plural(n, 'request')}`)))), bar(csvLink(store, 'request', 'Requests (CSV)')));
}
