// Runs the forms in a window of the Google Sheet. The menu in Code.gs opens it with PLMA.open(page).
import { start } from './forms.js';

// A window in the Sheet has no address of its own, so this keeps the current page, and opens other sites in a new tab.
// tools/build-form.mjs makes the forms use it wherever they say `location`.
let hash = '';
globalThis.plmaPlace = {
  get hash() { return hash; },
  set hash(v) { const next = v ? '#' + String(v).replace(/^#/, '') : ''; if (next === hash) return; hash = next; setTimeout(() => dispatchEvent(new Event('hashchange'))); },
  set href(url) { window.open(url, '_blank', 'noopener'); },
};

const call = (calls) => new Promise((ok, no) => google.script.run
  .withSuccessHandler((text) => { const out = JSON.parse(text); if (out.ok) ok(out.results); else ok(calls.map(() => out)); })
  .withFailureHandler(() => no(new Error('The Google Sheet did not answer.'))).formCall(JSON.stringify({ calls })));

export async function open(page) {
  try {
    const [me] = await call([['me']]);
    if (!me.ok) throw new Error(me.message);
    start({ call, user: me.result, signOut: () => google.script.host.close(), hash: page === 'staff' ? '' : page, page });
  } catch (e) { document.querySelector('#app').firstElementChild.textContent = e.message; }
}
