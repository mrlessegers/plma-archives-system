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
import { LEVELS } from '../public/fields.js';

// Everything a public page may use. A record that arrives with anything else is refused, not trimmed.
export const PUBLIC_COLUMNS = ['objectid', 'part_of', 'collection_code', 'identifier', 'level', 'record_type', 'title', 'date', 'date_estimated', 'bulk_dates', 'extent', 'creator', 'archival_history', 'bio_history', 'abstract', 'description', 'arrangement', 'subject', 'location', 'language', 'rights', 'rightsstatement', 'legacy_id', 'sheet_id', 'frame_no', 'access_level'];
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
    ids.set(r.objectid, Object.fromEntries(PUBLIC_COLUMNS.map((k) => [k, r[k] || ''])));
  });
  const rows = [...ids.values()];
  rows.forEach((r, i) => { if (hiddenBecause(r, ids)) stop(`Record ${i + 1} of ${rows.length} should not be public.`); });
  for (const [id, pic] of Object.entries(pictures)) if (!ids.has(id) || !/^[\w-]{1,100}$/.test(pic)) stop('A picture does not belong to a public record.');
  const items = rows.filter((r) => r.level !== 'Fonds').length;
  if (liveCount >= 10 && items < liveCount / 2 && !allowRemoval) stop(`This update would take the site from ${liveCount} records to ${items}. If that is right, run it by hand and tick "Allow a large removal".`);
  return { approved: rows, pictures, items };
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
  if (samples && !allowRemoval && answer?.ok === true && Array.isArray(answer.approved) && !answer.approved.length) {
    fs.cpSync(fileURLToPath(new URL('../practice', import.meta.url)), folder, { recursive: true });
    return { items: 0, same: now.source === 'practice' };
  }
  const { approved, pictures, items } = checkPublic(answer, samples ? 0 : now.records, allowRemoval);
  const source = createHash('sha256').update(JSON.stringify([approved, pictures])).digest('hex');
  fs.mkdirSync(path.join(folder, 'media'), { recursive: true });
  const same = now.source === source;
  if (!same || !onlyIfNew) for (const id of new Set(Object.values(pictures))) {
    const { ok, data } = await ask(`?what=picture&id=${encodeURIComponent(id)}`);
    if (ok !== true || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(data || '')) stop('A picture could not be fetched.');
    fs.writeFileSync(path.join(folder, `media/${id}.jpg`), Buffer.from(data, 'base64'));
  }
  fs.writeFileSync(path.join(folder, 'approved.json'), JSON.stringify({ source, approved, pictures: Object.fromEntries(Object.entries(pictures).map(([r, id]) => [r, `/media/${id}.jpg`])) }));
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
