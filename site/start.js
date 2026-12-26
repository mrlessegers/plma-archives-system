// Opens the Sheet's forms (admin.js, the same ones the Sheet's PLMA menu opens) for someone who is signed in.
import { start } from './admin.js';

const signIn = () => location.replace(`${PLMA.base}sign-in.html?next=${encodeURIComponent(location.hash)}`), me = PLMA.who();
if (!me) signIn();
else {
  const others = { headings: 'Subject headings', import: 'Import an old inventory', staff: 'Staff accounts' }, asked = new URLSearchParams(location.search).get('page');
  const page = Object.hasOwn(others, asked || '') ? asked : undefined, bar = document.getElementById('staff-bar');
  if (me.role === 'admin') {
    bar.hidden = false;
    const link = (href, textContent) => bar.append(Object.assign(document.createElement('a'), { href, textContent }));
    if (page) link('./', 'Back to the forms'); else for (const [name, title] of Object.entries(others)) link('./?page=' + name, title);
  }
  start({
    page,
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
