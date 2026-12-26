// The home page and the Processing overview, with figures counted from the saved records.
import { h, Component } from './preact.js';
import { COLLECTIONS, STAGE_NAMES } from './fields.js';
import { STAGES, canInventory, stageNow } from './core.js';
import { hiddenBecause } from './collections.js';
import { inBox } from './lists.js';
import { careState, digiState } from './care.js';
import { bar, button, head, jobLink, link, need, note, pill, progress, table, tiles } from './parts.js';
import { plural } from './ui.js';

const working = (j) => !['Done', 'Cancelled'].includes(j.status);
// Where a box is: its own stage if it was moved, or its accession's.
const boxStage = (b, list) => { const a = list.find((x) => x.accession_no === b.accession_no); return a && canInventory(a) ? Number(b.box_stage) || Math.min(stageNow(a), 8) : 1; };
const approvedOf = (cat) => new Map(cat.filter((r) => r.published).map((r) => { const p = JSON.parse(r.published); return [p.objectid, p]; }));

class Cover extends Component {
  state = { url: '' };
  async componentDidMount() { try { const [p] = await this.props.store.photos(this.props.id); const url = p && await this.props.store.photoUrl(p); if (url && !this.gone) this.setState({ url }); } catch { /* the card shows without a picture */ } }
  componentWillUnmount() { this.gone = true; }
  render(_, { url }) { return h('div', { class: 'cover' }, url ? h('img', { src: url, alt: '' }) : h('span', null, 'No collection photo yet')); }
}

export function homePage(app, nav) {
  const { recs, boxes, list, cat, st } = app.data(), { store } = app.props;
  if (!recs.job || !recs.home || !cat || !boxes) return need(app);
  const map = approvedOf(cat), shown = [...map.values()].filter((p) => p.level !== 'Fonds' && !hiddenBecause(p, map)), left = list.reduce((n, a) => n + (canInventory(a) ? Math.max(0, a.boxes_counted - a.boxes_done) : 0), 0);
  const intro = recs.home[0]?.intro;
  return h('div', { class: 'stack' }, h('div', { class: 'hero' }, h('span', null, 'Philippine Labor Movement Archive'), h('h1', null, 'Collections'), h('p', null, intro || 'Choose a collection to open its finding aid, photographs and records.'), h('button', { type: 'button', class: 'lnk', onClick: nav('intro') }, intro ? 'Edit this introduction' : 'Write a short introduction')),
    h('strong', null, 'Where things stand'), tiles([{ n: recs.job.filter(working).length, label: 'Job orders under way', go: nav('tasks') }, { n: left, label: 'Counted boxes waiting for a box form', go: nav('proc', { pstage: 2 }) }, { n: cat.filter((r) => r.status === 'Submitted for review').length, label: 'Descriptions waiting for review', go: nav('desc') }, { n: shown.length, label: 'Approved records researchers may see', go: nav('cb', { page: 'browse' }) }]),
    bar(button('Browse records', nav('cb', { page: 'browse' })), button('Processing overview', nav('proc')), button('Job orders and tasks', nav('tasks')), button('How-To guides', nav('howto'))),
    h('div', { class: 'covers' }, COLLECTIONS.map(([code, name]) => {
      const f = cat.find((r) => r.objectid === code.toLowerCase()), mine = boxes.filter((b) => b.collection_code === code), at = mine.map((b) => boxStage(b, list)), low = Math.min(...at);
      const text = (f?.abstract || f?.description || '').split(/(?<=[.!?])\s/)[0];
      return h('article', { key: code }, h(Cover, { key: code + !!f, store, id: f ? code.toLowerCase() : '' }), h('div', { class: 'stack tight' }, h('span', { class: 'note' }, `Fonds · PH PLMA/${code}${f?.date ? ' · ' + f.date.replace('/', ' to ') : ''}`), h('h3', { class: 'serif' }, name),
        h('p', { class: 'flat' }, [text, f?.extent].filter(Boolean).join(' · ') || 'Not described yet.'), h('span', { class: 'now' }, mine.length ? `Now: ${STAGES[low - 1]} · ${plural(mine.length, 'box')} · ${plural(cat.filter((r) => r.collection_code === code && r.level !== 'Fonds' && r.published).length, 'approved record')}` : 'No boxes inventoried yet'),
        button('Open collection', nav('cb', { page: code.toLowerCase() })), jobLink(app, { label: name, coll: code, stage: '2. Inventory' })));
    })), st.problem && note(st.problem));
}
export function introPage(app, nav) {
  const { recs } = app.data(), { store } = app.props;
  if (!recs.home) return need(app);
  const rec = recs.home[0] || null;
  return h('div', { class: 'stack narrow' }, head({ back: ['Home', nav('home')], title: 'Introduction on the home page' }), app.makeForm(`home-${rec?.version || 0}`, { kind: 'home', rec, values: rec || {}, noPhotos: true, cancel: nav('home'), label: 'Save', save: (v, version) => store.updateRecord('home', 'home', v, version), saved: nav('home') }));
}

const STAGE_INFO = [
  ['Decide whether to accept material and record the legal and physical transfer before anything is moved or sorted.', 'ISAD(G) 3.2.4 Immediate source of acquisition; ISAD(G) 3.3.2 Appraisal; ISAAR(CPF) for donors; SAA Guide to Deeds of Gift', '', [['Log an intake', 'flow']]],
  ['A quick, box-level list of what came in and where it sits, so nothing is lost before full processing.', 'ISAD(G) 3.1.5 Extent and medium; Getty AAT for formats; IPI A-D Strips for acetate film', '', [['Inventory path', 'invh'], ['Box inventory form', 'boxform'], ['Folder and item lists', 'folders']]],
  ['Organize each collection into series and files, respecting who created it and any original order.', 'Respect des fonds and original order; ISAD(G) 3.1.4, 3.3.4; NYU ACM manual', '', [['Arrangement project', 'arr'], ['How-To: Arrangement', 'howto', 'g10']]],
  ['Keep the material safe before it is handled further: record condition, treat or rehouse it, and test acetate film for vinegar syndrome.', 'IPI A-D Strips; NEDCC Preservation Leaflets; PREMIS (preservation events)', 'Preservation comes first, so the material is safe to handle and scan. Tapes and audio at risk go to Digitization as soon as they are stable.', [['Preservation', 'pres'], ['How-To: Rehousing', 'howto', 'g4'], ['How-To: Mold', 'howto', 'g8']]],
  ['Create digital copies to a known quality, with fixity checks. At-risk tapes and audio go first.', 'FADGI Still Image Guidelines; IASA TC-04 (audio); PREMIS (fixity); IPTC Photo Metadata', 'Firm rule for negatives: one reference scan of the contact sheet unlocks its description in stage 6. Full-size scans of single negatives follow later, at-risk film first. For prints, scanning first is recommended.', [['Digitization', 'digit'], ['Photo indexing', 'index'], ['How-To: Scanning', 'howto', 'g6'], ['How-To: Audio cassettes', 'howto', 'g7']]],
  ['Write the finding aid and the photo index. This is the catalog researchers search.', 'ISAD(G) 2nd ed.; ISAAR(CPF); Dublin Core; LC Thesaurus for Graphic Materials', 'When an archivist approves a description, the record joins the collection pages at their next update.', [['Description', 'desc'], ['Photo indexing', 'index']]],
  ['Decide who may see each record and which researchers are approved.', 'ISAD(G) 3.4.1; RightsStatements.org; Data Privacy Act of 2012 (RA 10173)', 'Not a review step. Records reach the collection pages when their description is approved.', [['Access', 'access'], ['Browse', 'cb', 'browse']]],
  ['Log every research request, so you know who used what and can report on use.', 'SAA-ACRL/RBMS Standardized Statistical Measures and Metrics for Public Services (2018)', '', [['Reference requests', 'refs']]],
];
const SUB = { 'Not started': 'grey', 'In progress': 'blue', Partial: 'amber', Completed: 'green', 'For reprocessing': 'red' };

// The top of the Overview (stages) and, when no early stage is open, the collections below it.
export function overviewTop(app, nav) {
  const { recs, st } = app.data(), jobs = (recs.job || []).filter(working), n = st.pstage || 0, of = (k) => jobs.filter((j) => j.stage === STAGE_NAMES[k - 1]);
  const [purpose, stds, hint, tools] = STAGE_INFO[n - 1] || [], names = recs.volunteer || [];
  return h('div', { class: 'stack' }, head({ title: 'Processing overview', lead: 'The whole process in one place: the eight stages on top, then every collection, its sub-collections and its boxes. Pick a stage to see its tools and work.' }),
    h('div', { class: 'scroll' }, h('div', { class: 'stages' }, STAGES.map((s, i) => h('button', { type: 'button', class: n === i + 1 ? 'on' : '', 'aria-pressed': n === i + 1 ? 'true' : 'false', onClick: nav('proc', { pstage: n === i + 1 ? 0 : i + 1 }) }, h('span', { class: 'note' }, `Stage ${i + 1}`), h('strong', null, s), h('span', { class: of(i + 1).length ? 'now' : 'note' }, of(i + 1).length ? plural(of(i + 1).length, 'open job') : 'no open jobs'))))),
    n > 0 && h('section', { class: 'panel edge' }, h('strong', null, `Stage ${n} · ${STAGES[n - 1]}`), h('span', null, purpose), bar(tools.map(([label, screen, x]) => button(label, nav(screen, screen === 'cb' ? { page: x } : { x: x || '' })))), hint && h('p', { class: 'hint-box' }, hint), note(`Standards: ${stds}`),
      h('strong', null, `Job orders at this stage (${of(n).length})`), of(n).length ? h('ul', { class: 'history' }, of(n).slice(0, 6).map((j) => h('li', null, link(`${j.id} · ${j.title}`, nav('tasks', { x: j.id })), ` · ${j.status} · ${names.find((v) => v.id === j.holder)?.name || 'not claimed'}`))) : note('None open right now.'),
      h('div', null, h('button', { type: 'button', class: 'dash', onClick: () => app.newJob({ stage: STAGE_NAMES[n - 1] }) }, '+ Job order for this stage'))));
}
export function overviewCollections(app, nav) {
  const { recs, boxes, list, cat, st } = app.data();
  if (!boxes || !recs.plan || !recs.treat || !recs.digi || !recs.folder) return need(app);
  const kind = (b) => (b.staff_flag === 'For reprocessing' ? 'For reprocessing' : boxStage(b, list) >= 7 ? 'Completed' : boxStage(b, list) > 2 || inBox(recs, b.container_id).length ? 'In progress' : 'Not started');
  const status = (bs) => { const ks = bs.map(kind); return ks.includes('For reprocessing') ? 'For reprocessing' : ks.every((k) => k === 'Completed') ? 'Completed' : ks.every((k) => k === 'Not started') ? 'Not started' : ks.includes('Completed') ? 'Partial' : 'In progress'; };
  const subs = COLLECTIONS.flatMap(([code]) => { const g = {}; boxes.filter((b) => b.collection_code === code).forEach((b) => (g[b.sub_collection || 'No sub-collection yet'] ||= []).push(b)); return Object.entries(g).map(([name, bs]) => ({ code, name, bs, status: status(bs) })); });
  const f = st.pfilter || '', uniq = (xs) => [...new Set(xs.filter(Boolean))].join(', '), open = st.popen || {};
  return h('div', { class: 'stack' }, tiles([['', 'All sub-collections'], ...Object.keys(SUB).map((k) => [k, k])].map(([k, label]) => ({ n: subs.filter((s) => !k || s.status === k).length, label, on: f === k, go: () => app.setState({ pfilter: k }) }))),
    COLLECTIONS.map(([code, name], i) => {
      const all = subs.filter((s) => s.code === code), rows = all.filter((s) => !f || s.status === f), mine = boxes.filter((b) => b.collection_code === code), on = open[code] ?? (f ? rows.length > 0 : i === COLLECTIONS.findIndex((c) => boxes.some((b) => b.collection_code === c[0]))), plan = recs.plan.find((p) => p.id === code);
      const pct = mine.length ? Math.round(100 * mine.reduce((n, b) => n + boxStage(b, list) - 1, 0) / (mine.length * 7)) : 0;
      return h('section', { class: 'fold', key: code }, h('button', { type: 'button', class: 'fold-head', 'aria-expanded': on ? 'true' : 'false', onClick: () => app.setState({ popen: { ...open, [code]: !on } }) }, h('span', { 'aria-hidden': 'true' }, on ? '▼' : '▶'), h('strong', { class: 'serif' }, name), h('span', { class: 'note' }, `${plural(all.length, 'sub-collection')} · ${plural(mine.length, 'box')}`), progress(pct)),
        on && h('div', { class: 'fold-body' }, rows.length ? table(['Sub-collection', 'Formats', 'Listed', 'Order as found', 'Safe to handle', 'Digitized', 'Processing level', 'Status'], rows.map((s) => [h('span', null, s.name, h('br'), h('span', { class: 'note' }, plural(s.bs.length, 'box'))), uniq(s.bs.map((b) => b.main_format)), plural(s.bs.reduce((n, b) => n + inBox(recs, b.container_id).length, 0), 'entry').replace('entrys', 'entries'), uniq(s.bs.map((b) => b.arrangement_found)) || 'Not recorded', `${s.bs.filter((b) => careState(b, recs.treat) === 'safe').length} of ${s.bs.length}`, `${s.bs.filter((b) => { const d = recs.digi.filter((x) => x.parent === b.container_id && x.status !== 'Removed'); return d.length && d.every((x) => digiState(x) === 'done'); }).length} of ${s.bs.length}`, plan?.status === 'Approved' ? `Level ${plan.level}` : 'Not set', pill(s.status, SUB[s.status])]), 980) : note(all.length ? 'No sub-collections match this filter.' : 'No boxes yet.'),
          rows.length > 0 && h('div', { class: 'stack tight' }, h('strong', null, 'Boxes'), h('div', { class: 'boxes' }, rows.flatMap((s) => s.bs).map((b) => h('button', { type: 'button', class: 'k-' + SUB[kind(b)], onClick: nav('folders', { x: b.container_id }) }, h('strong', null, b.container_id), h('span', { class: 'note' }, `${b.main_format} · ${STAGES[boxStage(b, list) - 1]}`))))),
          bar(jobLink(app, { label: name, coll: code, stage: '2. Inventory' }), link('Arrangement project', nav('arr', { x: code })), link(cat?.some((r) => r.objectid === code.toLowerCase()) ? 'Open the finding aid' : 'Describe this collection', cat?.some((r) => r.objectid === code.toLowerCase()) ? nav('form', { rid: code.toLowerCase() }) : nav('form', { under: code.toLowerCase() })))));
    }),
    h('p', { class: 'note' }, 'Status is worked out from the boxes. Not started: only the box form exists. Partial: some boxes have reached Access. To mark a box for reprocessing, use the staff flag on its form. Processing levels follow the NYU manual and are set in the approved plan.'));
}
