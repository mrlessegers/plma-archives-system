// Opens the Sheet's forms (admin.js, the same ones the Sheet's PLMA menu opens) for someone who is signed in.
// Two pages use it: the archive (admin/) and the Volunteer program (volunteers/). The page's address says which.
import { start } from './admin.js';

const area = location.pathname.startsWith(PLMA.base + 'volunteers/') ? 'volunteers' : 'archive';

// Older links name these pages before the place in the address.
const asked = new URLSearchParams(location.search).get('page');
if (['headings', 'import', 'staff'].includes(asked)) history.replaceState(null, '', location.pathname + (location.hash || '#' + asked));

const signIn = () => location.replace(`${PLMA.base}sign-in.html?area=${area}&next=${encodeURIComponent(location.hash)}`), me = PLMA.who();
if (!me) signIn();
else if (me.role === 'researcher') location.replace(PLMA.base + 'collections/reading-room.html');
else if (me.role === 'volunteer' && area === 'archive' && !location.hash) location.replace(PLMA.home('volunteers'));
else {
  start({
    area,
    go: (to, hash = '') => { location.href = PLMA.home(to) + hash; },
    user: { name: me.name, role: me.role }, hash: location.hash,
    signOut: () => { location.href = PLMA.base + 'sign-in.html#out'; },
    // The session is read each time, so someone whose sign-in ended can sign in again in another tab and keep a half-filled form.
    async call(calls) {
      const now = PLMA.who();
      const ended = () => { PLMA.forget(); return Object.assign(new Error('Your sign-in has ended. Open the sign-in page in another tab, sign in, then come back here and try again.'), { code: 'signin' }); };
      if (!now) throw ended();
      try { return (await PLMA.ask({ session: now.session, calls })).results; } catch (e) { throw e.code === 'signin' ? ended() : e; }
    },
  });
}
