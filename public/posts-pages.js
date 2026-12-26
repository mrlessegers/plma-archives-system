// Public Programs and the Bulletin (news and announcements): an admin writes them here, and publishes them to the website.
import { h } from './preact.js';
import { recordActions } from './records.js';
import { Photos } from './forms.js';
import { bar, button, head, link, need, note, pill, table, tiles } from './parts.js';
import { ask, toast } from './ui.js';

const TONE = { Draft: 'amber', Published: 'green', Removed: 'grey' };
const PAGE = 'The website picks up what you publish within an hour.';

function editor(app, nav, { kind, screen, rec, values, listTitle, title }) {
  const { store } = app.props, list = nav(screen, { x: '' });
  const step = (a) => async () => {
    if (app.form?.dirty) return toast('Save your changes first.');
    if (a.key === 'remove' && !(await ask({ title: `Delete ${rec.title}?`, ok: 'Delete' }))) return;
    app.change(() => store.actRecord(kind, rec.id, a.key, { note: '' }, rec.version), a.key === 'publish' ? 'Published. ' + PAGE : 'Saved.');
  };
  return h('div', { class: 'stack narrow' }, head({ back: [listTitle, list], over: rec ? rec.id : undefined, title }),
    rec && h('div', { class: 'panel save-bar' }, pill(rec.status === 'Removed' ? 'Deleted' : rec.status, TONE[rec.status]), recordActions(kind, rec).map((a) => button(a.label, step(a), a.main))),
    rec && rec.status === 'Published' && note('This is on the website. ' + PAGE),
    rec?.status === 'Removed' ? note('This was deleted. Put it back as a draft to change it.') : app.makeForm(`${kind}-${rec?.id || 'new-' + (values.type || '')}-${rec?.version || 0}`, {
      kind, rec, parent: rec?.id, values: rec || values, noPhotos: true, cancel: list, label: rec ? 'Save changes' : 'Save as draft',
      save: (v, version) => (rec ? store.updateRecord(kind, rec.id, v, version) : store.createRecord(kind, '', v)),
      added: () => app.setState((s) => ({ photoTick: (s.photoTick || 0) + 1 })),
      saved: (id) => { toast(rec ? 'Saved.' : 'Saved as a draft. Add photos, then publish it.'); app.setState({ screen, x: id }, () => app.load()); },
    }),
    rec && h(Photos, { key: `${rec.id}-${app.data().st.photoTick || 0}`, store, parent: rec.id, edit: true, title: 'Photos (all of them are public once this is published)' }));
}

const shut = (app, title) => app.props.role !== 'admin' && h('div', { class: 'stack narrow' }, head({ title }), note('Only admins can open this page.'));
const shown = (app, all) => { const f = app.data().st.sf || ''; return { f, rows: all.filter((r) => (f ? r.status === f : r.status !== 'Removed')) }; };
const statusTiles = (app, all, f) => tiles([{ n: all.filter((r) => r.status !== 'Removed').length, label: 'All', on: !f, go: () => app.setState({ sf: '' }) }, ...['Draft', 'Published', 'Removed'].map((s) => ({ n: all.filter((r) => r.status === s).length, label: s === 'Removed' ? 'Deleted' : s, on: f === s, go: () => app.setState({ sf: s }) }))]);
const state = (r) => pill(r.status === 'Removed' ? 'Deleted' : r.status, TONE[r.status]);

export function bulletinPage(app, nav) {
  const { st, recs } = app.data(), all = recs.post, no = shut(app, 'Bulletin');
  if (no) return no;
  if (!all) return need(app);
  const rec = all.find((r) => r.id === st.x), type = { news: 'News', announcement: 'Announcement' }[st.x];
  if (rec || type) return editor(app, nav, { kind: 'post', screen: 'bulletin', rec, values: { type, date: new Date().toLocaleDateString('en-CA') }, listTitle: 'Manage bulletin', title: rec ? rec.title : type === 'News' ? 'Add news' : 'Add announcement' });
  const { f, rows } = shown(app, all);
  return h('div', { class: 'stack' }, head({ title: 'Manage bulletin', lead: 'News and announcements on the website. ' + PAGE }),
    bar(button('Add news', nav('bulletin', { x: 'news' }), true), button('Add announcement', nav('bulletin', { x: 'announcement' }))),
    statusTiles(app, all, f),
    rows.length ? table(['Title', 'Kind', 'Date', 'Status'], rows.sort((a, b) => (a.date < b.date ? 1 : -1)).map((r) => [link(r.title, nav('bulletin', { x: r.id })), r.type, r.date, state(r)]), 640) : note('Nothing here yet.'));
}

export function programsPage(app, nav) {
  const { st, recs } = app.data(), all = recs.program, no = shut(app, 'Public programs');
  if (no) return no;
  if (!all) return need(app);
  const rec = all.find((r) => r.id === st.x);
  if (rec || st.x === 'new') return editor(app, nav, { kind: 'program', screen: 'programs', rec, values: {}, listTitle: 'Manage public programs', title: rec ? rec.title : 'Add public program' });
  const { f, rows } = shown(app, all);
  return h('div', { class: 'stack' }, head({ title: 'Manage public programs', lead: 'Events and their documentation. ' + PAGE }),
    bar(button('Add public program', nav('programs', { x: 'new' }), true)),
    statusTiles(app, all, f),
    rows.length ? table(['Program', 'Kind', 'Date', 'Documentation', 'Status'], rows.sort((a, b) => (a.date_start < b.date_start ? 1 : -1)).map((r) => [link(r.title, nav('programs', { x: r.id })), r.type, r.date_start + (r.date_end && r.date_end !== r.date_start ? ' to ' + r.date_end : ''), r.documentation ? 'Added' : 'None yet', state(r)]), 760) : note('No programs yet.'));
}
