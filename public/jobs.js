// The volunteer program: job orders, claims, reports, and the volunteers themselves.
import { h, Component } from './preact.js';
import { COLLECTIONS, FORMS, SLOTS, collectionName } from './fields.js';
import { canWork, isClear, isOverdue, list, recordActions, reportDue, weekday } from './records.js';
import { bar, button, chips, csvLink, facts, head, link, need, note, panel, pickOne, pill, progress, table, tiles } from './parts.js';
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

export function tasksPage(app, nav) {
  const { st, recs, who } = app.data(), { store } = app.props, { job: jobs, report: reports, volunteer: vols, guide: guides, site: sites } = recs, now = today();
  if (!jobs || !reports || !vols || !guides || !sites) return need(app);
  const vol = (id) => vols.find((v) => v.id === id), site = (j) => sites.find((s) => s.id === j.site), of = (j) => reports.filter((r) => r.parent === j.id), last = (j) => of(j).at(-1);
  const admin = !st.vol && (st.role || 'admin') === 'admin', me = st.vol ? vols.find((v) => v.you) : vol(st.me) || vols.find((v) => v.email.toLowerCase() === who.toLowerCase());
  const roles = !st.vol && h('div', { class: 'chips' }, chips([{ label: 'Admin view', on: admin, go: () => app.setState({ role: 'admin' }) }, { label: 'Volunteer view', on: !admin, go: () => app.setState({ role: 'vol' }) }]));
  const top = head({ over: 'Volunteer program', title: st.vol ? 'My job orders' : 'Task manager', lead: 'Admins post job orders with a place, a focal person, instructions, guides and the days it can be done. Volunteers claim one by committing to a day and time.', side: roles });
  const back = nav('tasks'), m = st.x.match(/^(?:(edit|progress|handover|final)-)?(JO-\d+)$/), job = m && jobs.find((j) => j.id === m[2]);
  const act = (j, key, input, message = 'Saved.') => app.change(() => store.actRecord('job', j.id, key, input, j.version), message);
  const claim = (j) => (me ? canWork(me) ? isClear(j, jobs) ? h(Claim, { key: j.id + j.version, job: j, onClaim: (date, slot) => act(j, 'claim', { volunteer: me.id, date, slot }, `${j.id} is yours. See you on ${date}.`) }) : note(`Opens after ${j.after} is done.`) : note('You can claim work once your confidentiality agreement is signed and you are active.') : note('Pick your name above to claim this job.'));
  const guideLinks = (j) => list(j.guides).length > 0 && h('p', { class: 'flat' }, 'Read first: ', list(j.guides).map((g, i) => [i > 0 && ', ', link(guides.find((x) => x.id === g)?.title || g, nav('howto', { x: g }))]));
  const handed = (j) => j.hand_note && j.status === 'Open' && h('p', { class: 'hint-box' }, h('strong', null, `Continued job · ${j.pct}% done · handed over by ${j.hand_by}. `), j.hand_note);

  if (st.x === 'new' || (m?.[1] === 'edit' && job)) {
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
  if (m && !job) return h('div', { class: 'stack' }, head({ back: ['All jobs', back], title: 'Task manager' }), h('p', null, 'There is no such job.'));
  if (m?.[1]) {
    const kind = m[1], title = { progress: 'Progress report', handover: 'Hand over to the next volunteer', final: 'Final report' }[kind], open = nav('tasks', { x: job.id });
    if (job.status !== 'In progress') return h('div', { class: 'stack' }, head({ back: [job.id, open], title }), h('p', null, 'Reports are for a job in progress.'));
    return h('div', { class: 'stack narrow' }, head({ back: [job.id, open], over: `${job.id} · ${vol(job.holder)?.name || ''}`, title: `${title} · ${job.title}`, lead: kind === 'final' ? 'Send this when the whole job is finished. An admin reviews it and closes the job.' : 'Send this after every work session if the job is not finished.' }),
      app.makeForm(`${kind}-${job.id}-${job.version}`, { kind, rec: null, parent: null, values: { date_worked: today(), pct: String(Math.min(90, Math.max(10, Number(job.pct || 0)))) }, cancel: open, label: { progress: 'Send progress report', handover: 'Send report and hand over', final: 'Send final report for review' }[kind], photoTitle: 'Photos (optional)', photoNote: 'Photos of finished work or problems. Do not photograph records unless the job says to.',
        choices: { next_slot: list(job.slots).length ? list(job.slots) : SLOTS },
        save: (v) => store.actRecord('job', job.id, kind, v, job.version),
        saved: (id, v) => { toast(/Mold/.test(v.flags) ? 'Report sent. Mold or pests were flagged: tell the focal person now.' : { progress: 'Progress report sent.', handover: 'Report sent. The job is open again, with your instructions. Thank you!', final: 'Final report sent. An admin will review it.' }[kind]); app.setState({ screen: 'tasks', x: job.id }); } }));
  }
  if (job) {
    const holder = vol(job.holder), mine = admin || (me && me.id === job.holder), rs = of(job).slice().reverse(), s = site(job);
    const step = (a) => async () => { const got = a.note ? await ask({ title: a.label, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) act(job, a.key, { note: got.note }); };
    return h('div', { class: 'stack narrow' }, head({ back: ['All jobs', back], over: `${job.id} · ${collectionName(job.collection_code)} · ${job.stage}`, title: job.title, side: roles }),
      h('div', { class: 'save-bar' }, pill(job.status, TONE[job.status]), holder && h('span', null, `With ${holder.name}`), isOverdue(job, now) && pill('Overdue', 'red'), reportDue(job, now) && pill(`Report missing since ${job.next_date}`, 'red'), h('span', { class: 'grow' }, progress(Number(job.pct || 0))), h('span', { class: 'note' }, `${job.pct || 0}% done`)),
      handed(job), job.back_note && job.status === 'In progress' && h('p', { class: 'alert' }, `Sent back: ${job.back_note}`),
      admin && bar(recordActions('job', job).map((a) => button(a.label, step(a), a.main)), !['Done', 'Cancelled'].includes(job.status) && button('Edit', nav('tasks', { x: 'edit-' + job.id }))),
      mine && job.status === 'In progress' && bar(button('Progress report', nav('tasks', { x: 'progress-' + job.id }), true), button('Final report', nav('tasks', { x: 'final-' + job.id })), button('Hand over', nav('tasks', { x: 'handover-' + job.id }))),
      admin && reportDue(job, now) && holder && note(`Write to ${holder.name} at ${holder.email} to ask for the report. The system does not send email yet.`),
      !admin && job.status === 'Open' && claim(job),
      panel('The work', h('p', { class: 'pre' }, job.instructions), guideLinks(job), h('dl', { class: 'facts' }, [['Covers', [job.scope, job.items].filter(Boolean).join('; ')], ['Due', job.due], ['Where', s && h('span', null, `${s.name}${job.room ? ', ' + job.room : ''}`, h('br'), s.address, h('br'), mapLink(s))], ['Focal person', [job.focal, job.contact].filter(Boolean).join(' · ')], ['Days', list(job.days).join(', ') || 'Any day'], ['Times', list(job.slots).join(', ') || 'Any time'], ['Next session', job.next_date && `${job.next_date}, ${job.next_slot}`], ['Starts after', job.after]].filter(([, v]) => v).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))),
      panel(`Reports (${rs.length})`, rs.length ? rs.map((r) => h('details', { class: 'report', key: r.id }, h('summary', null, `${r.type} report · ${r.date_worked} · ${r.volunteer_name} · ${r.hours} h · ${r.pct}% done${r.flags ? ' · flagged' : ''}`), facts(FORMS[r.type.toLowerCase()].flatMap((x) => x.fields).filter((f) => !['date_worked', 'hours', 'pct'].includes(f.name)), r))) : note('No reports yet.')),
      st.reclog && panel('History', h('ul', { class: 'history' }, st.reclog.map((l) => h('li', null, `${when(l.at)} · ${l.action}${l.notes ? ': ' + l.notes : ''} · ${l.by}`)))));
  }

  const where = (j) => { const s = site(j); return [s?.name, j.room].filter(Boolean).join(', '); };
  if (!admin) {
    const open = jobs.filter((j) => j.status === 'Open'), mine = me ? jobs.filter((j) => j.holder === me.id) : [], going = mine.filter((j) => j.status !== 'Done');
    return h('div', { class: 'stack' }, top, h('div', { class: 'panel' }, h('div', { class: 'save-bar end' }, st.vol ? h('strong', null, me?.name) : pickOne('You are', me?.id || '', [['', 'Pick your name'], ...vols.filter((v) => v.standing !== 'Left').map((v) => [v.id, v.name])], (id) => app.setState({ me: id })), me && h('p', { class: 'grow' }, `Confidentiality agreement: ${me.agreement.toLowerCase()}. Trained in: ${me.skills || 'not yet trained'}.`)), !st.vol && note('Volunteers with their own sign-in see only this view, with their name already picked.')),
      h('h3', { class: 'serif' }, 'My tasks'), h('p', { class: 'hint-box' }, 'After every work session, send a progress report if the job is not finished. When it is finished, send a final report. The job then goes to an admin for review.'),
      going.length ? h('div', { class: 'cards' }, going.map((j) => h('article', { class: 'card' }, h('span', { class: 'note' }, `${j.id} · ${j.due ? 'due ' + j.due : 'no due date'}`), h('strong', null, link(j.title, nav('tasks', { x: j.id }))), h('span', { class: 'note' }, `${where(j)} · focal: ${j.focal} · ${j.contact}`), progress(Number(j.pct || 0)), h('span', { class: 'note' }, `${j.pct || 0}% done · ${plural(of(j).length, 'report')}`), h('div', null, pill(j.status, TONE[j.status])), reportDue(j, now) ? h('span', { class: 'warn' }, `Report missing for ${j.next_date}`) : j.next_date && h('span', null, `Next session: ${j.next_date}, ${j.next_slot}`), j.status === 'In progress' && bar(button('Progress report', nav('tasks', { x: 'progress-' + j.id })), button('Final report', nav('tasks', { x: 'final-' + j.id })), link('Hand over', nav('tasks', { x: 'handover-' + j.id })))))) : note(me ? 'You have no jobs right now. Claim one below.' : 'Pick your name to see your jobs.'),
      h('h3', { class: 'serif' }, `Open job orders (${open.length})`), open.length ? h('div', { class: 'cards wide' }, open.map((j) => h('article', { class: 'card' }, h('span', { class: 'note' }, `${j.id} · ${j.due ? 'due ' + j.due : 'no due date'}`), h('strong', null, link(j.title, nav('tasks', { x: j.id }))), h('span', { class: 'note' }, `${collectionName(j.collection_code)} · ${j.stage}${j.scope ? ' · covers ' + j.scope : ''}`), handed(j), h('span', null, where(j), ' · ', mapLink(site(j))), h('span', null, `${list(j.days).join(', ') || 'Any day'} · ${list(j.slots).join(', ') || 'Any time'}`), h('p', { class: 'pre clip' }, j.instructions), guideLinks(j), claim(j)))) : note('No open job orders right now.'));
  }
  const groups = { all: ['All jobs', () => true], open: ['Open', (j) => j.status === 'Open'], prog: ['In progress', (j) => j.status === 'In progress'], review: ['Waiting for review', (j) => j.status === 'Needs review'], late: ['Overdue', (j) => isOverdue(j, now)], due: ['Report missing', (j) => reportDue(j, now)], done: ['Done', (j) => j.status === 'Done'] };
  const f = st.tf || 'all', base = jobs.filter((j) => (!st.tcoll || j.collection_code === st.tcoll) && (!st.twho || (st.twho === '-' ? !j.holder : j.holder === st.twho))), rows = base.filter(groups[f][1]).sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1)), board = st.tview === 'board';
  const whoText = (j) => vol(j.holder)?.name || 'Not claimed yet';
  return h('div', { class: 'stack' }, top, tiles(Object.entries(groups).map(([k, [label, test]]) => ({ n: base.filter(test).length, label, on: f === k, warn: k === 'late' || k === 'due', go: () => app.setState({ tf: k }) }))),
    h('div', { class: 'save-bar end' }, pickOne('Collection', st.tcoll || '', [['', 'All collections'], ...COLLECTIONS], (tcoll) => app.setState({ tcoll })), pickOne('Volunteer', st.twho || '', [['', 'Everyone'], ...vols.map((v) => [v.id, v.name]), ['-', 'Not claimed yet']], (twho) => app.setState({ twho })), chips([{ label: 'Table', on: !board, go: () => app.setState({ tview: '' }) }, { label: 'Board', on: board, go: () => app.setState({ tview: 'board' }) }]), button('+ New job order or task', () => { app.seed = null; app.setState({ screen: 'tasks', x: 'new' }); }, true)),
    !rows.length ? note(jobs.length ? 'No jobs match.' : 'No jobs yet. Post the first one.') : board ? h('div', { class: 'board' }, ['Open', 'In progress', 'Needs review', 'Done'].map((s) => { const cs = rows.filter((j) => j.status === s); return h('section', null, h('h3', null, `${s} (${cs.length})`), cs.map((j) => h('article', { class: 'card' }, h('span', { class: 'note' }, j.id), h('strong', null, link(j.title, nav('tasks', { x: j.id }))), h('span', { class: 'note' }, `${collectionName(j.collection_code)} · ${j.stage}`), h('span', null, whoText(j))))); }))
      : table(['Job', 'Collection and stage', 'Who', 'Due', 'Progress', 'Last report', 'Status'], rows.map((j) => [h('span', null, h('span', { class: 'note' }, `${j.id}${j.assigned ? ' · assigned' : ''} `), h('br'), link(j.title, nav('tasks', { x: j.id })), !isClear(j, jobs) && h('span', { class: 'note' }, h('br'), `Starts after ${j.after}`)), h('span', null, collectionName(j.collection_code), h('br'), h('span', { class: 'note' }, j.stage)), whoText(j), isOverdue(j, now) ? h('span', { class: 'warn' }, `${j.due} · overdue`) : j.due || 'None', h('span', null, progress(Number(j.pct || 0)), h('span', { class: 'note' }, `${j.pct || 0}%`)), h('span', null, last(j) ? `${last(j).type}, ${last(j).date_worked}` : 'None yet', reportDue(j, now) && h('span', { class: 'warn' }, h('br'), `Missing after ${j.next_date}`)), pill(j.status, TONE[j.status])]), 920),
    bar(csvLink(store, 'job', 'Jobs (CSV)'), csvLink(store, 'report', 'Reports (CSV)')));
}

export function volunteersPage(app, nav) {
  const { st, recs } = app.data(), { store } = app.props, { volunteer: vols, job: jobs, report: reports } = recs;
  if (!vols || !jobs || !reports) return need(app);
  const back = nav('vols'), rec = vols.find((v) => v.id === st.x), hours = (v) => reports.filter((r) => r.volunteer === v.id).reduce((n, r) => n + Number(r.hours || 0), 0), active = (v) => jobs.filter((j) => j.holder === v.id && j.status !== 'Done').length;
  if (st.x === 'new' || rec) return h('div', { class: 'stack narrow' }, head({ back: ['All volunteers', back], title: rec ? rec.name : 'Add a volunteer' }),
    rec && h('p', { class: 'panel' }, `${plural(active(rec), 'active job')} · ${hours(rec)} hours logged in ${plural(reports.filter((r) => r.volunteer === rec.id).length, 'report')}.`),
    app.makeForm(`vol-${rec?.id || 'new'}-${rec?.version || 0}`, { kind: 'volunteer', rec: rec || null, values: rec || {}, noPhotos: true, cancel: back, label: rec ? 'Save changes' : 'Add volunteer', save: (v, version) => (rec ? store.updateRecord('volunteer', rec.id, v, version) : store.createRecord('volunteer', '', v)), saved: (id, v) => { toast(`${v.name} is saved.`); back(); } }));
  return h('div', { class: 'stack' }, head({ over: 'Volunteer program', title: 'Volunteers', lead: 'Everyone who does archive work. To let someone sign in on the website, open their name and set "May sign in" to Yes. It works once their agreement is signed, and stops when they are paused or have left.', side: button('+ Add a volunteer', nav('vols', { x: 'new' }), true) }),
    vols.length ? table(['Name', 'Email', 'Trained in', 'Agreement', 'Signs in', 'Active jobs', 'Hours logged', 'Status'], vols.map((v) => [link(v.name, nav('vols', { x: v.id })), v.email, v.skills || 'Not yet trained', v.agreement, v.sign_in === 'Yes' ? (canWork(v) ? 'Yes' : 'Not yet') : 'No', active(v), hours(v), canWork(v) ? pill('Active', 'green') : pill(v.standing === 'Active' ? 'Cannot claim yet' : v.standing, 'amber')]), 860) : note('No volunteers yet.'), bar(csvLink(store, 'volunteer', 'Volunteers (CSV)')));
}
