// The admin's lists: what waits for approval, and what is flagged. And the way to put a flag on the record that is open.
import { h, Component } from './preact.js';
import { FLAGS_FOR, WEB_FORMS, collectionName, fieldsOf } from './fields.js';
import { BIN_DAYS, recordActions } from './records.js';
import { APPROVALS, FLAG_PAGES, LISTED } from './waiting.js';
import { bar, button, chips, csvLink, facts, head, link, need, note, panel, pill, table, tiles } from './parts.js';
import { ask, plural, toast, when } from './ui.js';

const KIND_WORDS = { accession: 'Accession', box: 'Box', folder: 'Folder', sheet: 'Contact sheet', print: 'Photograph', av: 'Tape or disc', object: 'Item', catalog: 'Description', arr: 'Working folder' };
const openIt = (nav, kind, id, code) => (kind === 'accession' ? nav('acc', { aid: id }) : kind === 'box' ? nav('folders', { x: id }) : kind === 'catalog' ? nav('form', { rid: id, under: '' }) : kind === 'arr' ? nav('arr', { x: code }) : nav('entry', { x: `${kind}-${id}` }));
const adminOnly = (app, title) => app.props.role !== 'admin' && h('div', { class: 'stack narrow' }, head({ title }), note('Only admins can open this page.'));
const loading = (app) => (app.state.waitingProblem ? h('div', { class: 'stack' }, h('p', null, app.state.waitingProblem), h('div', null, button('Try again', () => app.loadWaiting(true)))) : need(app));

export function approvalsPage(app, nav) {
  const { st } = app.data(), title = 'View For Approval', shut = adminOnly(app, title);
  if (shut) return shut;
  if (!st.waiting) return loading(app);
  const all = st.waiting.approval, f = st.ap || '', of = (k) => all.filter((r) => r.group === k), words = Object.fromEntries(APPROVALS);
  const way = { desc: (r) => nav('form', { rid: r.id, under: '' }), index: (r) => nav('form', { rid: r.id, under: '' }), plan: (r) => nav('arr', { x: r.id }), report: (r) => nav('tasks', { x: r.id }), researcher: (r) => nav('researchers', { x: r.id }), permission: (r) => nav('permission', { x: r.id }), takedown: (r) => nav('takedowns', { x: r.id }), sent: (r) => nav('sent', { x: r.id }), heading: () => nav('headings', { x: '' }) };
  return h('div', { class: 'stack' }, head({ title, lead: `${all.length} waiting. Open each one to approve it or send it back. The oldest are first.` }),
    tiles([{ n: live.length, label: 'All', on: !f, go: () => app.setState({ ap: '' }) }, ...APPROVALS.map(([k, label]) => ({ n: of(k).length, label, on: f === k, go: () => app.setState({ ap: k }) }))]),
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

// What people sent with the forms on the public pages. Accepting one makes the volunteer, researcher, request or takedown.
const SENT_TO = { V: 'vols', R: 'researchers', REF: 'refs', TD: 'takedowns' };
const SENT_WORDS = { donation: 'Taking it in opens the intake form with the donor\u2019s answers filled in. Declining gives you a letter of regret to edit and send.', volunteer: 'It becomes a volunteer who cannot sign in or take jobs until you mark the agreement as signed.', researcher: 'It becomes a researcher who is waiting. You approve them once the terms of use are signed.', request: 'It becomes an open request under Reference.', takedown: 'It becomes a takedown to decide. The record stays public until you take it off the pages.' };
// A letter of regret to start from. The admin changes it, then sends it from their own email.
export const regret = (r) => `Dear ${r.name},

Thank you for offering to give materials to the Philippine Labor Movement Archive, and for taking the time to describe them (our number ${r.id}).

We have read your offer carefully. We regret that we are not able to take in these materials at this time. This is no judgment on their worth or on the history they carry. An archive can only accept what it has the room, the staff and the means to look after.

We encourage you to keep them dry, out of the sun and in their present order. If it helps, we can suggest another library or archive that may be able to take them.

With thanks and solidarity,
Philippine Labor Movement Archive`;
function regretLetter(rec) {
  const subject = `Your offer to the Philippine Labor Movement Archive (${rec.id})`, id = `regret-${rec.id}`, words = () => document.getElementById(id).value;
  return h('div', { class: 'panel stack' }, h('h3', { class: 'serif' }, 'Letter of regret'), note(`Nothing is sent from here. Change the words, then send it to ${rec.email} from your own email.`),
    h('textarea', { id, rows: 14, 'aria-label': 'Letter of regret', defaultValue: regret(rec) }),
    bar(h('a', { class: 'btn main', href: `mailto:${encodeURIComponent(rec.email).replace('%40', '@')}`, onClick: (e) => { e.currentTarget.href = `mailto:${encodeURIComponent(rec.email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(words())}`; } }, 'Open in email'),
      button('Copy the letter', () => navigator.clipboard.writeText(words()).then(() => toast('Copied.'), () => toast('Select the text and copy it.')))));
}
// What the donor said, carried into the intake form. Contact details stay with the offer.
const intakeFrom = (r) => ({ id: r.id, source_name: r.name, method: 'Donation', extent_received: r.extent, formats_included: r.formats, custodial_history: r.purpose, donor_restrictions: r.restrictions, condition_notes: [r.condition && `Donor says: ${r.condition}`, r.years && `Years: ${r.years}`].filter(Boolean).join('. ') });
export const donationsPage = (app, nav) => sentPage(app, nav, 'donations');

// Old forms and requests. They are put there by themselves, and deleted for good six months later.
export function binPage(app, nav) {
  const title = 'Waste bin', shut = adminOnly(app, title), { sent, request } = app.data().recs;
  if (shut) return shut;
  if (!sent || !request) return need(app);
  const rows = [...sent.map((r) => ['sent', r, 'sent', r.kind, r.name, r.email]), ...request.map((r) => ['request', r, 'refs', `${r.kind || 'Research'} request`, r.researcher, r.contact])]
    .filter(([, r]) => r.status === 'Binned').sort(([, a], [, b]) => (a.binned_on < b.binned_on ? 1 : -1));
  const back = (kind, r) => () => app.change(() => app.props.store.actRecord(kind, r.id, 'restore', { note: '' }, r.version), 'Put back.');
  const ends = (d) => new Date(Date.parse(d + 'T00:00:00Z') + BIN_DAYS * 864e5).toISOString().slice(0, 10);
  return h('div', { class: 'stack' }, head({ title, lead: 'Forms that were declined or never answered for a year, and research and visit requests older than three years. They move here by themselves and are deleted for good six months later, unless you put them back. Takedowns are never moved here.' }),
    rows.length ? table(['No.', 'Kind', 'From', 'Was', 'Moved here', 'Deleted after', ''], rows.map(([kind, r, screen, what, name, contact]) => [link(r.id, nav(screen, { x: r.id })), what, h('span', null, name, h('br'), h('span', { class: 'note' }, contact)), r.was, r.binned_on, ends(r.binned_on), button('Put it back', back(kind, r))]), 860) : note('The waste bin is empty.'));
}

export function sentPage(app, nav, screen = 'sent') {
  const offers = screen === 'donations', { st, recs } = app.data(), title = offers ? 'Manage donation offers' : 'From the website', shut = adminOnly(app, title), all = recs.sent && recs.sent.filter((r) => !offers || r.kind === 'Donation offer'), live = all && all.filter((r) => r.status !== 'Binned'), back = nav(screen, { x: '' });
  if (shut) return shut;
  if (!all) return need(app);
  const rec = all.find((r) => r.id === st.x), became = (r) => r.became && link(r.became, nav(SENT_TO[r.became.split('-')[0]], { x: r.became })), state = (r) => pill(r.status === 'Binned' ? 'In the waste bin' : r.status, { Waiting: 'amber', Accepted: 'green', Declined: 'grey', Binned: 'grey' }[r.status]);
  const step = (r, a) => async () => { const got = a.note ? await ask({ title: `${a.label}: ${r.name}`, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) app.change(() => app.props.store.actRecord('sent', r.id, a.key, { note: got.note }, r.version), a.key === 'accept' ? 'Accepted.' : 'Saved.'); };
  if (rec) {
    const [key, form] = Object.entries(WEB_FORMS).find(([, w]) => w.kind === rec.kind) || ['', null];
    return h('div', { class: 'stack narrow' }, head({ back: [title, back], over: `${rec.id} · ${when(rec.received_at)}`, title: `${rec.kind}: ${rec.name}` }), h('div', null, state(rec), ' ', became(rec)),
      note('Anyone can fill in these forms, so check who it is before you accept.', rec.status === 'Waiting' && form ? ' ' + SENT_WORDS[form.becomes] : ''),
      facts(fieldsOf(key ? 'web_' + key : 'sent').filter((f) => f.name !== 'agree'), rec), !['Waiting', 'Binned'].includes(rec.status) && note([`${rec.status} by ${rec.decided_by} on ${rec.decided_on}.`, rec.note].filter(Boolean).join(' ')),
      bar(recordActions('sent', rec).map((a) => button(a.label, step(rec, a), a.main)),
        rec.kind === 'Donation offer' && rec.status === 'Accepted' && button('Start the intake', () => app.setState({ screen: 'flow', edit: '', seed: intakeFrom(rec) }), true)),
      rec.kind === 'Donation offer' && rec.status === 'Declined' && regretLetter(rec));
  }
  const f = st.sf ?? 'Waiting', rows = live.filter((r) => !f || r.status === f).sort((a, b) => (a.received_at < b.received_at ? 1 : -1));
  return h('div', { class: 'stack' }, head({ title, lead: offers ? 'Materials people have offered to give. Open one to take it in, which leads to Intake, or to decline it with a letter of regret.' : 'Donation offers, volunteer and researcher registrations, research requests, visits and takedowns that people sent with the forms on the public pages. Open one to accept or decline it. Nobody is emailed, so reply to the person yourself.' }),
    tiles([...['Waiting', 'Accepted', 'Declined'].map((s) => ({ n: all.filter((r) => r.status === s).length, label: s, on: f === s, go: () => app.setState({ sf: s }) })), { n: all.length, label: 'All', on: !f, go: () => app.setState({ sf: '' }) }]),
    rows.length ? table(['No.', 'Kind', 'From', 'Received', 'Status', 'Became'], rows.map((r) => [link(r.id, nav(screen, { x: r.id })), r.kind, h('span', null, r.name, h('br'), h('span', { class: 'note' }, r.email)), when(r.received_at), state(r), became(r)]), 760) : note('Nothing here.'),
    bar(csvLink(app.props.store, 'sent', 'Download (CSV)')));
}
// A line on the pages where these end up.
export function sentNote(app, nav, kinds) {
  const n = (app.data().st.waiting?.approval || []).filter((r) => kinds.includes(r.sent)).length;
  return n > 0 && h('div', { class: 'panel save-bar' }, `${plural(n, 'form')} from the website ${n === 1 ? 'waits' : 'wait'} for you.`, button('Open', nav('sent', { x: '' })));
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
