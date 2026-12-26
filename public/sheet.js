// Keeps the records in PLMA's Google Sheet. The browser talks to a script attached to the sheet, which answers only when
// it gets an admin's access key. The script checks everything again; the rules of the forms are in core.js, as always.
import { CHANGED, browserRepo, browserStore, said } from './browser-store.js';

const FRESH = 3000; // one page asks for many lists at once, so lists this new (in milliseconds) are not fetched again
export const isSheet = (place) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(place);

export function sheet(address, key, { get = fetch, now = Date.now } = {}) {
  let lists = new Map(), wanted = null;
  async function call(action, more = {}) {
    const saving = !['hello', 'read', 'photo_get'].includes(action), unsure = saving ? ' Reload the page and check whether it was saved before you try again.' : ' Check the internet and try again.';
    let out;
    // Plain text, because Google's scripts cannot answer the question a browser asks before sending JSON to another site.
    try {
      const res = await get(address, { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, action, ...more }) });
      out = await res.json();
    } catch { throw said('The Google Sheet did not answer.' + unsure); }
    if (out?.ok === true) return out;
    if (out?.error === 'key') throw said('This access key no longer works. Sign out, then log in with a new one.', { status: 401 });
    if (out?.error === 'taken') throw said('taken', { taken: true, status: 409 });
    if (out?.error === 'changed') throw said(CHANGED, { status: 409 });
    if (out?.error === 'busy') throw said('Someone else is saving right now. Nothing was saved. Try again in a moment.', { status: 409 });
    if (out?.error === 'invalid') throw said(typeof out.message === 'string' && out.message ? out.message.slice(0, 300) : 'The Google Sheet could not take this. Nothing was saved.', { status: 422 });
    throw said('Something went wrong in the Google Sheet.' + unsure);
  }
  // Lists asked for in the same moment travel in one request.
  function rowsOf(kind) {
    const had = lists.get(kind);
    if (had && now() - had.at < FRESH) return had.rows;
    if (!wanted) {
      const batch = wanted = { kinds: [], answer: null };
      batch.answer = new Promise((r) => setTimeout(r)).then(() => { wanted = null; return call('read', { kinds: batch.kinds }); });
    }
    const batch = wanted, held = { at: Infinity };
    batch.kinds.push(kind);
    held.rows = batch.answer.then((out) => { held.at = now(); return (out.kinds[kind] || []).map((r) => ({ ...r, version: Number(r.version) || 1 })); });
    held.rows.catch(() => { if (lists.get(kind) === held) lists.delete(kind); });
    lists.set(kind, held);
    return held.rows;
  }
  // Whatever happened to a save, the next page reads the sheet again.
  const change = async (action, more) => { try { await call(action, more); } finally { lists = new Map(); } };
  return {
    open: async () => (await call('hello')).who,
    rowsOf, change,
    photo: async (id) => (await call('photo_get', { id })).data,
  };
}

export function sheetStore(sh, who) {
  return browserStore(browserRepo(sh.rowsOf, (ops) => sh.change('commit', { ops })), {
    get: async (p) => new Blob([Uint8Array.from(atob(await sh.photo(p.id)), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }),
    add: (p, data) => sh.change('photo_add', { ...p, data }),
    remove: (p) => sh.change('photo_remove', { id: p.id }),
  }, who);
}
