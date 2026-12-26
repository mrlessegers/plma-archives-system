// Stage 7, Access, with the reference service inside it: the policy, who may see what, researchers, their requests,
// and what is asked about the records afterwards. The steps follow PLMA's report on access workflows.
import { h } from './preact.js';
import { RIGHTS, fieldsOf } from './fields.js';
import { recordActions } from './records.js';
import { bar, button, csvLink, facts, head, lines, link, need, note, panel, pill, table, tiles } from './parts.js';
import { ask, plural, toast, today } from './ui.js';

const OVER = 'Access';
// A form of one of these records, new or saved.
export const simple = (app, kind, rec, values, back, extra = {}) => { const { store } = app.props; return app.makeForm(`${kind}-${rec?.id || 'new'}-${rec?.version || 0}`, { kind, rec, values: rec || values, noPhotos: true, cancel: back, label: rec ? 'Save changes' : 'Save', save: (v, version) => (rec ? store.updateRecord(kind, rec.id, v, version) : store.createRecord(kind, '', v)), saved: () => { toast('Saved.'); back(); }, ...extra }); };
const isAdmin = (app) => app.props.role === 'admin';
const shut = (app, title) => !isAdmin(app) && h('div', { class: 'stack narrow' }, head({ title }), note('Only admins can open this page.'));
const ended = (cat, now) => cat.filter((r) => r.restriction_end && r.restriction_end < now && r.access_level !== 'Public');
const addDays = (d, n) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);

export function accessPage(app, nav) {
  const { recs, cat } = app.data(), now = today(), boss = isAdmin(app);
  if (!cat || (boss && !recs.takedown)) return need(app);
  const n = (rows, f) => rows.filter(f).length;
  const waiting = boss ? [
    { n: n(recs.researcher, (r) => r.status === 'Waiting'), label: 'Researchers waiting for approval', go: nav('researchers') },
    { n: n(recs.request, (r) => r.status === 'Open'), label: 'Research requests still open', go: nav('refs') },
    { n: n(recs.retrieval, (r) => !r.returned_on), label: 'Boxes out', go: nav('retrieval') },
    { n: n(recs.permission, (r) => r.decision === 'Waiting'), label: 'Permissions to decide', warn: true, go: nav('permission') },
    { n: n(recs.copy, (r) => r.answer === 'Waiting'), label: 'Copy requests to answer', go: nav('copies') },
    { n: n(recs.takedown, (r) => r.decision === 'Waiting'), label: 'Takedowns and appeals to decide', warn: true, go: nav('takedowns') }] : [];
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 7', title: 'Access', lead: 'What needs attention: who may see each record, and the service to researchers. Visitors see only approved records marked Public.' }),
    tiles([{ n: ended(cat, now).length, label: 'Restrictions that have ended', warn: true, go: nav('restrictions') }, ...waiting]),
    bar(button('Records by access level', nav('levels')), button('Policy and donor terms', nav('policy'))));
}

export function policyPage(app, nav) {
  const { st, recs, list } = app.data(), back = nav('policy', { x: '' }), boss = isAdmin(app);
  if (!recs.policy || !recs.term) return need(app);
  const policy = recs.policy[0] || null, term = recs.term.find((t) => t.id === st.x);
  if (boss && st.x === 'edit') return h('div', { class: 'stack narrow' }, head({ back: ['Policy and donor terms', back], title: 'The access policy' }), simple(app, 'policy', policy, {}, back, { save: (v, version) => app.props.store.updateRecord('policy', 'policy', v, version) }));
  if (boss && (term || st.x.startsWith('new'))) {
    const of = list.map((a) => [a.accession_no, `${a.accession_no} · ${a.source_name}`]), from = list.find((a) => `new-${a.accession_no.replace('.', '-')}` === st.x);
    return h('div', { class: 'stack narrow' }, head({ back: ['Policy and donor terms', back], title: term ? term.id : 'Add a donor term', lead: 'Give each restriction an end date, or the event that ends it.' }),
      simple(app, 'term', term || null, { accession_no: from?.accession_no || '', restriction: from?.donor_restrictions || '' }, back, { choices: { accession_no: of } }));
  }
  const without = list.filter((a) => (a.donor_restrictions || a.use_restrictions) && !recs.term.some((t) => t.accession_no === a.accession_no)), now = today();
  return h('div', { class: 'stack' }, head({ over: OVER, title: 'Policy and donor terms', lead: 'The written policy every access decision points back to, and what each donor asked for.' }),
    panel('Access policy', policy ? [lines(policy.text).map((x) => h('p', null, x)), note(policy.approved_by ? `Approved by ${policy.approved_by}${policy.approved_on ? ' on ' + policy.approved_on : ''}.` : 'Not approved yet.')] : note('No policy is written yet. Say who may use the archive, what is closed and why, and how to ask or appeal.'),
      boss && bar(button(policy ? 'Edit the policy' : 'Write the policy', nav('policy', { x: 'edit' })))),
    h('div', { class: 'page-head' }, h('h3', { class: 'serif' }, 'Donor terms'), boss && button('+ Add a donor term', nav('policy', { x: 'new' }), true)),
    recs.term.length ? table(['Accession', 'Restriction', 'Ends on', 'Or when', 'Notes', ''], recs.term.map((t) => [t.accession_no, t.restriction, t.ends_on ? (t.ends_on < now ? h('span', null, t.ends_on, ' ', pill('Ended', 'red')) : t.ends_on) : '', t.ending_event, t.notes, boss && link('Edit', nav('policy', { x: t.id }))]), 820) : note('No donor terms are listed yet.'),
    without.length > 0 && panel(`Accessions with donor restrictions that are not listed here (${without.length})`, table(['Accession', 'What the accession record says', ''], without.map((a) => [a.accession_no, [a.donor_restrictions, a.use_restrictions].filter(Boolean).join(' · '), boss && link('Add its term', nav('policy', { x: `new-${a.accession_no.replace('.', '-')}` }))]), 640)),
    bar(boss && button('Print this', nav('print', { x: 'policy' }))));
}

const recordTable = (nav, rows) => table(['Record', 'Who may see it', 'Restriction ends', 'Why', 'Rights'], rows.slice(0, 200).map((r) => [h('span', null, link(r.title, nav('form', { rid: r.objectid })), h('br'), h('span', { class: 'note' }, r.identifier)), r.access_level, r.restriction_end, r.restriction_reason, Object.fromEntries(RIGHTS)[r.rightsstatement]]), 820);
export function levelsPage(app, nav) {
  const { st, cat } = app.data();
  if (!cat) return need(app);
  const lv = st.al || '', levels = ['Staff only', 'Approved researchers', 'Public'], noRights = cat.filter((r) => r.status === 'Approved' && !r.rightsstatement), rows = lv === 'rights' ? noRights : cat.filter((r) => !lv || r.access_level === lv);
  return h('div', { class: 'stack' }, head({ over: OVER + ' · Access review', title: 'Records by access level', lead: 'Who may see each description. To change one, open it and edit "Who may see it".' }),
    tiles([{ n: cat.length, label: 'All descriptions', on: !lv, go: () => app.setState({ al: '' }) }, ...levels.map((l) => ({ n: cat.filter((r) => r.access_level === l).length, label: l, on: lv === l, go: () => app.setState({ al: l }) })), { n: noRights.length, label: 'Approved, no rights statement', on: lv === 'rights', go: () => app.setState({ al: 'rights' }) }]),
    rows.length ? recordTable(nav, rows) : note('No descriptions here.'));
}
export function restrictionsPage(app, nav) {
  const { recs, cat } = app.data(), now = today();
  if (!cat || !recs.term) return need(app);
  const done = ended(cat, now), terms = recs.term.filter((t) => t.ends_on && t.ends_on < now), soon = cat.filter((r) => r.restriction_end >= now && r.restriction_end <= addDays(now, 365) && r.access_level !== 'Public'), events = recs.term.filter((t) => !t.ends_on && t.ending_event);
  return h('div', { class: 'stack' }, head({ over: OVER + ' · Access review', title: 'Restrictions to review', lead: 'Restrictions whose date has passed. Lift each one or give it a new date. Nothing changes by itself.' }),
    h('h3', { class: 'serif' }, `Records (${done.length})`), done.length ? recordTable(nav, done) : note('No record has a restriction that has ended.'),
    h('h3', { class: 'serif' }, `Donor terms (${terms.length})`), terms.length ? table(['Accession', 'Restriction', 'Ended on', ''], terms.map((t) => [t.accession_no, t.restriction, t.ends_on, isAdmin(app) && link('Open', nav('policy', { x: t.id }))])) : note('No donor term has ended.'),
    events.length > 0 && panel('Terms that end with an event: check whether it has happened', table(['Accession', 'Restriction', 'Ends when'], events.map((t) => [t.accession_no, t.restriction, t.ending_event]))),
    soon.length > 0 && panel(`Ending within a year (${soon.length})`, recordTable(nav, soon)));
}

export function researchersPage(app, nav) {
  const title = 'Researchers', no = shut(app, title);
  if (no) return no;
  const { st, recs } = app.data(), { store } = app.props, people = recs.researcher, back = nav('researchers', { x: '' }), now = today();
  if (!people) return need(app);
  const rec = people.find((r) => r.id === st.x), step = (r, a) => async () => { const got = a.note ? await ask({ title: `${a.label}: ${r.name}`, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) app.change(() => store.actRecord('researcher', r.id, a.key, { note: got.note }, r.version), 'Saved.'); };
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: [title, back], title: rec ? rec.name : 'Add a researcher', lead: rec ? '' : 'They start as waiting. Approve them once the terms of use are signed.' }), simple(app, 'researcher', rec || null, {}, back));
  const state = (r) => (r.status === 'Approved' && r.access_until && r.access_until < now ? pill('Date has passed', 'red') : pill(r.status, { Waiting: 'amber', Approved: 'green', Ended: 'grey' }[r.status]));
  return h('div', { class: 'stack' }, head({ over: OVER, title, lead: 'Registration, signed terms, approval and renewal. This list is the record of who was approved. It does not let anyone sign in.', side: button('+ Add a researcher', nav('researchers', { x: 'new' }), true) }),
    people.length ? table(['Name', 'Topic', 'Terms of use', 'Access ends', 'Status', ''], people.map((r) => [link(r.name, nav('researchers', { x: r.id })), r.purpose, r.agreement, r.access_until || 'No end date', state(r), bar(recordActions('researcher', r).map((a) => button(a.label, step(r, a), a.main)))]), 860) : note('No researchers yet.'), bar(csvLink(store, 'researcher', 'Researchers (CSV)')));
}

// The pages that are a list of records with one form each.
const PLAIN = {
  retrieval: { title: 'Retrieval and return', over: 'Reference', one: 'retrieval', add: '+ Take a box out', lead: 'Which box is out, who has it, and the condition it comes back in. Leave an out card in its place.',
    start: () => ({ taken_on: today() }), cols: ['No.', 'Box', 'For', 'Taken out', 'Condition out', 'Returned', 'Condition back', 'State'],
    row: (r) => [r.box, r.researcher, [r.taken_on, r.taken_by].filter(Boolean).join(', '), r.condition_out, [r.returned_on, r.returned_to].filter(Boolean).join(', '), r.condition_back, r.returned_on ? pill('Returned', 'green') : pill('Out', 'amber')] },
  permission: { title: 'Special permission', over: 'Reference', one: 'permission', add: '+ Log a request', lead: 'Requests to see restricted material, and what was decided. A refusal is given in writing, with how to appeal. Only admins see this.',
    start: () => ({ date_asked: today(), decision: 'Waiting' }), cols: ['No.', 'Who asked', 'For what', 'Asked on', 'Decision', 'Decided by'],
    row: (r) => [r.researcher, r.records, r.date_asked, pill(r.decision, r.decision === 'Waiting' ? 'amber' : r.decision === 'No' ? 'red' : 'green'), [r.proposed_by, r.confirmed_by].filter(Boolean).join(' and ')] },
  copy: { page: 'copies', title: 'Copies and publishing', over: 'Reference', one: 'copy', add: '+ Log a request', lead: 'Copies made, and permission to publish. They are two separate requests: receiving a copy is not permission to use it.',
    start: () => ({ date_asked: today(), answer: 'Waiting' }), cols: ['No.', 'Who asked', 'Kind', 'Records', 'Asked on', 'Answer'],
    row: (r) => [r.researcher, r.kind, r.records, r.date_asked, pill(r.answer, r.answer === 'Waiting' ? 'amber' : r.answer === 'Refused' ? 'red' : 'green')] },
  takedown: { page: 'takedowns', title: 'Takedowns and appeals', over: '', one: 'takedown', add: '+ Log a takedown or appeal', lead: 'Requests to remove something from the public pages, and challenges to a refusal. To take a record off the public pages, open its description and use "Take off the collection pages".',
    start: () => ({ date_received: today(), decision: 'Waiting', removed: 'Not yet' }), cols: ['No.', 'Kind', 'From', 'About', 'Received', 'Offline', 'Decision'],
    row: (r) => [r.kind, r.from_name, r.about, r.date_received, r.removed, pill(r.decision, r.decision === 'Waiting' ? 'amber' : 'green')] },
};
function plainPage(kind) {
  return (app, nav) => {
    const p = PLAIN[kind], page = p.page || kind, no = shut(app, p.title);
    if (no) return no;
    const { st, recs, boxes, who } = app.data(), { store } = app.props, all = recs[kind], back = nav(page, { x: '' });
    if (!all || !boxes) return need(app);
    const rec = all.find((r) => r.id === st.x), choices = { box: boxes.map((b) => [b.container_id, `${b.container_id} · ${b.main_format}`]) };
    const person = kind === 'retrieval' ? { taken_by: who } : {};
    if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: [p.title, back], title: rec ? rec.id : p.add.slice(2) }), simple(app, kind, rec || null, { ...p.start(), ...person }, back, { choices }));
    return h('div', { class: 'stack' }, head({ over: [OVER, p.over].filter(Boolean).join(' · '), title: p.title, lead: p.lead, side: button(p.add, nav(page, { x: 'new' }), true) }),
      all.length ? table(p.cols, [...all].reverse().map((r) => [link(r.id, nav(page, { x: r.id })), ...p.row(r)]), 860) : note('Nothing is logged yet.'),
      bar(csvLink(store, kind, 'Download (CSV)'), all.length > 0 && button('Print this list', nav('print', { x: kind }))));
  };
}
export const retrievalPage = plainPage('retrieval'), permissionPage = plainPage('permission'), copiesPage = plainPage('copy'), takedownsPage = plainPage('takedown');
