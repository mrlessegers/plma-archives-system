// Stage 3, step 5: photo groups and other material leave their old boxes, go to a series, and become final files.
// The rules only; public/sorting.js draws the pages. A group is one entry of the inventory: a folder, a single item that is
// in no folder, or a whole box where nothing is listed below it.


const parse = (v, or) => { try { return v ? JSON.parse(v) : or; } catch { return or; } };
const pad = (n, w) => String(n).padStart(w, '0');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// The series in order: S1, S2, and below them 1.1, 1.2. `code` is the short code in a description's reference code.
export function seriesTree(plan) {
  const nodes = parse(plan?.series, []), out = [];
  nodes.filter((n) => !n.parent).forEach((s, i) => {
    out.push({ ...s, ref: `S${i + 1}`, tag: `S${i + 1}`, code: `S${i + 1}`, depth: 0 });
    nodes.filter((n) => n.parent === s.id).forEach((c, k) => out.push({ ...c, ref: `${i + 1}.${k + 1}`, tag: `S${i + 1}.${k + 1}`, code: String(k + 1), depth: 1 }));
  });
  return out;
}
// Reads a pasted list, one series or sub-series on a line: "S1 Title", then "1.1 Title". Lines without a number are left out and named.
export function readSeries(text) {
  const nodes = [], skipped = [];
  let top = '';
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/[*_`]/g, '').replace(/^[\s•\-–—]+/, '').trim();
    if (!line) continue;
    const sub = line.match(/^S?(\d+)\.(\d+)[.:)]?\s+(.+)$/i), one = !sub && line.match(/^(?:series\s+|S)?(\d+)[.:)]?\s+(.+)$/i), id = 'p' + (nodes.length + 1) + Date.now().toString(36);
    if (sub && top) nodes.push({ id, parent: top, title: sub[3].trim() });
    else if (one) { nodes.push({ id, parent: '', title: one[2].trim() }); top = id; } else skipped.push(line);
  }
  return { nodes, skipped };
}
// PLMA's pattern: PH PLMA KMU-S2.4-030.
export const fileCode = (code, node, file) => `PH PLMA ${code}-${node?.tag || '?'}-${file.number}`;

const folderDate = (f) => {
  if (!/^\d{3}[\dX]$/i.test(f.year || '')) return '';
  const m = MONTHS.indexOf(String(f.month || '').slice(0, 3).toUpperCase()) + 1, d = /^\d{1,2}$/.test(f.day || '') ? pad(f.day, 2) : '', one = /^[a-z]{3,9}\.?$/i.test(f.month || '');
  return !m || !one || /X/i.test(f.year) ? f.year : [f.year, pad(m, 2), d].filter(Boolean).join('-');
};
// Everything there is to arrange in a collection, with what the arrangement list says about it.
export function groupsOf({ plan, boxes, folders, items, places }) {
  const at = new Map(places.map((p) => [p.id, p])), old = parse(plan?.assign, {}), nodes = new Set(seriesTree(plan).map((n) => n.id)), out = [], full = new Set();
  const put = (g) => { const p = at.get(g.id) || {}, to = p.goes_to ?? old[g.id] ?? ''; full.add(g.box); out.push({ ...g, dated: /^\d{4}(-|$)/.test(g.date), to: nodes.has(to) ? to : '', place: p, moved: !!p.moved_on }); };
  for (const f of folders) {
    const papers = f.holds === 'Documents';
    put({ id: f.id, kind: 'folder', box: f.parent, rg: f.record_group || '', entry: f.entry_no || '', what: f.folder_title || f.event_detail || f.theme || '', theme: f.theme || '', people: f.people || '', label: f.enclosure_label || '', date: folderDate(f),
      written: [f.year, f.month, f.day].filter(Boolean).join(' ') || 'Undated', count: Number((papers ? f.doc_count : f.photo_count) || 0), unit: papers ? 'document' : 'photographic print' });
  }
  for (const r of items) if (!r.folder_id) put({ id: r.id, kind: r.kind, box: r.parent, rg: '', entry: '', what: r.description || r.alt_title || r.label_text || '', theme: r.theme || '', people: r.people || '', label: r.label_text || '', date: r.date || '', written: r.date || 'Undated', count: 1, unit: { print: 'photographic print', sheet: 'negative sleeve', av: 'tape or disc' }[r.kind] || 'item' });
  for (const b of boxes) if (!full.has(b.container_id)) put({ id: b.container_id, kind: 'box', box: b.container_id, rg: '', entry: '', what: [b.main_format, b.contents_summary].filter(Boolean).join(' · '), theme: '', people: '', label: '', date: b.date_earliest && b.date_earliest === b.date_latest ? b.date_earliest : '', written: [b.date_earliest, b.date_latest].filter(Boolean).join(' to ') || 'Undated', count: 1, unit: 'box' });
  return out;
}
export const byDate = (a, b) => ((a.date || '9') + a.id < (b.date || '9') + b.id ? -1 : 1);
// KMU-BOX-002-F03 with record group 009 is "002-009", the way PLMA cites it.
export const cite = (g) => [g.box.slice(-3), g.rg || (g.kind === 'box' ? '' : g.id.slice(g.box.length + 1))].filter(Boolean).join('-') + (g.entry ? ` (${g.entry})` : '');
export function spanOf(groups) {
  const d = groups.map((g) => g.date).filter(Boolean).sort();
  return !d.length ? '' : d[0] === d[d.length - 1] ? d[0] : `${d[0]}/${d[d.length - 1]}`;
}
const PLURAL = { box: 'boxes', 'tape or disc': 'tapes and discs' };
export function extentOf(groups) {
  const n = {};
  groups.forEach((g) => { n[g.unit] = (n[g.unit] || 0) + g.count; });
  return Object.entries(n).filter(([, c]) => c).map(([u, c]) => `${c} ${c === 1 ? u : PLURAL[u] || u + 's'}`).join(', ');
}
export const inFile = (groups, file) => groups.filter((g) => g.place.file === file.id).sort(byDate);

const LATER = ['to_check', 'see_also', 'note', 'working_folder', 'staging_box', 'goes_to'];
export function makeArrangement({ repo, who, day, Refused, update, add, event, planParts, realCode, valid, core }) {
  const stop = (why) => { throw new Refused(why); };
  return async function arrange(code, action, input) {
    realCode(code);
    const p = input && typeof input === 'object' ? input : {}, plan = await repo.get('plan', code), parts = await planParts(code), tree = seriesTree(plan), node = tree.find((n) => n.id === p.series);
    if (plan?.status !== 'Approved') stop('An admin must approve the plan before anything is arranged.');
    const groups = groupsOf({ plan, ...parts }), ids = Array.isArray(p.ids) ? [...new Set(p.ids.map(String))] : [], picked = ids.map((id) => groups.find((g) => g.id === id));
    if (ids.length > 1000 || picked.includes(undefined)) stop('Some of these are no longer in the inventory. Reload the page.');
    const files = parts.files, file = files.find((f) => f.id === p.id), ofNode = (id) => files.filter((f) => f.series === id);
    const set = (g, data) => (g.place.id ? update('place', g.place, { goes_to: g.to, ...data }) : add('place', g.id, code, { goes_to: g.to, ...data }));
    const some = () => { if (!picked.length) stop('Tick at least one group first.'); }, log = (what, notes) => event('plan', code, what, notes), many = (n) => `${n} ${n === 1 ? 'group' : 'groups'}`;
    const seriesText = (n) => `${n.ref} ${n.title}`;

    if (action === 'place') {
      some();
      const data = {};
      for (const k of LATER) if (k in (p.data || {})) data[k] = String(p.data[k] ?? '').trim().slice(0, 1000);
      if (!Object.keys(data).length) return;
      if (data.goes_to && !tree.some((n) => n.id === data.goes_to)) stop('Pick a series from the plan.');
      if (data.see_also && !tree.some((n) => n.id === data.see_also)) stop('Pick a series from the plan.');
      if ('goes_to' in data && picked.some((g) => g.moved && g.to !== data.goes_to)) stop('Some of these are already moved. Take back the move first, then change the series.');
      if (('working_folder' in data || 'staging_box' in data) && picked.some((g) => g.place.file)) stop('Some of these are already in a final file.');
      if (picked.some((g) => g.moved && (data.working_folder === '' || data.staging_box === ''))) stop('A moved group needs its working folder and staging box.');
      return void await repo.commit(picked.map((g) => set(g, data)));
    }
    if (action === 'move') {
      some();
      if (p.undo) {
        if (picked.some((g) => g.place.file)) stop('Some of these are already in a final file. Take that file apart first.');
        return void await repo.commit([...picked.filter((g) => g.moved).map((g) => set(g, { moved_by: '', moved_on: '' })), log('Move taken back', many(picked.length))]);
      }
      const todo = picked.filter((g) => !g.moved);
      for (const g of todo) {
        if (!g.to) stop(`${g.id} has no series yet.`);
        if (g.place.to_check) stop(`${g.id} is marked "to check". Settle that first.`);
        if (!g.place.working_folder || !g.place.staging_box) stop(`${g.id} needs a working folder and a staging box first.`);
      }
      if (!todo.length) return;
      const by = String(p.by || '').trim().slice(0, 60) || who;
      return void await repo.commit([...todo.map((g) => set(g, { moved_by: by, moved_on: day() })), log('Moved to staging', many(todo.length))]);
    }
    if (action === 'file') {
      if (p.id && !file) stop('This file is no longer there. Reload the page.');
      const data = valid('file', p.data);
      if (data.storage_box && (/^\d+$/.test(data.storage_box) || parts.boxes.some((b) => b.container_id === data.storage_box))) throw new Refused('Some answers need fixing.', { errors: { storage_box: `Give permanent boxes new numbers, such as ${code}-B01, so they are never mixed up with the old boxes.` } });
      if (file) return void await repo.commit([update('file', file, data)]);
      some();
      const series = picked[0].to;
      if (!series || picked.some((g) => g.to !== series)) stop('Everything in one file must be in the same series.');
      if (picked.some((g) => !g.moved)) stop('Move the groups to their working folder first.');
      if (picked.some((g) => g.place.file)) stop('Some of these are already in a file.');
      const last = Math.max(0, ...ofNode(series).map((f) => Number(f.number))), id = `${code}-FILE-${pad(Math.max(0, ...parts.allFiles.map((f) => Number(f.id.match(/(\d+)$/)[1]))) + 1, 4)}`, number = pad(Math.floor(last / 10) * 10 + 10, 3);
      await repo.commit([add('file', id, code, { ...data, series, number, status: 'Listed', objectid: '' }), ...picked.map((g) => set(g, { file: id })), log('File made', `${fileCode(code, tree.find((n) => n.id === series), { number })}: ${data.title}`.slice(0, 1000))]);
      return id;
    }
    if (action === 'unfile') {
      if (!file) stop('This file is no longer there. Reload the page.');
      if (file.objectid) stop(`It is already described as ${file.objectid}. Take care of that description first.`);
      return void await repo.commit([update('file', file, { status: 'Removed' }), ...groups.filter((g) => g.place.file === file.id).map((g) => set(g, { file: '' })), log('File taken apart', file.title.slice(0, 1000))]);
    }
    if (action === 'number') {
      if (!node) stop('Pick a series from the plan.');
      const mine = ofNode(node.id);
      if (mine.some((f) => f.objectid)) stop('Some of these files are described already, so their numbers stay.');
      const start = (f) => (f.date || spanOf(inFile(groups, f)) || '9') + f.id, ops = [];
      [...mine].sort((a, b) => (start(a) < start(b) ? -1 : 1)).forEach((f, i) => { const number = pad((i + 1) * 10, 3); if (number !== f.number) ops.push(update('file', f, { number })); });
      if (ops.length) await repo.commit([...ops, log('Files numbered by date', seriesText(node))]);
      return;
    }
    if (action === 'storage') {
      const box = String(p.box || '').trim();
      if (!files.some((f) => f.storage_box === box)) stop('No file is in this box.');
      return void await repo.commit([update('plan', plan, { storage: JSON.stringify({ ...parse(plan.storage, {}), [box]: String(p.place || '').trim().slice(0, 300) }) })]);
    }
    if (action === 'describe') {
      if (!node) stop('Pick a series from the plan.');
      const up = node.parent && tree.find((n) => n.id === node.parent), parent = [code, up?.code, node.code].filter(Boolean).join('_').toLowerCase(), top = await repo.get('catalog', code.toLowerCase());
      if (!(await repo.get('catalog', parent))) stop(`Describe ${seriesText(node)} first. Step 6 makes its draft for you.`);
      let made = 0;
      for (const f of ofNode(node.id).filter((x) => !x.objectid)) {
        const g = inFile(groups, f), was = `Former boxes and folders: ${g.map(cite).join('; ')}.`, labels = [...new Set(g.map((x) => x.label).filter(Boolean))];
        await core().createCatalog(parent, { level: 'File', record_code: f.number, title: f.title, date: f.date || spanOf(g), extent: f.extent || extentOf(g), creator: top?.creator || '', description: f.scope, access_level: 'Staff only', restriction_reason: f.access_note, current_location: f.storage_box,
          archival_history: [was, labels.length && `Labels on the original enclosures: ${labels.map((l) => `"${l}"`).join('; ')}.`].filter(Boolean).join('\n').slice(0, 3900), arrangement: `Folder label: ${fileCode(code, node, f)}. In date order.` },
        { also: (id) => [update('file', f, { objectid: id })] });
        made++;
      }
      return made;
    }
    stop('That step is not known.');
  };
}
