// The volunteer program is apart from the archive: its own page on the website, with its own menu. This decides what belongs there,
// and keeps the ways between the two.
import { h } from './preact.js';
import { button, link } from './parts.js';

const VOLUNTEER_VIEW = ['open', 'mine', 'report', 'profile'];
// Guides and locations are read from both sides, so they open wherever someone is.
const BOTH = ['howto', 'sites', 'manual'];
export const PROGRAM = ['tasks', 'reports', 'vols', ...VOLUNTEER_VIEW, ...BOTH];
export const areaOf = (screen, now) => (BOTH.includes(screen) ? now || 'archive' : PROGRAM.includes(screen) ? 'volunteers' : 'archive');
export const homeOf = (area, vol) => (area === 'volunteers' ? { screen: vol ? 'open' : 'tasks', x: '' } : { screen: vol ? 'invh' : 'home', x: '' });
// An admin can look at the volunteer view too.
export const viewOf = (next, st) => (st.vol || VOLUNTEER_VIEW.includes(next.screen) ? 'vol' : BOTH.includes(next.screen) ? st.role : 'admin');

// Small things that go along from one page to the other in the same tab.
export const keep = (name, value) => { try { sessionStorage.setItem('plma-' + name, value); } catch { /* then it is only forgotten */ } };
export const kept = (name, once) => { try { const v = sessionStorage.getItem('plma-' + name) || ''; if (once) sessionStorage.removeItem('plma-' + name); return v; } catch { return ''; } };

export const MENU = {
  admin: [['tasks', 'Manage Job Orders'], ['reports', 'Manage Reports'], ['vols', 'Manage Volunteers'], ['howto', 'Manage How-tos']],
  vol: [['open', 'View Open Job Orders'], ['mine', 'Manage My Job Orders'], ['report', 'Submit Report'], ['profile', 'Update My Profile'], ['howto', 'Browse How-tos']],
};
export function programMenu(app, nav, close) {
  const { st, recs } = app.data(), view = st.role === 'vol' ? 'vol' : 'admin', jobs = recs.job || [];
  const now = MENU[view].some(([k]) => k === st.screen) ? st.screen : view === 'vol' ? 'mine' : 'tasks';
  const counts = { open: [jobs.filter((j) => j.status === 'Open').length, 'open'], reports: [jobs.filter((j) => j.status === 'Needs review').length, 'waiting for review'] };
  const other = (label, screen) => h('li', { class: 'side-other' }, h('button', { type: 'button', class: 'side-go', onClick: () => { close(); nav(screen, { x: '' })(); } }, label));
  return [!st.vol && h('li', { class: 'side-title' }, view === 'vol' ? 'Volunteer view' : app.props.role === 'staff' ? 'Staff view' : 'Admin view'),
    MENU[view].map(([key, label]) => { const [n, what] = counts[key] || [0]; return h('li', { key }, h('div', { class: 'side-row top' + (key === now ? ' on' : '') }, h('button', { type: 'button', class: 'side-go', 'aria-current': key === now ? 'page' : undefined, onClick: () => { close(); nav(key, { x: '' })(); } },
      h('span', { class: 'side-name' }, key === 'howto' && app.props.role === 'staff' ? 'Browse How-tos' : label), n > 0 && h('span', { class: 'side-count', title: `${n} ${what}`, 'aria-label': `${n} ${what}` }, n)))); }),
    h('li', { class: 'side-other' }, h('button', { type: 'button', class: 'side-go', 'aria-current': st.screen === 'manual' ? 'page' : undefined, onClick: () => { close(); nav('manual', { x: '' })(); } }, 'Manual')),
    !st.vol && (view === 'vol' ? other('‹ Back to the admin view', 'tasks') : other('See the volunteer view', 'open'))];
}

// The one button at the top: to the volunteer program, and back to where someone was in the archive.
export function programButton(app, nav) {
  const { st } = app.data();
  if (st.area !== 'volunteers') return h('button', { type: 'button', class: 'nav area', onClick: nav(st.vol ? 'open' : 'tasks', { x: '' }) }, 'Volunteer Program');
  return !st.vol && h('button', { type: 'button', class: 'nav area', onClick: () => app.openPlace(kept('place'), homeOf('archive'), 'archive') }, '‹ Back to the archive');
}
export const wayBack = (app) => { const { st } = app.data(), home = homeOf(st.area, st.vol); return ['Back', () => app.openPlace(st.from, home)]; };

// ---- A volunteer's work in the archive starts from the job order, and leads back to it.
export function workPages(job) {
  const box = `${job.scope} ${job.items}`.match(/[A-Z]+-BOX-\d{3}/)?.[0], stage = Number(job.stage?.[0]);
  return [box && [`Open the list of ${box}`, 'folders', box], stage === 2 && ['Open the accessions', 'invh', ''], stage === 5 && ['Open Digitization', 'digit', ''], stage === 6 && ['Open Photo indexing', 'index', '']].filter(Boolean);
}
export const openWork = (app, job, screen, x) => () => { keep('job', job.id); app.setState({ screen, x, onJob: job.id }); };
export function workingOn(app, nav) {
  const { st, recs } = app.data();
  if (!st.vol || st.area === 'volunteers') return null;
  const job = (recs.job || []).find((j) => j.id === st.onJob && j.status === 'In progress');
  return h('div', { class: 'on-job noprint' }, h('span', { class: 'grow' }, job ? [h('strong', null, `Your job order ${job.id}`), ` · ${job.title}`] : 'Your work in the archive starts from a job order.'),
    button(job ? '‹ Back to my job order' : '‹ Back to my job orders', nav('mine', { x: job?.id || '' })), job && link('Submit a report', nav('report', { x: 'progress-' + job.id })));
}
