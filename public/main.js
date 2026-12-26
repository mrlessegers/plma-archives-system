import { h, render } from './preact.js';
import { Archive } from './archive.js';
import { fromHash } from './live.js';
import { openStore, practice } from './store.js';

async function start(saved) {
  const app = document.getElementById('app'), draft = saved?.values ? saved : null;
  let store, who;
  try { store = await openStore(); who = await store.me(); } catch (e) { app.firstElementChild.textContent = e.message; return; }
  const place = fromHash(draft?.hash || location.hash) || { screen: practice ? 'login' : 'home' };
  app.textContent = '';
  render(h(Archive, { store, who, draft, start: place }), app);
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
