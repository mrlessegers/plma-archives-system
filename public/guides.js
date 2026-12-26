// How-To guides, locations, and the two last stages: Access and Reference.
import { h } from './preact.js';
import { RIGHTS } from './fields.js';
import { recordActions } from './records.js';
import { PhotoBox, bar, button, csvLink, head, lines, link, need, note, panel, pill, table, tiles } from './parts.js';
import { mapUrl } from './jobs.js';
import { wayBack } from './program.js';
import { ask, plural, toast, today } from './ui.js';

const simple = (app, kind, rec, values, back, extra = {}) => { const { store } = app.props; return app.makeForm(`${kind}-${rec?.id || 'new'}-${rec?.version || 0}`, { kind, rec, values: rec || values, noPhotos: true, cancel: back, label: rec ? 'Save changes' : 'Save', save: (v, version) => (rec ? store.updateRecord(kind, rec.id, v, version) : store.createRecord(kind, '', v)), saved: (id) => { toast('Saved.'); if (extra.to) extra.to(id); else back(); }, ...extra }); };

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

export function accessPage(app, nav) {
  const { st, recs, cat } = app.data(), { store } = app.props, people = recs.researcher, back = nav('access'), now = today();
  if (!people || !cat) return need(app);
  const rec = people.find((r) => r.id === st.x), step = (r, a) => async () => { const got = a.note ? await ask({ title: `${a.label}: ${r.name}`, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) app.change(() => store.actRecord('researcher', r.id, a.key, { note: got.note }, r.version), 'Saved.'); };
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['Access', back], title: rec ? rec.name : 'Add a researcher', lead: rec ? '' : 'They start as waiting. Approve them once the terms of use are signed.' }), simple(app, 'researcher', rec || null, {}, back));
  const lv = st.al || '', ended = cat.filter((r) => r.restriction_end && r.restriction_end < now && r.access_level === 'Staff only'), noRights = cat.filter((r) => r.status === 'Approved' && !r.rightsstatement), rows = lv === 'ended' ? ended : lv === 'rights' ? noRights : cat.filter((r) => r.access_level === lv);
  const levels = ['Staff only', 'Approved researchers', 'Public'], names = Object.fromEntries(RIGHTS);
  const state = (r) => (r.status === 'Approved' && r.access_until && r.access_until < now ? pill('Date has passed', 'red') : pill(r.status, { Waiting: 'amber', Approved: 'green', Ended: 'grey' }[r.status]));
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 7', title: 'Access', lead: 'Who may see each record, and which researchers are approved. Visitors see only approved records marked Public, with every level above them Public too. Everything else needs the admin login.' }),
    h('h3', { class: 'serif' }, 'Records'), tiles([...levels.map((l) => ({ n: cat.filter((r) => r.access_level === l).length, label: l, on: lv === l, go: () => app.setState({ al: lv === l ? '' : l }) })), { n: ended.length, label: 'Restriction has ended', warn: true, on: lv === 'ended', go: () => app.setState({ al: lv === 'ended' ? '' : 'ended' }) }, { n: noRights.length, label: 'Approved, no rights statement', on: lv === 'rights', go: () => app.setState({ al: lv === 'rights' ? '' : 'rights' }) }]),
    lv && (rows.length ? table(['Record', 'Who may see it', 'Restriction ends', 'Why', 'Rights'], rows.slice(0, 100).map((r) => [h('span', null, link(r.title, nav('form', { rid: r.objectid })), h('br'), h('span', { class: 'note' }, r.identifier)), r.access_level, r.restriction_end, r.restriction_reason, names[r.rightsstatement]]), 820) : note('None.')),
    h('div', { class: 'page-head' }, h('h3', { class: 'serif' }, 'Researchers'), button('+ Add a researcher', nav('access', { x: 'new' }), true)), note('This list is the record of who was approved and why. It does not let anyone in: there is no researcher login yet, so records marked Approved researchers stay with the admins.'),
    people.length ? table(['Name', 'Topic', 'Terms of use', 'Access ends', 'Status', ''], people.map((r) => [link(r.name, nav('access', { x: r.id })), r.purpose, r.agreement, r.access_until || 'No end date', state(r), bar(recordActions('researcher', r).map((a) => button(a.label, step(r, a), a.main)))]), 860) : note('No researchers yet.'), bar(csvLink(store, 'researcher', 'Researchers (CSV)')));
}

export function referencePage(app, nav) {
  const { st, recs, who } = app.data(), { store } = app.props, all = recs.request, back = nav('refs');
  if (!all) return need(app);
  const rec = all.find((r) => r.id === st.x);
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['Requests', back], title: rec ? rec.id : 'Log a request' }), simple(app, 'request', rec || null, { date_asked: today(), handled_by: who }, back));
  const years = [...new Set(all.map((r) => r.date_asked.slice(0, 4)))].sort().reverse(), year = st.ry || years[0] || today().slice(0, 4), mine = all.filter((r) => r.date_asked.startsWith(year)).sort((a, b) => (a.id < b.id ? 1 : -1)), sum = (k) => mine.reduce((n, r) => n + Number(r[k] || 0), 0), f = st.rf || '';
  const used = {}; mine.forEach((r) => (r.records_used || '').split(/[;\n]/).map((x) => x.trim()).filter(Boolean).forEach((x) => { used[x] = (used[x] || 0) + 1; }));
  const top = Object.entries(used).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 8', title: 'Reference', lead: 'Log every research request, so you know who used what and can report on use.', side: button('+ Log a request', nav('refs', { x: 'new' }), true) }),
    years.length > 1 && h('div', { class: 'chips' }, years.map((y) => h('button', { type: 'button', class: 'chip' + (y === year ? ' on' : ''), onClick: () => app.setState({ ry: y }) }, y))),
    tiles([{ n: mine.length, label: `Requests in ${year}`, on: !f, go: () => app.setState({ rf: '' }) }, { n: mine.filter((r) => r.status === 'Open').length, label: 'Still open', on: f === 'Open', go: () => app.setState({ rf: 'Open' }) }, { n: sum('items_count'), label: 'Items used' }, { n: mine.filter((r) => r.reproduction && r.reproduction !== 'None').length, label: 'With copies made' }, { n: Math.round(sum('minutes') / 6) / 10, label: 'Staff hours' }]),
    mine.length ? table(['Request', 'Who', 'Looking for', 'Copies', 'Handled by', 'Status', ''], mine.filter((r) => !f || r.status === f).map((r) => [h('span', null, link(r.id, nav('refs', { x: r.id })), h('br'), h('span', { class: 'note' }, r.date_asked)), r.researcher, r.purpose, r.reproduction, r.handled_by, pill(r.status, r.status === 'Open' ? 'amber' : 'green'), recordActions('request', r).map((a) => link(a.label, () => app.change(() => store.actRecord('request', r.id, a.key, {}, r.version), 'Saved.')))]), 860) : note('No requests yet.'),
    top.length > 0 && panel('Used most this year', h('ul', { class: 'history' }, top.map(([k, n]) => h('li', null, `${k}: ${plural(n, 'request')}`)))), bar(csvLink(store, 'request', 'Requests (CSV)')));
}
