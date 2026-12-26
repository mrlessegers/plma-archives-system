// The archive's forms and working pages in one piece. The Google Sheet opens them in a window (window.js), and the
// website shows the same ones on its staff page:
//   start({ call, user: { name, role }, signOut, hash, page })
// `page` is where to begin when the address has no place in it, such as 'staff', 'import' or 'headings'. The page needs the elements in body.html and public/style.css.
import { h, render } from '../public/preact.js';
import { Archive } from '../public/archive.js';
import { fromHash } from '../public/live.js';
import { onSignOut, openForms } from './store.js';
import { HeadingsPage } from './headings.js';
import { ImportPage } from './import.js';
import { StaffAccounts } from './staff.js';

export function start({ call, user, signOut = () => {}, hash, page }) {
  const app = document.getElementById('app'), store = openForms(call, user);
  onSignOut(signOut);
  app.textContent = '';
  // An old address may name the page apart from the place in it.
  const at = fromHash(hash ?? location.hash) || (page && fromHash(page)) || { screen: 'home' };
  render(h(Archive, { store, who: user.name, role: user.role, more: { staff: StaffAccounts, import: ImportPage, headings: HeadingsPage }, start: at }), app);
}
