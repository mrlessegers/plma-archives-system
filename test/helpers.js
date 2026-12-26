// Stand-ins for Cloudflare's database and for the practice copy's storage.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/worker.js';

export const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// A stand-in for D1 on real SQLite, with D1's all-or-nothing batch.
function d1(...files) {
  const db = new DatabaseSync(':memory:'); files.forEach((f) => db.exec(read(f)));
  const prepare = (sql, args = []) => ({ bind: (...a) => prepare(sql, a), first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => db.prepare(sql).run(...args), go: () => db.prepare(sql).run(...args) });
  return { db, prepare, batch: async (ss) => { db.exec('BEGIN'); try { ss.forEach((s) => s.go()); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
export function site() {
  const env = { DB: d1('migrations/0001_records.sql', 'migrations/0002_catalog.sql', 'migrations/0003_records.sql', 'migrations/0004_headings.sql', 'migrations/0005_index_fields.sql'), PHOTOS: d1('migrations-photos/0001_photos.sql'), ASSETS: { fetch: async () => new Response('page') } };
  const ctx = { access: { getIdentity: async () => ({ email: 'tester@example.org' }) } };
  const call = async (method, path, body, { origin = 'https://x.test', c = ctx, header = '1' } = {}) => {
    const r = await worker.fetch(new Request('https://x.test' + path, { method, headers: method === 'GET' ? {} : { Origin: origin, 'X-PLMA': header }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, c);
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j, headers: r.headers };
  };
  return { env, call };
}
export const ACC = { collection_code: 'KMU', date_received: '2026-12-01', received_by: 'Sample Staff', source_name: 'Sample Donor', method: 'Donation', extent_received: '3 boxes', deed_of_gift: 'Signed', initial_access: 'Staff only', condition_on_arrival: 'None seen' };
export const BULK = { box_count: '3', rough_extent: '3 boxes', overall_condition: 'Good', priority: 'Normal', counted_by: 'Sample', date_counted: '2026-12-02' };
export const BOX = { box_no: '1', site: 'PLMA Office', shelf_location: 'Room A', container_type: 'Box', main_format: 'Documents', contents_summary: 'Sample', condition: 'Good', access_limit: 'Staff only', listing_method: 'Count only', inventoried_by: 'Sample', date_inventoried: '2026-12-03' };

export async function step(call, id, key, note) { const { rec } = (await call('GET', '/admin/api/catalog/' + id)).body; return call('POST', `/admin/api/catalog/${id}/actions`, { key, note, version: rec.version }); }
export function memoryDb() {
  const docs = new Map();
  const snap = (k) => ({ id: k.split('/')[1], exists: docs.has(k), data: () => Object.freeze({ ...docs.get(k) }) });
  const coll = (c, w) => ({ where: (f, _, v) => coll(c, [f, v]), limit: () => coll(c, w), get: async () => ({ docs: [...docs.keys()].filter((k) => k.startsWith(c + '/') && (!w || docs.get(k)[w[0]] === w[1])).map(snap) }) });
  return { collection: (c) => coll(c), doc: (k) => ({ get: async () => snap(k), set: async (d) => void docs.set(k, d) }) };
}
