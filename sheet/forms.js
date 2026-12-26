// The archive's forms and working pages in one piece. The Google Sheet opens them in a window (window.js), and the
// website shows the same ones on its staff page:
//   start({ call, user: { name, role }, signOut, hash, page })
// `page: 'staff'` shows the staff accounts instead, `page: 'import'` the import of old inventories,
// and `page: 'headings'` the lists of subject headings. The page needs the elements in body.html and public/style.css.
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
  const Other = user.role !== 'volunteer' && { staff: StaffAccounts, import: ImportPage, headings: HeadingsPage }[page];
  render(Other ? h(Other, { store, user })
    : h(Archive, { store, who: user.name, role: user.role, start: fromHash(hash ?? location.hash) || { screen: 'home' } }), app);
}
