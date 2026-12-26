// Saves the rows of an old inventory, and undoes a whole import. Runs in the Sheet's script, beside the rules in public/core.js.
// An import only ever adds records. Which ones is written in the "Other log" tab, so that it can be undone.
import { boxId, canInventory } from '../public/core.js';
import { checkWith, finder } from '../public/heading-lists.js';
import { NUMBERED } from '../public/records.js';
import { forgive } from './import-fit.js';

const KINDS = { box: 'box', folder: 'folder', sheet: 'contact sheet', av: 'tape or disc', object: 'item', print: 'photograph' };
const UUID = /^[0-9a-f-]{36}$/, MAX_ROWS = 200;
const pad = (n, w) => String(n).padStart(w, '0');
const many = (n, one) => `${n} ${n === 1 ? one : { box: 'boxes', 'tape or disc': 'tapes and discs' }[one] || one + 's'}`;

// `remove(kind, ids)` deletes rows. `newId` gives a new ID for a log line.
export function makeImports({ repo, remove, who, newId, now = () => new Date() }) {
  const refuse = (message) => { throw Object.assign(new Error(message), { status: 422 }); };
  const at = () => now().toISOString(), stamp = () => ({ updated_by: who, updated_at: at() });
  const log = (accession_no, action, notes) => ({ op: 'insert', kind: 'log', id: newId(), data: { accession_no, at: at(), action, notes, by: who } });
  const openAccession = (no) => {
    const a = repo.get('accession', no);
    if (!a) refuse(`There is no accession ${no}.`);
    if (!canInventory(a)) refuse(`Accession ${no} is ${a.status.toLowerCase()}, so its boxes are closed for now.`);
    return a;
  };
  const steps = (batch) => repo.list('event', 'import:' + batch).map((e) => ({ ...e, info: JSON.parse(e.notes) }));

  return {
    // One part of an import, saved whole or not at all. Sending the same part twice saves it once.
    importRows({ part, batch, file, accession, kind, rows }) {
      if (!UUID.test(part) || !UUID.test(batch) || !Object.hasOwn(KINDS, String(kind)) || !Array.isArray(rows) || !rows.length || rows.length > MAX_ROWS) refuse('The import could not be read.');
      const before = steps(batch);
      if (before.some((e) => e.action === 'Import undone')) refuse('This import was undone. Start a new one.');
      const same = before.find((e) => e.id === part);
      if (same) return { ids: same.info.ids };
      const acc = openAccession(String(accession)), boxes = new Map(repo.list('box').map((b) => [b.container_id, b])), last = {}, ops = [], ids = [], perAccession = {}, find = finder(repo.headings());
      file = String(file || 'a file').slice(0, 200);
      rows.forEach((row, i) => {
        const no = Number(row?.box), box = boxId(acc.collection_code, no), stop = (why) => refuse(`Row ${i + 1} of this part: ${why} Nothing in this part was saved.`);
        if (!Number.isInteger(no) || no < 1 || no > 999) stop('the box number is not between 1 and 999.');
        const extra = kind === 'box' ? { box_no: String(no), access_limit: 'Staff only' } : {}, { data, errors } = checkWith(find, kind, { ...row.data, ...extra }), wrong = Object.values(forgive(kind, data, errors))[0];
        if (wrong) stop(`${Object.keys(errors)[0]}: ${wrong}`);
        let id, to = acc.accession_no;
        if (kind === 'box') {
          id = box;
          if (boxes.has(id)) stop(`${id} already exists.`);
          boxes.set(id, {});
          ops.push({ op: 'insert', kind, id, data: { container_id: id, accession_no: to, collection_code: acc.collection_code, ...data, ...stamp() } });
        } else {
          const b = boxes.get(box);
          if (!b) stop(`there is no box ${box}.`);
          to = b.accession_no;
          if (!last[box]) {
            if (to !== acc.accession_no) openAccession(to);
            const re = kind === 'folder' ? /-F(\d+)$/ : /-(\d{4})$/;
            last[box] = Math.max(0, ...(kind === 'folder' ? ['folder'] : NUMBERED).flatMap((k) => repo.list(k, box)).map((r) => Number(r.id.match(re)?.[1] || 0)));
          }
          last[box] += 1;
          id = kind === 'folder' ? `${box}-F${pad(last[box], 2)}` : `${box}-${pad(last[box], 4)}`;
          ops.push({ op: 'insert', kind, id, data: { id, parent: box, collection_code: b.collection_code, accession_no: to, ...data, status: 'Listed', ...stamp() } });
        }
        ids.push(id);
        (perAccession[to] ||= []).push(id);
      });
      Object.entries(perAccession).forEach(([no, list]) => ops.push(log(no, 'Imported', `${many(list.length, KINDS[kind])} from "${file}": ${list[0]}${list.length > 1 ? ' to ' + list[list.length - 1] : ''}`)));
      ops.push({ op: 'insert', kind: 'event', id: part, data: { parent: 'import:' + batch, at: at(), action: 'Imported', notes: JSON.stringify({ file, kind, ids }), by: who } });
      repo.commit(ops);
      return { ids };
    },

    listImports() {
      const out = new Map();
      repo.list('event').filter((e) => e.parent.startsWith('import:')).sort((x, y) => (x.at < y.at ? -1 : 1)).forEach((e) => {
        const batch = e.parent.slice(7), info = JSON.parse(e.notes), one = out.get(batch) || { batch, file: info.file, by: e.by, at: e.at, counts: {}, undone: '', kept: 0 };
        if (e.action === 'Imported') one.counts[info.kind] = (one.counts[info.kind] || 0) + info.ids.length; else Object.assign(one, { undone: e.at, kept: info.kept });
        out.set(batch, one);
      });
      return [...out.values()].reverse();
    },

    // Takes the imported records out again, except those that someone has worked with since.
    undoImport(batch) {
      const parts = steps(String(batch)), saved = parts.filter((e) => e.action === 'Imported');
      if (!saved.length) refuse('This import was not found.');
      const wanted = {}, kept = [], gone = {};
      saved.forEach((e) => { (wanted[e.info.kind] ||= new Set()); e.info.ids.forEach((id) => wanted[e.info.kind].add(id)); });
      const words = (kind, skip) => repo.list(kind).filter((r) => !skip?.has(r.id)).map((r) => Object.values(r).join('\n')).join('\n');
      const used = ['photo', 'treat', 'digi', 'survey', 'catalog', 'job', 'plan'].map((k) => words(k)).join('\n');
      const sort = (kind, busy) => {
        const key = kind === 'box' ? 'container_id' : 'id', mine = repo.list(kind).filter((r) => wanted[kind].has(r[key]));
        gone[kind] = new Set();
        mine.forEach((r) => { if (r.version !== 1 || busy.includes(r[key])) kept.push(r[key]); else gone[kind].add(r[key]); });
      };
      const inside = Object.keys(KINDS).filter((k) => k !== 'box');
      inside.filter((k) => wanted[k]).forEach((k) => sort(k, used));
      if (wanted.box) sort('box', used + '\n' + inside.map((k) => words(k, gone[k])).join('\n'));
      const per = {};
      Object.keys(gone).forEach((kind) => repo.list(kind).forEach((r) => { if (gone[kind].has(kind === 'box' ? r.container_id : r.id)) per[r.accession_no] = (per[r.accession_no] || 0) + 1; }));
      const count = Object.values(per).reduce((a, b) => a + b, 0), { file } = saved[0].info;
      // Things inside a box go before the box. If Google stops halfway, undoing again finishes the work.
      [...inside, 'box'].forEach((k) => { if (gone[k]?.size) remove(k, gone[k]); });
      repo.commit([...Object.entries(per).map(([no, n]) => log(no, 'Import undone', `${many(n, 'record')} from "${file}" taken out again`)),
        { op: 'insert', kind: 'event', id: newId(), data: { parent: 'import:' + batch, at: at(), action: 'Import undone', notes: JSON.stringify({ file, removed: count, kept: kept.length }), by: who } }]);
      return { removed: count, kept };
    },
  };
}
