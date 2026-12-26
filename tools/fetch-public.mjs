// Gets the approved records marked Public from the Google Sheet's script, checks them, and writes them to a folder for the build.
//   node tools/fetch-public.mjs https://script.google.com/macros/s/.../exec folder [address of the live built.json] [--allow-large-removal] [--only-if-new]
// With --only-if-new, pictures are not fetched when the live site already shows the same records.
// Any doubt stops here with an error, before anything is built, so the live site stays as it was.
// This runs in a public repository: its messages give counts and never a record's words.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hiddenBecause } from '../public/collections.js';
import { POST_COLUMNS, PROGRAM_COLUMNS, RICH } from '../public/posts.js';
import { cleanHtml } from '../public/richtext.js';
import { LEVELS } from '../public/fields.js';
import { HEADING_FIELDS, terms } from '../public/headings.js';

// Everything a public page may use. A record that arrives with anything else is refused, not trimmed.
export const PUBLIC_COLUMNS = ['objectid', 'part_of', 'collection_code', 'identifier', 'level', 'record_type', 'title', 'date', 'date_estimated', 'bulk_dates', 'extent', 'creator', 'archival_history', 'bio_history', 'abstract', 'description', 'arrangement', 'subject', 'theme', 'sub_theme', 'lcsh', 'people', 'organizations', 'administration', 'location', 'language', 'rights', 'rightsstatement', 'legacy_id', 'sheet_id', 'frame_no', 'access_level'];
export const HEADING_COLUMNS = ['kind', 'heading', 'use_for', 'note', 'broader', 'related', 'source', 'uri'];
const stop = (why) => { throw new Error(`Nothing was changed on the site. ${why}`); };

export function checkPublic(answer, liveCount = 0, allowRemoval = false) {
  if (answer?.ok !== true || !Array.isArray(answer.approved) || !answer.pictures || typeof answer.pictures !== 'object') stop('The Google Sheet did not send a proper list of records.');
  const { approved, pictures } = answer, ids = new Map();
  if (!approved.length && !allowRemoval) stop('The Google Sheet sent no public records. If that is right, run it by hand and tick "Allow a large removal".');
  approved.forEach((r, i) => {
    const at = `Record ${i + 1} of ${approved.length}`;
    if (!r || typeof r !== 'object' || !/^[a-z][a-z0-9_]{0,99}$/.test(r.objectid || '')) stop(`${at} has no usable ID.`);
    if (ids.has(r.objectid)) stop(`${at} has the same ID as another one.`);
    if (Object.keys(r).some((k) => !PUBLIC_COLUMNS.includes(k))) stop(`${at} came with a column that is not for the public.`);
    if (Object.values(r).some((v) => typeof v !== 'string')) stop(`${at} has an answer that is not text.`);
    if (!LEVELS.includes(r.level) || !r.title || !r.identifier) stop(`${at} has no level, title or reference code.`);
    // The code becomes the address of the collection's page, and every ID starts with it.
    const code = r.collection_code || '';
    if (!/^[A-Z]{2,8}$/.test(code) || (r.level === 'Fonds' ? r.objectid !== code.toLowerCase() : !r.objectid.startsWith(code.toLowerCase() + '_'))) stop(`${at} has a collection code that does not fit its ID.`);
    ids.set(r.objectid, Object.fromEntries(PUBLIC_COLUMNS.map((k) => [k, r[k] || ''])));
  });
  const rows = [...ids.values()];
  rows.forEach((r, i) => { if (hiddenBecause(r, ids)) stop(`Record ${i + 1} of ${rows.length} should not be public.`); });
  for (const [id, pic] of Object.entries(pictures)) if (!ids.has(id) || !/^[\w-]{1,100}$/.test(pic)) stop('A picture does not belong to a public record.');
  const headings = checkHeadings(answer.headings ?? [], rows);
  const items = rows.filter((r) => r.level !== 'Fonds').length;
  if (liveCount >= 10 && items < liveCount / 2 && !allowRemoval) stop(`This update would take the site from ${liveCount} records to ${items}. If that is right, run it by hand and tick "Allow a large removal".`);
  const posts = checkEntries(answer.posts ?? [], POST_COLUMNS, /^NW-\d+$/, 'Post'), programs = checkEntries(answer.programs ?? [], PROGRAM_COLUMNS, /^PP-\d+$/, 'Program');
  return { approved: rows, pictures, headings, items, posts, programs };
}

// News, announcements and programs. Their formatted text is cleaned again here, so the build never trusts the answer.
function checkEntries(list, columns, pattern, word) {
  if (!Array.isArray(list)) stop('The news and programs did not come as a list.');
  const seen = new Set();
  return list.map((e, i) => {
    const at = `${word} ${i + 1} of ${list.length}`;
    if (!e || typeof e !== 'object' || !pattern.test(e.id || '') || seen.has(e.id) || !e.title) stop(`${at} has no usable ID or title.`);
    seen.add(e.id);
    if (Object.keys(e).some((k) => k !== 'photos' && !columns.includes(k)) || columns.some((k) => typeof (e[k] ?? '') !== 'string')) stop(`${at} came with something that is not for the public.`);
    if (!Array.isArray(e.photos) || e.photos.some((p) => typeof p !== 'string' || !/^[\w-]{1,100}$/.test(p))) stop(`${at} has a photo that cannot be used.`);
    return { ...Object.fromEntries(columns.map((k) => [k, RICH.includes(k) ? cleanHtml(e[k]) : e[k] ?? ''])), photos: e.photos };
  });
}

// A name may be public only because a public record uses it. So every heading must be on one of these records, and every
// theme, sub-theme and name on these records must be on the list.
function checkHeadings(list, rows) {
  if (!Array.isArray(list)) stop('The subject headings did not come as a list.');
  const known = new Map(), used = new Set(rows.flatMap((r) => HEADING_FIELDS.flatMap((k) => terms(r[k]).map((n) => k + '|' + n))));
  list.forEach((h, i) => {
    const at = `Subject heading ${i + 1} of ${list.length}`;
    if (!h || typeof h !== 'object' || !HEADING_FIELDS.includes(h.kind) || typeof h.heading !== 'string' || !h.heading.trim() || /[;\n]/.test(h.heading)) stop(`${at} has no usable kind or name.`);
    if (Object.keys(h).some((k) => !HEADING_COLUMNS.includes(k)) || Object.values(h).some((v) => typeof v !== 'string')) stop(`${at} came with something that is not for the public.`);
    if (![...(h.kind === 'lcsh' ? [] : ['PLMA']), ...(['lcsh', 'people', 'organizations', 'location'].includes(h.kind) ? ['LC'] : []), ''].includes(h.source || '')) stop(`${at} has a source that does not fit its kind.`);
    if (h.uri && !/^https?:\/\/id\.loc\.gov\/authorities\/[\w./-]+$/.test(h.uri)) stop(`${at} has an address that is not at id.loc.gov.`);
    if (known.has(h.kind + '|' + h.heading)) stop(`${at} is on the list twice.`);
    known.set(h.kind + '|' + h.heading, Object.fromEntries(HEADING_COLUMNS.map((k) => [k, h[k] || ''])));
  });
  // A place typed before there was a list may still be on a record.
  for (const key of used) if (!known.has(key) && !key.startsWith('location|')) stop('A record has a theme or name that is not on the list of subject headings.');
  const above = new Set([...known].filter(([key, h]) => h.kind === 'sub_theme' && used.has(key)).flatMap(([, h]) => terms(h.broader).map((n) => 'theme|' + n)));
  [...known].forEach(([key, h], i) => {
    if (!used.has(key) && !above.has(key)) stop(`Subject heading ${i + 1} of ${list.length} is not on any public record.`);
    if ([...terms(h.broader), ...terms(h.related)].some((n) => !HEADING_FIELDS.some((k) => known.has(k + '|' + n)))) stop(`Subject heading ${i + 1} of ${list.length} points to one that is not public.`);
  });
  return [...known.values()];
}

export async function fetchPublic(address, folder, { live = '', allowRemoval = false, onlyIfNew = false, get = fetch } = {}) {
  const ask = async (query) => {
    for (let tries = 1; ; tries++) {
      try { const r = await get(address + query, { signal: AbortSignal.timeout(90_000) }); return await r.json(); } catch { if (tries === 3) stop('The Google Sheet did not answer.'); await new Promise((r) => setTimeout(r, tries * 2000)); }
    }
  };
  let now = {}, samples = false;
  if (live) { try { const r = await get(live, { cache: 'no-store' }); if (r.ok) { now = await r.json(); samples = !now.source || now.source === 'practice'; } } catch { /* the first build has no live site to compare with */ } }
  const answer = await ask('?what=public');
  // Until the Sheet has its first public record, the site keeps showing the made-up ones. It never goes back to them.
  if (samples && !allowRemoval && answer?.ok === true && Array.isArray(answer.approved) && !answer.approved.length && !answer.posts?.length && !answer.programs?.length) {
    fs.cpSync(fileURLToPath(new URL('../practice', import.meta.url)), folder, { recursive: true });
    return { items: 0, same: now.source === 'practice' };
  }
  const { approved, pictures, headings, items, posts, programs } = checkPublic(answer, samples ? 0 : now.records, allowRemoval), entries = posts.concat(programs);
  const source = createHash('sha256').update(JSON.stringify([approved, pictures, headings, ...(entries.length ? [posts, programs] : [])])).digest('hex');
  fs.mkdirSync(path.join(folder, 'media'), { recursive: true });
  const same = now.source === source;
  if (!same || !onlyIfNew) for (const id of new Set([...Object.values(pictures), ...entries.flatMap((e) => e.photos)])) {
    const { ok, data } = await ask(`?what=picture&id=${encodeURIComponent(id)}`);
    if (ok !== true || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(data || '')) stop('A picture could not be fetched.');
    fs.writeFileSync(path.join(folder, `media/${id}.jpg`), Buffer.from(data, 'base64'));
  }
  fs.writeFileSync(path.join(folder, 'approved.json'), JSON.stringify({ source, approved, headings, posts, programs, pictures: Object.fromEntries(Object.entries(pictures).map(([r, id]) => [r, `/media/${id}.jpg`])) }));
  return { items, same };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [address, folder, live] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  try {
    const { items, same } = await fetchPublic(address, folder, { live, allowRemoval: process.argv.includes('--allow-large-removal'), onlyIfNew: process.argv.includes('--only-if-new') });
    console.log(`${items || 'No'} public records in the Sheet. ${same ? 'They are the same as on the site.' : 'The site needs an update.'}`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `same=${same}\n`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
