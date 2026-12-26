// The parts of the archive that work with saved records: accessions, the manifest and the box inventory.
// public/archive.js holds the pages that are still samples, and takes everything here through liveValues().
import { h, Component } from './preact.js';
import { FORMS, collectionName } from './fields.js';
import { STAGES, actionsFor, canInventory, isHazard, pathOf, stageNow } from './core.js';
import { practice, CSV_FILES } from './store.js';
import { Form, Photos } from './forms.js';
import { describePages } from './describe.js';
import { ask, plural, toast, today, when } from './ui.js';

const PLACE = ['screen', 'aid', 'bid', 'edit', 'mStage', 'mTab', 'pstage', 'rid', 'under', 'editing', 'round'];
// The collection pages are built by CollectionBuilder and live in public/collections/.
const PAGES = { home: 'index', browse: 'browse', photos: 'photos', bb: 'bb', kmu: 'kmu', eiler: 'eiler', mdm: 'mdm', piston: 'piston' };
const pageUrl = (page) => `collections/${PAGES[page] || 'index'}.html`;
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
  if (s.screen === 'proc') return s.pstage ? `proc-${s.pstage}` : 'proc';
  return s.screen;
}
export function fromHash(hash) {
  const d = hash.replace(/^#/, '').match(/^(form|under|pages)-([a-z0-9-]+)$/);
  if (d) return d[1] === 'pages' ? { screen: 'cb', page: d[2] } : { screen: 'form', rid: '', under: '', [d[1] === 'form' ? 'rid' : 'under']: d[2].replaceAll('-', '_') };
  if (/^#?(form|under)-?$/.test(hash)) return { screen: 'desc' };
  const m = hash.replace(/^#/, '').match(/^([a-z]+)(?:-(\d{4})-(\d{3,}))?(?:-([2-5])-([a-z]+))?(?:-([A-Z]+-BOX-\d{3}))?(?:-([1-8]))?$/);
  if (!m) return null;
  const no = m[2] ? `${m[2]}.${m[3]}` : '';
  if (['acc', 'manifest'].includes(m[1]) && !no) return { screen: 'proc', pstage: 1 };
  if (m[1] === 'flow') return { screen: 'flow', edit: no };
  return { screen: m[1], aid: no, bid: m[6] || '', mStage: Number(m[4]) || 2, mTab: TABS.includes(m[5]) ? m[5] : 'bulk', pstage: Number(m[7]) || 0 };
}

export class LivePages extends Component {
  constructor(props) { super(props); this.draft = props.draft; }
  componentDidMount() {
    addEventListener('hashchange', () => { if (location.hash.slice(1) !== toHash(this.state)) this.setState({ mMsg: '', ...(fromHash(location.hash) || { screen: 'home' }) }); });
    addEventListener('beforeunload', (e) => { if (this.form?.dirty && !practice) e.preventDefault(); });
    this.arrive();
  }
  componentDidUpdate(_, before) { if (toHash(before) !== toHash(this.state)) this.arrive(); }
  arrive() {
    if (location.hash.slice(1) !== toHash(this.state)) location.hash = toHash(this.state);
    scrollTo(0, 0);
    this.load();
  }
  // Every change of page passes here, so a half-filled form is never lost without asking.
  setState(next, done) {
    if (typeof next === 'object' && next.screen) {
      if (next.screen === 'boxform') next = { bid: '', aid: '', bxMsg: '', ...next };
      if (next.screen === 'flow') next = { edit: '', ...next };
      if (next.screen === 'form') next = { rid: '', under: '', editing: false, ...next };
      if (next.screen === 'cb' && !practice) return void (location.href = pageUrl(next.page));
    }
    if (typeof next === 'object' && this.form?.dirty && PLACE.some((k) => k in next && next[k] !== this.state[k])) {
      ask({ title: 'Leave without saving?', ok: 'Leave and lose the changes' }).then((ok) => {
        if (!ok) return history.replaceState(null, '', '#' + toHash(this.state));
        this.form.dirty = false; super.setState(next, done);
      });
      return;
    }
    super.setState(next, done);
  }
  async load() {
    const me = (this.loadNo = (this.loadNo || 0) + 1), s = this.state;
    if (s.screen === 'login') return;
    const no = s.screen === 'flow' ? s.edit : ['acc', 'manifest', 'boxform'].includes(s.screen) ? s.aid : '';
    const set = (x) => { if (me === this.loadNo) super.setState(x); };
    if (s.rec && s.rec.acc.accession_no !== no) set({ rec: null });
    set({ problem: '' });
    try {
      const [list, boxes, rec] = await Promise.all([this.props.store.listAccessions(), this.props.store.listBoxes(), no ? this.props.store.getAccession(no) : null]);
      set({ list, boxes, rec });
      if (['desc', 'form'].includes(s.screen)) {
        const [cat, one, built] = await Promise.all([this.props.store.listCatalog(), s.screen === 'form' && s.rid ? this.props.store.getCatalog(s.rid).catch(() => null) : null, fetch('collections/built.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
        set({ cat, catlog: one?.log, built });
      }
    } catch (e) { set({ problem: e.message }); }
  }
  async change(work, message) {
    if (this.changing) return;
    this.changing = true;
    try { await work(); toast(message); } catch (e) { toast(e.message); }
    this.changing = false;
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
    return h(Form, { key, store: this.props.store, draft, ...props,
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
    const chip = (label, on, pick) => ({ label, pick, bg: on ? '#1F5F5B' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1F5F5B' });
    const row = (a) => ({ no: a.accession_no, coll: collectionName(a.collection_code), donor: a.source_name, date: a.date_received, extent: a.extent_received, status: a.status, bg: COLOR[a.status][0], fg: COLOR[a.status][1],
      boxLine: a.boxes_counted ? `${a.boxes_done} of ${plural(a.boxes_counted, 'box')} listed` : a.boxes_done ? `${plural(a.boxes_done, 'box')} listed` : 'Not counted yet' });
    const heldRow = (a) => ({ op: canInventory(a) ? '1' : '0.65', cta: canInventory(a) ? 'Open manifest' : 'Open record' });

    // ---- Processing overview: stage 1, stage 2 and stages 3 to 5
    const statuses = ['', 'Received', 'Quarantined', 'Cleared', 'Bulk inventoried', 'Declined'], AF = st.accf || '';
    const accessions = {
      rows: list.filter((a) => !AF || a.status === AF).map((a) => ({ ...row(a), next: nextStep(a), open: record(a) })),
      chips: statuses.map((k) => chip(`${k || 'All'} (${list.filter((a) => !k || a.status === k).length})`, AF === k, () => this.setState({ accf: k }))),
      csv: CSV_FILES.map(([kind, file, label]) => ({ label, go: () => store.exportCsv(kind, file).catch((e) => toast(e.message || 'The download did not finish.')) })),
      newIntake: nav('flow'), none: !list.length, noneText: st.list ? 'No accessions yet. Log the first one when material arrives.' : wait,
    };
    const manifests = { rows: list.map((a) => ({ ...row(a), ...heldRow(a),
      levels: !canInventory(a) ? 'Held: not cleared for inventory' : [a.status === 'Bulk inventoried' && 'Bulk', a.boxes_done && `Box (${a.boxes_done}${a.boxes_counted ? ' of ' + a.boxes_counted : ''})`].filter(Boolean).join(', ') || 'None yet',
      open: canInventory(a) ? open(a.accession_no, lastTab(a)) : record(a) })) };
    const later = { title: 'Accession manifest for ' + (STAGES[st.pstage - 1] || ''), rows: list.map((a) => ({ ...row(a), ...heldRow(a),
      prog: !canInventory(a) ? 'Held: not cleared for inventory' : { done: 'Done for this accession', skipped: 'Skipped' }[pathOf(a)[st.pstage]] || 'Not done yet',
      open: canInventory(a) ? open(a.accession_no, 'bulk', { mStage: st.pstage }) : record(a) })) };
    const IF = st.ivf || '', cleared = list.filter((a) => a.status === 'Cleared');
    const on = (yes) => [yes ? '#1F5F5B' : '#FFFFFF', yes ? '#FFFFFF' : '#1F5F5B'];
    const itemPage = (f) => (/Audio|Video|Digital/.test(f) ? nav('avform') : /Photo|Negative/.test(f) ? nav('folders', { fAdd: false }) : nav('objform'));
    const inv = {
      rows: boxes.filter((b) => !IF || b.listing_method === IF).map((b) => {
        const a = list.find((x) => x.accession_no === b.accession_no), can = a && canInventory(a), [b1, f1] = on(a?.status === 'Bulk inventoried'), [b2, f2] = on(true), [b3, f3] = on(false);
        return { id: b.container_id, statusLabel: `Accession ${b.accession_no}`, coll: collectionName(b.collection_code), sub: b.sub_collection || 'No sub-collection yet', type: b.main_format, listing: b.listing_method, b1, f1, b2, f2, b3, f3, b4: b3, f4: f3,
          l1: can ? open(b.accession_no, 'bulk') : a && record(a), l2: can ? nav('boxform', { aid: b.accession_no, bid: b.container_id }) : a && record(a), l3: nav('folders', { fAdd: false }), l4: itemPage(b.main_format),
          job: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: { ...st.nj, stage: '2. Inventory', scope: b.container_id, coll: collectionName(b.collection_code), title: 'Inventory ' + b.container_id } }) };
      }),
      chips: ['', 'Count only', 'Folder list', 'Item list'].map((k) => chip(`${k || 'All boxes'} (${boxes.filter((b) => !k || b.listing_method === k).length})`, IF === k, () => this.setState({ ivf: k }))),
      none: !boxes.length, noneText: st.boxes ? 'No boxes yet. Open a cleared accession above, count its boxes, then fill in a form for each one.' : wait,
      goBulk: cleared.length ? open(cleared.at(-1).accession_no, 'bulk') : () => toast('Every cleared accession is already counted. Clear one in Intake first.'),
      goBox: nav('boxform'), goFolder: nav('folders', { fAdd: false }), goPhoto: nav('folders', { fAdd: false }), goAv: nav('avform'), goObj: nav('objform'), goArr: nav('plan', { fBox: 'BB-BOX-002' }),
    };

    // ---- one accession
    const ready = !!rec, can = ready && canInventory(acc);
    const path = ready ? pathOf(acc) : {}, now = ready ? (can ? stageNow(acc) : 1) : 1, declined = acc?.status === 'Declined', finished = now > 8;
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

    const tab = st.mTab || 'bulk', stg = st.mStage || 2, mf = { ready, wait, hasProblem: !!st.problem, retry: ac.retry, back: nav('proc', { pstage: stg }), stageN: stg, stageName: STAGES[stg - 1] };
    if (ready && st.screen === 'manifest') {
      const counted = Number(rec.bulk?.box_count || 0), left = counted - rec.boxes.length;
      const stage = (state, message) => () => this.change(() => store.setStage(no, state, acc.version), message);
      const nodes = STAGES.map((name, i) => {
        const n = i + 1, state = declined ? 'Declined' : n === 1 ? (can ? 'Done' : acc.status === 'Quarantined' ? 'Quarantined' : 'Checking') : path[n] === 'done' ? 'Done' : path[n] === 'skipped' ? 'Skipped' : n === now ? 'Current' : 'Upcoming';
        const [bg, fg, border, stFg, sym] = NODE[state], passed = (k) => (k === 1 ? can : !!path[k]);
        return { name, state: { Current: 'You are here', Checking: 'Check condition' }[state] || state, sym: sym || String(n), bg, fg, border, stFg, lineDisp: n === 1 ? 'none' : 'block', lineBg: n > 1 && passed(n - 1) ? '#1F5F5B' : '#C9C3B4' };
      });
      const listBy = (b) => ({ id: b.container_id, fmt: b.main_format, listing: b.listing_method, where: `${b.site}, ${b.shelf_location}`, condition: [b.condition, b.hazards].filter(Boolean).join('. '), what: b.contents_summary, open: nav('boxform', { aid: no, bid: b.container_id }), item: itemPage(b.main_format) });
      const folderBoxes = rec.boxes.filter((b) => b.listing_method === 'Folder list').map(listBy), itemBoxes = rec.boxes.filter((b) => b.listing_method === 'Item list').map(listBy);
      const go = (k, label) => chip(label, tab === k, () => this.setState({ mTab: k, mMsg: '' }));
      Object.assign(mf, {
        a: { ...row(acc), boxLine: rec.boxes.map((b) => b.container_id).join(', ') || 'None listed yet' }, status: acc.status, held: !can, hasMsg: !!st.mMsg, msg: st.mMsg || '',
        openRecord: record(acc), tabs: [go('bulk', '1 Bulk inventory'), go('box', '2 Box inventory'), go('folder', '3 Folder inventory'), go('item', '4 Item level')], tabsDisp: stg === 2 && can ? 'flex' : 'none',
        path: { nodes, curName: STAGES[now - 1] || '', actDisp: can ? 'flex' : 'none', openDisp: finished ? 'none' : 'inline-block',
          curLine: declined ? 'Declined or returned: no further processing' : !can ? 'Held at Intake: ' + (acc.status === 'Quarantined' ? 'in quarantine' : 'not cleared yet') : finished ? 'All stages finished' : `Now at stage ${now}: ${STAGES[now - 1]}`,
          openCur: now < 6 ? nav('manifest', { mStage: now, aid: no, mTab: lastTab(acc), mMsg: '' }) : now === 6 ? nav('desc') : now === 7 ? nav('cb', { page: 'browse' }) : nav('mod', { mod: 7 }),
          markCur: stage('done', `${STAGES[now - 1]} is marked done.`), skipCur: stage('skipped', `${STAGES[now - 1]} is skipped.`),
          undoDisp: now > 2 ? 'inline' : 'none', undoName: STAGES[now - 2] || '', undo: stage('', `${STAGES[now - 2]} is open again.`),
          noBoxes: !rec.boxes.length,
          boxRows: rec.boxes.map((b) => { const n = can ? Number(b.box_stage) || Math.min(now, 8) : 1, move = (k) => () => this.change(() => store.moveBox(b.container_id, k, b.version), `${b.container_id} is now at ${STAGES[k - 1]}.`);
            return { id: b.container_id, fmt: b.main_format, label: `${n}. ${STAGES[n - 1]}${can ? '' : ' (held)'}`, pct: Math.round(100 * n / 8) + '%', advDisp: can && n < 8 ? 'inline' : 'none', backDisp: can && n > 2 ? 'inline' : 'none', adv: move(n + 1), prev: move(n - 1) }; }) },
        isBulk: can && stg === 2 && tab === 'bulk', isBox: can && stg === 2 && tab === 'box', isFolder: can && stg === 2 && tab === 'folder', isItem: can && stg === 2 && tab === 'item',
        notInv: can && stg !== 2, isArr: stg === 3, isPres: stg === 4, isDig: stg === 5,
        bulkForm: this.makeForm(`bulk-${no}-${rec.bulk?.version || 0}`, { kind: 'bulk', rec: rec.bulk, values: rec.bulk || { date_counted: today() }, parent: null, label: 'Save bulk inventory',
          save: async (values, version) => { await store.saveBulk(no, values, version); return no; },
          saved: () => { this.setState({ mTab: 'box', mMsg: `Bulk inventory saved for ${no}. Next: a form for each box.` }); this.load(); } }),
        boxes: rec.boxes.map(listBy), noBoxes: !rec.boxes.length, addBox: nav('boxform', { aid: no }),
        progress: counted ? (left > 0 ? `${rec.boxes.length} of ${plural(counted, 'counted box')} have a form. ${left} to go.` : `Every counted box has a form (${rec.boxes.length}).`) : 'The boxes are not counted yet. A bulk inventory first gives you a number to work toward.',
        toFolder: go('folder').pick, toItem: go('item').pick, toArr: nav('arr'),
        folderBoxes: folderBoxes.map((b) => ({ ...b, go: nav('folders', { fAdd: false }) })), folderNone: !folderBoxes.length, itemBoxes, itemNone: !itemBoxes.length,
        planBtns: [btn('Open the arrangement project (sample page)', nav('arr', { arrColl: { BB: 'bb', KMU: 'kmu', EILER: 'eiler', MDM: 'mdm', PISTON: 'piston' }[acc.collection_code] }))],
        digRows: rec.boxes.map((b) => { const f = b.main_format, [prio, target] = f === 'Audio' ? ['1. At-risk AV and audio', 'Audio: WAV (BWF) 96 kHz / 24-bit'] : f === 'Video' ? ['1. At-risk AV and audio', 'Video: lossless (FFV1/MKV)'] : f === 'Negatives' ? ['2. Deteriorating film', 'Still image: FADGI 3-star, TIFF'] : f === 'Digital files' ? ['3. Born-digital: copy and check', 'Copy with fixity check'] : ['3. Prints and documents', 'Still image: FADGI 3-star, TIFF'];
          return { id: b.container_id, prio, target, job: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: { ...st.nj, stage: '5. Digitization', scope: b.container_id, coll: collectionName(acc.collection_code), title: 'Digitize ' + b.container_id } }) }; }),
        goUpload: nav('index'), goAv: nav('avform'), goObj: nav('objform'), goPhoto: nav('folders', { fAdd: false }), refBoxes: rec.boxes.map((b) => ({ ...listBy(b), cta: 'Open box form', go: listBy(b).open })),
      });
    }

    // ---- the intake form and the box form
    const intake = { title: st.edit ? `Edit accession ${st.edit}` : 'Log an intake', back: st.edit ? nav('acc', { aid: st.edit }) : nav('proc', { pstage: 1 }), wait, ready: !st.edit || ready };
    if (st.screen === 'flow' && intake.ready) intake.form = this.makeForm(`acc-${st.edit}-${acc?.version || 0}`, { kind: 'accession', rec: st.edit ? acc : null, values: st.edit ? acc : { date_received: today() }, parent: st.edit || null,
      label: st.edit ? 'Save changes' : 'Log intake', cancel: intake.back,
      save: (values, version) => (st.edit ? store.updateAccession(st.edit, values, version) : store.createAccession(values)),
      saved: (id) => { toast(`Accession ${id} is saved.`); this.setState({ screen: 'acc', aid: id }); } });

    const box = st.bid && rec?.boxes.find((b) => b.container_id === st.bid), usable = list.filter(canInventory);
    const last = no && this.lastBox?.no === no ? this.lastBox.values : {};
    const bx = { title: st.bid ? `Edit ${st.bid}` : 'Box inventory form', isNew: !st.bid, aid: st.aid || '', pick: (e) => this.setState({ screen: 'boxform', aid: e.target.value, bid: '' }),
      options: [{ v: '', label: usable.length ? 'Choose' : 'No accession is cleared for inventory yet' }, ...usable.map((a) => ({ v: a.accession_no, label: `${a.accession_no} · ${collectionName(a.collection_code)}` }))],
      back: st.aid ? open(st.aid, 'box') : nav('proc', { pstage: 2 }), hasMsg: !!st.bxMsg, msg: st.bxMsg || '', held: ready && !can, openRecord: ready && record(acc), wait, waiting: !!st.aid && !ready, missing: ready && !!st.bid && !box, coll: ready ? collectionName(acc.collection_code) : '' };
    if (st.screen === 'boxform' && can && (!st.bid || box)) bx.form = this.makeForm(`box-${no}-${st.bid || 'new-' + rec.next_box}-${box?.version || 0}`, { kind: 'box', rec: box || null, parent: box ? st.bid : null, again: true, label: 'Save box', cancel: bx.back,
      values: box || { box_no: String(rec.next_box), date_inventoried: today(), ...last },
      save: (values, version) => (box ? store.updateBox(st.bid, values, version) : store.createBox(no, values)),
      saved: (id, values, again) => {
        const { sub_collection, site, shelf_location, inventoried_by } = values; this.lastBox = { no, values: { sub_collection, site, shelf_location, inventoried_by } };
        const danger = /Mold|Pests/.test(values.hazards), text = danger ? `${id} is saved. Mold or pests were marked, so quarantine this accession.` : `${id} is saved.`;
        if (danger) { toast(text); this.setState({ screen: 'acc', aid: no }); } else if (again) { this.setState({ bxMsg: text + ' Ready for the next box.' }); scrollTo(0, 0); this.load(); } else this.setState({ screen: 'manifest', aid: no, mStage: 2, mTab: 'box', mMsg: text, bxMsg: '' });
      } });
    else bx.form = null;

    const describing = ['desc', 'form'].includes(st.screen), dsc = describing ? describePages(this, nav) : null;
    const live = ['desc', 'form', 'cb', 'acc', 'manifest', 'flow', 'boxform'].includes(st.screen) || (st.screen === 'proc' && st.pstage >= 1 && st.pstage <= 5);
    return { dsc, cbFrame: st.screen === 'cb' && practice ? h('iframe', { class: 'cb-frame', title: 'Collection pages', src: pageUrl(st.page), key: st.page }) : null, ac, mf, intake, bx, accessions, manifests, later, inv,
      left: list.reduce((n, a) => n + (canInventory(a) ? Math.max(0, a.boxes_counted - a.boxes_done) : 0), 0),
      problem: st.problem, who: practice ? 'Practice user' : this.props.who,
      banner: st.screen === 'cb' ? 'Practice copy. These pages were built by CollectionBuilder from the made-up descriptions in Processing > Description.' : live ? (practice ? 'Practice copy. This page saves what you enter, so use made-up records only.' : '')
        : st.screen === 'home' || st.screen === 'proc' ? 'The figures and collection summaries on this page are still samples. The collection pages, the boxes waiting for a form, and stages 1 and 2 of the Overview, use saved records.'
          : 'This page is still a sample from the mock-up. Nothing you change here is saved.' };
  }
}

const COLOR = { Received: ['#EDEAE1', '#33383D'], Quarantined: ['#F6DADA', '#5A1818'], Cleared: ['#DDEFE2', '#1D4A2A'], 'Bulk inventoried': ['#DCEBF7', '#123A5C'], Declined: ['#EDEAE1', '#5A6066'] };
const NODE = { Done: ['#1F5F5B', '#FFFFFF', '2px solid #1F5F5B', '#123E3B', '✓'], Skipped: ['#FFFFFF', '#5A6066', '2px dashed #8A8F95', '#5A6066', '↷'], Current: ['#FFFFFF', '#1F5F5B', '4px solid #1F5F5B', '#1F5F5B', ''], Checking: ['#FFFFFF', '#1F5F5B', '4px solid #1F5F5B', '#1F5F5B', ''], Quarantined: ['#F6DADA', '#5A1818', '3px solid #8A2A2A', '#8A2A2A', '!'], Upcoming: ['#F3F1EC', '#5A6066', '2px solid #C9C3B4', '#5A6066', ''], Declined: ['#F3F1EC', '#5A6066', '2px solid #D9D4C7', '#5A6066', '–'] };
const btn = (label, go, kind = '') => ({ label, go, bc: kind === 'warn' ? '#8A2A2A' : '#1F5F5B', bg: kind === 'main' ? '#1F5F5B' : '#FFFFFF', fg: kind === 'main' ? '#FFFFFF' : kind === 'warn' ? '#8A2A2A' : '#1F5F5B' });
const nextStep = (a) => ({ Received: !a.condition_on_arrival ? 'Check condition' : isHazard(a) ? 'Quarantine' : 'Clear for inventory', Quarantined: 'Treat, then release', Cleared: 'Start bulk inventory', 'Bulk inventoried': a.boxes_done < a.boxes_counted ? 'Box inventory' : 'Boxes listed', Declined: 'None' })[a.status];
const helpFor = ({ acc, bulk, boxes }) => ({
  Received: isHazard(acc) ? 'Mold or pests were recorded. Quarantine the affected material before anything else.' : acc.condition_on_arrival ? 'The condition check is recorded. Clear it so the boxes can be counted.' : 'Check the boxes before anything is opened or sorted. Look for mold, pests and water damage, then record what you found.',
  Quarantined: 'Keep it apart from other material. Wear gloves and a mask. Release it only when staff confirm it is safe.',
  Cleared: 'Cleared for inventory. The best order is bulk inventory first, then box, folder and item levels as the material needs.',
  'Bulk inventoried': boxes.length < Number(bulk?.box_count) ? `The boxes are counted. ${boxes.length} of ${bulk.box_count} have a box form so far.` : 'Every counted box has a form. Go on to the lower levels where the material needs them.',
  Declined: 'This accession was declined or returned. No further action.',
})[acc.status];
