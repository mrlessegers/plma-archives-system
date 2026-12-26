// Runs the forms in a window of the Google Sheet. The menu in Code.gs opens it with PLMA.open(page, way).
import { start } from './forms.js';

// A window in the Sheet has no address of its own, so this keeps the current page, and opens other sites in a new tab.
// tools/build-form.mjs makes the forms use it wherever they say `location`.
let hash = '';
globalThis.plmaPlace = {
  get hash() { return hash; },
  set hash(v) { const next = v ? '#' + String(v).replace(/^#/, '') : ''; if (next === hash) return; hash = next; setTimeout(() => dispatchEvent(new Event('hashchange'))); },
  set href(url) { window.open(url, '_blank', 'noopener'); },
};

// Two ways to reach the script. Google's own way fails when someone is signed in to several Google accounts, so there is
// a second one: the web address that the website uses, with a sign-in that the menu made for this window.
const viaGoogle = (calls) => new Promise((ok, no) => {
  setTimeout(() => no(new Error('Google did not answer in time')), 60000);
  google.script.run.withSuccessHandler((text) => ok(JSON.parse(text))).withFailureHandler((e) => no(new Error(e?.message || 'no reason given'))).formCall(JSON.stringify({ calls }));
});
const viaWeb = ({ address, session }) => async (calls) => {
  const res = await fetch(address, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ session, calls }) });
  return res.json();
};
const results = (send) => async (calls) => {
  let out;
  try { out = await send(calls); } catch { throw new Error('The Google Sheet did not answer.'); }
  return out.ok ? out.results : calls.map(() => out);
};

export async function open(page, way) {
  const say = (text) => { document.querySelector('#app').firstElementChild.textContent = text; };
  if (way.problem) return say(way.problem);
  let why = '';
  for (const send of [viaGoogle, viaWeb(way)]) {
    try {
      const out = await send([['me']]), me = out.ok ? out.results[0] : out;
      if (me.ok) return start({ call: results(send), user: me.result, signOut: () => google.script.host.close(), hash: page === 'staff' ? '' : page, page });
      why = why || me.message;
    } catch (e) { why = why || e.message; }
  }
  say(`Google did not let this window reach the script (${why}). This can happen when you are signed in to several Google accounts. Publish the newest version of the script (Deploy > Manage deployments), or open the Sheet in a browser where only its owner is signed in.`);
}
