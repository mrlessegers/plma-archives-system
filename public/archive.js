// Puts the pages together: the menu, the page that is open, and the "add to a job order" box.
import { h } from './preact.js';
import { LivePages, isReady } from './live.js';
import { need } from './parts.js';
import { screens } from './screens.js';
import { practice, signOut } from './store.js';
import { homePage, introPage, overviewCollections, overviewTop, stageBox } from './overview.js';
import { accessionsPage, boxLists, entryPage } from './lists.js';
import { arrangePage } from './arrange.js';
import { digitizationPage, preservationPage } from './care.js';
import { PhotoIndex } from './indexing.js';
import { minePage, openPage, profilePage, reportPage, reportsPage, tasksPage, volunteersPage } from './jobs.js';
import { homeOf, kept, programButton, workingOn, areaOf } from './program.js';
import { approvalsPage, flagBar, flaggedPage, sentPage, donationsPage, binPage } from './admin-pages.js';
import { bulletinPage, programsPage } from './posts-pages.js';
import { PrintPage } from './print.js';
import { searchPage } from './search.js';
import { howtoPage, referencePage, sitesPage } from './guides.js';
import { manualPage } from './manual.js';
import { accessPage, copiesPage, levelsPage, permissionPage, policyPage, researchersPage, restrictionsPage, retrievalPage, takedownsPage } from './access.js';

import { branchesOf, levelPage, menuButton, placeOf, sidebar } from './sidebar.js';
import { mayOpen, volunteerInventory } from './volunteer.js';

const PAGES = { home: homePage, intro: introPage, invh: accessionsPage, level: levelPage, folders: boxLists, entry: entryPage, arr: arrangePage, pres: preservationPage, digit: digitizationPage, index: (app, nav) => h(PhotoIndex, { app, nav }), tasks: tasksPage, reports: reportsPage, open: openPage, mine: minePage, report: reportPage, profile: profilePage, vols: volunteersPage, howto: howtoPage, sites: sitesPage, access: accessPage, refs: referencePage, policy: policyPage, levels: levelsPage, restrictions: restrictionsPage, researchers: researchersPage, retrieval: retrievalPage, permission: permissionPage, copies: copiesPage, takedowns: takedownsPage, search: searchPage, approvals: approvalsPage, flagged: flaggedPage, sent: sentPage, donations: donationsPage, bin: binPage, manual: manualPage, bulletin: bulletinPage, programs: programsPage, print: (app, nav) => h(PrintPage, { app, nav }) };
// The stage that a working page belongs to. Its job orders and tools are at the top of that page.
const STAGE_OF = { invh: 2, folders: 2, arr: 3, pres: 4, digit: 5, desc: 6, index: 6, access: 7 };
const FOLDED = 'plma-menu-folded', remembered = () => { try { return localStorage.getItem(FOLDED) === 'yes'; } catch { return false; } };

// Where to begin. A volunteer who asks for a page that is not theirs starts at the open job orders.
export function firstPlace(at, role, area) {
  const vol = role === 'volunteer';
  if (vol && at?.screen === 'tasks') at = { ...at, screen: 'mine' };
  return at && (!vol || mayOpen(at)) ? at : homeOf(vol ? 'volunteers' : area, vol);
}
export class Archive extends LivePages {
  constructor(props) { super(props); this.state = { screen: 'login', x: '', role: 'admin', fold: remembered(), onJob: kept('job'), ...props.start };
    this.state.area = areaOf(this.state.screen, props.area);
    if (['open', 'mine', 'report', 'profile'].includes(this.state.screen)) this.state.role = 'vol';
    if (props.role === 'volunteer') Object.assign(this.state, { vol: true, role: 'vol' });
    if (this.state.x === 'new' && this.state.screen === 'tasks') try { this.seed = JSON.parse(kept('seed', true) || 'null'); } catch { /* an empty form then */ } }
  render() { return screens(this.renderVals()); }
  componentDidUpdate(props, before) {
    super.componentDidUpdate(props, before);
    if (before.fold !== this.state.fold) try { localStorage.setItem(FOLDED, this.state.fold ? 'yes' : 'no'); } catch { /* the Sheet's window may not keep anything */ }
    // Another page opens its own branch of the menu again.
    if (placeOf(before) !== placeOf(this.state) && branchesOf(this.state).some((k) => this.state.tree?.[k] === false)) this.setState({ tree: { ...this.state.tree, ...Object.fromEntries(branchesOf(this.state).map((k) => [k, true])) } });
  }
  // The pages that only the Google Sheet has: subject headings, the import and the staff accounts.
  morePage(screen) {
    const Page = this.props.more?.[screen];
    return Page ? h(Page, { key: screen, store: this.props.store, user: { name: this.props.who, role: this.props.role }, hold: (on) => { this.form = on ? { dirty: true } : null; } }) : h('p', { class: 'note' }, 'This page is in the Google Sheet and on the website, not in this copy.');
  }

  jobBox() {
    const { att, recs } = this.state, jobs = (recs?.job || []).filter((j) => !['Done', 'Cancelled'].includes(j.status));
    if (!att) return null;
    const close = () => this.setState({ att: null });
    return h('section', { class: 'panel dashed noprint' }, h('strong', null, `Add ${att.label} to a job order`), h('div', { class: 'save-bar end' },
      jobs.length > 0 && [h('label', { class: 'fld' }, 'Existing job order', h('select', { ref: (el) => { this.attPick = el; } }, jobs.map((j) => h('option', { value: j.id }, `${j.id} · ${j.title}`)))),
        h('button', { type: 'button', class: 'btn', onClick: () => { const id = this.attPick.value; close(); this.change(() => this.props.store.actRecord('job', id, 'attach', { item: att.label }), `${att.label} is added to ${id}.`); } }, 'Add to this job')],
      h('button', { type: 'button', class: 'btn main', onClick: () => this.newJob({ title: `Work on ${att.label}`, scope: att.label, collection_code: att.coll, stage: att.stage }) }, 'Start a new job order with it'), h('button', { type: 'button', class: 'lnk', onClick: close }, 'Cancel')));
  }

  renderVals() {
    const nav = (screen, extra) => Object.assign(() => this.setState({ screen, ...extra }), { closed: !!this.state.vol && !mayOpen({ screen, ...extra }) });
    const st = this.state, sc = st.screen, live = this.liveValues(nav), d = (on) => (on ? 'flex' : 'none'), n = st.pstage || 0, other = ['import', 'headings', 'staff'].includes(sc);
    const own = other ? this.morePage(sc) : PAGES[sc] ? (isReady(st, this.props.role) ? (sc === 'invh' && st.vol ? volunteerInventory : PAGES[sc])(this, nav, live.manifests) : need(this)) : live.dsc;
    const tools = STAGE_OF[sc] && !st.vol && !st.printing && (sc === 'arr' || sc === 'index' || !st.x);
    return { ...live, brand: st.area === 'volunteers' ? 'PLMA Volunteer Program' : 'Philippine Labor Movement Archive', areaButton: programButton(this, nav),
      page: h('div', { class: 'stack' }, workingOn(this, nav), flagBar(this, nav), tools ? stageBox(this, nav, STAGE_OF[sc], true) : null, own), jobBox: this.jobBox(), side: sidebar(this, nav), menuButton: menuButton(this),
      pv: sc === 'proc' ? { top: overviewTop(this, nav), colls: n ? null : !isReady(st, this.props.role) ? need(this) : overviewCollections(this, nav), accDisp: d(n === 1), invDisp: d(n === 2), stDisp: d(n >= 3 && n <= 5), ac: live.accessions, mf: live.manifests, inv: live.inv, stw: live.later } : {},
      go: { home: nav('home'), enter: nav('login'), login: practice ? nav('visit', { page: 'home' }) : signOut },
      show: { visit: d(sc === 'visit'), login: d(sc === 'login'), app: d(!['login', 'visit'].includes(sc)), page: d(!!PAGES[sc] || other || sc === 'desc' || sc === 'form'), ...Object.fromEntries(['acc', 'manifest', 'flow', 'boxform', 'proc', 'cb'].map((k) => [k, d(sc === k)])) } };
  }
}
