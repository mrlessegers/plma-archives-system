// Builds a demo of the whole system into demo-out/ : the public pages and the admin side, filled with made-up records
// that live only in the visitor's browser (site/demo/runtime.js). The real Google Sheet is never asked or written.
//   node tools/build-demo.mjs /site-name
// It uses preview/ on the way, so run it before building the real site, or move preview/ aside first.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPublic } from './fetch-public.mjs';
import { seed, snapshot } from './demo-seed.mjs';

const site = process.argv[2];
if (!/^\/[\w.-]+$/.test(site || '')) throw new Error('Use: node tools/build-demo.mjs /site-name');
const root = fileURLToPath(new URL('..', import.meta.url)), from = (p) => path.join(root, p), read = (p) => fs.readFileSync(from(p), 'utf8');
const base = site + '/demo', out = from('demo-out'), to = (p) => path.join(out, p), run = (...args) => execFileSync('node', args, { cwd: root, stdio: 'inherit' });

run('tools/build-form.mjs');
const sheet = seed(), saved = fs.mkdtempSync(path.join(os.tmpdir(), 'plma-demo-'));
await fetchPublic('https://demo.invalid/', saved, { get: async (address) => ({ ok: true, json: async () => sheet.ask(Object.fromEntries(new URL(address).searchParams)) }) });
run('tools/build-site.mjs', base, 'https://script.google.com/macros/s/demo/exec', saved);
fs.rmSync(out, { recursive: true, force: true });
fs.renameSync(from('preview'), out);
fs.rmSync(saved, { recursive: true, force: true });
for (const f of ['sign-in.html', 'sign-in.js', 'volunteers', 'admin/admin.js', 'admin/start.js', '404.html', '.nojekyll']) fs.rmSync(to(f), { recursive: true, force: true });

// The stand-in: the Sheet's script, the made-up records, and what joins them to the pages.
const script = `window.PLMA_SCRIPT = function (SpreadsheetApp, LockService, PropertiesService, Session, ContentService, Utilities, Drive, ScriptApp, UrlFetchApp) {\n${read('sheet/build/Code.gs')}\nreturn { formCall: formCall, doPost: doPost };\n};\n`;
const stand = [read('site/demo/runtime.js'), script, `window.PLMA_SEED = ${JSON.stringify(snapshot(sheet)).replace(/</g, '\\u003c')};\n`].join('\n');
fs.writeFileSync(to('demo-sheet.js'), stand);
fs.writeFileSync(to('staff.js'), `${stand}\nwindow.PLMA_DEMO_ADMIN = ${JSON.stringify(base + '/admin/')};\n${read('site/demo/public.js')}`);

// The admin side is the Sheet's own window, as one page.
const form = read('sheet/build/Form.html'), app = form.slice(form.lastIndexOf('<script>') + 8, form.lastIndexOf('</script>')).replaceAll(`https://mrlessegers.github.io${site}/collections/`, `${base}/collections/`);
fs.writeFileSync(to('admin/app.js'), app);
fs.copyFileSync(from('site/demo/start.js'), to('admin/start.js'));
fs.writeFileSync(to('admin/index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>Demo - Philippine Labor Movement Archive</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="demo-bar">Demo with made-up records. Nothing is saved to the real archive. <a href="${base}/collections/">Public pages</a> <button type="button" class="lnk" id="demo-reset">Start over</button></div>
${read('sheet/body.html')}
<script src="../demo-sheet.js"></script>
<script src="app.js"></script>
<script src="start.js"></script>
</body>
</html>
`);
fs.appendFileSync(to('admin/style.css'), '\n.demo-bar{font-family:"Source Sans 3",sans-serif;background:#F3E3C3;color:#4A3A12;font-size:14px;padding:8px 24px;display:flex;flex-wrap:wrap;gap:4px 16px}\n');
fs.writeFileSync(to('index.html'), `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Demo - Philippine Labor Movement Archive</title><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0; url=collections/"></head><body><a href="collections/">Demo</a></body></html>\n`);
console.log('The demo is in demo-out/.');
