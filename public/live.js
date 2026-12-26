// The parts of the archive that work with saved records: accessions, the manifest and the box inventory.
// It also loads the records and keeps the place in the address. public/archive.js puts these together with the other pages.
import { h, Component } from './preact.js';
import { FORMS, collectionName, useCollections } from './fields.js';
import { STAGES, actionsFor, canInventory, isHazard, pathOf, stageNow } from './core.js';
import { PUBLIC_PAGES, practice, recordsPlace, CSV_FILES } from './store.js';
import { Form, Photos } from './forms.js';
import { describePages } from './describe.js';
import { ITEM_KINDS } from './records.js';
import { FORM_TITLES, itemFor, kindFor, nextSteps } from './lists.js';
import { ask, plural, toast, today, when } from './ui.js';
import { mayOpen } from './volunteer.js';
import { INVENTORY_LEVELS } from './sidebar.js';
import { PROGRAM, areaOf, homeOf, keep, viewOf } from './program.js';

// Pages that keep their place in one short text, `x`, such as a box ID or a job number.
export const X_PAGES = ['folders', 'entry', 'arr', 'pres', 'digit', 'index', ...PROGRAM,  'access', 'refs', 'invh', 'intro', 'level', 'import', 'headings', 'staff', 'approvals', 'flagged', 'print', 'search', 'policy', 'levels', 'restrictions', 'researchers', 'retrieval', 'permission', 'copies', 'takedowns', 'sent', 'bulletin', 'programs', 'donations', 'bin'];
// The records each page needs besides accessions, boxes and jobs, which are always loaded.
const LEVELS = {
  folder: { kinds: ['folder', 'sheet'], method: 'Folder list', head: 'Folders and sheets', lead: 'Level 3: folders, envelopes and sleeves.' },
  item: { kinds: ['print', 'av', 'object'], method: 'Item list', head: 'Single items', lead: 'Level 4: single items, such as photographs, tapes, digital files, objects, books, and documents that need their own entry.' },
};
const LISTS = ITEM_KINDS, NEEDS = { search: LISTS, home: ['home', 'volunteer'], intro: ['home'], proc: [...LISTS, 'volunteer', 'treat', 'digi', 'plan'], manifest: LISTS, folders: LISTS, entry: [...LISTS, 'treat', 'digi'], boxform: ['site'], pres: ['treat'], digit: ['digi'], index: ['folder', 'sheet', 'print'], ...Object.fromEntries(['tasks', 'open', 'mine', 'report'].map((k) => [k, ['report', 'volunteer', 'guide', 'site']])), reports: ['report', 'volunteer'], profile: ['report', 'volunteer'], vols: ['volunteer', 'report'], howto: ['guide'], sites: ['site'], access: ['researcher', 'takedown'], refs: ['request'], policy: ['policy', 'term'], restrictions: ['term'], researchers: ['researcher'], retrieval: ['retrieval'], permission: ['permission'], copies: ['copy'], takedowns: ['takedown'], sent: ['sent'], bulletin: ['post'], programs: ['program'], donations: ['sent'], bin: ['sent', 'request'], manual: ['manual'] };
// A volunteer sign-in gets less: no preservation entries.
// Lists about people are read for admins only.
const PRIVATE = ['researcher', 'request', 'retrieval', 'permission', 'copy', 'takedown', 'sent'];
const needs = (s, role) => ['job', 'collection', ...(s.vol && s.screen === 'entry' ? [...LISTS, 'digi'] : NEEDS[s.screen] || []).filter((k) => !role || role === 'admin' || !PRIVATE.includes(k))];
export const isReady = (s, role) => needs(s, role).every((k) => s.recs?.[k]);
const NEEDS_CATALOG = ['home', 'proc', 'arr', 'index', 'access', 'levels', 'restrictions', 'desc', 'form'];
const PLACE = ['x', 'screen', 'aid', 'bid', 'edit', 'mStage', 'mTab', 'pstage', 'rid', 'under', 'editing', 'round'];
// The collection pages are built by CollectionBuilder and live in public/collections/.
const PAGES = { home: 'index', browse: 'browse', photos: 'photos', bb: 'bb', kmu: 'kmu', eiler: 'eiler', mdm: 'mdm', piston: 'piston' };
const pageUrl = (page) => `${PUBLIC_PAGES}${PAGES[page] || (/^[a-z]{2,8}$/.test(page || '') ? page : 'index')}.html`;
const TABS = ['bulk', 'box', 'folder', 'item'];
const dash = (no) => no.replace('.', '-');

// The address after # in the browser, so Back, reload and shared links open the same page.
export function toHash(s) {
  if (s.screen === 'acc') return `acc-${dash(s.aid)}`;
  if (s.screen === 'manifest') return `manifest-${dash(s.aid)}-${s.mStage || 2}-${s.mTab || 'bulk'}`;
  if (s.screen === 'flow') return s.edit ? `flow-${dash(s.edit)}` : 'flow';
  if (s.screen === 'boxform') return ['boxform', s.aid && dash(s.aid), s.bid].filter(Boolean).join('-');
  if (s.screen === 'form') return s.rid ? `form-${s.rid.replaceAll('_', '-')}` : `under-${(s.under || '').replaceAll('_', '-')}`;
  if (s.screen === 'cb') return `pages-${s.page || 'home'}`;
  if (X_PAGES.includes(s.screen)) return s.x ? `${s.screen}-${s.x}` : s.screen;
  if (s.screen === 'proc') return s.pstage ? `proc-${s.pstage}` : 'proc';
  return s.screen;
}
export function fromHash(hash) {
  const [, page, x] = hash.match(/^#?([a-z]+)(?:-([A-Za-z0-9-]+))?$/) || [];
  if (X_PAGES.includes(page)) return { screen: page, x: x || '' };
  const d = hash.replace(/^#/, '').match(/^(form|under|pages)-([a-z0-9-]+)$/);
  if (d) return d[1] === 'pages' ? { screen: 'cb', page: d[2] } : { screen: 'form', rid: '', under: '', [d[1] === 'form' ? 'rid' : 'under']: d[2].replaceAll('-', '_') };
  if (/^#?(form|under)-?$/.test(hash)) return { screen: 'desc' };
  const m = hash.replace(/^#/, '').match(/^([a-z]+)(?:-(\d{4})-(\d{3,}))?(?:-([2-5])-([a-z]+))?(?:-([A-Z]+-BOX-\d{3}))?(?:-([1-8]))?$/);
  if (!m || !['home', 'login', 'visit', 'proc', 'flow', 'acc', 'manifest', 'boxform', 'desc'].includes(m[1])) return null;
  const no = m[2] ? `${m[2]}.${m[3]}` : '';
  if (['acc', 'manifest'].includes(m[1]) && !no) return { screen: 'proc', pstage: 1 };
  if (m[1] === 'flow') return { screen: 'flow', edit: no };
  return { screen: m[1], aid: no, bid: m[6] || '', mStage: Number(m[4]) || 2, mTab: TABS.includes(m[5]) ? m[5] : 'bulk', pstage: Math.min(Number(m[7]) || 0, STAGES.length) };
}

export class LivePages extends Component {
  constructor(props) { super(props); this.draft = props.draft; }
  componentDidMount() {
    addEventListener('hashchange', () => { if (location.hash.slice(1) !== toHash(this.state)) this.setState({ mMsg: '', ...(fromHash(location.hash) || homeOf(this.state.area, this.state.vol)) }); });
    addEventListener('beforeunload', (e) => { if (this.form?.dirty && !practice) e.preventDefault(); });
    this.arrive();
  }
  componentDidUpdate(_, before) { if (toHash(before) !== toHash(this.state)) this.arrive(); }
  // The menu and, on a phone, the guide list can be longer than the screen, so the chosen one is brought into view.
  showChosen() { const now = document.querySelector('.side [aria-current=page]'), box = now?.closest('.side-in'); if (box) { const a = now.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top - 80; } document.querySelectorAll('.split .choice.on').forEach((el) => { const row = el.parentElement; if (row.scrollWidth > row.clientWidth) row.scrollLeft = el.offsetLeft - row.offsetLeft - 16; }); }
  arrive() {
    if (location.hash.slice(1) !== toHash(this.state)) location.hash = toHash(this.state);
    scrollTo(0, 0);
    this.load().then(() => this.showChosen());
  }
  // Every change of page passes here, so a half-filled form is never lost without asking.
  setState(next, done) {
    // Volunteers have their own page for a job order.
    if (this.state.vol && next?.screen === 'tasks') next = { ...next, screen: 'mine' };
    if (this.state.vol && typeof next === 'object' && next.screen && !mayOpen(next)) {
      toast('This part is for staff.');
      return void history.replaceState(null, '', '#' + toHash(this.state));
    }
    if (typeof next === 'object' && next.screen) {
      if (X_PAGES.includes(next.screen)) next = { x: '', covers: '', ...next };
      if (next.screen !== this.state.screen) next = { attDone: '', att: null, flagging: '', sf: undefined, ...next };
      if (next.screen === 'boxform') next = { bid: '', aid: '', bxMsg: '', ...next };
      if (next.screen === 'proc') next = { pstage: 0, ...next };
      if (next.screen === 'flow') next = { edit: '', seed: null, ...next };
      if (next.screen === 'form') next = { rid: '', under: '', editing: false, ...next };
      const area = areaOf(next.screen, this.state.area);
      if (area !== this.state.area) next = { menu: false, ...next, area };
      next = { ...next, role: viewOf(next, this.state) };
      // Guides and locations open from many pages, so they remember the way back.
      if (['howto', 'sites'].includes(next.screen) && !['howto', 'sites'].includes(this.state.screen)) next.from = toHash(this.state);
      if (next.screen === 'cb' && !practice) return void (location.href = pageUrl(next.page));
    }
    if (typeof next === 'object' && this.form?.dirty && PLACE.some((k) => k in next && next[k] !== this.state[k])) {
      ask({ title: 'Leave without saving?', ok: 'Leave and lose the changes' }).then((ok) => {
        if (!ok) return history.replaceState(null, '', '#' + toHash(this.state));
        this.form.dirty = false; this.move(next, done);
      });
      return;
    }
    this.move(next, done);
  }
  // Back to a place kept as text, or somewhere else if it is not a place, or not in the part asked for.
  openPlace(hash, or, area) { const at = hash ? fromHash(hash) : null; this.setState(at && (!area || areaOf(at.screen, this.state.area) === area) ? at : or); }
  // On the website the archive and the volunteer program are two pages, and `go` leads from one to the other. In the Sheet's window both are here.
  move(next, done) {
    const { area } = typeof next === 'object' ? next : {};
    if (!area || area === this.state.area) return super.setState(next, done);
    if (this.state.area === 'archive') keep('place', toHash(this.state));
    if (!this.props.go) return super.setState(next, done);
    if (next.screen === 'tasks' && next.x === 'new' && this.seed) keep('seed', JSON.stringify(this.seed));
    this.props.go(area, '#' + toHash({ ...this.state, ...next }));
  }
  async load() {
    const me = (this.loadNo = (this.loadNo || 0) + 1), s = this.state;
    if (s.screen === 'login' || s.screen === 'visit') return;
    const no = s.screen === 'flow' ? s.edit : ['acc', 'manifest', 'boxform'].includes(s.screen) ? s.aid : '';
    const set = (x) => { if (me === this.loadNo) super.setState(x); };
    if (s.rec && s.rec.acc.accession_no !== no) set({ rec: null });
    set({ problem: '' });
    try {
      const { store } = this.props, kinds = needs(s, this.props.role);
      const [list, boxes, rec, ...rows] = await Promise.all([store.listAccessions(), store.listBoxes(), no ? store.getAccession(no) : null, ...kinds.map((k) => store.listRecords(k))]);
      useCollections(rows[kinds.indexOf('collection')]);
      this.loadWaiting(['approvals', 'flagged'].includes(s.screen));
      // The bulk counts come as their own list, which only the search reads.
      if (s.screen === 'search' && s.role !== 'vol') set({ bulk: (await store.exportRows('bulk')).rows });
      set({ list, boxes, rec });
      if (me === this.loadNo) super.setState((now) => ({ recs: { ...now.recs, ...Object.fromEntries(kinds.map((k, i) => [k, rows[i]])) } }));
      if (NEEDS_CATALOG.includes(s.screen) && !['desc', 'form'].includes(s.screen)) set({ cat: await store.listCatalog() });
      if (s.screen === 'home' || s.screen === 'desc') set({ built: await fetch(PUBLIC_PAGES + 'built.json').then((r) => (r.ok ? r.json() : null)).catch(() => null) });
      if (s.screen === 'arr') await this.loadPlan(s.x.split('-')[0] || 'BB', me);
      if (['tasks', 'open', 'mine'].includes(s.screen)) { const job = s.x.match(/JO-\d+$/)?.[0]; set({ reclog: job && rows[0].some((j) => j.id === job) ? (await store.getRecord('job', job)).log : null }); }
      if (['desc', 'form'].includes(s.screen)) {
        const [cat, one, built] = await Promise.all([this.props.store.listCatalog(), s.screen === 'form' && s.rid ? this.props.store.getCatalog(s.rid).catch(() => null) : null, fetch(PUBLIC_PAGES + 'built.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
        set({ cat, catlog: one?.log, built });
      }
    } catch (e) { set({ problem: e.message }); }
  }
  // For admins: the number beside "View For Approval", and the lists behind it. The page does not wait for it,
  // and it is not read again for every click.
  async loadWaiting(now) {
    const { store } = this.props;
    if (this.props.role !== 'admin' || !store.listWaiting || (!now && Date.now() - (this.waitingAt || 0) < 60000)) return;
    this.waitingAt = Date.now();
    super.setState({ waitingProblem: '' });
    try { super.setState({ waiting: await store.listWaiting() }); }
    catch (e) { this.waitingAt = 0; super.setState({ waitingProblem: e.message }); }
  }
  async loadPlan(code, me = this.loadNo) {
    const plan = { ...(await this.props.store.getPlan(code)), code };
    if (me === this.loadNo) { this.planNow = plan; super.setState({ plan }); }
  }
  // The arrangement project saves each change at once, one after another, always from the newest copy.
  saveSoon(work, message) {
    this.queue = (this.queue || Promise.resolve()).then(async () => {
      try { await work(); toast(message); } catch (e) { toast(e.message); }
      await this.load();
    });
  }
  newJob(seed) { this.seed = { days: '', slots: '', ...seed }; this.setState({ screen: 'tasks', x: 'new' }); }
  // What the pages in the other files read.
  data() { const st = this.state; return { st, recs: st.recs || {}, boxes: st.boxes, list: st.list || [], cat: st.cat, who: practice ? 'Practice user' : this.props.who }; }
  async change(work, message) {
    if (this.changing) return;
    this.changing = true;
    try { await work(); toast(message); } catch (e) { toast(e.message); }
    this.changing = false;
    this.waitingAt = 0;
    await this.load();
  }
  async act(acc, key) {
    const a = actionsFor(acc).find((x) => x.key === key);
    let note = '';
    if (key !== 'clear') {
      const got = await ask({ title: a.label, label: a.note || 'Note for the log (optional)', ok: key === 'note' ? 'Save the note' : a.label, required: !!a.note });
      if (!got) return;
      note = got.note;
    }
    await this.change(() => this.props.store.act(acc.accession_no, key, note, acc.version), 'Saved to the action log.');
  }
  makeForm(key, props) {
    const hash = toHash(this.state), draft = this.draft?.hash === hash ? this.draft.values : null;
    return h(Form, { key, store: this.props.store, who: this.data().who, draft, ...props,
      mounted: (f, old) => { if (f) { this.form = f; this.draft = null; } else if (this.form === old) this.form = null; },
      touched: (f) => window.claude?.hot?.snapshot(() => ({ hash, values: this.form === f && f.form.current ? f.read() : null })) });
  }

  liveValues(nav) {
    const st = this.state, { store } = this.props, list = st.list || [], boxes = st.boxes || [];
    const rec = st.rec, acc = rec?.acc, no = acc?.accession_no;
    const wait = st.problem || 'Opening the records…';
    const open = (n, tab, extra) => nav('manifest', { mStage: 2, aid: n, mTab: tab, mMsg: '', ...extra });
    const record = (a) => nav('acc', { aid: a.accession_no });
    const lastTab = (a) => (a.status === 'Bulk inventoried' ? 'box' : 'bulk');
    const chip = (label, on, pick) => ({ label, pick, bg: on ? '#8A3F45' : '#FFFFFF', fg: on ? '#FFFFFF' : '#8A3F45' });
    const row = (a) => ({ no: a.accession_no, coll: collectionName(a.collection_code), donor: st.vol ? 'Known to staff' : a.source_name, date: a.date_received, extent: a.extent_received, status: a.status, bg: COLOR[a.status][0], fg: COLOR[a.status][1],
      boxLine: a.boxes_counted ? `${a.boxes_done} of ${plural(a.boxes_counted, 'box')} listed` : a.boxes_done ? `${plural(a.boxes_done, 'box')} listed` : 'Not counted yet' });
    const heldRow = (a) => ({ op: canInventory(a) ? '1' : '0.65', cta: canInventory(a) ? 'Open manifest' : 'Open record' });

    // ---- The stage pages: stage 1, stage 2 and stages 3 to 5
    const statuses = ['', 'Received', 'Quarantined', 'Cleared', 'Bulk inventoried', 'Declined'], AF = st.accf || '';
    const accessions = {
      rows: list.filter((a) => !AF || a.status === AF).map((a) => ({ ...row(a), next: nextStep(a), open: record(a) })),
      chips: statuses.map((k) => chip(`${k || 'All'} (${list.filter((a) => !k || a.status === k).length})`, AF === k, () => this.setState({ accf: k }))),
      csv: CSV_FILES.map(([kind, file, label]) => ({ label, go: () => store.exportCsv(kind, file).catch((e) => toast(e.message || 'The download did not finish.')) })),
      newIntake: nav('flow'), none: !list.some((a) => !AF || a.status === AF), noneText: list.length ? 'No accession has this status now. Choose All to see the others.' : st.list ? 'No accessions yet. Log the first one when material arrives.' : wait,
    };
    const noManifests = { none: !list.length, noneText: st.list ? 'No accessions yet. Log an intake first, and it appears here.' : wait };
    const manifests = { ...noManifests, rows: list.map((a) => ({ ...row(a), ...heldRow(a),
      levels: !canInventory(a) ? 'Held: not cleared for inventory' : [a.status === 'Bulk inventoried' && 'Bulk', a.boxes_done && `Box (${a.boxes_done}${a.boxes_counted ? ' of ' + a.boxes_counted : ''})`].filter(Boolean).join(', ') || 'None yet',
      open: canInventory(a) ? open(a.accession_no, lastTab(a)) : record(a) })) };
    const later = { ...noManifests, title: 'Accessions at ' + (STAGES[st.pstage - 1] || ''), rows: list.map((a) => ({ ...row(a), ...heldRow(a),
      prog: !canInventory(a) ? 'Held: not cleared for inventory' : { done: 'Done for this accession', skipped: 'Skipped' }[pathOf(a)[st.pstage]] || 'Not done yet',
      open: canInventory(a) ? open(a.accession_no, 'bulk', { mStage: st.pstage }) : record(a) })) };
    const IF = st.ivf || '', cleared = list.filter((a) => a.status === 'Cleared');
    const on = (yes) => [yes ? '#8A3F45' : '#FFFFFF', yes ? '#FFFFFF' : '#8A3F45'];
    const recs = st.recs || {}, listed = (k, id) => (recs[k] || []).some((r) => r.parent === id && r.status !== 'Removed');
    const lists = (id) => nav('folders', { x: id }), job = (b, stage, title) => () => this.newJob({ title, stage, scope: b.container_id, collection_code: b.collection_code });
    const inv = {
      rows: boxes.filter((b) => !IF || b.listing_method === IF).map((b) => {
        const a = list.find((x) => x.accession_no === b.accession_no), can = a && canInventory(a), [b1, f1] = on(a?.status === 'Bulk inventoried'), [b2, f2] = on(true), [b3, f3] = on(listed('folder', b.container_id) || listed('sheet', b.container_id)), [b4, f4] = on(listed('print', b.container_id) || listed('av', b.container_id) || listed('object', b.container_id));
        return { id: b.container_id, statusLabel: `Accession ${b.accession_no}`, coll: collectionName(b.collection_code), sub: b.sub_collection || 'No sub-collection yet', type: b.main_format, listing: b.listing_method, b1, f1, b2, f2, b3, f3, b4, f4,
          l1: can ? open(b.accession_no, 'bulk') : a && record(a), l2: can ? nav('boxform', { aid: b.accession_no, bid: b.container_id }) : a && record(a), l3: lists(b.container_id), l4: lists(b.container_id), job: job(b, '2. Inventory', `Inventory ${b.container_id}`) };
      }),
      chips: ['', 'Count only', 'Folder list', 'Item list'].map((k) => chip(`${k || 'All boxes'} (${boxes.filter((b) => !k || b.listing_method === k).length})`, IF === k, () => this.setState({ ivf: k }))),
      none: !boxes.some((b) => !IF || b.listing_method === IF), noneText: boxes.length ? 'No box is set to this. Choose All boxes to see the others.' : st.boxes ? 'No boxes yet. Open a cleared accession above, count its boxes, then fill in a form for each one.' : wait,
      goBulk: cleared.length ? open(cleared.at(-1).accession_no, 'bulk') : () => toast('Every cleared accession is already counted. Clear one in Intake first.'),
      goBox: nav('boxform'), goLists: nav('folders'), goArr: nav('arr'),
    };

    // ---- one accession
    const ready = !!rec, can = ready && canInventory(acc);
    const path = ready ? pathOf(acc) : {}, now = ready ? (can ? stageNow(acc) : 1) : 1, declined = acc?.status === 'Declined', finished = now > STAGES.length;
    const stageLabel = declined ? 'Declined' : finished ? 'All stages finished' : `${now}. ${STAGES[now - 1]}${can ? '' : ' (held)'}`;
    const ac = { ready, wait, retry: () => this.load(), hasProblem: !!st.problem, back: nav('proc', { pstage: 1 }), canPrint: !practice, noPrint: practice, print: () => window.print(), practice };
    if (ready && st.screen === 'acc') {
      const extra = { Identification: [['Accession number', no, 0], ['Processing stage now', stageLabel, 9]], 'Extent and formats': [['Boxes inventoried', rec.boxes.map((b) => b.container_id).join(', '), 9]], 'Condition on arrival': [['Quarantine', { Quarantined: 'In quarantine', Received: 'Not decided yet' }[acc.status] || 'Not in quarantine', 9]] };
      Object.assign(ac, { no, status: acc.status, help: helpFor(rec),
        sections: FORMS.accession.map((s, i) => {
          const rows = s.fields.map((f) => ({ k: f.label, v: f.name === 'collection_code' ? collectionName(acc[f.name]) : acc[f.name] }));
          (extra[s.title] || []).forEach(([k, v, at]) => rows.splice(at, 0, { k, v }));
          return { title: `${i + 1}. ${s.title}${s.std ? ` (${s.std})` : ''}`, rows };
        }),
        logTitle: `${FORMS.accession.length + 1}. Actions taken`,
        log: rec.log.map((l) => ({ d: when(l.at), a: l.action, n: l.notes, by: l.by })),
        photos: h(Photos, { key: no, store, parent: no, title: 'Reference photos' }),
        actions: [
          ...(can ? [btn(rec.bulk ? 'Bulk inventory' : 'Start bulk inventory (recommended first)', open(no, 'bulk'), rec.bulk ? '' : 'main'), btn('Box inventory', open(no, 'box'), rec.bulk ? 'main' : '')] : []),
          ...actionsFor(acc).map((x) => btn(x.label, x.key === 'edit' ? nav('flow', { edit: no }) : () => this.act(acc, x.key), x.main ? 'main' : x.key === 'quarantine' ? 'warn' : '')),
        ],
        editIntake: nav('flow', { edit: no }) });
    }

    const tab = st.mTab || 'bulk', stg = st.mStage || 2, mf = { ready, wait, staff: !st.vol, hasProblem: !!st.problem, retry: ac.retry, back: stg === 2 ? nav('level', { x: tab }) : nav('proc', { pstage: stg }), backText: stg === 2 ? 'Pick another accession' : 'Back to ' + STAGES[stg - 1], stageN: stg, stageName: STAGES[stg - 1] };
    if (ready && st.screen === 'manifest') {
      const counted = Number(rec.bulk?.box_count || 0), left = counted - rec.boxes.length;
      const stage = (state, message) => () => this.change(() => store.setStage(no, state, acc.version), message);
      const nodes = STAGES.map((name, i) => {
        const n = i + 1, state = declined ? 'Declined' : n === 1 ? (can ? 'Done' : acc.status === 'Quarantined' ? 'Quarantined' : 'Checking') : path[n] === 'done' ? 'Done' : path[n] === 'skipped' ? 'Skipped' : n === now ? 'Current' : 'Upcoming';
        const [bg, fg, border, stFg, sym] = NODE[state], passed = (k) => (k === 1 ? can : !!path[k]);
        return { name, state: { Current: 'You are here', Checking: 'Check condition' }[state] || state, sym: sym || String(n), bg, fg, border, stFg, lineDisp: n === 1 ? 'none' : 'block', lineBg: n > 1 && passed(n - 1) ? '#8A3F45' : '#C3C8D1' };
      });
      const listBy = (b) => ({ id: b.container_id, fmt: b.main_format, listing: b.listing_method, where: `${b.site}, ${b.shelf_location}`, condition: [b.condition, b.hazards].filter(Boolean).join('. '), what: b.contents_summary, open: nav('boxform', { aid: no, bid: b.container_id }), go: lists(b.container_id), n: LISTS.reduce((n, k) => n + (recs[k] || []).filter((r) => r.parent === b.container_id && r.status !== 'Removed').length, 0) });
      // Levels 3 and 4 show every box, the ones meant for that level first: a box can hold folders and single items together.
      const level = LEVELS[tab], levelBoxes = level && {
        next: tab === 'item' && rec.boxes.length > 0 && nextSteps(nav), listLead: level.lead, listHead: level.head,
        listBoxes: rec.boxes.map((b) => {
          const first = tab === 'item' ? itemFor(b.main_format) : kindFor(b.main_format), n = level.kinds.reduce((sum, k) => sum + (recs[k] || []).filter((r) => r.parent === b.container_id && r.status !== 'Removed').length, 0);
          return { ...listBy(b), found: n || 'None yet', top: b.listing_method === level.method || n > 0,
            add: [...level.kinds].sort((x, y) => (y === first) - (x === first)).map((k) => ({ label: FORM_TITLES[k][2], go: nav('entry', { x: `${k}-${b.container_id}` }) })) };
        }).sort((x, y) => y.top - x.top),
      };
      const go = (k, label) => chip(label, tab === k, () => this.setState({ mTab: k, mMsg: '' }));
      Object.assign(mf, {
        a: { ...row(acc), boxLine: rec.boxes.map((b) => b.container_id).join(', ') || 'None listed yet' }, status: acc.status, held: !can, hasMsg: !!st.mMsg, msg: st.mMsg || '',
        openRecord: record(acc), tabs: INVENTORY_LEVELS.map(([k, label]) => go(k, label)), tabsDisp: stg === 2 && can ? 'flex' : 'none',
        path: { nodes, curName: STAGES[now - 1] || '', actDisp: can && !st.vol ? 'flex' : 'none', openDisp: finished ? 'none' : 'inline-block',
          curLine: declined ? 'Declined or returned: no further processing' : !can ? 'Held at Intake: ' + (acc.status === 'Quarantined' ? 'in quarantine' : 'not cleared yet') : finished ? 'All stages finished' : `Now at stage ${now}: ${STAGES[now - 1]}`,
          openCur: { 3: nav('arr', { x: acc.collection_code }), 4: nav('pres'), 5: nav('digit'), 6: nav('desc'), 7: nav('access') }[now] || nav('manifest', { mStage: now, aid: no, mTab: lastTab(acc), mMsg: '' }),
          markCur: stage('done', `${STAGES[now - 1]} is marked done.`), skipCur: stage('skipped', `${STAGES[now - 1]} is skipped.`),
          undoDisp: now > 2 ? 'inline' : 'none', undoName: STAGES[now - 2] || '', undo: stage('', `${STAGES[now - 2]} is open again.`),
          noBoxes: !rec.boxes.length, hasBoxes: rec.boxes.length > 0,
          boxRows: rec.boxes.map((b) => { const n = can ? Number(b.box_stage) || Math.min(now, STAGES.length) : 1, move = (k) => () => this.change(() => store.moveBox(b.container_id, k, b.version), `${b.container_id} is now at ${STAGES[k - 1]}.`);
            return { id: b.container_id, fmt: b.main_format, label: `${n}. ${STAGES[n - 1]}${can ? '' : ' (held)'}`, pct: Math.round(100 * n / 8) + '%', advDisp: can && !st.vol && n < 8 ? 'inline' : 'none', backDisp: can && !st.vol && n > 2 ? 'inline' : 'none', adv: move(n + 1), prev: move(n - 1) }; }) },
        isBulk: can && stg === 2 && tab === 'bulk', isBox: can && stg === 2 && tab === 'box', isFolder: can && stg === 2 && tab === 'folder', isList: can && stg === 2 && !!LEVELS[tab],
        notInv: can && stg !== 2, 
        bulkForm: this.makeForm(`bulk-${no}-${rec.bulk?.version || 0}`, { kind: 'bulk', rec: rec.bulk, values: rec.bulk || { date_counted: today() }, parent: null, label: 'Save bulk inventory',
          save: async (values, version) => { await store.saveBulk(no, values, version); return no; },
          saved: () => { this.setState({ mTab: 'box', mMsg: `Bulk inventory saved for ${no}. Next: a form for each box.` }); this.load(); } }),
        boxes: rec.boxes.map(listBy), noBoxes: !rec.boxes.length, hasBoxes: rec.boxes.length > 0, addBox: nav('boxform', { aid: no }),
        progress: counted ? (left > 0 ? `${rec.boxes.length} of ${plural(counted, 'counted box')} have a form. ${left} to go.` : `Every counted box has a form (${rec.boxes.length}).`) : 'The boxes are not counted yet. A bulk inventory first gives you a number to work toward.',
        toFolder: go('folder').pick, toItem: go('item').pick, toArr: nav('arr', { x: acc.collection_code }),
        ...levelBoxes,
stageBtn: [btn({ 3: 'Open the arrangement project', 4: 'Open Preservation', 5: 'Open Digitization' }[stg] || '', { 3: nav('arr', { x: acc.collection_code }), 4: nav('pres'), 5: nav('digit') }[stg], 'main')],
        refBoxes: rec.boxes.map((b) => ({ ...listBy(b), cta: 'Open the box list' })),
      });
    }

    // ---- the intake form and the box form
    const intake = { title: st.edit ? `Edit accession ${st.edit}` : 'Log an intake', back: st.edit ? nav('acc', { aid: st.edit }) : nav('proc', { pstage: 1 }), wait, ready: !st.edit || ready };
    if (st.screen === 'flow' && intake.ready) intake.form = this.makeForm(`acc-${st.edit}-${acc?.version || 0}-${st.seed?.id || ''}`, { kind: 'accession', newCollection: true, rec: st.edit ? acc : null, values: st.edit ? acc : { date_received: today(), ...st.seed, id: undefined }, parent: st.edit || null,
      label: st.edit ? 'Save changes' : 'Log intake', cancel: intake.back,
      save: (values, version) => (st.edit ? store.updateAccession(st.edit, values, version) : store.createAccession(values)),
      saved: (id) => { toast(`Accession ${id} is saved.`); this.setState({ screen: 'acc', aid: id }); } });

    const box = st.bid && rec?.boxes.find((b) => b.container_id === st.bid), usable = list.filter(canInventory);
    const last = no && this.lastBox?.no === no ? this.lastBox.values : {};
    const bx = { staff: !st.vol, title: st.bid ? `Edit ${st.bid}` : 'Box inventory form', isNew: !st.bid, aid: st.aid || '', pick: (e) => this.setState({ screen: 'boxform', aid: e.target.value, bid: '' }),
      options: [{ v: '', label: usable.length ? 'Choose' : 'No accession is cleared for inventory yet' }, ...usable.map((a) => ({ v: a.accession_no, label: `${a.accession_no} · ${collectionName(a.collection_code)}` }))],
      back: st.aid ? open(st.aid, 'box') : nav('level', { x: 'box' }), hasMsg: !!st.bxMsg, msg: st.bxMsg || '', held: ready && !can, openRecord: ready && record(acc), wait, waiting: !!st.aid && !ready, missing: ready && !!st.bid && !box, coll: ready ? collectionName(acc.collection_code) : '' };
    if (st.screen === 'boxform' && can && recs.site && (!st.bid || box)) bx.form = this.makeForm(`box-${no}-${st.bid || 'new-' + rec.next_box}-${box?.version || 0}`, { kind: 'box', rec: box || null, choices: { site: [...new Set([...(recs.site || []).map((s) => s.name), box?.site].filter(Boolean))] }, parent: box ? st.bid : null, again: true, label: 'Save box', cancel: bx.back,
      values: box || { box_no: String(rec.next_box), date_inventoried: today(), ...last },
      save: (values, version) => (box ? store.updateBox(st.bid, values, version) : store.createBox(no, values)),
      saved: (id, values, again) => {
        const { sub_collection, site, shelf_location, inventoried_by } = values; this.lastBox = { no, values: { sub_collection, site, shelf_location, inventoried_by } };
        const danger = /Mold|Pests/.test(values.hazards), text = danger ? `${id} is saved. Mold or pests were marked, ${st.vol ? 'so keep the box apart and tell the focal person now' : 'so quarantine this accession'}.` : `${id} is saved.`;
        if (danger && !st.vol) { toast(text); this.setState({ screen: 'acc', aid: no }); } else if (again) { this.setState({ bxMsg: text + ' Ready for the next box.' }); scrollTo(0, 0); this.load(); } else this.setState({ screen: 'manifest', aid: no, mStage: 2, mTab: 'box', mMsg: text, bxMsg: '' });
      } });
    else bx.form = null;

    const describing = ['desc', 'form'].includes(st.screen), dsc = describing ? describePages(this, nav) : null;
    const live = X_PAGES.includes(st.screen) || ['home', 'proc', 'desc', 'form', 'cb', 'acc', 'manifest', 'flow', 'boxform'].includes(st.screen);
    return { dsc, cbFrame: ['cb', 'visit'].includes(st.screen) && practice ? h('iframe', { class: 'cb-frame', title: 'Collection pages', src: pageUrl(st.page), key: st.screen + st.page }) : null, ac, mf, intake, bx, accessions, manifests, later, inv,
      left: list.reduce((n, a) => n + (canInventory(a) ? Math.max(0, a.boxes_counted - a.boxes_done) : 0), 0),
      problem: st.problem, who: practice ? 'Practice user' : this.props.who,
      banner: st.screen === 'cb' ? 'Practice copy. This is what the public sees: only made-up records that are approved and marked Public.' : live ? (practice ? 'Practice copy. This page saves what you enter, so use made-up records only.' : recordsPlace ? 'Online preview. This page saves what you enter, so use made-up records only.' : '')
        : '' };
  }
}

const COLOR = { Received: ['#ECEEF2', '#33383D'], Quarantined: ['#F6DADA', '#5A1818'], Cleared: ['#DDEFE2', '#1D4A2A'], 'Bulk inventoried': ['#DCEBF7', '#123A5C'], Declined: ['#ECEEF2', '#545C68'] };
const NODE = { Done: ['#8A3F45', '#FFFFFF', '2px solid #8A3F45', '#672D32', '✓'], Skipped: ['#FFFFFF', '#545C68', '2px dashed #8A8F95', '#545C68', '↷'], Current: ['#FFFFFF', '#8A3F45', '4px solid #8A3F45', '#8A3F45', ''], Checking: ['#FFFFFF', '#8A3F45', '4px solid #8A3F45', '#8A3F45', ''], Quarantined: ['#F6DADA', '#5A1818', '3px solid #8A2A2A', '#8A2A2A', '!'], Upcoming: ['#ECEEF2', '#545C68', '2px solid #C3C8D1', '#545C68', ''], Declined: ['#ECEEF2', '#545C68', '2px solid #D5D9DF', '#545C68', '–'] };
const btn = (label, go, kind = '') => ({ label, go, bc: kind === 'warn' ? '#8A2A2A' : '#8A3F45', bg: kind === 'main' ? '#8A3F45' : '#FFFFFF', fg: kind === 'main' ? '#FFFFFF' : kind === 'warn' ? '#8A2A2A' : '#8A3F45' });
export const nextStep = (a) => ({ Received: !a.condition_on_arrival ? 'Check condition' : isHazard(a) ? 'Quarantine' : 'Clear for inventory', Quarantined: 'Treat, then release', Cleared: 'Start bulk inventory', 'Bulk inventoried': a.boxes_done < a.boxes_counted ? 'Box inventory' : 'Boxes listed', Declined: 'None' })[a.status];
const helpFor = ({ acc, bulk, boxes }) => ({
  Received: isHazard(acc) ? 'Mold or pests were recorded. Quarantine the affected material before anything else.' : acc.condition_on_arrival ? 'The condition check is recorded. Clear it so the boxes can be counted.' : 'Check the boxes before anything is opened or sorted. Look for mold, pests and water damage, then record what you found.',
  Quarantined: 'Keep it apart from other material. Wear gloves and a mask. Release it only when staff confirm it is safe.',
  Cleared: 'Cleared for inventory. The best order is bulk inventory first, then box, folder and item levels as the material needs.',
  'Bulk inventoried': boxes.length < Number(bulk?.box_count) ? `The boxes are counted. ${boxes.length} of ${bulk.box_count} have a box form so far.` : 'Every counted box has a form. Go on to the lower levels where the material needs them.',
  Declined: 'This accession was declined or returned. No further action.',
})[acc.status];
