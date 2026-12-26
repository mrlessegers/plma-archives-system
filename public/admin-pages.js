// The admin's lists: what waits for approval, and what is flagged. And the way to put a flag on the record that is open.
import { h, Component } from './preact.js';
import { FLAGS_FOR, collectionName } from './fields.js';
import { APPROVALS, FLAG_PAGES, LISTED } from './waiting.js';
import { bar, button, chips, head, link, need, note, panel, pill, table, tiles } from './parts.js';
import { ask, toast, when } from './ui.js';

const KIND_WORDS = { accession: 'Accession', box: 'Box', folder: 'Folder', sheet: 'Contact sheet', print: 'Photograph', av: 'Tape or disc', object: 'Item', catalog: 'Description', arr: 'Working folder' };
const openIt = (nav, kind, id, code) => (kind === 'accession' ? nav('acc', { aid: id }) : kind === 'box' ? nav('folders', { x: id }) : kind === 'catalog' ? nav('form', { rid: id, under: '' }) : kind === 'arr' ? nav('arr', { x: code }) : nav('entry', { x: `${kind}-${id}` }));
const adminOnly = (app, title) => app.props.role !== 'admin' && h('div', { class: 'stack narrow' }, head({ title }), note('Only admins can open this page.'));
const loading = (app) => (app.state.waitingProblem ? h('div', { class: 'stack' }, h('p', null, app.state.waitingProblem), h('div', null, button('Try again', () => app.loadWaiting(true)))) : need(app));

export function approvalsPage(app, nav) {
  const { st } = app.data(), title = 'View For Approval', shut = adminOnly(app, title);
  if (shut) return shut;
  if (!st.waiting) return loading(app);
  const all = st.waiting.approval, f = st.ap || '', of = (k) => all.filter((r) => r.group === k), words = Object.fromEntries(APPROVALS);
  const way = { desc: (r) => nav('form', { rid: r.id, under: '' }), index: (r) => nav('form', { rid: r.id, under: '' }), plan: (r) => nav('arr', { x: r.id }), report: (r) => nav('tasks', { x: r.id }), researcher: (r) => nav('researchers', { x: r.id }), permission: (r) => nav('permission', { x: r.id }), takedown: (r) => nav('takedowns', { x: r.id }), heading: () => nav('headings', { x: '' }) };
  return h('div', { class: 'stack' }, head({ title, lead: `${all.length} waiting. Open each one to approve it or send it back. The oldest are first.` }),
    tiles([{ n: all.length, label: 'All', on: !f, go: () => app.setState({ ap: '' }) }, ...APPROVALS.map(([k, label]) => ({ n: of(k).length, label, on: f === k, go: () => app.setState({ ap: k }) }))]),
    all.length ? table(['What waits', 'Kind', 'Collection', 'Sent by', 'When', ''], (f ? of(f) : all).map((r) => [h('span', null, link(r.title || r.id, way[r.group](r)), r.note && [h('br'), h('span', { class: 'note' }, r.note)]), words[r.group], r.collection_code ? collectionName(r.collection_code) : '', r.by, r.at ? when(r.at) : '', button('Open', way[r.group](r))]), 820, 'Nothing of this kind is waiting.') : note('Nothing is waiting for you.'));
}

export function flaggedPage(app, nav) {
  const { st } = app.data(), page = FLAG_PAGES.find(([k]) => k === st.x), [key, title, lead] = page || ['', 'View Flagged Items', 'Everything that carries a flag, whether a person added it or a form already says so.'], shut = adminOnly(app, title);
  if (shut) return shut;
  if (!st.waiting) return loading(app);
  const { flagged, settled } = st.waiting, mine = (rows) => rows.filter((r) => !key || r.page === key), rows = mine(flagged), done = mine(settled), names = Object.fromEntries(FLAG_PAGES);
  const act = (r, a, label, question) => async () => { const got = await ask({ title: `${label}: ${r.id}`, label: question, ok: label, required: true }); if (got) app.change(() => app.props.store.actRecord('flag', r.flag, a, { note: got.note }, r.version), 'Saved.'); };
  const what = (r) => h('span', null, link(`${KIND_WORDS[r.kind] || ''} ${r.id}`, openIt(nav, r.kind, r.id, r.collection_code)), r.title && [h('br'), h('span', { class: 'note' }, r.title)]);
  return h('div', { class: 'stack' }, head({ back: key && ['View Flagged Items', nav('flagged', { x: '' })], title, lead }),
    !key && tiles(FLAG_PAGES.map(([k, label]) => ({ n: flagged.filter((r) => r.page === k).length, label, go: nav('flagged', { x: k }) }))),
    note('To flag a record, open it and press "Flag this record". Marks from the forms leave this list when the form is corrected.'),
    rows.length ? table(['Record', ...(key ? [] : ['Flag']), 'Collection', 'Why', 'Marked on', 'By', ''], rows.map((r) => [what(r), ...(key ? [] : [names[r.page]]), r.collection_code ? collectionName(r.collection_code) : '', r.why, h('span', null, r.on, h('br'), h('span', { class: 'note' }, r.from)), r.by,
      r.flag ? button('Settle', act(r, 'settle', 'Settle this flag', 'What was decided or done?')) : button('Open', openIt(nav, r.kind, r.id, r.collection_code))]), 900) : note('Nothing is on this list.'),
    done.length > 0 && h('details', { class: 'panel' }, h('summary', null, `Settled flags (${done.length})`), table(['Record', ...(key ? [] : ['Flag']), 'Why it was flagged', 'What was done', 'Settled', ''], done.map((r) => [what(r), ...(key ? [] : [names[r.page]]), r.why, r.settled_note, `${r.settled_on}, ${r.settled_by}`, link('Open it again', act(r, 'reopen', 'Open it again', 'Why is it open again?'))]), 820)),
    bar(button('Print this list', nav('print', { x: key ? 'flags-' + key : 'flags' }))));
}

// The record that the open page is about, if it can be flagged.
function recordHere({ st }) {
  if (st.screen === 'acc') return st.rec && st.aid;
  if (st.screen === 'folders') return (st.x.match(/^[A-Z]+-BOX-\d{3}$/) || [])[0];
  if (st.screen === 'boxform') return st.bid;
  if (st.screen === 'form') return !st.editing && st.rid;
  if (st.screen === 'entry') { const [, kind, id] = st.x.match(/^([a-z]+)-(.+)$/) || []; return LISTED.includes(kind) && (st.recs?.[kind] || []).some((r) => r.id === id) && id; }
  return '';
}
class FlagForm extends Component {
  state = { flag: '', reason: '', busy: false, error: '' };
  save = async (e) => {
    e.preventDefault();
    const { flag, reason } = this.state;
    if (!flag || !reason.trim()) return this.setState({ error: 'Pick a flag and say why.' });
    this.setState({ busy: true, error: '' });
    try { await this.props.store.createRecord('flag', '', { about: this.props.id, flag, reason }); toast(`${this.props.id} is flagged: ${flag}.`); this.props.done(true); }
    catch (x) { this.setState({ busy: false, error: Object.values(x.errors || {})[0] || x.message }); }
  };
  render({ id, done }, { flag, reason, busy, error }) {
    return h('form', { class: 'panel dashed noprint stack', onSubmit: this.save }, h('strong', null, `Flag ${id}`), note("This only puts it on the admins' list. Nothing about the record changes."),
      h('label', { class: 'fld' }, 'Flag it as', h('select', { value: flag, onChange: (e) => this.setState({ flag: e.target.value }) }, h('option', { value: '' }, 'Choose'), FLAGS_FOR.map((x) => h('option', { value: x }, x)))),
      h('label', { class: 'fld' }, 'Why', h('textarea', { rows: 2, maxLength: 4000, value: reason, onInput: (e) => this.setState({ reason: e.target.value }) })),
      h('p', { class: 'err', role: 'alert' }, error), h('div', { class: 'save-bar' }, h('button', { class: 'btn main', disabled: busy }, busy ? 'Saving…' : 'Save the flag'), h('button', { type: 'button', class: 'lnk', onClick: () => done(false) }, 'Cancel')));
  }
}
export function flagBar(app, nav) {
  const { st } = app.data(), id = !st.vol && recordHere(app.data());
  if (!id) return null;
  if (st.flagging === id) return h(FlagForm, { key: id, id, store: app.props.store, done: (saved) => { app.setState({ flagging: '' }); if (saved) app.loadWaiting(true); } });
  const open = (st.waiting?.flagged || []).filter((r) => r.id === id);
  return h('div', { class: 'save-bar noprint' }, open.map((r) => pill(FLAG_PAGES.find(([k]) => k === r.page)?.[1] || 'Flagged', r.page === 'quarantine' ? 'red' : 'amber')), open.length > 0 && app.props.role === 'admin' && link('See why', nav('flagged', { x: open[0].page })), button('⚑ Flag this record', () => app.setState({ flagging: id })));
}
