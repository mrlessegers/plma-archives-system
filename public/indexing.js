// Photo indexing: pick an inventoried photo, add its scan, then describe it. The scan comes first, always.
import { h, Component } from './preact.js';
import { COLLECTIONS, collectionName } from './fields.js';
import { waiting } from './heading-lists.js';
import { folderName } from './lists.js';
import { button, bar, chips, head, link, need, note, panel, pickOne, pill, table } from './parts.js';
import { ask, mayGoPublic, plural, shrink, toast } from './ui.js';

// Photographs of a folder that still wait here as a count. The ones with their own entry are on the list by themselves.
const left = (f, cat, prints) => Math.max(0, Number(f.photo_count || 0) - cat.filter((r) => r.source_id === f.id).length - prints.filter((r) => r.folder_id === f.id && r.status !== 'Removed').length);
const month = { JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06', JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12' };
function folderDate(f) {
  if (!/^\d{3}[\dX]$/.test(f.year || '')) return '';
  const m = month[(f.month || '').toUpperCase()], d = /^\d{1,2}$/.test(f.day || '') ? f.day.padStart(2, '0') : '';
  return /X/.test(f.year) || !m ? f.year : [f.year, m, d].filter(Boolean).join('-');
}

export class PhotoIndex extends Component {
  state = { kind: 'sheet', id: '', under: '', scan: null, coll: '' };
  // Another page can open this one with an entry already picked, such as print-KMU-BOX-001-0003.
  componentDidMount() { this.take(); }
  componentDidUpdate() { this.take(); }
  take() {
    const x = this.props.app.state.x || '', [, kind, id] = x.match(/^(sheet|print)-(.+)$/) || [];
    if (x === this.took) return;
    this.took = x;
    if (id) this.setState({ kind, id, coll: '', under: '', scan: null });
  }
  choose = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { const blob = await shrink(file); this.setState({ scan: { name: file.name, blob, url: URL.createObjectURL(blob) } }); } catch { toast(`${file.name} could not be read. Use a JPEG or PNG copy of the scan. TIFF masters stay on the archive drive.`); }
  };
  // A volunteer corrects their own drafts here. Staff do that on the description's own page.
  async why(r) {
    if (r.status !== 'Sent back') return;
    const { log } = await this.props.app.props.store.getCatalog(r.objectid).catch(() => ({ log: [] }));
    this.setState({ told: log.filter((l) => l.action === 'Sent back').at(-1)?.notes || '' });
  }
  fix(r, app) {
    const { store } = app.props, isSheet = r.record_type === 'Contact sheet', { cat } = app.data(), shut = () => this.setState({ fix: '' });
    const negs = cat.filter((x) => x.record_type === 'Contact sheet' && x.collection_code === r.collection_code && x.objectid !== r.objectid).map((x) => [x.objectid, `${x.record_code} · ${x.title}`]);
    const leave = () => { if (!app.form?.dirty) return shut(); ask({ title: 'Leave this one without saving?', ok: 'Leave it' }).then((ok) => { if (ok) { app.form.dirty = false; shut(); } }); };
    return h('div', { class: 'stack narrow' }, head({ back: ['Photo indexing', leave], over: r.identifier, title: r.title }), this.state.told && h('p', { class: 'alert' }, `Sent back: ${this.state.told}`),
      app.makeForm(`fix-${r.objectid}-${r.version}`, { kind: isSheet ? 'index_sheet' : 'index', rec: r, values: r, parent: r.objectid, choices: { sheet_id: negs }, photoTitle: 'Scan', photoNote: 'The scan and any other photo of this record.', noDraft: true, label: 'Save changes', cancel: leave,
        save: (v, version) => store.updateCatalog(r.objectid, v, version), saved: () => { toast('Saved. Submit it for review when it is ready.'); app.load(); } }),
      bar(button('Submit for review', () => { if (app.form?.dirty) return toast('Save your changes first.'); app.change(async () => { await store.actCatalog(r.objectid, 'submit', '', r.version); shut(); }, `${r.title} is waiting for review.`); }, true)));
  }
  render({ app, nav }, s) {
    const { recs, cat, st } = app.data(), { store } = app.props;
    if (!recs.sheet || !recs.folder || !recs.print || !cat) return need(app);
    const sheets = recs.sheet.filter((r) => r.status !== 'Removed' && !r.objectid), folders = recs.folder.filter((r) => r.status !== 'Removed' && left(r, cat, recs.print) > 0), prints = recs.print.filter((r) => r.status !== 'Removed' && !r.objectid);
    const isSheet = s.kind === 'sheet', all = isSheet ? sheets : [...prints, ...folders], options = all.filter((r) => !s.coll || r.collection_code === s.coll), cur = options.find((r) => r.id === s.id), single = !!cur && prints.includes(cur), when = cur && (isSheet || single ? cur.date : folderDate(cur));
    const queue = cat.filter((r) => r.source_id && (!st.vol || r.own) && r.status === 'Submitted for review'), drafts = cat.filter((r) => r.source_id && (!st.vol || (r.own && !r.locked)) && ['Draft', 'Sent back'].includes(r.status));
    const places = cur ? cat.filter((r) => r.collection_code === cur.collection_code && r.level !== 'Item' && r.record_type !== 'Contact sheet') : [], under = places.some((r) => r.objectid === s.under) ? s.under : '';
    if (st.vol && s.fix) { const r = cat.find((x) => x.objectid === s.fix && x.own && !x.locked); if (r) return this.fix(r, app); }
    const act = (r, key) => async () => { let n = ''; if (key === 'sendback') { const got = await ask({ title: `Send back ${r.identifier}`, label: 'What should be fixed?', ok: 'Send back', required: true }); if (!got) return; n = got.note; } if (key === 'approve' && !(await mayGoPublic(r))) return; app.change(() => store.actCatalog(r.objectid, key, n, r.version), key === 'approve' ? 'Approved.' : 'Sent back.'); };
    const free = (x) => { this.setState({ id: '', scan: null, ...x }); };
    const reset = (x, done) => { if (!app.form?.dirty && !s.scan) return free(x); ask({ title: 'Leave this one without saving?', ok: 'Leave it' }).then((ok) => { if (ok) { if (app.form) app.form.dirty = false; free(x); done?.(); } else this.forceUpdate(); }); };
    // The next free number for this kind in the collection, such as 0119 or 00043.
    const next = () => { const type = isSheet ? 'Contact sheet' : 'Photographic print', used = cat.filter((r) => r.collection_code === cur.collection_code && r.record_type === type).map((r) => Number(r.record_code.match(/^\D{0,2}(\d+)$/)?.[1] || 0)); return String(Math.max(0, ...used) + 1).padStart(isSheet ? 4 : 5, '0'); };
    const parent = cat.find((r) => r.objectid === under), known = cur && (isSheet ? [['Label on the sleeve', cur.label_text], ['Strips', cur.strips], ['Old ID', cur.legacy_id], ['Box', cur.parent]] : single ? [['What it shows', cur.description], ['Caption', cur.label_text], ['Event', cur.event_detail], ['Date', cur.date || 'Undated'], ['Folder', cur.folder_id || 'Loose in the box'], ['Box', cur.parent]] : [['Theme', [cur.theme || waiting(cur, 'theme')[0], cur.sub_theme].filter(Boolean).join(' · ')], ['Event', cur.event_detail], ['Date', folderDate(cur) || 'Undated'], ['Photos not indexed yet', left(cur, cat, recs.print)], ['Label on the enclosure', cur.enclosure_label], ['Box', cur.parent]]).filter(([, v]) => v);
    const negs = cat.filter((r) => r.record_type === 'Contact sheet' && r.collection_code === cur?.collection_code).map((r) => [r.objectid, `${r.record_code} · ${r.title}`]);
    const steps = ['1. From the inventory', '2. Add the scan', '3. Describe', '4. Review', '5. On the public pages, if marked Public'], at = !cur ? 0 : !s.scan ? 1 : 2;
    return h('div', { class: 'stack wide' }, head({ over: 'Processing · Stages 5 and 6 · Photographs', title: 'Photo indexing', lead: 'For photographs that are already in the inventory lists. Add the scan first: that opens the form. Approved records marked Public join the public pages at their next update.' }),
      panel(`Waiting for review (${queue.length})`, st.vol ? note('Staff review these. One that needs a change comes back to your drafts.') : queue.length ? h('ul', { class: 'tree' }, queue.map((r) => h('li', { key: r.objectid }, h('span', { class: 'grow' }, link(r.title, nav('form', { rid: r.objectid })), h('span', { class: 'ref' }, `${r.identifier} · sent by ${r.updated_by}`)), button('Approve', act(r, 'approve'), true), button('Send back', act(r, 'sendback'))))) : note('Nothing is waiting.')),
      drafts.length > 0 && panel(`Drafts to finish (${drafts.length})`, h('ul', { class: 'tree' }, drafts.map((r) => h('li', { key: r.objectid }, h('span', { class: 'grow' }, link(r.title, st.vol ? () => { this.setState({ fix: r.objectid, told: '' }); this.why(r); } : nav('form', { rid: r.objectid })), h('span', { class: 'ref' }, r.identifier)), pill(r.status, r.status === 'Draft' ? 'grey' : 'red'))))),
      h('ol', { class: 'steps' }, steps.map((x, i) => h('li', { class: i <= at ? 'on' : '' }, x))),
      chips([{ label: `Negatives, by contact sheet (${sheets.length})`, on: isSheet, go: () => reset({ kind: 'sheet' }) }, { label: `Prints, one at a time (${prints.length + folders.reduce((n, f) => n + left(f, cat, recs.print), 0)})`, on: !isSheet, go: () => reset({ kind: 'print' }) }]),
      panel('1. Pick an inventoried item', !all.length ? h('p', null, isSheet ? 'No contact sheets are waiting. List the sleeves of a negatives box first. ' : 'No prints are waiting. List photographs one by one, or list the folders of a photo box with the number of photographs in each. ', link('Open the box lists', nav('folders'))) : [
        h('div', { class: 'save-bar end' }, pickOne('Collection', s.coll, [['', 'All collections'], ...COLLECTIONS], (coll) => reset({ coll })), pickOne(isSheet ? 'Contact sheet' : 'Photograph, or the folder it is in', s.id, [['', 'Choose'], ...options.map((r) => [r.id, `${r.id} · ${(r.label_text || r.description || folderName(r)).slice(0, 60)}`])], (id) => reset({ id }), { class: 'fld grow' })),
        cur && h('div', { class: 'kv' }, known.map(([k, v]) => h('div', null, h('span', { class: 'note' }, k), h('strong', null, v)))),
        cur && (places.length ? pickOne('Goes under', under, [['', 'Choose the collection or a series'], ...places.map((r) => [r.objectid, `${r.identifier.slice(8)} · ${r.title}`])], (v) => this.setState({ under: v })) : h('p', { class: 'hint-box' }, `The ${collectionName(cur.collection_code)} is not described yet, so there is nowhere to put this. `, link('Describe the collection first', nav('form', { under: cur.collection_code.toLowerCase() }))))]),
      cur && under && panel('2. Add the scan (required)', s.scan ? h('div', { class: 'save-bar' }, h('img', { class: 'scan', src: s.scan.url, alt: 'The scan you added' }), h('div', { class: 'stack tight' }, h('strong', null, s.scan.name), pill('Ready', 'green'), link('Remove and choose another', () => this.setState({ scan: null })))) : h('div', { class: 'drop' }, h('strong', null, isSheet ? 'One reference scan of the whole contact sheet' : 'The scan of this print'), note('A JPEG or PNG. A smaller copy is saved here; keep the full-size master on the archive drive.'), h('label', { class: 'btn main' }, 'Choose the scan', h('input', { type: 'file', accept: 'image/*', class: 'hide', onChange: this.choose })))),
      cur && under && (s.scan ? h('div', { class: 'stack' }, h('h3', { class: 'serif' }, '3. Describe it'), note('What the inventory already says is filled in. Add what is new.'),
        app.makeForm(`index-${cur.id}-${under}-${st.round || 0}`, { kind: isSheet ? 'index_sheet' : 'index', rec: null, parent: null, choices: { sheet_id: negs }, files: [s.scan], photoTitle: 'Scan', photoNote: 'The scan from step 2 is saved with this record. Add the back of the print too if there is writing on it.', noDraft: true,
          values: { record_code: next(), title: '', date: when, creator: cur.photographer || '', theme: cur.theme || '', sub_theme: cur.sub_theme || '', lcsh: cur.lcsh || '', people: cur.people || '', organizations: cur.organizations || '', wanted: cur.wanted || '', extent: isSheet ? `1 contact sheet, ${plural(Number(cur.strips), 'strip')}` : cur.photo_format === 'Slide or transparency' ? '1 slide or transparency' : '1 photographic print', access_level: parent.access_level === 'Public' ? 'Staff only' : parent.access_level, language: parent.language, rightsstatement: parent.rightsstatement, description: single ? cur.description : '' },
          label: 'Save a draft', again: true, againLabel: 'Save and submit for review', cancel: () => reset({}),
          save: (v) => store.indexPhoto(cur.id, under, v),
          saved: async (id, v, submit) => {
            if (submit) { try { const { rec } = await store.getCatalog(id); await store.actCatalog(id, 'submit', '', rec.version); toast(`${v.title} is waiting for review.`); } catch (e) { toast(`Saved as a draft. ${e.message}`); } } else toast('Saved as a draft.');
            this.setState({ scan: null, id: isSheet || single ? '' : cur.id }); app.setState({ round: (st.round || 0) + 1 }); scrollTo(0, 0); app.load();
          } })) : h('p', { class: 'locked' }, h('strong', null, '3. Describe it. '), 'Locked until the scan is added.')),
      folders.length > 0 && !isSheet && panel('Folders with prints to index', table(['Folder', 'What', 'Photos', 'Left'], folders.slice(0, 50).map((f) => [f.id, folderName(f), f.photo_count, left(f, cat, recs.print)]), 480)),
      !st.vol && bar(button('+ Job order for indexing', () => app.newJob({ title: 'Index photographs', stage: '6. Description', guides: 'g5; g9', instructions: '1. Open Photo indexing and pick an item that already has a scan.\n2. Add the scan, then describe what you see.\n3. Submit each one for review.\n4. Never guess who someone is.' }))));
  }
}
