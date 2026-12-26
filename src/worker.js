import { makeCore, toCsv } from '../public/core.js';
import { fieldsOf } from '../public/fields.js';
import { KINDS } from '../public/records.js';

const STAMP = ['updated_by', 'updated_at'];
// Table and column names come only from this list, never from a request.
export const TABLES = {
  accession: { table: 'accessions', key: 'accession_no', cols: ['accession_no', ...fieldsOf('accession').map((f) => f.name), 'status', 'stage_path', 'created_by', 'created_at', ...STAMP] },
  bulk: { table: 'bulk_inventories', key: 'accession_no', cols: ['accession_no', ...fieldsOf('bulk').map((f) => f.name), ...STAMP] },
  box: { table: 'boxes', key: 'container_id', cols: ['container_id', 'accession_no', 'collection_code', ...fieldsOf('box').map((f) => f.name), 'box_stage', ...STAMP] },
  log: { table: 'accession_log', key: 'id', cols: ['id', 'accession_no', 'at', 'action', 'notes', 'by'] },
  catalog: { table: 'catalog', key: 'objectid', cols: ['objectid', 'part_of', 'collection_code', 'identifier', 'source_id', ...fieldsOf('catalog').map((f) => f.name), 'status', 'published', ...STAMP] },
  history: { table: 'catalog_log', key: 'id', by: 'objectid', cols: ['id', 'objectid', 'at', 'action', 'notes', 'by'] },
};

// Every other kind of record (KINDS in public/records.js) is one row in the table "records", with its answers as JSON.
const unpack = (row) => row && { ...JSON.parse(row.data), version: row.version };

function d1Repo(db, photos) {
  return {
    photoCount: async (id) => (await photos.prepare('SELECT count(*) AS n FROM photos WHERE parent_id = ?').bind(id).first()).n,
    get: async (kind, id) => (!TABLES[kind] ? unpack(await db.prepare('SELECT data, version FROM records WHERE kind = ? AND id = ?').bind(kind, id).first()) : db.prepare(`SELECT * FROM ${TABLES[kind].table} WHERE ${TABLES[kind].key} = ?`).bind(id).first()),
    async list(kind, no) {
      if (!TABLES[kind]) return (await (no ? db.prepare('SELECT data, version FROM records WHERE kind = ? AND parent = ?').bind(kind, no) : db.prepare('SELECT data, version FROM records WHERE kind = ?').bind(kind)).all()).results.map(unpack);
      const q = `SELECT * FROM ${TABLES[kind].table}`;
      return (await (no ? db.prepare(q + ` WHERE ${TABLES[kind].by || 'accession_no'} = ?`).bind(no) : db.prepare(q)).all()).results;
    },
    async boxNumbers(code) {
      return (await db.prepare('SELECT box_no FROM boxes WHERE collection_code = ?').bind(code).all()).results.map((r) => Number(r.box_no));
    },
    async commit(ops) {
      const statements = ops.map(({ op, kind, id, data, version }) => {
        if (!TABLES[kind]) return op === 'insert' ? db.prepare('INSERT INTO records (kind, id, parent, data) VALUES (?, ?, ?, ?)').bind(kind, id, data.parent || '', JSON.stringify({ id, ...data }))
          : db.prepare('UPDATE records SET data = json_patch(data, ?), version = CASE WHEN version = ? THEN version + 1 END WHERE kind = ? AND id = ?').bind(JSON.stringify(data), version, kind, id);
        const t = TABLES[kind], cols = t.cols.filter((c) => c !== t.key && c in data), q = (c) => `"${c}"`;
        if (op === 'insert') return db.prepare(`INSERT INTO ${t.table} (${[t.key, ...cols].map(q)}) VALUES (${['?', ...cols.map(() => '?')]})`).bind(id, ...cols.map((c) => data[c]));
        // If the version moved on, this writes NULL into a NOT NULL column, so the whole batch is undone.
        return db.prepare(`UPDATE ${t.table} SET ${cols.map((c) => q(c) + ' = ?')}, version = CASE WHEN version = ? THEN version + 1 END WHERE ${t.key} = ?`).bind(...cols.map((c) => data[c]), version, id);
      });
      try { await db.batch(statements); } catch (e) {
        if (/UNIQUE constraint/.test(e.message)) throw Object.assign(new Error('taken'), { taken: true, status: 409 });
        if (/NOT NULL constraint failed: \w+\.version/.test(e.message)) throw Object.assign(new Error('Someone else saved this record at the same moment. Reload and try again.'), { status: 409, safe: true });
        throw e;
      }
    },
  };
}

const HEADERS = {
  'Cache-Control': 'private, no-store',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};
// CollectionBuilder writes some styles inside its pages, so those pages allow them. Scripts must be files of this site.
const CB_HEADERS = { ...HEADERS, 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" };
const json = (body, status = 200) => Response.json(body, { status, headers: HEADERS });
const MAX_PHOTO = 1_400_000; // characters of base64, safely under D1's 2 MB row limit

async function api(request, env, url, who) {
  const core = makeCore(d1Repo(env.DB, env.PHOTOS), who);
  const [, , what, rawId, rawSub] = url.pathname.split('/');
  const id = rawId && decodeURIComponent(rawId), sub = rawSub && decodeURIComponent(rawSub), m = request.method, route = `${m} ${what}${id ? '/:id' : ''}${sub ? '/' + (what === 'records' ? ':sub' : sub) : ''}`;
  if (m !== 'GET' && (request.headers.get('Origin') !== url.origin || !request.headers.get('X-PLMA'))) return json({ error: 'This request did not come from the PLMA site.' }, 403);
  const body = async () => { try { return (await request.json()) || {}; } catch { throw Object.assign(new Error('The form could not be read.'), { status: 400, safe: true }); } };

  switch (route) {
    case 'GET me': return json({ who });
    case 'GET accessions': return json(await core.listAccessions());
    case 'POST accessions': return json({ id: await core.createAccession((await body()).data) }, 201);
    case 'GET accessions/:id': return json(await core.getAccession(id));
    case 'PUT accessions/:id': { const b = await body(); return json({ id: await core.updateAccession(id, b.data, b.version) }); }
    case 'POST accessions/:id/actions': { const b = await body(); await core.act(id, b.key, b.note, b.version); return json({ ok: true }); }
    case 'PUT accessions/:id/stage': { const b = await body(); await core.setStage(id, b.state, b.version); return json({ ok: true }); }
    case 'GET boxes': return json(await core.listBoxes());
    case 'PUT boxes/:id/stage': { const b = await body(); await core.moveBox(id, b.stage, b.version); return json({ ok: true }); }
    case 'PUT accessions/:id/bulk': { const b = await body(); await core.saveBulk(id, b.data, b.version); return json({ ok: true }); }
    case 'POST accessions/:id/boxes': return json({ id: await core.createBox(id, (await body()).data) }, 201);
    case 'PUT boxes/:id': { const b = await body(); return json({ id: await core.updateBox(id, b.data, b.version) }); }
    case 'GET catalog': return json(await core.listCatalog());
    case 'POST catalog': { const b = await body(); return json({ id: await core.createCatalog(String(b.parent || ''), b.data) }, 201); }
    case 'GET catalog/:id': return json(await core.getCatalog(id));
    case 'PUT catalog/:id': { const b = await body(); return json({ id: await core.updateCatalog(id, b.data, b.version) }); }
    case 'POST catalog/:id/actions': { const b = await body(); await core.actCatalog(id, b.key, b.note, b.version); return json({ ok: true }); }
    case 'GET records/:id': return json(await core.listRecords(id));
    case 'GET records/:id/:sub': return json(await core.getRecord(id, sub));
    case 'POST records/:id': { const b = await body(); return json({ id: await core.createRecord(id, String(b.parent || ''), b.data) }, 201); }
    case 'PUT records/:id/:sub': { const b = await body(); return json({ id: await core.updateRecord(id, sub, b.data, b.version) }); }
    case 'POST records/:id/:sub': { const b = await body(); return json({ id: await core.actRecord(id, sub, String(b.key), b.input || {}, b.version) || '' }); }
    case 'GET plans/:id': return json(await core.getPlan(id));
    case 'PUT plans/:id': { const b = await body(); await core.savePlan(id, b.data, b.version); return json({ ok: true }); }
    case 'POST plans/:id/actions': { const b = await body(); await core.actPlan(id, b.key, b.note, b.version); return json({ ok: true }); }
    case 'POST plans/:id/series': return json({ made: await core.describeSeries(id) });
    case 'PUT surveys/:id': { const b = await body(); await core.saveSurvey(id, b.data, b.version); return json({ ok: true }); }
    case 'POST index/:id': { const b = await body(); return json({ id: await core.indexPhoto(id, String(b.under || ''), b.data) }, 201); }
    // DEPLOY_HOOK is a secret address from Cloudflare that starts a new build of the site.
    case 'POST rebuild': {
      if (!env.DEPLOY_HOOK) return json({ error: 'The rebuild button is not connected yet. See "Update the collection pages" in README.md.' }, 422);
      const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' });
      return r.ok ? json({ ok: true }) : json({ error: 'Cloudflare did not start the rebuild. Try again in a minute.' }, 502);
    }
    case 'GET photos': {
      const { results } = await env.PHOTOS.prepare('SELECT id, name FROM photos WHERE parent_id = ? ORDER BY added_at').bind(url.searchParams.get('parent') || '').all();
      return json(results);
    }
    case 'GET photos/:id': {
      const row = await env.PHOTOS.prepare('SELECT data FROM photos WHERE id = ?').bind(id).first();
      return row ? new Response(row.data, { headers: { ...HEADERS, 'Content-Type': 'text/plain' } }) : json({ error: 'That photo is gone.' }, 404);
    }
    case 'POST photos': {
      const parent = url.searchParams.get('parent') || '', name = (url.searchParams.get('name') || 'photo').slice(0, 120);
      const no = await core.photoParent(parent), data = await request.text();
      if (data.length > MAX_PHOTO || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(data)) return json({ error: 'That photo could not be saved. Use a JPEG or PNG.' }, 422);
      const pid = crypto.randomUUID();
      await env.PHOTOS.prepare('INSERT INTO photos (id, parent_id, name, data, added_by, added_at) VALUES (?, ?, ?, ?, ?, ?)').bind(pid, parent, name, data, who, new Date().toISOString()).run();
      await core.logPhoto(no, 'Photo added', `${parent}: ${name}`);
      return json({ id: pid, name }, 201);
    }
    case 'DELETE photos/:id': {
      const row = await env.PHOTOS.prepare('SELECT parent_id, name FROM photos WHERE id = ?').bind(id).first();
      if (!row) return json({ error: 'That photo is gone.' }, 404);
      const no = await core.photoParent(row.parent_id);
      await env.PHOTOS.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
      await core.logPhoto(no, 'Photo removed', `${row.parent_id}: ${row.name}`);
      return json({ ok: true });
    }
    case 'GET export/:id': {
      const kind = { 'accessions.csv': 'accession', 'bulk.csv': 'bulk', 'boxes.csv': 'box', 'log.csv': 'log', 'descriptions.csv': 'catalog' }[id] || (/^[a-z]+\.csv$/.test(id) && Object.hasOwn(KINDS, id.slice(0, -4)) && id.slice(0, -4));
      if (kind) return new Response(toCsv(await core.exportRows(kind)), { headers: { ...HEADERS, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="plma-${id}"` } });
    }
  }
  return json({ error: 'Not found.' }, 404);
}

// Pictures on the collection pages. Only pictures of approved records that researchers may see are sent.
async function media(env, id) {
  const row = await env.PHOTOS.prepare('SELECT parent_id, data FROM photos WHERE id = ?').bind(id).first();
  if (!row || !(await makeCore(d1Repo(env.DB, env.PHOTOS), '').onPages(row.parent_id))) return new Response('Not found.', { status: 404, headers: HEADERS });
  return new Response(Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0)), { headers: { ...HEADERS, 'Content-Type': 'image/jpeg' } });
}

export default {
  async fetch(request, env, ctx) {
    // Closed unless Cloudflare Access has signed this person in. This covers the pages as well as the data.
    const email = ctx.access && (await ctx.access.getIdentity())?.email;
    if (!email) return new Response('This site is for signed-in PLMA staff only.', { status: 403, headers: HEADERS });
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, url, email); } catch (e) {
        if (e.name === 'URIError') return json({ error: 'Not found.' }, 404);
        if (e.status && !e.taken) return json({ error: e.message, errors: e.errors }, e.status);
        console.error(e.name, e.message);
        return json({ error: 'The record could not be saved or opened. Nothing was changed. Try again.' }, 500);
      }
    }
    const cb = url.pathname === '/collections' || url.pathname.startsWith('/collections/');
    const picture = url.pathname.match(/^\/collections\/media\/([\w-]+)\.jpg$/);
    if (picture) return media(env, picture[1]);
    const page = await env.ASSETS.fetch(request);
    if (cb && page.status === 404) return new Response('This page is not on the collection pages. They may not have been built yet.', { status: 404, headers: HEADERS });
    const headers = new Headers(page.headers);
    for (const [k, v] of Object.entries(cb ? CB_HEADERS : HEADERS)) headers.set(k, v);
    return new Response(page.body, { status: page.status, headers });
  },
};
