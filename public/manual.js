// The staff manual. The text is in the Sheet, behind the sign-in. Admins write it here or load it from a file.
import { h, Component } from './preact.js';
import { cleanHtml } from './richtext.js';
import { button, head, need, note, pill } from './parts.js';
import { GuideBody } from './guides.js';
import { wayBack } from './program.js';
import { simple } from './access.js';
import { ask, toast } from './ui.js';

const order = (a, b) => Number(a.position) - Number(b.position) || (a.id < b.id ? -1 : 1);
// Decoded here, because the pages may not fetch `data:` addresses.
const picture = (data) => new Blob([Uint8Array.from(atob(data.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });

// Adds the chapters of a manual file. A chapter with a title that is already there gets the new text.
async function load(store, file, had, say) {
  const { chapters } = JSON.parse(await file.text());
  if (!Array.isArray(chapters) || !chapters.length) throw new Error('This is not a manual file.');
  if (chapters.some((c) => had.some((r) => r.title === c.title)) && !(await ask({ title: 'Replace the chapters that have the same title? Changes made to them here are lost.', ok: 'Replace them' }))) return false;
  for (const [i, c] of chapters.entries()) {
    say(`Loading chapter ${i + 1} of ${chapters.length}…`);
    const old = had.find((r) => r.title === c.title), values = { title: c.title, position: String(c.position), audience: old?.audience || c.audience };
    const plain = c.body.replace(/<img [^>]*>/g, '');
    let version = old ? old.version + 1 : 1;
    const id = old ? (await store.updateRecord('manual', old.id, { ...values, body: plain }, old.version), old.id) : await store.createRecord('manual', '', { ...values, body: plain });
    if (!c.pictures?.length) continue;
    let body = c.body;
    for (const p of c.pictures) body = body.replace(`data-photo="${p.token}"`, `data-photo="${(await store.addPhoto(id, p.name, picture(p.data))).id}"`);
    await store.updateRecord('manual', id, { ...values, body }, version);
  }
  return true;
}

class Loader extends Component {
  state = { busy: '' };
  pick = async (e) => {
    const [file] = e.target.files; e.target.value = '';
    if (!file) return;
    const { app, had } = this.props, say = (busy) => this.setState({ busy });
    try { if (await load(app.props.store, file, had, say)) toast('The manual is loaded.'); } catch (x) { toast(x instanceof SyntaxError ? 'This is not a manual file.' : x.message); }
    say('');
    app.load();
  };
  render(_, { busy }) { return h('label', { class: 'btn' }, busy || 'Load from a file', h('input', { type: 'file', accept: '.json,application/json', class: 'hide', disabled: !!busy, onChange: this.pick })); }
}

export function manualPage(app, nav) {
  const { st, recs } = app.data(), { store } = app.props, all = recs.manual;
  const manage = app.props.role === 'admin' && !st.vol && st.role !== 'vol';
  // An admin who looks at the volunteer view sees what a volunteer sees.
  const chapters = all && all.filter((c) => st.role !== 'vol' || c.audience === 'Everyone').sort(order);
  if (!all) return app.state.problem ? h('div', { class: 'stack narrow' }, head({ title: 'Manual' }), note('The Manual could not be opened. It needs the newest script files in Google Apps Script.'), h('p', null, app.state.problem), h('div', null, button('Try again', () => app.load()))) : need(app);
  const editing = manage && /^(new$|edit-)/.test(st.x), rec = all.find((c) => c.id === st.x.replace(/^edit-/, ''));
  if (editing && (st.x === 'new' || rec)) {
    const back = nav('manual', { x: '' }), next = String(Math.max(0, ...all.map((c) => Number(c.position))) + 1);
    return h('div', { class: 'stack narrow' }, head({ back: ['Manual', back], title: st.x === 'new' ? 'New chapter' : `Edit: ${rec.title}` }),
      simple(app, 'manual', st.x === 'new' ? null : rec, { position: next }, back, { parent: st.x === 'new' ? undefined : rec.id }));
  }
  const go = (id) => () => document.getElementById(id)?.scrollIntoView();
  return h('div', { class: 'stack manual' }, h('div', { class: 'noprint' }, head({ back: st.area === 'volunteers' ? wayBack(app) : undefined, title: 'Manual', lead: 'Manual of Operations. It is only for people who are signed in, so take care with printed or saved copies.' })),
    h('div', { class: 'save-bar noprint' }, chapters.length > 0 && button('Print or save as PDF', () => print(), true), manage && button('+ New chapter', nav('manual', { x: 'new' })), manage && h(Loader, { app, had: all })),
    h('h1', { class: 'serif print-only' }, 'Philippine Labor Movement Archive: Manual of Operations'),
    chapters.length === 0 ? note(manage ? 'No chapters yet. Load the manual file, or write the first chapter.' : 'The manual has not been added yet.')
      : h('nav', { class: 'panel noprint', 'aria-label': 'Contents' }, h('strong', null, 'Contents'), h('ul', { class: 'contents' }, chapters.map((c) => h('li', { key: c.id }, h('button', { type: 'button', class: 'lnk', onClick: go(c.id) }, c.title))))),
    chapters.map((c) => h('article', { class: 'panel chapter', id: c.id, key: `${c.id}-${c.version}` }, h('h2', { class: 'serif' }, c.title),
      manage && h('div', { class: 'save-bar noprint' }, pill(c.audience, c.audience === 'Admins only' ? 'red' : 'grey'), button('Edit this chapter', nav('manual', { x: 'edit-' + c.id }))),
      h(GuideBody, { store, parent: c.id, html: cleanHtml(c.body) }))));
}
