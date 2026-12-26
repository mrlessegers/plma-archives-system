// Stage 2 below the box, and the forms of stages 4 and 5: everything that hangs on one box.
import { h } from './preact.js';
import { collectionName, holdsFor, holdsOf, unanswered } from './fields.js';
import { canInventory } from './core.js';
import { waiting, writeWanted } from './heading-lists.js';
import { ITEM_KINDS } from './records.js';
import { bar, button, chips, csvLink, head, jobLink, link, need, note, panel, pickOne, pill, table } from './parts.js';
import { ask, plural, toast, today } from './ui.js';
import { SumTool } from './care.js';

export const FORM_TITLES = { folder: ['Folder list', 'folder', '+ Folder'], sheet: ['Contact sheet', 'contact sheet', '+ Contact sheet'], av: ['AV inventory form', 'tape or disc', '+ Tape or disc'], object: ['Object inventory form', 'item', '+ Object, book or document'], print: ['Photograph', 'photograph', '+ Photograph'], treat: ['Preservation form', 'preservation entry', ''], digi: ['Digitization form', 'digitization entry', ''] };
export const kindFor = (format) => (/Audio|Video/.test(format) ? 'av' : /Negatives/.test(format) ? 'sheet' : /Books|Objects|Digital/.test(format) ? 'object' : 'folder');
// The usual kind of single item in a box of this format.
export const itemFor = (format) => { const k = kindFor(format); return k === 'av' || k === 'object' ? k : format === 'Documents' ? 'object' : 'print'; };
// Listing single items can lead on to stages 5 and 6. Neither has to follow.
export const nextSteps = (nav) => h('section', { class: 'panel dashed' }, h('h3', null, 'Next steps (optional)'), note('When the items you need are listed, you can go on to these, now or later. Photographs are indexed from their scan, so add the scan there first.'),
  bar(button('Digitization', nav('digit')), button('Photo indexing', nav('index')), button('Describe records', nav('desc'))));
// What can follow for one entry that was just saved.
const indexIt = (nav, r) => nav('index', { x: `${r.kind}-${r.id}` });
function savedNext(app, nav, id, r) {
  const shut = () => app.setState({ justSaved: null });
  return h('section', { class: 'hint-box stack tight' }, h('p', null, h('strong', null, `${r.id} is saved.`), ' You can go on with it now, or do this later.'), bar(
    button(FORM_TITLES[r.kind][2], nav('entry', { x: `${r.kind}-${id}` })), button('Digitize it', nav('entry', { x: `digi-${id}`, covers: r.id })),
    ['print', 'sheet'].includes(r.kind) ? button('Index it', indexIt(nav, r)) : button('Describe it', nav('desc')), link('Not now', shut)));
}
export const folderName = (r) => r.folder_title || r.event_detail || r.theme || waiting(r, 'theme')[0] || '';
export const nameOf = (kind, r) => (kind === 'folder' ? [folderName(r), r.enclosure_label].filter(Boolean).join(' · ') : r.alt_title || r.label_text || r.description || 'No label');
const heads = (r, f) => [r[f], ...waiting(r, f).map((w) => w + ' (waiting for an admin)')].filter(Boolean).join('; ');
const live = (rows) => rows.filter((r) => r.status !== 'Removed');
export const inBox = (recs, box) => ITEM_KINDS.flatMap((k) => (recs[k] || []).filter((r) => r.parent === box && r.status !== 'Removed').map((r) => ({ ...r, kind: k })));

export function boxLists(app, nav) {
  const { st, recs, boxes, list } = app.data(), id = st.x;
  if (!recs.folder || !boxes) return need(app);
  const count = (b) => inBox(recs, b.container_id).length;
  const box = boxes.find((b) => b.container_id === id);
  if (!box) {
    const f = st.lf || 'all', wants = (b) => b.listing_method !== 'Count only', groups = { all: () => true, todo: (b) => wants(b) && !count(b), done: (b) => count(b) > 0 };
    const chip = (k, label) => ({ label: `${label} (${boxes.filter(groups[k]).length})`, on: f === k, go: () => app.setState({ lf: k }) });
    return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 2 Inventory', title: 'Box lists', lead: 'Pick a box to list what is in it. Photographs are listed by folder, negatives by contact sheet, and tapes, objects and books item by item.' }),
      id && note('There is no box with that ID. Pick one here.'), chips([chip('all', 'All boxes'), chip('todo', 'Waiting for a list'), chip('done', 'Started')]),
      boxes.length ? table(['Box', 'Collection', 'Main format', 'List by', 'Entries', ''], boxes.filter(groups[f]).map((b) => [b.container_id, collectionName(b.collection_code), b.main_format, b.listing_method, count(b), link('Open the list', nav('folders', { x: b.container_id }))]))
        : note('No boxes yet. Log an intake, clear it, then fill in a form for each box.'),
      bar(csvLink(app.props.store, 'folder', 'Folders (CSV)'), csvLink(app.props.store, 'sheet', 'Contact sheets (CSV)'), csvLink(app.props.store, 'av', 'Tapes and discs (CSV)'), csvLink(app.props.store, 'object', 'Objects (CSV)'), csvLink(app.props.store, 'print', 'Photographs (CSV)')));
  }
  const acc = list.find((a) => a.accession_no === box.accession_no), open = acc && canInventory(acc), first = kindFor(box.main_format), coll = collectionName(box.collection_code);
  const of = (k) => live(recs[k]).filter((r) => r.parent === id), edit = (k, r) => link(r.id.slice(id.length + 1), nav('entry', { x: `${k}-${r.id}` })), job = (r) => jobLink(app, { label: r.id, coll: box.collection_code, stage: '2. Inventory' });
  const total = inBox(recs, id).length, sum = (f) => of('folder').reduce((n, r) => n + Number(r[f] || 0), 0), photos = sum('photo_count'), papers = sum('doc_count'), gone = ITEM_KINDS.flatMap((k) => recs[k].filter((r) => r.parent === id && r.status === 'Removed').map((r) => ({ ...r, kind: k })));
  const section = (k, title, heads, row, min, rows = of(k)) => rows.length > 0 && h('div', { class: 'stack tight' }, h('h3', { class: 'serif' }, title), table([...heads, ''], rows.map((r) => [edit(k, r), ...row(r), job(r)]), min));
  const undecided = of('folder').filter((r) => unanswered('folder', r).length);
  const isPhotos = (r) => holdsOf(r) === 'Photographs', both = of('folder').some((r) => !isPhotos(r) && r.photo_count);
  const order = (dig) => ({ title: `${dig ? 'Digitize' : first === 'folder' || first === 'sheet' ? 'Index the photos in' : 'Describe'} ${id}`, collection_code: box.collection_code, stage: dig ? '5. Digitization' : '6. Description', scope: id, guides: dig ? 'g6; g1' : 'g5; g9',
    instructions: dig ? `1. Take ${id} from its shelf (${box.shelf_location}) and keep everything in order.\n2. Scan as the guide says, and name each file with its ID.\n3. Record the files and checksums on the Digitization page.\n4. Return the box to its shelf.` : `1. Open Photo indexing and pick what already has a scan from ${id}.\n2. Fill in what is new. The inventory details are already there.\n3. Submit each one for review.\n4. Do not start on anything without a scan; note it in your report.` });
  const send = (dig) => app.newJob(order(dig));
  return h('div', { class: 'stack' }, link('‹ All boxes', nav('folders')),
    h('section', { class: 'panel edge' }, note(`${coll} · ${box.sub_collection || 'No sub-collection yet'} · Accession ${box.accession_no}`), h('h2', { class: 'serif' }, `Box inventory list · ${id}`),
      h('div', { class: 'kv' }, [['Main format', box.main_format], ['Listing method', box.listing_method], ['Where', `${box.site}, ${box.shelf_location}`], ['Condition', box.condition], ['Entries', total], photos > 0 && ['Photographs', photos], papers > 0 && ['Documents', papers]].filter(Boolean).map(([k, v]) => h('div', null, h('span', { class: 'note' }, k), h('strong', null, v)))),
      bar(link('Open the box form', nav('boxform', { aid: box.accession_no, bid: id })), link('Open the manifest', nav('manifest', { aid: box.accession_no, mStage: 2, mTab: 'box', mMsg: '' })))),
    h('div', { class: 'save-bar end' }, pickOne('Go to another box', id, boxes.map((b) => [b.container_id, `${b.container_id} · ${b.main_format}`]), (x) => app.setState({ screen: 'folders', x })),
      (photos > 0 || of('sheet').length > 0 || of('print').length > 0) && button('Next: photo indexing', nav('index')), jobLink(app, { label: id, coll: box.collection_code, stage: '2. Inventory' })),
    st.justSaved?.box === id && savedNext(app, nav, id, st.justSaved),
    !open ? h('p', { class: 'alert' }, `Accession ${box.accession_no} is ${acc?.status.toLowerCase() || 'not found'}, so nothing can be added to its lists for now.`)
      : panel('Add to this list', note('A box can hold folders and single items together. Use the buttons you need.'),
        [['By folder or sheet', ['folder', 'sheet']], ['Item by item', ['print', 'av', 'object']]].map(([label, kinds]) => h('div', { class: 'stack tight' }, h('strong', null, label), bar(kinds.map((k) => button(FORM_TITLES[k][2], nav('entry', { x: `${k}-${id}` }), k === first)))))),
    !total && note('Nothing is listed yet. ' + (open ? 'Add the first entry with a button above.' : '')),
    undecided.length > 0 && note(`${plural(undecided.length, 'folder')} ${undecided.length === 1 ? 'needs' : 'need'} a time value or a retention period. Open each one to fill them in.`),
    section('folder', 'Folders of documents', ['Folder', 'Title', 'Type', 'Number', ...(both ? ['Photos'] : []), 'Time value', 'Retention period', ...(st.vol ? [] : ['Condition or restrictions']), 'Status', 'Sorted', 'Encoded', 'General theme', 'People / orgs', 'Year'],
      (r) => [r.folder_title, r.doc_type, r.doc_count, ...(both ? [r.photo_count] : []), r.time_value || pill('Needs an answer', 'amber'), r.retention_period || pill('Needs an answer', 'amber'), ...(st.vol ? [] : [r.restrictions]), r.monitoring, [r.sorted_by, r.sort_date].filter(Boolean).join(' '), [r.encoded_by, r.encode_date].filter(Boolean).join(' '), heads(r, 'theme'), heads(r, 'people'), r.year], 1400, of('folder').filter((r) => !isPhotos(r))),
    section('folder', 'Folders of photographs', ['Folder', 'Rec. group', 'General theme', 'Sub-theme', 'LC headings', 'Event detail', 'People / orgs', 'Photos', 'Year', 'Month', 'Day', 'Label on enclosure', 'Sorted'], (r) => [r.record_group, heads(r, 'theme'), heads(r, 'sub_theme'), heads(r, 'lcsh'), r.event_detail, heads(r, 'people'), r.photo_count, r.year, r.month, r.day, r.enclosure_label, [r.sorted_by, r.sort_date].filter(Boolean).join(' ')], 1400, of('folder').filter(isPhotos)),
    section('sheet', 'Contact sheets', ['Sheet', 'Sleeve label (as written)', 'Strips', 'Old ID', 'Next step', 'Described'], (r) => [r.label_text, r.strips, r.legacy_id, r.next_step, r.objectid ? link('Open', nav('form', { rid: r.objectid })) : 'Not yet']),
    section('print', 'Photographs', ['Photograph', 'What it shows', 'Folder', 'Event', 'Date', 'People / orgs', 'Condition', 'Next'], (r) => [r.description, r.folder_id.slice(id.length + 1) || 'Loose', r.event_detail, r.date || 'Undated', heads(r, 'people'), r.condition,
      r.objectid ? link('Open its description', nav('form', { rid: r.objectid })) : bar(link('Digitize', nav('entry', { x: `digi-${id}`, covers: r.id })), link('Index', indexIt(nav, { ...r, kind: 'print' })))], 1000),
    section('av', 'Tapes and discs', ['Item', 'Format', 'Label on item', 'Content type', 'Date', 'Condition'], (r) => [r.media_format, r.label_text || r.alt_title || 'No label', r.content_type, r.date || 'Undated', r.condition.split(':')[0]]),
    section('object', 'Objects, books and documents', ['Item', 'Type', 'Name or description', 'Date', 'Condition', 'Storage'], (r) => [r.object_type, r.label_text || r.description, r.date, r.condition, r.storage]),
    !st.vol && h('section', { class: 'panel dashed' }, h('h3', null, 'Send this box to volunteers'), note('Starts a job order with the box, instructions and guides already filled in. You check it before it is posted.'), bar(button('+ Digitization job order', () => send(true)), button('+ Description job order', () => send(false)), button('+ Both, one after the other', () => app.newJob({ ...order(true), next: order(false) })))),
    gone.length > 0 && h('details', { class: 'panel' }, h('summary', null, `Removed from this list (${gone.length})`), h('ul', { class: 'tree' }, gone.map((r) => h('li', null, h('span', { class: 'grow' }, `${r.id} · ${nameOf(r.kind, r)} · ${r.removed_why}`), open && !st.vol && link('Put it back', () => app.change(() => app.props.store.actRecord(r.kind, r.id, 'restore', {}, r.version), 'Back on the list.')))))));
}

// One form page for folders, contact sheets, tapes, objects, preservation and digitization.
export function entryPage(app, nav) {
  const { st, recs, boxes, list, who } = app.data(), { store } = app.props, [, kind, id = ''] = st.x.match(/^([a-z]+)-(.+)$/) || [];
  if (!FORM_TITLES[kind]) return h('p', null, 'There is no such form. ', link('Open the box lists', nav('folders')));
  if (!recs[kind] || !boxes) return need(app);
  const care = kind === 'treat' || kind === 'digi', isNew = /^[A-Z]+-BOX-\d{3}$/.test(id), rec = isNew ? null : recs[kind].find((r) => r.id === id), box = boxes.find((b) => b.container_id === (isNew ? id : rec?.parent));
  const [title, thing] = FORM_TITLES[kind], back = care ? nav(kind === 'treat' ? 'pres' : 'digit') : nav('folders', { x: box?.container_id || '' });
  if (!box) return h('div', { class: 'stack' }, head({ back: ['Back', back], title }), h('p', null, 'There is no such entry.'));
  const acc = list.find((a) => a.accession_no === box.accession_no), shut = kind !== 'treat' && !(acc && canInventory(acc));
  const covers = [[box.container_id, `The whole box (${box.container_id})`], ...inBox(recs, box.container_id).map((r) => [r.id, `${r.id.slice(box.container_id.length + 1)} · ${nameOf(r.kind, r).slice(0, 70)}`])];
  const last = app.lastEntry?.box === box.container_id && app.lastEntry.kind === kind ? app.lastEntry.values : {}, [priority, target] = captureFor(box);
  const start = { treat: { covers: st.covers || box.container_id, condition: box.condition, done_by: who, date_done: today() }, digi: { covers: st.covers || box.container_id, priority, target }, folder: { holds: holdsFor(box.main_format), ...last }, print: last }[kind] || {};
  const form = !shut && rec?.status !== 'Removed' && app.makeForm(`${kind}-${id}-${st.covers || ''}-${rec?.version || 0}-${st.round || 0}`, { kind, rec, values: rec || start, parent: rec ? rec.id : null, choices: { covers, folder_id: live(recs.folder || []).filter((r) => r.parent === box.container_id).map((r) => [r.id, `${r.id.slice(box.container_id.length + 1)} · ${folderName(r).slice(0, 70)}`]) }, cancel: back, again: !care, againLabel: `Save and add the next ${thing}`, label: rec ? 'Save changes' : 'Save',
    after: kind === 'digi' ? (f) => h(SumTool, { form: f }) : null,
    save: (v, version) => (rec ? store.updateRecord(kind, rec.id, v, version) : store.createRecord(kind, box.container_id, v)),
    saved: (newId, v, again) => {
      app.lastEntry = { box: box.container_id, kind, values: kind === 'print' ? { folder_id: v.folder_id, photo_format: v.photo_format, theme: v.theme, sub_theme: v.sub_theme, event_detail: v.event_detail, date: v.date, photographer: v.photographer } : { ...(v.holds && { holds: v.holds }), record_group: v.record_group, theme: v.theme, wanted: writeWanted(waiting(v, 'theme').map((w) => ['theme', w])), sorted_by: v.sorted_by, sort_date: v.sort_date } };
      toast(/Mold|Pests|vinegar/i.test(v.problems || '') ? `${newId} is saved. Mold, pests or decay were marked: keep it apart and tell the focal person.` : `${newId} is saved.`);
      if (again) { app.setState({ round: (st.round || 0) + 1 }); scrollTo(0, 0); app.load(); return; }
      if (!rec && ITEM_KINDS.includes(kind) && kind !== 'folder') app.setState({ justSaved: { id: newId, kind, box: box.container_id } });
      back();
    } });
  return h('div', { class: 'stack narrow' }, head({ back: [care ? 'Back' : `Box list · ${box.container_id}`, back], over: `${collectionName(box.collection_code)} · ${box.container_id} · ${box.main_format}`, title: rec ? `${title} · ${rec.id}` : title, lead: !rec && !care ? 'The ID is made for you when you save. Your name and the time come from your sign-in.' : '' }),
    rec?.objectid && h('p', { class: 'panel' }, 'This is already described. ', link('Open its description', nav('form', { rid: rec.objectid }))),
    shut ? h('p', { class: 'alert' }, `Accession ${box.accession_no} is ${acc?.status.toLowerCase()}, so its lists are closed for now.`) : rec?.status === 'Removed' ? h('p', { class: 'alert' }, `This entry was removed: ${rec.removed_why}`) : form,
    !st.vol && rec && !rec.objectid && rec.status !== 'Removed' && !shut && h('div', null, link('Remove from the list', async () => {
      const got = await ask({ title: `Remove ${rec.id}?`, label: 'Why is it being removed? The entry is kept, and its number is not used again.', ok: 'Remove', required: true });
      if (got) { if (app.form) app.form.dirty = false; await app.change(() => store.actRecord(kind, rec.id, 'remove', { note: got.note }, rec.version), 'Removed from the list.'); back(); }
    })));
}
// The usual priority and capture target for each format (FADGI for images, IASA TC-04 for sound).
export function captureFor(box) {
  const f = box.main_format, prints = ['3. Prints and documents', 'Still image: FADGI 3-star, TIFF'];
  return { Audio: ['1. At-risk AV and audio', 'Audio: WAV (BWF) 96 kHz / 24-bit'], Video: ['1. At-risk AV and audio', 'Video: lossless (FFV1/MKV)'], Negatives: [/Vinegar/.test(box.hazards) ? '2. Deteriorating film' : '3. Prints and documents', 'Contact sheet reference scan'], 'Digital files': ['3. Prints and documents', 'Born-digital: copy with fixity check'] }[f] || prints;
}

// Stage 2 for staff: every accession, held ones too, with how far its inventory is. `m` comes from live.js.
export function accessionsPage(app, nav, m) {
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 2 Inventory', title: 'Accessions', lead: 'Each accession from Intake, and the inventory levels done so far. Open one to work through its bulk, box, folder and item inventory. One that is still held opens its record instead.' }),
    m.none ? note(m.noneText) : table(['Accession', 'Collection', 'Boxes', 'Status', 'Levels done', ''], m.rows.map((r) => [link(r.no, r.open), r.coll, r.boxLine, h('span', { class: 'pill', style: { background: r.bg, color: r.fg } }, r.status), r.levels, link(r.cta, r.open)]), 760));
}
// How deep to go: a guide on the Inventory stage page.
export function inventoryLevels(nav) {
  const steps = [['Bulk inventory', 'Count every box in the accession: how many, what formats, what condition, what comes first. It comes before any processing level is set.', [button('Open 1 Bulk inventory', nav('level', { x: 'bulk' }))]],
    ['Box', 'Every box gets one form: ID, location, date range, extent, a contents summary, condition, and how deep it will be listed.', [button('Open 2 Box inventory', nav('level', { x: 'box' }))]],
    ['Folder, envelope or sleeve', 'Photographs are listed folder by folder, and negatives contact sheet by contact sheet. Skip this level if the box is counted only or listed by item.', [button('Open 3 Folder inventory', nav('level', { x: 'folder' })), link('Skip to Arrangement', nav('arr'))]],
    ['Item', 'One entry per thing, only for material that needs it: tapes, discs, objects such as flags and banners, books, and at-risk items.', [button('Open 4 Item level', nav('level', { x: 'item' }))]]];
  return h('details', { class: 'panel' }, h('summary', null, 'How the four levels work, and how deep to go'), h('div', { class: 'stack narrow' }, note('Always do the level above first, and go lower only when the material needs it. Handle as little as you can: do not sort, re-folder or disturb the order.'),
    h('ol', { class: 'path' }, steps.map(([t, text, go], i) => h('li', { class: 'panel' }, h('span', { class: 'num' }, i + 1), h('div', { class: 'stack tight' }, h('strong', null, t), h('span', null, text), bar(go))))),
    h('p', { class: 'panel' }, h('span', null, h('strong', null, 'How deep to go. '), 'Ask what a researcher needs to find it, and what is at risk. Uniform runs such as newsletters stay at box level. Photographs go to folder level. Tapes and objects go to item level.'))));
}
