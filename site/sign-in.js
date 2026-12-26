// The sign-in page for staff and volunteers. Google confirms who the person is; the Sheet's script checks who may come in.
const card = document.getElementById('card'), query = new URLSearchParams(location.search), wanted = query.get('next') || '';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// Back to the page they came from, never another site's address. A volunteer who asked for no page goes to the Volunteer program.
const next = (role) => { if (role === 'researcher') return PLMA.base + 'collections/reading-room.html'; const hash = /^#[\w-]+$/.test(wanted) ? wanted : ''; return PLMA.home(query.get('area') === 'volunteers' || (role === 'volunteer' && !hash) ? 'volunteers' : 'archive') + hash; };
const show = (title, ...kids) => card.replaceChildren(el('p', { className: 'over', textContent: 'Philippine Labor Movement Archive' }), el('h1', { textContent: title }), ...kids);
const back = () => el('a', { href: PLMA.base + 'collections/', textContent: 'Back to the public pages' });
const problem = el('p', { className: 'err' });
problem.setAttribute('role', 'alert');

async function begin() {
  if (location.hash === '#out') {
    const me = PLMA.who();
    PLMA.forget();
    show('Signed out', el('p', { textContent: 'You are signed out on this browser.' }), el('a', { className: 'btn main', href: 'sign-in.html', textContent: 'Sign in again' }), back());
    if (me) PLMA.ask({ fn: 'signOut', session: me.session }).catch(() => {});
    return;
  }
  const me = PLMA.who();
  if (me) return show('Signed in', el('p', { textContent: `You are signed in as ${me.name}.` }), el('a', { className: 'btn main', href: next(me.role), textContent: me.role === 'researcher' ? 'Open the reading room' : me.role === 'volunteer' ? 'Open my job orders' : 'Open the admin pages' }), el('a', { href: '#out', textContent: 'Sign out' }), back());
  const place = el('div', { className: 'google' }, 'Loading…');
  show('Sign in', el('p', { textContent: 'For PLMA staff, volunteers and approved researchers. Use the Google account that an admin registered for you. The finding aids are open to everyone without signing in.' }), place, problem,
    el('p', { className: 'note', textContent: 'Only your name and email address are used, to check that you are registered.' }), back());
  try {
    const { clientId } = await PLMA.ask();
    if (!clientId) { place.textContent = 'Google sign-in is not set up yet. An admin turns it on in the Google Sheet, from the PLMA menu.'; return; }
    await new Promise((ok, no) => document.head.append(el('script', { src: 'https://accounts.google.com/gsi/client', onload: ok, onerror: () => no(new Error('Google sign-in could not be loaded. Check the internet, or a blocker that stops accounts.google.com.')) })));
    place.textContent = '';
    google.accounts.id.initialize({ client_id: clientId, ux_mode: 'popup', context: 'signin', callback: async ({ credential }) => {
      problem.textContent = ''; place.inert = true;
      try { const me = await PLMA.ask({ fn: 'signIn', idToken: credential }); PLMA.keep(me); location.replace(next(me.role)); } catch (e) { problem.textContent = e.message; }
      place.inert = false;
    } });
    google.accounts.id.renderButton(place, { theme: 'outline', size: 'large', text: 'signin_with', width: 300 });
  } catch (e) { place.textContent = ''; problem.textContent = e.message; }
}
addEventListener('hashchange', begin);
begin();
