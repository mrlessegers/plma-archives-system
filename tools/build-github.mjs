// Builds the online preview for GitHub Pages into preview/ : the public finding aids, and the admin pages with the token login.
//   node tools/build-github.mjs /site-name [place] [folder]
// The first value is the site's address after the domain, the second where the records are kept:
// the web app address of the Google Sheet's script (https://script.google.com/macros/s/.../exec), or a PRIVATE GitHub
// repository and branch, owner/repository#branch.
// Without the second value the site is the public finding aids only: no admin pages and no login link.
// The public pages are built from the approved records in the folder, a copy of that branch, or without one from the made-up
// records in practice/. Everything in preview/ can be seen by anyone once it is online.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [base, records, folder] = process.argv.slice(2);
const inSheet = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(records || '');
if (!/^\/[\w.-]+$/.test(base || '') || (records && !inSheet && !/^[\w.-]+\/[\w.-]+(#[\w.-]+)?$/.test(records))) throw new Error('Use: node tools/build-github.mjs /site-name [script address or owner/repository#branch]');
const root = fileURLToPath(new URL('..', import.meta.url)), out = path.join(root, 'preview'), from = (p) => path.join(root, p), to = (p) => path.join(out, p);
const run = (...args) => execFileSync('node', args, { cwd: root, stdio: 'inherit' });
run('tools/build-screens.mjs');
run('tools/build-collections.mjs', ...(folder ? ['--records', folder] : ['--file', 'practice/approved.json']));
const photos = folder ? path.join(path.resolve(root, folder), 'photos') : from('practice/media');
fs.rmSync(out, { recursive: true, force: true });

// The finding aids. Their addresses start at the top of a site; here the site is one folder down.
const publicRules = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'";
const rules = (html, csp) => html.replace(/<meta charset="utf-8">/i, (m) => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="no-referrer">`);
fs.cpSync(from('public/collections'), to('collections'), { recursive: true });
fs.mkdirSync(to('collections/media'), { recursive: true });
fs.cpSync(from('public/fonts'), to('fonts'), { recursive: true });
for (const f of fs.readdirSync(to('collections'), { recursive: true }).map(String).filter((f) => /\.(html|js|css|json)$/.test(f))) {
  let text = fs.readFileSync(to('collections/' + f), 'utf8').replace(/(["'(=`])\/(collections|admin|fonts)\//g, `$1${base}/$2/`);
  if (f.endsWith('.html')) {
    if (!records) text = text.replace(/\s*<a class="plma-out"[^>]*>.*?<\/a>/, '');
    text = rules(text, publicRules);
    if (!text.includes('Content-Security-Policy') || !/noindex/.test(text)) throw new Error(`${f} has lost its safety settings.`);
  }
  // Only pictures that a public page shows are copied.
  for (const [, name] of text.matchAll(/collections\/media\/([\w-]+\.jpg)/g)) fs.copyFileSync(path.join(photos, name), to('collections/media/' + name));
  fs.writeFileSync(to('collections/' + f), text);
}

// The admin pages: only the program and its blank forms. The records stay in the private repository.
if (records) {
  fs.mkdirSync(to('admin'));
  for (const f of fs.readdirSync(from('public')).filter((f) => /\.(js|css)$/.test(f))) fs.copyFileSync(from('public/' + f), to('admin/' + f));
  fs.writeFileSync(to('admin/style.css'), fs.readFileSync(to('admin/style.css'), 'utf8').replaceAll('url(fonts/', 'url(../fonts/'));
  const adminRules = `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self' ${inSheet ? 'https://script.google.com https://script.googleusercontent.com' : 'https://api.github.com'}; base-uri 'none'; form-action 'none'`;
  fs.writeFileSync(to('admin/index.html'), rules(fs.readFileSync(from('public/index.html'), 'utf8').replace(/<meta name="claude:search".*\n/, ''), adminRules).replace('</head>', `<meta name="plma-records" content="${records}">\n</head>`));
}

fs.writeFileSync(to('index.html'), '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>PLMA Archive</title><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0; url=collections/"></head><body><a href="collections/">PLMA Archive</a></body></html>\n');
fs.copyFileSync(to('collections/404.html'), to('404.html'));
fs.writeFileSync(to('.nojekyll'), '');
console.log('The preview is in preview/.');
