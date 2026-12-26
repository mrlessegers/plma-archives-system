// Who is signed in on this browser, for the sign-in page, the admin pages and the "Edit this record" links.
// The Google Sheet's script checks the session on every request, so hiding a link here is only for tidiness.
const KEY = 'plma-staff', script = document.currentScript, base = new URL('.', script.src).pathname;
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.session && new Date(s.ends) > new Date() ? s : null; } catch { return null; } };

globalThis.PLMA = {
  api: script.dataset.api, base, who: read,
  // The two pages behind the sign-in.
  home: (area) => base + (area === 'volunteers' ? 'volunteers/' : 'admin/'),
  keep: ({ session, name, role, ends }) => localStorage.setItem(KEY, JSON.stringify({ session, name, role, ends })),
  forget: () => localStorage.removeItem(KEY),
  // Plain text, because Google's scripts cannot answer the question a browser asks before sending JSON to another site.
  async ask(body) {
    let out;
    try { out = await (await fetch(script.dataset.api + (body ? '' : '?what=config'), { cache: 'no-store', credentials: 'omit', ...(body && { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }) })).json(); } catch { throw new Error('The Google Sheet did not answer.'); }
    if (out?.ok !== true) throw Object.assign(new Error(out?.message || 'The Google Sheet could not do that.'), { code: out?.error, errors: out?.errors });
    return out;
  },
};

// On the public pages: signed-in staff get a link to the admin pages, and to the form of the record they are reading.
function links() {
  const me = read(), top = document.querySelector('.plma-out'), id = document.querySelector('meta[name=plma-record]')?.content;
  if (top) { top.textContent = !me ? 'Staff sign-in' : me.role === 'researcher' ? 'Reading room' : me.role === 'volunteer' ? 'My job orders' : 'Admin pages'; top.href = !me ? base + 'sign-in.html' : me.role === 'researcher' ? base + 'collections/reading-room.html' : PLMA.home(me.role === 'volunteer' ? 'volunteers' : 'archive'); }
  document.querySelector('.plma-edit')?.remove();
  if (!me || !id || me.role === 'volunteer' || me.role === 'researcher') return; // volunteers do not edit descriptions
  const a = Object.assign(document.createElement('a'), { className: 'plma-edit btn btn-outline-primary btn-sm mb-3', href: `${base}admin/#form-${id.replaceAll('_', '-')}`, textContent: 'Edit this record' });
  document.querySelector('h1')?.after(a);
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', links); else links();
addEventListener('storage', (e) => { if (e.key === KEY) links(); });
