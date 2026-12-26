// The login page of the versions that save straight from the browser. An admin types an access key for the Google Sheet,
// or pastes a GitHub token, depending on where this site keeps its records. The key stays in this browser tab: it is
// never saved in a file, and closing the tab or signing out forgets it.
import { githubStore, repository } from './github.js';
import { isSheet, sheet, sheetStore } from './sheet.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

const sheetWay = {
  word: 'key', label: 'Access key', sample: 'plma_…', how: 'How to get a key',
  steps: () => [['Ask the person who looks after the "PLMA records" Google Sheet. Its PLMA menu makes a key for each admin.'], ['Treat it like a password. Do not share it: your name is saved with everything you change.']],
  wrong: (text) => (/^plma_[0-9a-f]{64}$/.test(text) ? '' : 'That does not look like a whole key. It starts with plma_ and has no spaces. Copy it again.'),
};
const githubWay = (place) => {
  const [owner, name] = place.split('#')[0].split('/');
  const make = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'PLMA Archive preview', description: `Opens only ${name}`, target_name: owner, expires_in: 30, contents: 'write' })}`;
  return {
    word: 'token', label: 'GitHub token', sample: 'github_pat_…', how: 'How to get a token',
    steps: () => [[el('a', { href: make, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open the token page on GitHub' }), '. The name, the expiry date and the permission are filled in.'],
      [`Under "Repository access", choose "Only select repositories" and pick ${name}.`], ['Choose "Generate token", copy it and paste it above. Treat it like a password.']],
    wrong: (text) => (text.startsWith('github_pat_') ? '' : text.startsWith('gh') ? 'This kind of token can open all your repositories. Make a fine-grained one that opens only this one.' : 'That does not look like a GitHub token. It starts with github_pat_.'),
  };
};

async function enter(place, key) {
  if (isSheet(place)) { const sh = sheet(place, key); return sheetStore(sh, await sh.open()); }
  const gh = repository(place, key), who = await gh.open();
  await gh.state();
  return githubStore(gh, who);
}

export async function keyStore(place, publicPages) {
  const saved = sessionStorage.getItem('plma-token');
  let problem = '';
  if (saved) {
    try { return await enter(place, saved); } catch (e) { problem = e.message; if (e.status === 401) sessionStorage.removeItem('plma-token'); }
  }
  return new Promise((done) => {
    const app = document.getElementById('app'), way = isSheet(place) ? sheetWay : githubWay(place);
    const token = el('input', { type: 'password', name: 'token', required: true, autocomplete: 'off', spellcheck: false, placeholder: way.sample });
    const error = el('p', { className: 'err', textContent: problem }), go = el('button', { className: 'btn main', textContent: 'Log in' });
    error.setAttribute('role', 'alert');
    const form = el('form', { className: 'login-card' },
      el('p', { className: 'over', textContent: 'Admins only' }), el('h1', { textContent: 'PLMA Archive' }),
      el('p', { textContent: 'The finding aids are open to everyone. Everything else, including the volunteer program, is for admins.' }),
      el('label', { className: 'fld' }, way.label, token), error, go,
      el('details', {}, el('summary', { textContent: way.how }), el('ol', {}, ...way.steps().map((s) => el('li', {}, ...s)))),
      el('p', { className: 'note', textContent: `The ${way.word} stays in this browser tab. Closing the tab or signing out forgets it. Use made-up records only.` }),
      el('a', { href: publicPages, textContent: 'Back to the public pages' }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const text = token.value.trim();
      const wrong = way.wrong(text);
      if (wrong) { error.textContent = wrong; return; }
      go.disabled = true; go.textContent = 'Checking…'; error.textContent = '';
      try { const store = await enter(place, text); sessionStorage.setItem('plma-token', text); app.replaceChildren(el('p', { className: 'boot', textContent: 'Opening the archive…' })); done(store); } catch (x) { error.textContent = x.status === 401 ? `This ${way.word} was not accepted. Check that all of it was copied and that it has not ended.` : x.message; }
      go.disabled = false; go.textContent = 'Log in';
    };
    app.replaceChildren(form); token.focus();
  });
}
