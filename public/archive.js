// Puts the pages together: the menu, the page that is open, and the "add to a job order" box.
import { h } from './preact.js';
import { LivePages, isReady } from './live.js';
import { need } from './parts.js';
import { screens } from './screens.js';
import { practice, signOut } from './store.js';
import { homePage, introPage, overviewCollections, overviewTop } from './overview.js';
import { boxLists, entryPage, pathPage } from './lists.js';
import { arrangePage } from './arrange.js';
import { digitizationPage, preservationPage } from './care.js';
import { PhotoIndex } from './indexing.js';
import { tasksPage, volunteersPage } from './jobs.js';
import { accessPage, howtoPage, referencePage, sitesPage } from './guides.js';

import { VOLUNTEER_MENU, mayOpen, volunteerInventory } from './volunteer.js';

const PAGES = { home: homePage, intro: introPage, invh: pathPage, folders: boxLists, entry: entryPage, arr: arrangePage, pres: preservationPage, digit: digitizationPage, index: (app, nav) => h(PhotoIndex, { app, nav }), tasks: tasksPage, vols: volunteersPage, howto: howtoPage, sites: sitesPage, access: accessPage, refs: referencePage };
// Each menu entry: its label, its page, what to open it with, and the other pages that belong to it.
const MENU = [
  ['Collections', [['Home', 'home', {}, ['intro']], ['Public pages', 'cb', { page: 'home' }], ['Browse', 'cb', { page: 'browse' }], ['Photo index', 'cb', { page: 'photos' }]]],
  ['Processing', [['Overview', 'proc', {}, ['acc', 'manifest']], ['Log an intake', 'flow'], ['Inventory path', 'invh', {}, ['boxform']], ['Box lists', 'folders'], ['Arrangement', 'arr'], ['Preservation', 'pres'], ['Digitization', 'digit'], ['Photo indexing', 'index'], ['Description', 'desc', {}, ['form']], ['Access', 'access'], ['Reference', 'refs']]],
  ['Volunteer program', [['Tasks', 'tasks'], ['Volunteers', 'vols'], ['How-To guides', 'howto'], ['Locations', 'sites']]],
];

export class Archive extends LivePages {
  constructor(props) { super(props); this.state = { screen: 'login', x: '', role: 'admin', ...props.start };
    if (props.role === 'volunteer') Object.assign(this.state, { vol: true, role: 'vol' }, !mayOpen(this.state) && { screen: 'tasks', x: '' }); }
  render() { return screens(this.renderVals()); }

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
    const st = this.state, sc = st.screen, menu = st.vol ? VOLUNTEER_MENU : MENU, live = this.liveValues(nav), d = (on) => (on ? 'flex' : 'none'), n = st.pstage || 0;
    const sub = sc === 'cb' ? (['browse', 'photos'].includes(st.page) ? st.page : 'home') : '';
    const at = sc === 'entry' ? { treat: 'pres', digi: 'digit' }[st.x.split('-')[0]] || 'folders' : sc;
    const on = ([, page, extra, also]) => (page === at && (extra?.page || '') === sub) || (also || []).includes(sc), group = menu.find(([, items]) => items.some(on)) || menu[0];
    return { ...live, page: PAGES[sc] ? (isReady(st) ? (st.vol && sc === 'invh' ? volunteerInventory : PAGES[sc])(this, nav) : need(this)) : live.dsc, jobBox: this.jobBox(),
      groups: menu.map((g) => ({ label: g[0], open: nav(g[1][0][1]), cur: g === group ? 'true' : 'false', weight: g === group ? '600' : '400', bg: g === group ? '#2C3238' : 'transparent' })),
      subs: group[1].map((it) => ({ label: it[0], open: nav(it[1], it[2] || {}), cur: on(it) ? 'page' : 'false', line: on(it) ? '#7FC4BC' : 'transparent', fg: on(it) ? '#FFFFFF' : '#C9C5BA' })),
      pv: sc === 'proc' ? { top: overviewTop(this, nav), colls: n >= 1 && n <= 5 ? null : !isReady(st) ? need(this) : overviewCollections(this, nav), accDisp: d(n === 1), invDisp: d(n === 2), stDisp: d(n >= 3 && n <= 5), ac: live.accessions, mf: live.manifests, inv: { ...live.inv, job: () => this.newJob({ stage: '2. Inventory' }) }, stw: live.later } : {},
      go: { home: nav('home'), enter: nav('login'), login: practice ? nav('visit', { page: 'home' }) : signOut },
      show: { visit: d(sc === 'visit'), login: d(sc === 'login'), app: d(!['login', 'visit'].includes(sc)), page: d(!!PAGES[sc] || sc === 'desc' || sc === 'form'), ...Object.fromEntries(['acc', 'manifest', 'flow', 'boxform', 'proc', 'cb'].map((k) => [k, d(sc === k)])) } };
  }
}
