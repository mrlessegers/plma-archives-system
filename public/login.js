// The login page of the online preview. An admin pastes a GitHub token that can open only the records repository.
// The token stays in this browser tab: it is never saved in a file, and closing the tab or signing out forgets it.
import { githubStore, repository } from './github.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export async function tokenStore(repo, publicPages) {
  const saved = sessionStorage.getItem('plma-token');
  let problem = '';
  if (saved) {
    try { return await enter(repo, saved); } catch (e) { problem = e.message; if (e.status === 401) sessionStorage.removeItem('plma-token'); }
  }
  return new Promise((done) => {
    const [owner, name] = repo.split('#')[0].split('/'), app = document.getElementById('app');
    const make = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'PLMA Archive preview', description: `Opens only ${name}`, target_name: owner, expires_in: 30, contents: 'write' })}`;
    const token = el('input', { type: 'password', name: 'token', required: true, autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_…' });
    const error = el('p', { className: 'err', textContent: problem }), go = el('button', { className: 'btn main', textContent: 'Log in' });
    error.setAttribute('role', 'alert');
    const form = el('form', { className: 'login-card' },
      el('p', { className: 'over', textContent: 'Admins only' }), el('h1', { textContent: 'PLMA Archive' }),
      el('p', { textContent: 'The finding aids are open to everyone. Everything else, including the volunteer program, is for admins.' }),
      el('label', { className: 'fld' }, 'GitHub token', token), error, go,
      el('details', {}, el('summary', { textContent: 'How to get a token' }), el('ol', {},
        el('li', {}, el('a', { href: make, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open the token page on GitHub' }), '. The name, the expiry date and the permission are filled in.'),
        el('li', { textContent: `Under "Repository access", choose "Only select repositories" and pick ${name}.` }),
        el('li', { textContent: 'Choose "Generate token", copy it and paste it above. Treat it like a password.' }))),
      el('p', { className: 'note', textContent: 'The token stays in this browser tab. Closing the tab or signing out forgets it. Use made-up records only.' }),
      el('a', { href: publicPages, textContent: 'Back to the public pages' }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const text = token.value.trim();
      if (!text.startsWith('github_pat_')) { error.textContent = text.startsWith('gh') ? 'This kind of token can open all your repositories. Make a fine-grained one that opens only this one.' : 'That does not look like a GitHub token. It starts with github_pat_.'; return; }
      go.disabled = true; go.textContent = 'Checking…'; error.textContent = '';
      try { const store = await enter(repo, text); sessionStorage.setItem('plma-token', text); app.replaceChildren(el('p', { className: 'boot', textContent: 'Opening the archive…' })); done(store); } catch (x) { error.textContent = x.status === 401 ? 'GitHub does not accept this token. Check that all of it was copied and that it has not expired.' : x.message; }
      go.disabled = false; go.textContent = 'Log in';
    };
    app.replaceChildren(form); token.focus();
  });
}

async function enter(name, token) {
  const gh = repository(name, token), who = await gh.open();
  await gh.state();
  return githubStore(gh, who);
}
