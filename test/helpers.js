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
  const env = { DB: d1('migrations/0001_records.sql', 'migrations/0002_catalog.sql', 'migrations/0003_records.sql'), PHOTOS: d1('migrations-photos/0001_photos.sql'), ASSETS: { fetch: async () => new Response('page') } };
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
// A stand-in for the parts of GitHub's API that github.js uses.
export function fakeGithub({ records = {}, isPrivate = true, token = 'github_pat_ok' } = {}) {
  let n = 0; const blobs = new Map(), trees = new Map(), commits = new Map(), id = (m, v) => { const k = 'sha' + ++n; m.set(k, v); return k; };
  const gh = { log: [], beforePatch: null, blobs };
  const first = new Map(Object.entries(records).map(([k, v]) => [k, id(blobs, Buffer.from(v))]));
  let head = id(commits, { tree: id(trees, first), parents: [] });
  gh.files = () => trees.get(commits.get(head).tree);
  gh.read = (path) => blobs.get(gh.files().get(path))?.toString();
  gh.handle = async (method, path, headers, body) => {
    gh.log.push(`${method} ${path}`);
    const auth = headers.Authorization || headers.authorization;
    if (auth !== 'Bearer ' + token) return [401, {}];
    if (path === '/user') return [200, { login: 'sample-admin' }];
    if (!path.startsWith('/repos/o/r')) return [404, {}];
    const p = path.slice(10);
    if (!p) return [200, { private: isPrivate, default_branch: 'main' }];
    if (p === '/git/ref/heads/main') return [200, { object: { sha: head } }];
    if (method === 'GET' && p.startsWith('/git/trees/')) return [200, { truncated: false, tree: [...trees.get(commits.get(p.slice(11).split('?')[0]).tree)].map(([path, sha]) => ({ path, sha, type: 'blob' })) }];
    if (method === 'GET' && p.startsWith('/git/blobs/')) return [200, blobs.get(p.slice(11))];
    if (p === '/git/blobs') return [201, { sha: id(blobs, Buffer.from(body.content, 'base64')) }];
    if (p === '/git/trees') { const t = new Map(trees.get(commits.get(body.base_tree).tree)); for (const f of body.tree) if (f.sha === null) t.delete(f.path); else t.set(f.path, f.sha || id(blobs, Buffer.from(f.content))); return [201, { sha: id(trees, t) }]; }
    if (p === '/git/commits') return [201, { sha: id(commits, { tree: body.tree, parents: body.parents, message: body.message }) }];
    if (method === 'PATCH' && p === '/git/refs/heads/main') {
      if (gh.beforePatch) { const f = gh.beforePatch; gh.beforePatch = null; await f(); }
      if (commits.get(body.sha).parents[0] !== head) return [422, {}];
      head = body.sha; return [200, {}];
    }
    return [404, {}];
  };
  gh.get = async (url, { method, headers, body }) => { const [status, out] = await gh.handle(method, url.slice(22), headers, body && JSON.parse(body)); return new Response(Buffer.isBuffer(out) ? out : JSON.stringify(out), { status }); };
  return gh;
}
// A stand-in for the script of the Google Sheet. Like a sheet, it keeps every answer as text.
export function fakeSheet({ rows = {}, key = 'sample-key' } = {}) {
  const KEY = { accession: 'accession_no', bulk: 'accession_no', box: 'container_id', catalog: 'objectid' };
  const tabs = new Map(Object.entries(rows).map(([k, list]) => [k, new Map(list.map((r) => [r[KEY[k] || 'id'], r]))])), pictures = new Map();
  const tab = (kind) => { if (!tabs.has(kind)) tabs.set(kind, new Map()); return tabs.get(kind); };
  const text = (data) => Object.fromEntries(Object.entries(data).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, ['updated_by', 'created_by', 'by', 'added_by'].includes(k) ? 'Sample Admin' : String(v)]));
  const sh = { log: [], before: null, tab, pictures };
  sh.answer = async (body) => {
    const q = JSON.parse(body), no = (error) => ({ ok: false, error, message: '' });
    sh.log.push(q.action === 'read' ? 'read ' + q.kinds : q.action);
    if (q.key !== key) return no('key');
    if (q.action === 'hello') return { ok: true, who: 'Sample Admin', ends: '2027-01-31' };
    if (q.action === 'read') return { ok: true, kinds: Object.fromEntries(q.kinds.map((k) => [k, [...tab(k).values()].map(({ drive_file_id, ...r }) => r)])) };
    if (sh.before) { const f = sh.before; sh.before = null; await f(); }
    if (q.action === 'commit') {
      for (const o of q.ops) { const now = tab(o.kind).get(o.id); if (o.op === 'insert' ? now : now?.version !== o.version) return no(o.op === 'insert' ? 'taken' : 'changed'); }
      for (const o of q.ops) tab(o.kind).set(o.id, o.op === 'insert' ? { ...text(o.data), [KEY[o.kind] || 'id']: o.id, version: 1 } : { ...tab(o.kind).get(o.id), ...Object.fromEntries(Object.keys(o.data).map((k) => [k, ''])), ...text(o.data), version: o.version + 1 });
      return { ok: true };
    }
    if (q.action === 'photo_add') { tab('photo').set(q.id, { id: q.id, parent: q.parent, name: q.name, drive_file_id: 'd', added_by: 'Sample Admin', added_at: 'now', version: 1 }); pictures.set(q.id, q.data); return { ok: true }; }
    if (q.action === 'photo_get') return { ok: true, data: pictures.get(q.id) };
    if (q.action === 'photo_remove') { tab('photo').delete(q.id); pictures.delete(q.id); return { ok: true }; }
    return no('invalid');
  };
  sh.get = async (url, { body }) => Response.json(await sh.answer(body));
  return sh;
}
