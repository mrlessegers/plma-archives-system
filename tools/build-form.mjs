// Puts the forms together from the files in public/ and sheet/, so the Google Sheet and the website always show the same ones.
//   node tools/build-form.mjs                writes sheet/build/Code.gs and sheet/build/Form.html, to paste into the Sheet's Apps Script
//   node tools/build-form.mjs --site folder  writes admin.js and style.css for the website's staff page
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const PAGES = 'https://mrlessegers.github.io/plma-archives-system/collections/';
const root = fileURLToPath(new URL('..', import.meta.url)), from = (p) => path.join(root, p), read = (p) => fs.readFileSync(from(p), 'utf8');

const bundle = async (entry, options) => {
  const out = await build({ entryPoints: [from(entry)], bundle: true, write: false, target: 'es2019', legalComments: 'none', logLevel: 'warning', ...options });
  return out.outputFiles[0].text;
};
// The pages ask public/store.js for their records. Here they get sheet/store.js instead.
const ourStore = { name: 'our-store', setup: (b) => b.onResolve({ filter: /^\.\/store\.js$/ }, (a) => (a.importer.startsWith(from('public')) ? { path: from('sheet/store.js') } : null)) };
const forms = (entry, pages, options) => bundle(entry, { minify: true, lineLimit: 400, plugins: [ourStore], ...options, define: { PLMA_PUBLIC_PAGES: JSON.stringify(pages), ...options.define } });

// Google's scripts answer before a promise would, so the rules lose every async and await. Nothing in them really waits.
const atOnce = { name: 'at-once', setup: (b) => b.onLoad({ filter: /public[\\/](core|records|arrangement)\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/\b(async|await)\s+(?=[\w(\[{])/g, '') })) };

async function forSite(folder) {
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'admin.js'), await forms('sheet/forms.js', '../collections/', { format: 'esm' }));
  fs.copyFileSync(from('public/style.css'), path.join(folder, 'style.css'));
}

async function forSheet() {
  const rules = await bundle('sheet/rules.js', { format: 'iife', globalName: 'Rules', plugins: [atOnce], charset: 'utf8', define: { 'Promise.all': 'together', 'crypto.randomUUID': 'newId' } });
  const left = rules.match(/.*(\basync\b|\bawait\b|\bPromise\b|\bcrypto\.).*/);
  if (left) throw new Error('The rules still wait for something: ' + left[0].trim());
  // Google changes `...${ } //` inside a page's scripts, so they are written without backticks.
  const script = await forms('sheet/window.js', PAGES, { format: 'iife', globalName: 'PLMA', supported: { 'template-literal': false }, define: { location: 'plmaPlace' } });
  const css = read('public/style.css').replace(/@font-face\{[^}]*\}\s*/g, '');
  const fonts = 'https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@600&family=Source+Sans+3:wght@400;500;600;700&family=Source+Serif+4:wght@500;600&display=swap';
  const made = 'Made by tools/build-form.mjs in the plma-archives-system repository. Change it there, not here.';
  fs.mkdirSync(from('sheet/build'), { recursive: true });
  fs.writeFileSync(from('sheet/build/Code.gs'), `// ${made}\n\n${read('sheet/Code.gs')}\n// ---- The rules of the forms, from public/core.js, records.js, arrangement.js, fields.js, defaults.js and collections.js\n\n${rules}`);
  fs.writeFileSync(from('sheet/build/Form.html'), `<!DOCTYPE html>\n<!-- ${made} -->\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<link rel="stylesheet" href="${fonts.replaceAll('&', '&amp;')}">\n<style>\n${css}</style>\n</head>\n<body>\n${read('sheet/body.html')}<script>\n${script}</script>\n</body>\n</html>\n`);
  fs.copyFileSync(from('sheet/appsscript.json'), from('sheet/build/appsscript.json'));
}

const at = process.argv.indexOf('--site');
if (at > 0 && !process.argv[at + 1]) throw new Error('Say which folder: node tools/build-form.mjs --site folder');
await (at > 0 ? forSite(path.resolve(process.argv[at + 1])) : forSheet());
