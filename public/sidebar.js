// The menu on the left: every page once, as a tree. It opens the branch of the page that is open, and shows only what this person may open.
import { h } from './preact.js';
import { STAGE_NAMES, collectionName } from './fields.js';
import { STAGES, canInventory } from './core.js';
import { head, link, note, pill, table } from './parts.js';
import { programMenu } from './program.js';
import { FLAG_PAGES } from './waiting.js';
import { practice } from './store.js';
import { plural } from './ui.js';

// The four levels of inventory, named the same here and on the accession's own page.
export const INVENTORY_LEVELS = [['bulk', '1 Bulk inventory', 'Count every box of the accession. Do this first.'], ['box', '2 Box inventory', 'One form for each box.'], ['folder', '3 Folder inventory', 'The folders, envelopes and sleeves in each box.'], ['item', '4 Item level', 'Single items that need their own entry.']];
const page = (key, label, screen = key, extra = {}, more = {}) => ({ key, label, screen, extra, ...more });
const stage = (n, screen, extra, kids) => ({ key: 's' + n, stage: n, label: STAGES[n - 1], screen, extra, kids });
const admin = { admin: true }, boss = { boss: true }; // `admin` pages need the website or the Sheet, `boss` pages only an admin
const TREE = [
  page('proc', 'Overview', 'proc', { pstage: 0 }),
  page('search', 'Inventory Search', 'search', {}, { admin: true }),
  { key: 'processing', label: 'Processing', open: true, kids: [
    stage(1, 'proc', { pstage: 1 }, [page('flow', 'Log an intake')]),
    stage(2, 'proc', { pstage: 2 }, [page('invh', 'Accessions'), page('folders', 'Box lists', 'folders', {}, { open: true, kids: INVENTORY_LEVELS.map(([x, label]) => page('level-' + x, label, 'level', { x }, { level: x })) }), page('import', 'Import an old inventory', 'import', {}, admin)]),
    stage(3, 'arr'), stage(4, 'pres'), stage(5, 'digit'),
    stage(6, 'proc', { pstage: 6 }, [page('desc', 'Describe records'), page('index', 'Photo indexing'), page('headings', 'Subject headings', 'headings', {}, admin)]),
    stage(7, 'access', {}, [page('policy', 'Policy and donor terms', 'policy', { x: '' }),
      { key: 'review', label: 'Access review', kids: [page('levels', 'Records by access level'), page('restrictions', 'Restrictions to review')] },
      page('researchers', 'Researchers', 'researchers', { x: '' }, boss),
      page('takedowns', 'Takedowns and appeals', 'takedowns', { x: '' }, boss)])] },
  { key: 'reference', label: 'Reference', kids: [page('refs', 'Research requests', 'refs', { x: '' }, boss), page('retrieval', 'Retrieval and return', 'retrieval', { x: '' }, boss), page('permission', 'Special permission', 'permission', { x: '' }, boss), page('copies', 'Copies and publishing', 'copies', { x: '' }, boss)] },
  { key: 'collections', label: 'Collections', kids: [page('home', 'Collections home'), page('cb-home', 'Public pages', 'cb', { page: 'home' }), page('cb-browse', 'Browse', 'cb', { page: 'browse' }), page('cb-photos', 'Photo index', 'cb', { page: 'photos' })] },
  { key: 'programs', label: 'Public Programs', kids: [page('program-add', 'Add public program', 'programs', { x: 'new' }, boss), page('program-list', 'Manage public programs', 'programs', { x: '' }, boss)] },
  { key: 'bulletin', label: 'Bulletin', kids: [page('news-add', 'Add news', 'bulletin', { x: 'news' }, boss), page('ann-add', 'Add announcement', 'bulletin', { x: 'announcement' }, boss), page('bulletin-list', 'Manage bulletin', 'bulletin', { x: '' }, boss)] },
  { key: 'admin', label: 'Admin', kids: [
    page('approvals', 'View For Approval', 'approvals', {}, { admin: true, waits: true }),
    page('sent', 'From the website', 'sent', { x: '' }, boss),
    page('donations', 'Manage donation offers', 'donations', { x: '' }, boss),
    page('bin', 'Waste bin', 'bin', { x: '' }, boss),
    page('flagged', 'View Flagged Items', 'flagged', { x: '' }, { admin: true, open: true, kids: FLAG_PAGES.map(([x, label]) => page('flag-' + x, label, 'flagged', { x }, { admin: true, flags: x })) }),
    page('print', 'Print Management', 'print', { x: '' }, admin),
    page('staff', 'Staff accounts', 'staff', {}, admin)] },
  page('manual', 'Manual', 'manual', { x: '' }),
];

// The entry of the tree that a page belongs to.
export function placeOf(s) {
  const kind = (s.x || '').split('-')[0];
  switch (s.screen) {
    case 'proc': return s.pstage ? 's' + s.pstage : 'proc';
    case 'programs': return s.x === 'new' ? 'program-add' : 'program-list';
    case 'bulletin': return { news: 'news-add', announcement: 'ann-add' }[s.x] || 'bulletin-list';
    case 'acc': return 's1';
    case 'manifest': return Number(s.mStage || 2) === 2 ? 'level-' + (s.mTab || 'bulk') : 's' + s.mStage;
    case 'flagged': return s.x ? 'flag-' + s.x : 'flagged';
    case 'level': return 'level-' + s.x;
    case 'boxform': return 'level-box';
    case 'entry': return { treat: 's4', digi: 's5', folder: 'level-folder', sheet: 'level-folder' }[kind] || 'level-item';
    case 'cb': return 'cb-' + (['browse', 'photos'].includes(s.page) ? s.page : 'home');
    default: return { arr: 's3', pres: 's4', digit: 's5', access: 's7', form: 'desc', intro: 'home' }[s.screen] || s.screen;
  }
}
const pathTo = (key, nodes = TREE) => { for (const n of nodes) { if (n.key === key) return [n.key]; const below = n.kids && pathTo(key, n.kids); if (below) return [n.key, ...below]; } return null; };
export const branchesOf = (s) => (pathTo(placeOf(s)) || []).slice(0, -1);

// A level belongs to an accession: the one of the box or accession that is open now, or else the person picks one first.
function accessionHere({ st, boxes = [], list }) {
  const id = ['folders', 'entry'].includes(st.screen) && st.x?.match(/[A-Z]+-BOX-\d{3}/)?.[0], no = boxes.find((b) => b.container_id === id)?.accession_no || st.aid;
  return list.find((a) => a.accession_no === no && canInventory(a))?.accession_no;
}
function goTo(app, nav, n) {
  const no = n.level && accessionHere(app.data());
  return no ? nav('manifest', { mStage: 2, aid: no, mTab: n.level, mMsg: '' }) : nav(n.screen, n.extra);
}

export const small = () => matchMedia('(max-width:820px)').matches;
export function sidebar(app, nav) {
  const { st, recs } = app.data(), now = placeOf(st), above = branchesOf(st), jobs = (recs.job || []).filter((j) => !['Done', 'Cancelled'].includes(j.status));
  const mayAdmin = app.props.role === 'admin' && !!app.props.more, close = () => app.setState({ menu: false });
  const isOpen = (n) => st.tree?.[n.key] ?? (!!n.open || !!st.vol || above.includes(n.key));
  const turn = (n, open) => app.setState({ tree: { ...st.tree, [n.key]: open } });
  const item = (n, depth) => {
    const go = n.screen && !(n.admin && !mayAdmin) && !(n.boss && app.props.role !== 'admin') && goTo(app, nav, n), kids = (n.kids || []).map((k) => item(k, depth + 1)).filter(Boolean);
    const may = go && !go.closed;
    if (!may && !kids.length) return null;
    const open = isOpen(n), waiting = mayAdmin && st.waiting, waits = waiting && (n.waits || (n.key === 'admin' && !open)) ? waiting.approval.length : 0, marked = waiting && n.flags ? waiting.flagged.filter((r) => r.page === n.flags).length : 0;
    const count = n.stage ? jobs.filter((j) => j.stage === STAGE_NAMES[n.stage - 1]).length : waits || marked, what = waits ? `${waits} waiting for approval` : marked ? plural(marked, 'flagged record') : plural(count, 'open job');
    const name = [n.stage && h('span', { class: 'side-no' }, n.stage), h('span', { class: 'side-name' }, n.label, n.screen === 'cb' && !practice && ' ↗'), count > 0 && h('span', { class: 'side-count', title: what, 'aria-label': what }, count)];
    const sign = h('span', { class: 'side-sign', 'aria-hidden': 'true' }, open ? '▾' : '▸');
    return h('li', { key: n.key }, h('div', { class: 'side-row' + (n.key === now ? ' on' : '') + (depth ? '' : ' top') },
      may ? h('button', { type: 'button', class: 'side-go', 'aria-current': n.key === now ? 'page' : undefined, onClick: () => { if (kids.length) turn(n, true); close(); go(); } }, name)
        : h('button', { type: 'button', class: 'side-go', 'aria-expanded': open ? 'true' : 'false', onClick: () => turn(n, !open) }, name, sign),
      may && kids.length > 0 && h('button', { type: 'button', class: 'side-turn', 'aria-expanded': open ? 'true' : 'false', 'aria-label': `Pages under ${n.label}`, onClick: () => turn(n, !open) }, sign)),
    open && kids.length > 0 && h('ul', null, kids));
  };
  return [st.menu && h('div', { class: 'side-shade noprint', onClick: close }),
    h('nav', { id: 'side', 'aria-label': 'Pages', class: 'side noprint' + (st.fold ? ' folded' : '') + (st.menu ? ' shown' : ''), onKeyDown: (e) => { if (e.key === 'Escape' && st.menu) { close(); document.getElementById('menu-button')?.focus(); } } },
      h('div', { class: 'side-in' }, h('button', { type: 'button', class: 'side-close', onClick: close }, 'Close the menu ×'), h('ul', null, st.area === 'volunteers' ? programMenu(app, nav, close) : TREE.map((n) => item(n, 0)))))];
}
// On a phone the menu slides over the page. On a wide screen the same button folds it away.
export function menuButton(app) {
  const { st } = app.data(), phone = small(), shown = phone ? !!st.menu : !st.fold;
  return h('button', { type: 'button', id: 'menu-button', class: 'nav', 'aria-controls': 'side', 'aria-expanded': shown ? 'true' : 'false', onClick: () => {
    if (small()) return app.setState({ menu: !st.menu }, () => document.querySelector('.side-close')?.focus());
    app.setState({ fold: !st.fold });
  } }, '☰ ', phone || !shown ? 'Menu' : 'Hide menu');
}

// Picking the accession for one level.
export function levelPage(app, nav) {
  const { st, list } = app.data(), [tab, title, lead] = INVENTORY_LEVELS.find(([x]) => x === st.x) || INVENTORY_LEVELS[0], open = list.filter(canInventory);
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 2 Inventory · Box lists', title, lead: `${lead} Pick the accession you are working on.` }),
    open.length ? table(['Accession', 'Collection', 'Boxes', 'Status', ''], open.map((a) => [a.accession_no, collectionName(a.collection_code), a.boxes_counted ? `${a.boxes_done} of ${plural(a.boxes_counted, 'box')} listed` : a.boxes_done ? `${plural(a.boxes_done, 'box')} listed` : 'Not counted yet', pill(a.status, 'green'), link('Open', nav('manifest', { mStage: 2, aid: a.accession_no, mTab: tab, mMsg: '' }))]), 640)
      : [note(list.length ? 'No accession is cleared for inventory yet. Staff clear one on its accession record, and it then appears here.' : 'No accessions yet. When material is logged and cleared, it appears here.'), link('Open Intake', nav('proc', { pstage: 1 }))]);
}
