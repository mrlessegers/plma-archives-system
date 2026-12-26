// Where records are kept. On the PLMA site this talks to the server in src/worker.js.
// Inside a Claude page (the practice copy) it uses that page's own private storage. In the online preview the page names
// a place, and the records are kept there: the script of a Google Sheet (sheet.js) or a private GitHub repository (github.js).
import { makeCore, toCsv } from './core.js';

export const practice = 'claude' in globalThis;
export const recordsPlace = globalThis.document?.querySelector('meta[name=plma-records]')?.content || '';
// The public collection pages. On the site everything else lives under /admin/, behind the login.
export const PUBLIC_PAGES = practice ? 'collections/' : recordsPlace ? '../collections/' : '/collections/';
export const CSV_FILES = [['accession', 'accessions.csv', 'Accessions'], ['bulk', 'bulk.csv', 'Bulk counts'], ['box', 'boxes.csv', 'Boxes'], ['log', 'log.csv', 'Action log']];
export const recordCsv = (kind) => [kind, kind + '.csv'];
export const CATALOG_CSV = ['catalog', 'descriptions.csv'];

function siteStore() {
  const call = async (method, path, body, raw) => {
    let res;
    try {
      res = await fetch('/admin/api/' + path, { method, redirect: 'manual', headers: method === 'GET' ? {} : { 'X-PLMA': '1', 'Content-Type': raw ? 'text/plain' : 'application/json' }, body: raw ? body : body && JSON.stringify(body) });
    } catch { throw new Error('No connection. Nothing was saved. Check the internet and try again.'); }
    if (res.type === 'opaqueredirect') throw new Error('Your sign-in has expired. Open this page in a new tab, log in, then come back here and save again.');
    if (path.startsWith('photos/') && method === 'GET' && res.ok) return res.text();
    const out = await res.json().catch(() => ({ error: 'The site did not answer properly. Try again.' }));
    if (!res.ok) throw Object.assign(new Error(out.error), { errors: out.errors });
    return out;
  };
  const e = encodeURIComponent;
  return {
    me: async () => (await call('GET', 'me')).who,
    listAccessions: () => call('GET', 'accessions'),
    getAccession: (no) => call('GET', 'accessions/' + e(no)),
    createAccession: async (data) => (await call('POST', 'accessions', { data })).id,
    updateAccession: async (no, data, version) => (await call('PUT', 'accessions/' + e(no), { data, version })).id,
    act: (no, key, note, version) => call('POST', `accessions/${e(no)}/actions`, { key, note, version }),
    setStage: (no, state, version) => call('PUT', `accessions/${e(no)}/stage`, { state, version }),
    listBoxes: () => call('GET', 'boxes'),
    moveBox: (id, stage, version) => call('PUT', `boxes/${e(id)}/stage`, { stage, version }),
    saveBulk: (no, data, version) => call('PUT', `accessions/${e(no)}/bulk`, { data, version }),
    createBox: async (no, data) => (await call('POST', `accessions/${e(no)}/boxes`, { data })).id,
    updateBox: async (id, data, version) => (await call('PUT', 'boxes/' + e(id), { data, version })).id,
    listCatalog: () => call('GET', 'catalog'),
    getCatalog: (id) => call('GET', 'catalog/' + e(id)),
    createCatalog: async (parent, data) => (await call('POST', 'catalog', { parent, data })).id,
    updateCatalog: async (id, data, version) => (await call('PUT', 'catalog/' + e(id), { data, version })).id,
    actCatalog: (id, key, note, version) => call('POST', `catalog/${e(id)}/actions`, { key, note, version }),
    listRecords: (kind) => call('GET', 'records/' + kind),
    getRecord: (kind, id) => call('GET', `records/${kind}/${e(id)}`),
    createRecord: async (kind, parent, data) => (await call('POST', 'records/' + kind, { parent, data })).id,
    updateRecord: async (kind, id, data, version) => (await call('PUT', `records/${kind}/${e(id)}`, { data, version })).id,
    actRecord: async (kind, id, key, input, version) => (await call('POST', `records/${kind}/${e(id)}`, { key, input, version })).id,
    getPlan: (code) => call('GET', 'plans/' + e(code)),
    savePlan: (code, data, version) => call('PUT', 'plans/' + e(code), { data, version }),
    actPlan: (code, key, note, version) => call('POST', `plans/${e(code)}/actions`, { key, note, version }),
    describeSeries: async (code) => (await call('POST', `plans/${e(code)}/series`, {})).made,
    saveSurvey: (id, data, version) => call('PUT', 'surveys/' + e(id), { data, version }),
    indexPhoto: async (id, under, data) => (await call('POST', 'index/' + e(id), { under, data })).id,
    rebuild: () => call('POST', 'rebuild'),
    photos: (parent) => call('GET', 'photos?parent=' + e(parent)),
    async photoUrl(p) {
      const bytes = Uint8Array.from(atob(await call('GET', 'photos/' + e(p.id))), (c) => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    },
    async addPhoto(parent, name, blob) {
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      return call('POST', `photos?parent=${e(parent)}&name=${e(name)}`, url.slice(url.indexOf(',') + 1), true);
    },
    removePhoto: (p) => call('DELETE', 'photos/' + e(p.id)),
    async exportCsv(kind, file) { const a = document.createElement('a'); a.href = '/admin/api/export/' + file; a.download = 'plma-' + file; a.click(); },
  };
}

export function practiceRepo(db) {
  const NAMES = { accession: 'accessions', bulk: 'bulk', box: 'boxes', log: 'log', catalog: 'catalog', history: 'catalog_log' };
  const newOnly = (kind) => ['log', 'history', 'event'].includes(kind), own = (kind) => NAMES[kind] || 'rec_' + kind;
  const by = (kind) => (!NAMES[kind] ? 'parent' : kind === 'history' ? 'objectid' : 'accession_no');
  const ref = (kind, id) => db.doc(`${own(kind)}/${String(id).replace(/[^\w-]/g, '-')}`);
  const rows = (snap) => snap.docs.map((d) => ({ ...d.data() }));
  const get = async (kind, id) => { const s = await ref(kind, id).get(); return s.exists ? { ...s.data() } : null; };
  return {
    get,
    photoCount: async (id) => (await db.collection('photos').where('parent_id', '==', id).get()).docs.length,
    list: async (kind, no) => rows(await (no ? db.collection(own(kind)).where(by(kind), '==', no) : db.collection(own(kind)).limit(1000)).get()),
    boxNumbers: async (code) => rows(await db.collection('boxes').where('collection_code', '==', code).get()).map((b) => Number(b.box_no)),
    async commit(ops) {
      const before = await Promise.all(ops.map((o) => (newOnly(o.kind) ? null : get(o.kind, o.id))));
      ops.forEach((o, i) => { if (o.op === 'insert' && before[i]) throw Object.assign(new Error('taken'), { taken: true }); });
      for (const [i, o] of ops.entries()) await ref(o.kind, o.id).set(o.op === 'insert' ? { ...(NAMES[o.kind] ? {} : { id: o.id }), ...o.data, version: 1 } : { ...before[i], ...o.data, version: before[i].version + 1 });
    },
  };
}

// The first time a practice copy opens, it is given the made-up descriptions its collection pages were built from.
async function addSamples(db) {
  const done = db.doc('meta/sample-descriptions');
  if ((await done.get()).exists) return;
  const docs = await (await fetch('collections/sample-descriptions.json')).json();
  for (let i = 0; i < docs.length; i += 10) await Promise.all(docs.slice(i, i + 10).map(async ({ path, data }) => { const ref = db.doc(path); if (!(await ref.get()).exists) await ref.set(data); }));
  await done.set({ added: docs.length });
}

async function practiceStore() {
  const wait = (name) => Promise.race([window.claude.use(name).catch(() => null), new Promise((r) => setTimeout(r, 15000, null))]);
  const db = await wait('db');
  if (!db) throw new Error('This practice copy could not open its storage. Sign in to Claude, then reload the page.');
  await addSamples(db).catch((e) => console.error('The sample descriptions could not be added.', e));
  const core = makeCore(practiceRepo(db), 'Practice user');
  const key = (s) => s.replace(/[^\w-]/g, '-');
  return {
    ...core,
    me: async () => 'Practice user',
    photos: async (parent) => (await db.collection('photos').where('parent_id', '==', parent).get()).docs.map((d) => ({ ...d.data(), doc: d.id })),
    photoUrl: async (p) => p.sample || '/_blob/' + encodeURIComponent(p.id),
    async addPhoto(parent, name, blob) {
      const assets = await wait('assets');
      if (!assets) throw new Error('Photos cannot be saved in this view.');
      const no = await core.photoParent(parent), up = await assets.upload(blob);
      await db.doc('photos/' + key(up.id)).set({ id: up.id, parent_id: parent, name });
      await core.logPhoto(no, 'Photo added', `${parent}: ${name}`);
      return { id: up.id, name };
    },
    async removePhoto(p) {
      const assets = await wait('assets'), no = await core.photoParent(p.parent_id);
      await db.doc('photos/' + p.doc).delete();
      if (!p.sample) await assets?.delete(p.id);
      await core.logPhoto(no, 'Photo removed', `${p.parent_id}: ${p.name}`);
    },
    async exportCsv(kind, file) {
      const downloads = await wait('downloads');
      if (!downloads) throw new Error('Downloads are not available in this view.');
      await downloads.save({ filename: 'plma-practice-' + file, data: toCsv(await core.exportRows(kind)) });
    },
  };
}

export const signOut = () => {
  if (recordsPlace) sessionStorage.removeItem('plma-token');
  location.href = recordsPlace ? PUBLIC_PAGES : '/cdn-cgi/access/logout';
};

export const openStore = async () => (practice ? practiceStore() : recordsPlace ? (await import('./login.js')).keyStore(recordsPlace, PUBLIC_PAGES) : siteStore());
