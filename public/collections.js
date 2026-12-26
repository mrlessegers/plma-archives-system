// Turns approved descriptions into the two CSV files that CollectionBuilder builds the collection pages from.
// Used by tools/export-collections.mjs. Only the columns named here ever leave the database.
import { COLLECTIONS, LEVELS, RIGHTS } from './fields.js';

// Anyone can open these pages. Why an approved record is still kept off them, or '' when it may appear. A level inherits the limits above it.
export function hiddenBecause(rec, byId) {
  for (let r = rec, i = 0; r; r = byId.get(r.part_of), i++) {
    if (r.access_level !== 'Public') return r === rec ? 'it is not marked Public' : `${r.title}, above it, is not marked Public`;
    if (r.level === 'Fonds') return '';
    if (!byId.has(r.part_of) || i > LEVELS.length) return 'the level above it is not approved yet';
  }
  return '';
}

// CollectionBuilder prints values into its pages as they are, so angle brackets are swapped for look-alikes.
const safe = (v) => String(v ?? '').replaceAll('<', '\u2039').replaceAll('>', '\u203a').replace(/\s*\r?\n\s*/g, ' ').trim();
const DCMI = { 'Photographic print': 'Image;StillImage', 'Contact sheet': 'Image;StillImage', Document: 'Text', 'Book or periodical': 'Text', 'Audio recording': 'Sound', 'Video recording': 'Image;MovingImage', 'Flag or object': 'PhysicalObject' };

// `pictures` is a Map from objectid to the address of its picture.
export function collectionFiles(approved, pictures = new Map()) {
  const byId = new Map(approved.map((r) => [r.objectid, r]));
  const shown = approved.filter((r) => !hiddenBecause(r, byId)).sort((a, b) => (a.identifier < b.identifier ? -1 : 1));
  const visible = new Set(shown.map((r) => r.objectid));
  const name = Object.fromEntries(COLLECTIONS);
  const rights = Object.fromEntries(RIGHTS);
  const clean = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, safe(v)]));
  const items = shown.filter((r) => r.level !== 'Fonds').map((r) => {
    const pic = pictures.get(r.objectid) || '';
    return clean({
      objectid: r.objectid, title: r.title, kind: r.record_type || r.level, collection: name[r.collection_code], collection_code: r.collection_code, level: r.level,
      part_of: r.part_of, identifier: r.identifier, legacy_id: r.legacy_id, date: r.date, date_note: r.date_estimated === 'Yes' ? 'Estimated date' : '', extent: r.extent, creator: r.creator,
      description: r.description, arrangement: r.arrangement, archival_history: r.archival_history, subject: r.subject.split(';').map((x) => x.trim()).filter(Boolean).join(';'), location: r.location, language: r.language,
      type: DCMI[r.record_type] || 'Collection', format: pic ? 'image/jpeg' : '', rights: r.rights, rightsstatement: r.rightsstatement, rights_name: rights[r.rightsstatement], access_level: r.access_level,
      sheet_id: visible.has(r.sheet_id) ? r.sheet_id : '', frame_no: visible.has(r.sheet_id) ? r.frame_no : '',
      display_template: pic && r.record_type ? 'image' : r.level !== 'Item' ? 'group' : 'item', object_location: pic, image_small: pic, image_thumb: pic, image_alt_text: pic ? r.title : '',
    });
  });
  const collections = COLLECTIONS.map(([code, label]) => {
    const f = byId.get(code.toLowerCase()), on = f && visible.has(f.objectid) ? f : {};
    return clean({ code, slug: code.toLowerCase(), name: label, identifier: 'PH PLMA/' + code, described: on.title ? 'yes' : '', title: on.title, date: on.date, bulk_dates: on.bulk_dates, extent: on.extent, creator: on.creator, abstract: on.abstract,
      description: on.description, bio_history: on.bio_history, archival_history: on.archival_history, arrangement: on.arrangement, language: on.language, subject: on.subject, rights: on.rights, rights_name: rights[on.rightsstatement], access_level: on.access_level,
      cover: items.find((i) => i.collection_code === code && i.image_small)?.image_small });
  });
  const cell = (v) => (/[",\r\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v);
  const COLS = ['objectid', 'title', 'kind', 'collection', 'collection_code', 'level', 'part_of', 'identifier', 'legacy_id', 'date', 'date_note', 'extent', 'creator', 'description', 'arrangement', 'archival_history', 'subject', 'location', 'language', 'type', 'format', 'rights', 'rightsstatement', 'rights_name', 'access_level', 'sheet_id', 'frame_no', 'display_template', 'object_location', 'image_small', 'image_thumb', 'image_alt_text'];
  const csv = (cols, rows) => [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\n') + '\n';
  return { items, collections, metadata: csv(COLS, items), fonds: csv(Object.keys(collections[0]), collections) };
}
