// Takes the place of public/store.js in the forms that open in the Google Sheet and on the staff page.
// Every action is sent to the script in the Sheet, which checks it again and does the saving.
import { toCsv } from '../public/core.js';
export { CSV_FILES, CATALOG_CSV, recordCsv } from '../public/store.js';

export const practice = false;
export const recordsPlace = 'sheet';
export const PUBLIC_PAGES = PLMA_PUBLIC_PAGES; // filled in by tools/build-form.mjs
let leave = () => {};
export const signOut = () => leave();
export const onSignOut = (f) => { leave = f; };

const NAMES = ['listAccessions', 'getAccession', 'createAccession', 'updateAccession', 'act', 'setStage', 'listBoxes', 'moveBox', 'saveBulk', 'createBox', 'updateBox',
  'listCatalog', 'getCatalog', 'createCatalog', 'updateCatalog', 'actCatalog', 'listRecords', 'getRecord', 'createRecord', 'updateRecord', 'actRecord',
  'getPlan', 'savePlan', 'actPlan', 'describeSeries', 'arrange', 'saveSurvey', 'indexPhoto', 'photos', 'saveProfile', 'listPeople', 'listStaff', 'saveStaff', 'removeStaff', 'importRows', 'listImports', 'undoImport',
  'listWaiting', 'exportRows', 'listHeadings', 'listHeadingUse', 'addHeadings', 'saveHeading', 'removeHeading', 'settleWanted', 'searchLc', 'matchLc'];
const READS = /^(list|searchLc$|matchLc$|get|photos$|photoData$|exportRows$)/;

// `call(calls)` sends [[name, ...answers], ...] and gives one result for each. It throws an Error with a plain
// message when nothing came back, and with code 'signin' when the person has to sign in again.
export function openForms(call, user) {
  let waiting = null;
  // Things asked for in the same moment travel in one request.
  const send = (name, ...args) => {
    if (!waiting) {
      const batch = waiting = { calls: [], answer: null };
      batch.answer = new Promise((r) => setTimeout(r)).then(() => { waiting = null; return call(batch.calls); });
    }
    const batch = waiting, i = batch.calls.push([name, ...args]) - 1;
    return batch.answer.catch((e) => {
      // After a lost connection nobody knows whether a save went through. A sign-in that ended saves nothing.
      throw new Error(e.message + (READS.test(name) || e.code === 'signin' ? '' : ' Reload the page and check whether it was saved before you try again.'));
    }).then((results) => {
      const r = results[i];
      if (r.ok) return r.result;
      throw Object.assign(new Error(r.message), { errors: r.errors, code: r.error });
    });
  };
  return {
    ...Object.fromEntries(NAMES.map((n) => [n, (...args) => send(n, ...args)])),
    me: async () => user.name,
    limited: user.role === 'volunteer', // no downloads
    async photoUrl(p) {
      const bytes = Uint8Array.from(atob(await send('photoData', p.id)), (c) => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    },
    async addPhoto(parent, name, blob) {
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      return send('addPhoto', parent, name, url.slice(url.indexOf(',') + 1));
    },
    removePhoto: (p) => send('removePhoto', p.id),
    async exportCsv(kind, file) {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([toCsv(await send('exportRows', kind))], { type: 'text/csv' }));
      a.href = url; a.download = 'plma-' + file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
