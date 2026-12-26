// Builds the website for GitHub Pages into preview/ : the public finding aids, the sign-in page, and the admin
// pages, which hold the same forms as the Google Sheet's own menu.
//   node tools/build-site.mjs /site-name https://script.google.com/macros/s/.../exec [folder]
// The folder comes from tools/fetch-public.mjs. Without it the public pages show the made-up records in practice/.
// Everything in preview/ can be seen by anyone once it is online.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasForms, putForms } from './public-forms.mjs';

const [base, api, folder] = process.argv.slice(2);
if (!/^(\/[\w.-]+)+$/.test(base || '') || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(api || '')) throw new Error('Use: node tools/build-site.mjs /site-name https://script.google.com/macros/s/.../exec [folder]');
const root = fileURLToPath(new URL('..', import.meta.url)), out = path.join(root, 'preview'), from = (p) => path.join(root, p), to = (p) => path.join(out, p);
const run = (...args) => execFileSync('node', args, { cwd: root, stdio: 'inherit' });
const saved = folder ? path.resolve(folder) : from('practice'), { source = 'practice', approved } = JSON.parse(fs.readFileSync(path.join(saved, 'approved.json'), 'utf8'));
run('tools/build-collections.mjs', '--file', path.join(saved, 'approved.json'));
fs.rmSync(out, { recursive: true, force: true });

const rules = (html, csp, more = '') => html.replace(/<meta charset="utf-8">/i, (m) => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">${more}`);
const quiet = '\n<meta name="referrer" content="no-referrer">', staff = `<script src="${base}/staff.js" data-api="${api}"></script>`;
const google = 'https://script.google.com https://script.googleusercontent.com';

// The finding aids. Their addresses start at the top of a site; here the site is one folder down.
const publicRules = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'";
// Only the pages with a form may reach the script in the Sheet.
const formRules = publicRules.replace("connect-src 'self'", `connect-src 'self' ${google}`), sender = `<script src="${base}/public-form.js"></script>`;
// The reading room asks the script for records, so it may reach it too.
const roomRules = formRules.replace("img-src 'self' data:", "img-src 'self' data: blob:"), room = `<script src="${base}/reading-room.js"></script>`;
fs.cpSync(from('public/collections'), to('collections'), { recursive: true });
fs.mkdirSync(to('collections/media'), { recursive: true });
fs.cpSync(from('public/fonts'), to('fonts'), { recursive: true });
const ids = new Set(approved.map((r) => r.objectid));
for (const f of fs.readdirSync(to('collections'), { recursive: true }).map(String).filter((f) => /\.(html|js|css|json)$/.test(f))) {
  let text = fs.readFileSync(to('collections/' + f), 'utf8').replace(/(["'(=`])\/(collections|admin|fonts)\//g, `$1${base}/$2/`);
  if (f.endsWith('.html')) {
    const id = path.basename(f, '.html');
    const form = hasForms(text);
    if (form) text = putForms(text);
    const reading = f === 'reading-room.html';
    text = rules(text, reading ? roomRules : form ? formRules : publicRules, quiet + (ids.has(id) ? `\n<meta name="plma-record" content="${id}">` : '')).replace('</body>', () => staff + (form ? '\n' + sender : '') + (reading ? '\n' + room : '') + '\n</body>');
    if (!text.includes('Content-Security-Policy') || !/noindex/.test(text) || !text.includes(staff)) throw new Error(`${f} has lost its safety settings.`);
  }
  // Only pictures that a public page shows are copied.
  for (const [, name] of text.matchAll(/collections\/media\/([\w-]+\.jpg)/g)) fs.copyFileSync(path.join(saved, 'media', name), to('collections/media/' + name));
  fs.writeFileSync(to('collections/' + f), text);
}
// What the next sync compares the Sheet with.
fs.writeFileSync(to('collections/built.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(to('collections/built.json'), 'utf8')), source }));

// The staff side: the sign-in page and the forms. The records stay in the private Google Sheet.
const page = (title, body) => `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex, nofollow">\n<link rel="icon" href="data:,">\n${body}\n</html>\n`;
fs.copyFileSync(from('site/staff.js'), to('staff.js'));
fs.copyFileSync(from('site/public-form.js'), to('public-form.js'));
fs.copyFileSync(from('site/sign-in.js'), to('sign-in.js'));
fs.copyFileSync(from('site/reading-room.js'), to('reading-room.js'));
fs.writeFileSync(to('sign-in.html'), rules(page('Sign in - Philippine Labor Movement Archive', `<link rel="stylesheet" href="admin/style.css">\n</head>\n<body>\n<main id="card" class="login-card"><h1>Sign in</h1></main>\n${staff}\n<script src="sign-in.js"></script>\n</body>`),
  `default-src 'none'; script-src 'self' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; font-src 'self'; img-src 'self' data:; connect-src https://accounts.google.com/gsi/ ${google}; base-uri 'none'; form-action 'none'`));
fs.mkdirSync(to('admin'));
run('tools/build-form.mjs', '--site', to('admin'));
fs.writeFileSync(to('admin/style.css'), fs.readFileSync(to('admin/style.css'), 'utf8').replaceAll('url(fonts/', 'url(../fonts/'));
fs.copyFileSync(from('site/start.js'), to('admin/start.js'));
const forms = fs.readFileSync(from('public/index.html'), 'utf8').replace(/<meta name="claude:search".*\n/, '').replace('<script type="module" src="main.js"></script>', `${staff}\n<script type="module" src="start.js"></script>`);
if (!forms.includes('start.js')) throw new Error('public/index.html has changed, so the admin page could not be made from it.');
const formsPage = (html) => rules(html, `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self' ${google}; base-uri 'none'; form-action 'none'`, quiet);
fs.writeFileSync(to('admin/index.html'), formsPage(forms));
// The Volunteer program is a page of its own, made of the same files. site/start.js tells the two apart.
fs.mkdirSync(to('volunteers'));
fs.writeFileSync(to('volunteers/index.html'), formsPage(forms.replace('<title>Philippine Labor Movement Archive</title>', '<title>Volunteer program - Philippine Labor Movement Archive</title>').replace('href="style.css"', 'href="../admin/style.css"').replace('src="start.js"', 'src="../admin/start.js"').replace('Opening the archive…', 'Opening the Volunteer program…')));

fs.writeFileSync(to('index.html'), '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Philippine Labor Movement Archive</title><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0; url=collections/"></head><body><a href="collections/">Philippine Labor Movement Archive</a></body></html>\n');
fs.copyFileSync(to('collections/404.html'), to('404.html'));
fs.writeFileSync(to('.nojekyll'), '');
console.log('The website is in preview/.');
