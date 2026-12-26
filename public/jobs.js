// The pages of the volunteer program. Admins manage job orders, reports and volunteers. Volunteers find open jobs, keep track of their own, send reports and keep their profile.
import { h, Component } from './preact.js';
import { COLLECTIONS, FORMS, SLOTS, collectionName } from './fields.js';
import { canWork, isClear, isOverdue, list, recordActions, reportDue, weekday } from './records.js';
import { openWork, workPages } from './program.js';
import { sentNote } from './admin-pages.js';
import { PhotoBox, bar, button, chips, csvLink, facts, head, link, need, note, panel, pickOne, pill, progress, table, tiles } from './parts.js';
import { ask, plural, toast, today, when } from './ui.js';

const TONE = { Open: 'grey', 'In progress': 'teal', 'Needs review': 'amber', Done: 'blue', Cancelled: 'grey' };
export const mapUrl = (address) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address);
const mapLink = (site) => site?.address && h('a', { href: mapUrl(site.address), target: '_blank', rel: 'noopener noreferrer' }, 'Open pin in Google Maps');

class Claim extends Component {
  state = { open: false, date: '', slot: '' };
  render({ job, onClaim }, s) {
    const slots = list(job.slots).length ? list(job.slots) : SLOTS, days = list(job.days);
    if (!s.open) return h('div', null, button('Claim this job', () => this.setState({ open: true, slot: slots[0] }), true));
    return h('form', { class: 'save-bar end', onSubmit: (e) => { e.preventDefault(); if (days.length && s.date && !days.includes(weekday(s.date))) return toast(`This job can be done on ${days.join(', ')}.`); onClaim(s.date, s.slot); } },
      h('label', { class: 'fld' }, `Your first day${days.length ? ` (${days.join(', ')})` : ''}`, h('input', { type: 'date', required: true, min: today(), value: s.date, onInput: (e) => this.setState({ date: e.target.value }) })),
      pickOne('Time', s.slot, slots.map((x) => [x, x]), (slot) => this.setState({ slot })), h('button', { class: 'btn main' }, 'Commit and claim'), link('Cancel', () => this.setState({ open: false })));
  }
}

// What every page of the volunteer program works with. `screen` is the page that is open, so a job order opens on the page it was picked from.
function program(app, nav) {
  const { st, recs, who } = app.data(), { store, role } = app.props, { job: jobs = [], report: reports = [], volunteer: vols = [], guide: guides = [], site: sites = [] } = recs, now = today();
  const vol = (id) => vols.find((v) => v.id === id), site = (j) => sites.find((s) => s.id === j.site), of = (j) => reports.filter((r) => r.parent === j.id);
  const me = st.vol ? vols.find((v) => v.you) : vol(st.me) || vols.find((v) => v.email && v.email.toLowerCase() === String(who).toLowerCase());
  const act = (j, key, input, message = 'Saved.', then) => app.change(async () => { await store.actRecord('job', j.id, key, input, j.version); then?.(); }, message);
  const step = (j, a) => async () => { const got = a.note ? await ask({ title: `${a.label}: ${j.title}`, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) act(j, a.key, { note: got.note }); };
  return { st, store, jobs, reports, vols, guides, sites, now, vol, site, of, me, act, step, manage: role !== 'staff', open: (j, screen = st.screen) => nav(screen, { x: j.id }),
    where: (j) => { const s = site(j); return [s?.name, j.room].filter(Boolean).join(', '); },
    guideLinks: (j) => list(j.guides).length > 0 && h('p', { class: 'flat' }, 'Read first: ', list(j.guides).map((g, i) => [i > 0 && ', ', link(guides.find((x) => x.id === g)?.title || g, nav('howto', { x: g }))])),
    handed: (j) => j.hand_note && j.status === 'Open' && h('p', { class: 'hint-box' }, h('strong', null, `Continued job · ${j.pct}% done · handed over by ${j.hand_by}. `), j.hand_note),
    claim: (j) => (me ? canWork(me) ? isClear(j, jobs) ? h(Claim, { key: j.id + j.version, job: j, onClaim: (date, slot) => act(j, 'claim', { volunteer: me.id, date, slot }, `${j.id} is yours. See you on ${date}.`, nav('mine', { x: j.id })) }) : note(`Opens after ${j.after} is done.`) : note('You can claim work once your confidentiality agreement is signed and you are active.') : note('Pick a name above to claim this job.')) };
}
// Volunteers see themselves. An admin who looks at this view picks whose pages to see.
const asWho = (app, p) => !p.st.vol && h('div', { class: 'panel dashed' }, h('div', { class: 'save-bar end' }, pickOne('See this as', p.me?.id || '', [['', 'Pick a volunteer'], ...p.vols.filter((v) => v.standing !== 'Left').map((v) => [v.id, v.name])], (id) => app.setState({ me: id })), h('p', { class: 'note grow' }, 'This is what volunteers see after they sign in. Anything you claim or send here is saved for the volunteer you picked.')));
const volPage = (app, p, title, lead, ...body) => h('div', { class: 'stack' }, head({ title, lead }), asWho(app, p), ...body);
const jobIn = (jobs, x) => { const m = x.match(/^(?:([a-z]+)-)?(JO-\d+)$/); return m ? { kind: m[1], id: m[2], job: jobs.find((j) => j.id === m[2]) } : null; };
const missingJob = (back) => h('div', { class: 'stack' }, head({ back, title: 'Job order' }), h('p', null, 'There is no such job.'));

// One job order in full: for admins with the steps they take, for volunteers with the claim or the report buttons.
function jobView(app, nav, p, job, back) {
  const { st, now } = p, admin = st.screen === 'tasks', holder = p.vol(job.holder), mine = !admin && p.me && p.me.id === job.holder, rs = p.of(job).slice().reverse(), s = p.site(job), pages = workPages(job);
  const report = (kind) => nav('report', { x: `${kind}-${job.id}` });
  return h('div', { class: 'stack narrow' }, head({ back, over: `${job.id} · ${collectionName(job.collection_code)} · ${job.stage}`, title: job.title }), !admin && asWho(app, p),
    h('div', { class: 'save-bar' }, pill(job.status, TONE[job.status]), holder && h('span', null, `With ${holder.name}`), isOverdue(job, now) && pill('Overdue', 'red'), reportDue(job, now) && pill(`Report missing since ${job.next_date}`, 'red'), h('span', { class: 'grow' }, progress(Number(job.pct || 0))), h('span', { class: 'note' }, `${job.pct || 0}% done`)),
    p.handed(job), job.back_note && job.status === 'In progress' && h('p', { class: 'alert' }, `Sent back: ${job.back_note}`),
    admin && p.manage && bar(recordActions('job', job).map((a) => button(a.label, p.step(job, a), a.main)), !['Done', 'Cancelled'].includes(job.status) && button('Edit', nav('tasks', { x: 'edit-' + job.id }))),
    admin && !p.manage && note('Only an admin can change a job order.'),
    mine && job.status === 'In progress' && [panel('Do the work', pages.length ? [note('These open the archive. A button there brings you back to this job order.'), bar(pages.map(([label, screen, x], i) => button(label, openWork(app, job, screen, x), i === 0)))] : note('This job is done with the materials themselves. There is no form to fill in, only your report.')),
      panel('Tell us how it went', note('Send a progress report after every session if the job is not finished, and a final report when it is.'), bar(button('Progress report', report('progress'), true), button('Final report', report('final')), button('Hand over', report('handover'))))],
    mine && job.status === 'Needs review' && note('Your final report is with an admin for review.'),
    admin && p.manage && reportDue(job, now) && holder && note(`Write to ${holder.name} at ${holder.email} to ask for the report. The system does not send email yet.`),
    !admin && job.status === 'Open' && p.claim(job),
    panel('The work', h('p', { class: 'pre' }, job.instructions), p.guideLinks(job), h('dl', { class: 'facts' }, [['Covers', [job.scope, job.items].filter(Boolean).join('; ')], ['Due', job.due], ['Where', s && h('span', null, `${s.name}${job.room ? ', ' + job.room : ''}`, h('br'), s.address, h('br'), mapLink(s), ' · ', link('About this place', nav('sites')))], ['Focal person', [job.focal, job.contact].filter(Boolean).join(' · ')], ['Days', list(job.days).join(', ') || 'Any day'], ['Times', list(job.slots).join(', ') || 'Any time'], ['Next session', job.next_date && `${job.next_date}, ${job.next_slot}`], ['Starts after', job.after]].filter(([, v]) => v).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))),
    panel(`Reports (${rs.length})`, rs.length ? rs.map((r) => h('details', { class: 'report', key: r.id }, h('summary', null, `${r.type} report · ${r.date_worked} · ${r.volunteer_name} · ${r.hours} h · ${r.pct}% done${r.flags ? ' · flagged' : ''}`), reportFacts(r))) : note('No reports yet.')),
    st.reclog?.length > 0 && panel('History', h('ul', { class: 'history' }, st.reclog.map((l) => h('li', null, `${when(l.at)} · ${l.action}${l.notes ? ': ' + l.notes : ''} · ${l.by}`)))));
}
const reportFacts = (r) => facts(FORMS[r.type.toLowerCase()].flatMap((x) => x.fields).filter((f) => !['date_worked', 'hours', 'pct'].includes(f.name)), r);

// ---- Admin view

export function tasksPage(app, nav) {
  const p = program(app, nav), { st, store, jobs, vols, guides, sites, now, vol } = p;
  if (!app.data().recs.site || !app.data().recs.volunteer || !app.data().recs.report) return need(app);
  const back = nav('tasks'), at = jobIn(jobs, st.x), job = at?.job, last = (j) => p.of(j).at(-1);
  if (st.x === 'new' || (at?.kind === 'edit' && job)) {
    if (!p.manage) return h('div', { class: 'stack' }, head({ back: ['All jobs', back], title: 'Job order' }), note('Only an admin can post or change a job order.'));
    const rec = job || null, values = rec || { ...app.seed, focal: app.seed?.focal || app.lastJob?.focal, contact: app.lastJob?.contact, site: app.lastJob?.site || sites[0].id, room: app.lastJob?.room, days: app.lastJob?.days };
    const workers = vols.filter((v) => canWork(v) || v.id === rec?.give_to).map((v) => [v.id, v.name]);
    return h('div', { class: 'stack narrow' }, head({ back: ['All jobs', back], title: rec ? `Edit ${rec.id}` : 'Create a job order or task', lead: 'Only volunteers with a signed confidentiality agreement can claim or be given work.' }),
      app.makeForm(`job-${rec?.id || 'new'}-${rec?.version || 0}-${values.after || ''}`, { kind: 'job', rec, values, parent: rec?.id || null, cancel: rec ? nav('tasks', { x: rec.id }) : back, label: rec ? 'Save changes' : 'Post it', photoTitle: 'Photos (optional)', photoNote: 'For example, where the boxes are or what the finished work should look like.',
        choices: { site: sites.map((s) => [s.id, s.name]), guides: guides.map((g) => [g.id, g.title]), give_to: workers, after: jobs.filter((j) => j.id !== rec?.id && !['Done', 'Cancelled'].includes(j.status)).map((j) => [j.id, `${j.id} · ${j.title}`]) },
        save: (v, version) => (rec ? store.updateRecord('job', rec.id, v, version) : store.createRecord('job', '', v)),
        saved: (id, v) => { const next = !rec && app.seed?.next; app.lastJob = v; app.seed = null;
          if (next) { app.load().then(() => app.newJob({ ...next, after: id })); return toast(`${id} is saved. Now check the second job, which starts after it.`); }
          toast(`${id} is saved.`); app.setState({ screen: 'tasks', x: id }); if (rec) app.load(); } }));
  }
  if (at) return job ? jobView(app, nav, p, job, ['All jobs', back]) : missingJob(['All jobs', back]);

  const groups = { all: ['All jobs', () => true], open: ['Open', (j) => j.status === 'Open'], prog: ['In progress', (j) => j.status === 'In progress'], review: ['Waiting for review', (j) => j.status === 'Needs review'], late: ['Overdue', (j) => isOverdue(j, now)], due: ['Report missing', (j) => reportDue(j, now)], done: ['Done', (j) => j.status === 'Done'] };
  const f = st.tf || 'all', base = jobs.filter((j) => (!st.tcoll || j.collection_code === st.tcoll) && (!st.twho || (st.twho === '-' ? !j.holder : j.holder === st.twho))), rows = base.filter(groups[f][1]).sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1)), board = st.tview === 'board';
  const whoText = (j) => vol(j.holder)?.name || 'Not claimed yet';
  return h('div', { class: 'stack' }, head({ title: 'Manage Job Orders', lead: 'Post job orders with a place, a focal person, instructions, guides and the days they can be done. Volunteers claim one by committing to a day and time.', side: p.manage && button('+ New job order or task', () => { app.seed = null; app.setState({ screen: 'tasks', x: 'new' }); }, true) }),
    tiles(Object.entries(groups).map(([k, [label, test]]) => ({ n: base.filter(test).length, label, on: f === k, warn: k === 'late' || k === 'due', go: () => app.setState({ tf: k }) }))),
    h('div', { class: 'save-bar end' }, pickOne('Collection', st.tcoll || '', [['', 'All collections'], ...COLLECTIONS], (tcoll) => app.setState({ tcoll })), pickOne('Volunteer', st.twho || '', [['', 'Everyone'], ...vols.map((v) => [v.id, v.name]), ['-', 'Not claimed yet']], (twho) => app.setState({ twho })), chips([{ label: 'Table', on: !board, go: () => app.setState({ tview: '' }) }, { label: 'Board', on: board, go: () => app.setState({ tview: 'board' }) }])),
    !rows.length ? note(jobs.length ? 'No jobs match.' : 'No jobs yet. Post the first one.') : board ? h('div', { class: 'board' }, ['Open', 'In progress', 'Needs review', 'Done'].map((s) => { const cs = rows.filter((j) => j.status === s); return h('section', null, h('h3', null, `${s} (${cs.length})`), cs.map((j) => h('article', { class: 'card' }, h('span', { class: 'note' }, j.id), h('strong', null, link(j.title, p.open(j))), h('span', { class: 'note' }, `${collectionName(j.collection_code)} · ${j.stage}`), h('span', null, whoText(j))))); }))
      : table(['Job', 'Collection and stage', 'Who', 'Due', 'Progress', 'Last report', 'Status'], rows.map((j) => [h('span', null, h('span', { class: 'note' }, `${j.id}${j.assigned ? ' · assigned' : ''} `), h('br'), link(j.title, p.open(j)), !isClear(j, jobs) && h('span', { class: 'note' }, h('br'), `Starts after ${j.after}`)), h('span', null, collectionName(j.collection_code), h('br'), h('span', { class: 'note' }, j.stage)), whoText(j), isOverdue(j, now) ? h('span', { class: 'warn' }, `${j.due} · overdue`) : j.due || 'None', h('span', null, progress(Number(j.pct || 0)), h('span', { class: 'note' }, `${j.pct || 0}%`)), h('span', null, last(j) ? `${last(j).type}, ${last(j).date_worked}` : 'None yet', reportDue(j, now) && h('span', { class: 'warn' }, h('br'), `Missing after ${j.next_date}`)), pill(j.status, TONE[j.status])]), 920),
    panel('For every job order', note('Job orders link to these. Change them here, and every job order shows the new version.'), bar(button('Manage How-tos', nav('howto')), button('Locations', nav('sites')))),
    bar(csvLink(store, 'job', 'Jobs (CSV)')));
}

export function reportsPage(app, nav) {
  const p = program(app, nav), { st, store, jobs, reports, vols, now, vol } = p;
  if (!app.data().recs.report || !app.data().recs.volunteer) return need(app);
  const jobOf = (r) => jobs.find((j) => j.id === r.parent), back = ['All reports', nav('reports')], one = st.x && reports.find((r) => r.id === st.x);
  const steps = (j) => p.manage && recordActions('job', j).map((a) => button(a.label, p.step(j, a), a.main));
  const waits = (r) => jobOf(r)?.status === 'Needs review' && p.of(jobOf(r)).at(-1).id === r.id;
  if (st.x && !one) return h('div', { class: 'stack' }, head({ back, title: 'Report' }), h('p', null, 'There is no such report.'));
  if (one) { const j = jobOf(one); return h('div', { class: 'stack narrow' }, head({ back, over: `${one.id} · ${one.volunteer_name}`, title: `${one.type} report · ${j?.title || one.parent}` }),
    h('div', { class: 'save-bar' }, h('span', null, `Worked ${one.date_worked} · ${one.hours} hours · ${one.pct}% done`), one.flags && pill('Flagged: ' + one.flags, 'red')), waits(one) && bar(steps(j)),
    panel('What the volunteer wrote', reportFacts(one)), h(PhotoBox, { key: one.id, store, parent: one.id, title: 'Photos' }), j && h('div', null, button('Open the job order', nav('tasks', { x: j.id })))); }
  const newest = [...reports].sort((a, b) => (a.date_worked + a.id < b.date_worked + b.id ? 1 : -1)), byWho = (r) => (!st.rwho || (r.volunteer || r.holder) === st.rwho), missing = jobs.filter((j) => reportDue(j, now)).filter(byWho);
  const groups = { all: ['All reports', () => true], review: ['Final reports to review', waits], flag: ['Flagged', (r) => !!r.flags] }, f = st.rgroup || 'all', shown = newest.filter(byWho), rows = f === 'missing' ? [] : shown.filter(groups[f][1]), pick = (rgroup) => () => app.setState({ rgroup });
  return h('div', { class: 'stack' }, head({ title: 'Manage Reports', lead: 'What volunteers sent after each session. Accept a final report to close its job, or send it back with a note.' }),
    tiles([...Object.entries(groups).map(([k, [label, test]]) => ({ n: shown.filter(test).length, label, on: f === k, warn: k === 'flag', go: pick(k) })), { n: missing.length, label: 'Missing', on: f === 'missing', warn: true, go: pick('missing') }]),
    h('div', { class: 'save-bar end' }, pickOne('Volunteer', st.rwho || '', [['', 'Everyone'], ...vols.map((v) => [v.id, v.name])], (rwho) => app.setState({ rwho }))),
    f === 'missing' ? (missing.length ? table(['Job', 'Who', 'Session was on', 'Ask for it'], missing.map((j) => [link(`${j.id} · ${j.title}`, nav('tasks', { x: j.id })), vol(j.holder)?.name, j.next_date, vol(j.holder)?.email || '']), 640) : note('No report is missing.'))
      : rows.length ? table(['Report', 'Job', 'Who', 'Hours', 'Done', 'Flags', ''], rows.map((r) => [h('span', null, link(`${r.type} report`, nav('reports', { x: r.id })), h('br'), h('span', { class: 'note' }, r.date_worked)), h('span', null, h('span', { class: 'note' }, r.parent), h('br'), jobOf(r)?.title), r.volunteer_name, r.hours, r.pct + '%', r.flags ? pill(r.flags, 'red') : 'None', waits(r) ? bar(steps(jobOf(r))) : pill(jobOf(r)?.status || '', TONE[jobOf(r)?.status])]), 900) : note(reports.length ? 'No reports match.' : 'No reports yet. They appear here when volunteers send them.'),
    bar(csvLink(store, 'report', 'Reports (CSV)')));
}

// ---- Volunteer view

const ready = (app) => { const { recs } = app.data(); return recs.job && recs.report && recs.volunteer && recs.guide && recs.site; };
const card = (j, title, ...body) => h('article', { class: 'card', key: j.id }, h('span', { class: 'note' }, `${j.id} · ${j.due ? 'due ' + j.due : 'no due date'}`), h('strong', null, title), ...body);

export function openPage(app, nav) {
  const p = program(app, nav);
  if (!ready(app)) return need(app);
  const back = ['Open job orders', nav('open')], at = jobIn(p.jobs, p.st.x), open = p.jobs.filter((j) => j.status === 'Open');
  if (at) return at.job ? jobView(app, nav, p, at.job, back) : missingJob(back);
  return volPage(app, p, 'View Open Job Orders', 'Work that anyone can take. Claim a job by choosing the day and time you will come.',
    open.length ? h('div', { class: 'cards wide' }, open.map((j) => card(j, link(j.title, p.open(j)), h('span', { class: 'note' }, `${collectionName(j.collection_code)} · ${j.stage}${j.scope ? ' · covers ' + j.scope : ''}`), p.handed(j), h('span', null, p.where(j), ' · ', mapLink(p.site(j))), h('span', null, `${list(j.days).join(', ') || 'Any day'} · ${list(j.slots).join(', ') || 'Any time'}`), h('p', { class: 'pre clip' }, j.instructions), p.guideLinks(j), p.claim(j)))) : note('No open job orders right now. Check again soon.'));
}

export function minePage(app, nav) {
  const p = program(app, nav), { me, now } = p;
  if (!ready(app)) return need(app);
  const back = ['My job orders', nav('mine')], at = jobIn(p.jobs, p.st.x);
  if (at) return at.job ? jobView(app, nav, p, at.job, back) : missingJob(back);
  const mine = me ? p.jobs.filter((j) => j.holder === me.id) : [], going = mine.filter((j) => !['Done', 'Cancelled'].includes(j.status)), done = mine.filter((j) => j.status === 'Done');
  return volPage(app, p, 'Manage My Job Orders', 'The jobs you claimed. Open one to do the work, see its instructions, or hand it over.',
    going.length ? h('div', { class: 'cards wide' }, going.map((j) => card(j, link(j.title, p.open(j)), h('span', { class: 'note' }, `${p.where(j)} · focal: ${j.focal}${j.contact ? ' · ' + j.contact : ''}`), progress(Number(j.pct || 0)), h('span', { class: 'note' }, `${j.pct || 0}% done · ${plural(p.of(j).length, 'report')}`), h('div', null, pill(j.status, TONE[j.status])),
      reportDue(j, now) ? h('span', { class: 'warn' }, `Report missing for ${j.next_date}`) : j.next_date && h('span', null, `Next session: ${j.next_date}, ${j.next_slot}`), j.status === 'In progress' && bar(button('Open this job', p.open(j), true), button('Submit a report', nav('report', { x: 'progress-' + j.id })))))) : [note(me ? 'You have no jobs right now.' : 'Pick a volunteer to see their jobs.'), h('div', null, button('View open job orders', nav('open')))],
    done.length > 0 && panel('Finished', h('ul', { class: 'history' }, done.map((j) => h('li', { key: j.id }, link(`${j.id} · ${j.title}`, p.open(j)))))));
}

const REPORTS = { progress: 'Progress report', final: 'Final report', handover: 'Hand over to the next volunteer' };
export function reportPage(app, nav) {
  const p = program(app, nav), { st, store, me, jobs, reports, now } = p;
  if (!ready(app)) return need(app);
  const at = jobIn(jobs, st.x), job = at?.job, kind = REPORTS[at?.kind] ? at.kind : 'progress', back = ['Submit Report', nav('report')];
  if (at && !job) return missingJob(back);
  if (job && (job.status !== 'In progress' || !me || me.id !== job.holder)) return h('div', { class: 'stack' }, head({ back, title: 'Submit Report' }), asWho(app, p), h('p', null, 'Reports are for a job in progress that is yours.'));
  if (job) return h('div', { class: 'stack narrow' }, head({ back, over: `${job.id} · ${me.name}`, title: job.title, lead: kind === 'final' ? 'Send this when the whole job is finished. An admin reviews it and closes the job.' : kind === 'handover' ? 'Send this when you cannot go on. The job opens again for the next volunteer, with your instructions.' : 'Send this after every work session if the job is not finished.' }),
    chips(Object.entries(REPORTS).map(([k, label]) => ({ label, on: k === kind, go: nav('report', { x: `${k}-${job.id}` }) }))),
    app.makeForm(`${kind}-${job.id}-${job.version}`, { kind, rec: null, parent: null, values: { date_worked: now, pct: String(Math.min(90, Math.max(10, Number(job.pct || 0)))) }, cancel: nav('mine', { x: job.id }), label: { progress: 'Send progress report', handover: 'Send report and hand over', final: 'Send final report for review' }[kind], photoTitle: 'Photos (optional)', photoNote: 'Photos of finished work or problems. Do not photograph records unless the job says to.',
      choices: { next_slot: list(job.slots).length ? list(job.slots) : SLOTS },
      save: (v) => store.actRecord('job', job.id, kind, v, job.version),
      saved: (id, v) => { toast(/Mold/.test(v.flags) ? 'Report sent. Mold or pests were flagged: tell the focal person now.' : { progress: 'Progress report sent.', handover: 'Report sent. The job is open again, with your instructions. Thank you!', final: 'Final report sent. An admin will review it.' }[kind]); app.setState({ screen: 'report', x: '' }); } }));
  const going = me ? jobs.filter((j) => j.holder === me.id && j.status === 'In progress') : [], sent = me ? reports.filter((r) => r.volunteer === me.id).sort((a, b) => (a.date_worked + a.id < b.date_worked + b.id ? 1 : -1)) : [];
  return volPage(app, p, 'Submit Report', 'Pick the job you worked on. Send a progress report after every session if the job is not finished, and a final report when it is.',
    going.length ? h('div', { class: 'cards wide' }, going.map((j) => card(j, j.title, h('span', { class: 'note' }, `${j.pct || 0}% done · ${plural(p.of(j).length, 'report')}`), reportDue(j, now) && h('span', { class: 'warn' }, `Report missing for ${j.next_date}`), bar(button('Progress report', nav('report', { x: 'progress-' + j.id }), true), button('Final report', nav('report', { x: 'final-' + j.id })), link('Hand over', nav('report', { x: 'handover-' + j.id })))))) : note(me ? 'You have no job in progress, so there is nothing to report on.' : 'Pick a volunteer first.'),
    sent.length > 0 && panel('Reports you sent', sent.map((r) => h('details', { class: 'report', key: r.id }, h('summary', null, `${r.type} report · ${r.date_worked} · ${jobs.find((j) => j.id === r.parent)?.title || r.parent}`), reportFacts(r)))));
}

export function profilePage(app, nav) {
  const p = program(app, nav), { st, store, me, reports } = p;
  if (!app.data().recs.volunteer || !app.data().recs.report) return need(app);
  const mine = me ? reports.filter((r) => r.volunteer === me.id) : [], done = () => { toast('Your profile is saved.'); app.load(); };
  return h('div', { class: 'stack narrow' }, head({ title: 'Update My Profile', lead: 'Keep this up to date, so the archive can reach you and match you with work.' }), asWho(app, p),
    me && [panel(me.name, h('dl', { class: 'facts' }, [['Confidentiality agreement', me.agreement], ['Standing', me.standing], ['Work so far', `${mine.reduce((n, r) => n + Number(r.hours || 0), 0)} hours in ${plural(mine.length, 'report')}`]].map(([k, v]) => [h('dt', null, k), h('dd', null, v)])), note('To change your name, the email you sign in with, or anything in this box, ask an admin.')),
      app.makeForm(`profile-${me.id}-${me.version}`, { kind: 'profile', rec: me, values: me, noPhotos: true, label: 'Save my profile', save: (v, version) => (st.vol ? store.saveProfile(v, version) : store.updateRecord('volunteer', me.id, { ...me, ...v }, version)), saved: done })]);
}

export function volunteersPage(app, nav) {
  const { st, recs } = app.data(), { store } = app.props, { volunteer: vols, job: jobs, report: reports } = recs;
  if (!vols || !jobs || !reports) return need(app);
  const back = nav('vols'), rec = vols.find((v) => v.id === st.x), hours = (v) => reports.filter((r) => r.volunteer === v.id).reduce((n, r) => n + Number(r.hours || 0), 0), active = (v) => jobs.filter((j) => j.holder === v.id && j.status !== 'Done').length;
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['All volunteers', back], title: rec ? rec.name : 'Add a volunteer' }),
    rec && h('p', { class: 'panel' }, `${plural(active(rec), 'active job')} · ${hours(rec)} hours logged in ${plural(reports.filter((r) => r.volunteer === rec.id).length, 'report')}.`),
    app.makeForm(`vol-${rec?.id || 'new'}-${rec?.version || 0}`, { kind: 'volunteer', rec: rec || null, values: rec || {}, noPhotos: true, cancel: back, label: rec ? 'Save changes' : 'Add volunteer', save: (v, version) => (rec ? store.updateRecord('volunteer', rec.id, v, version) : store.createRecord('volunteer', '', v)), saved: (id, v) => { toast(`${v.name} is saved.`); back(); } }));
  return h('div', { class: 'stack' }, head({ title: 'Manage Volunteers', lead: 'Everyone who does archive work. To let someone sign in on the website, open their name and set "May sign in" to Yes. It works once their agreement is signed, and stops when they are paused or have left.', side: app.props.role !== 'staff' && button('+ Add a volunteer', nav('vols', { x: 'new' }), true) }), sentNote(app, nav, ['Volunteer']),
    vols.length ? table(['Name', 'Email', 'Trained in', 'Agreement', 'Signs in', 'Active jobs', 'Hours logged', 'Status'], vols.map((v) => [app.props.role === 'staff' ? v.name : link(v.name, nav('vols', { x: v.id })), v.email, v.skills || 'Not yet trained', v.agreement, v.sign_in === 'Yes' ? (canWork(v) ? 'Yes' : 'Not yet') : 'No', active(v), hours(v), canWork(v) ? pill('Active', 'green') : pill(v.standing === 'Active' ? 'Cannot claim yet' : v.standing, 'amber')]), 860) : note('No volunteers yet.'), bar(csvLink(store, 'volunteer', 'Volunteers (CSV)')));
}
