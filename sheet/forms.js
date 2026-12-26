// The archive's forms and working pages in one piece. The Google Sheet opens them in a window (window.js), and the
// website shows the same ones on its staff page:
//   start({ call, user: { name, role }, signOut, hash, page, area, go })
// The website has two pages: `area` says which one this is, 'archive' or 'volunteers', and go(area, hash) leads to the other.
// Without `go`, as in the Sheet's window, both open in the same place.
// `page` is where to begin when the address has no place in it, such as 'staff', 'import' or 'headings'. The page needs the elements in body.html and public/style.css.
import { h, render } from '../public/preact.js';
import { Archive, firstPlace } from '../public/archive.js';
import { fromHash, toHash } from '../public/live.js';
import { areaOf } from '../public/program.js';
import { onSignOut, openForms } from './store.js';
import { HeadingsPage } from './headings.js';
import { ImportPage } from './import.js';
import { StaffAccounts } from './staff.js';

export function start({ call, user, signOut = () => {}, hash, page, area = 'archive', go }) {
  const app = document.getElementById('app'), store = openForms(call, user);
  onSignOut(signOut);
  app.textContent = '';
  // An old address may name the page apart from the place in it.
  const at = fromHash(hash ?? location.hash) || (page && fromHash(page)), first = firstPlace(at, user.role, area), to = areaOf(first.screen, area);
  if (go && to !== area) return go(to, at ? '#' + toHash(first) : '');
  render(h(Archive, { store, who: user.name, role: user.role, more: { staff: StaffAccounts, import: ImportPage, headings: HeadingsPage }, start: first, area, go }), app);
}
