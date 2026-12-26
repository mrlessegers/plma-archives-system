// The archive's forms and working pages in one piece. The Google Sheet opens them in a window (window.js), and the
// website shows the same ones on its staff page:
//   start({ call, user: { name, role }, signOut, hash, page })
// `page: 'staff'` shows the staff accounts instead. The page needs the elements in body.html and public/style.css.
import { h, render } from '../public/preact.js';
import { Archive } from '../public/archive.js';
import { fromHash } from '../public/live.js';
import { onSignOut, openForms } from './store.js';
import { StaffAccounts } from './staff.js';

export function start({ call, user, signOut = () => {}, hash, page }) {
  const app = document.getElementById('app'), store = openForms(call, user);
  onSignOut(signOut);
  app.textContent = '';
  render(page === 'staff' ? h(StaffAccounts, { store, user })
    : h(Archive, { store, who: user.name, start: fromHash(hash ?? location.hash) || { screen: 'home' } }), app);
}
