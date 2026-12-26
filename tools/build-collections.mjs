// Builds the collection pages: approved descriptions -> CSV files -> CollectionBuilder (Jekyll) -> public/collections/
//   node tools/build-collections.mjs --local    records on this computer
//   node tools/build-collections.mjs --remote   records on Cloudflare
//   node tools/build-collections.mjs --file approved.json   made-up records from a file: { "approved": [...], "pictures": { "objectid": "/media/x.jpg" } }
//   node tools/build-collections.mjs --records folder   records kept in GitHub, from a copy of their branch (public/github.js)
// --practice, after a file, builds the version shown inside the private practice copy, with the made-up records in practice/.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectionFiles } from '../public/collections.js';

const root = fileURLToPath(new URL('..', import.meta.url)), cb = path.join(root, 'collectionbuilder'), out = path.join(root, 'public/collections');
const [from, file] = process.argv.slice(2);
if (!['--local', '--remote', '--file', '--records'].includes(from)) throw new Error('Say where the records are: --local, --remote, --records folder or --file approved.json');

const query = (db, sql) => {
  const text = execFileSync('npx', ['wrangler', 'd1', 'execute', db, from, '--json', '--command', sql], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' });
  return JSON.parse(text.slice(text.indexOf('[')))[0].results;
};
let approved, pictures;
if (from === '--file') {
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  approved = saved.approved; pictures = new Map(Object.entries(saved.pictures));
} else if (from === '--records') {
  const rows = (kind) => { const f = path.join(file, `records/${kind}.json`); return fs.existsSync(f) ? Object.values(JSON.parse(fs.readFileSync(f, 'utf8'))) : []; };
  approved = rows('catalog').filter((r) => r.published).map((r) => JSON.parse(r.published));
  pictures = new Map();
  for (const p of rows('photo').sort((a, b) => a.added_at.localeCompare(b.added_at))) if (!pictures.has(p.parent)) pictures.set(p.parent, `/media/${p.id}.jpg`);
} else {
  approved = query('DB', "SELECT published FROM catalog WHERE published <> ''").map((r) => JSON.parse(r.published));
  pictures = new Map();
  for (const p of query('PHOTOS', 'SELECT id, parent_id FROM photos ORDER BY added_at')) if (!pictures.has(p.parent_id)) pictures.set(p.parent_id, `/media/${p.id}.jpg`);
}
const files = collectionFiles(approved, pictures);
fs.writeFileSync(path.join(cb, '_data/plma-metadata.csv'), files.metadata);
fs.writeFileSync(path.join(cb, '_data/plma-collections.csv'), files.fonds);

const practice = process.argv.includes('--practice');
execFileSync('bundle', ['exec', 'jekyll', 'build', '-d', out, '--config', practice ? '_config.yml,_config-practice.yml' : '_config.yml'], { cwd: cb, stdio: 'inherit', shell: process.platform === 'win32', env: { TZ: 'UTC', ...process.env, JEKYLL_ENV: 'production' } });

// Scripts written inside the pages move to files of their own, so the site's security rules can refuse any other inline script.
const ICONS = '/collections/assets/css/cb-icons.svg', icons = practice ? `<div hidden>${fs.readFileSync(path.join(out, 'assets/css/cb-icons.svg'), 'utf8').replace(/<\?xml.*?\?>/, '')}</div>` : '';
const pages = fs.readdirSync(out, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
fs.mkdirSync(path.join(out, 'assets/js/page'), { recursive: true });
for (const page of pages) {
  const up = '../'.repeat(page.split(path.sep).length - 1);
  let html = fs.readFileSync(path.join(out, page), 'utf8').replace(/<script>([\s\S]*?)<\/script>/g, (_, code) => {
    const name = `assets/js/page/${createHash('sha256').update(code).digest('hex').slice(0, 16)}.js`;
    fs.writeFileSync(path.join(out, name), code);
    return `<script src="/collections/${name}"></script>`;
  });
  // Inside the practice copy a folder address does not open its index page, and pictures cannot be borrowed from the icon file.
  if (practice) html = html.replace(/href="\/collections\/"/g, 'href="/collections/index.html"').replaceAll(ICONS, '').replace('</body>', () => icons + '</body>').replace(/(["'(])\/collections\/(?=[^"')]*)/g, (_, q) => q + (up || './'));
  if (/<script>|\son(click|submit|load|error)=/.test(html)) throw new Error(`${page} still has a script inside it.`);
  fs.writeFileSync(path.join(out, page), html);
}
if (practice) for (const f of fs.readdirSync(path.join(out, 'assets/js/page'))) {
  const p = path.join(out, 'assets/js/page', f), users = pages.filter((page) => fs.readFileSync(path.join(out, page), 'utf8').includes(f));
  const up = '../'.repeat(users[0].split(path.sep).length - 1);
  if (users.some((u) => u.split(path.sep).length !== users[0].split(path.sep).length) && fs.readFileSync(p, 'utf8').includes('/collections/')) throw new Error(`${f} is used from two folders and has fixed addresses.`);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replaceAll(ICONS, '').replaceAll('/collections/', up || './'));
}
if (practice) { fs.cpSync(path.join(root, 'practice/media'), path.join(out, 'media'), { recursive: true }); fs.copyFileSync(path.join(root, 'practice/sample-descriptions.json'), path.join(out, 'sample-descriptions.json')); }
console.log(`${files.items.length} records on ${pages.length} pages in public/collections/.`);
