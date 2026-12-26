import { cleanHtml } from './richtext.js';
import { administrationFor } from './administrations.js';
import { SITES } from './defaults.js';

// Every form, table, printed record and CSV column is made from the lists in this file.
// Adding a field also needs a new column: add a migration, then run the tests.

export const COLLECTIONS = [
  ['BB', 'Boy Bagwis Collection'],
  ['KMU', 'KMU Collection'],
  ['EILER', 'EILER Collection'],
  ['MDM', 'MayDay Multimedia Collection'],
  ['PISTON', 'PISTON Collection'],
  ['TAMBISAN', 'Tambisan sa Sining Collection'],
];
const FIRST = COLLECTIONS.length, NAMES = COLLECTIONS.map((c) => c[1]);
// The collections that came later are saved as records: the code is the ID. Every list in the forms and pages follows these two.
export function useCollections(rows) {
  const first = COLLECTIONS.slice(0, FIRST), later = rows.filter((r) => /^[A-Z]{2,8}$/.test(r.id) && r.name && !first.some((c) => c[0] === r.id)).map((r) => [r.id, r.name]).sort((a, b) => (a[1] < b[1] ? -1 : 1));
  COLLECTIONS.splice(FIRST, COLLECTIONS.length, ...later);
  NAMES.splice(0, NAMES.length, ...COLLECTIONS.map((c) => c[1]));
}
export const isAdded = (code) => COLLECTIONS.findIndex((c) => c[0] === code) >= FIRST;
// Codes that would clash with the name of a page.
const RESERVED = ['INDEX', 'HOME', 'BROWSE', 'PHOTOS', 'SEARCH', 'ABOUT', 'SUBJECTS', 'TIMELINE', 'HEADINGS', 'ITEMS', 'ASSETS', 'MEDIA', 'DATA', 'MAP', 'ADMIN', 'REQUEST'];
const NEW = '*new';
export const NEW_COLLECTION = [NEW, '+ A new collection'];
// The name and code of a new collection, tidied, and what is wrong with them.
export function checkCollection(input) {
  const name = String(input?.name ?? '').replace(/\s+/g, ' ').trim(), code = String(input?.code ?? '').trim().toUpperCase(), errors = nameErrors(name);
  if (!/^[A-Z]{2,8}$/.test(code)) errors.new_code = 'Use 2 to 8 letters, without spaces or numbers.';
  else if (COLLECTIONS.some((c) => c[0] === code)) errors.new_code = `${code} is already the code of the ${collectionName(code)}.`;
  else if (RESERVED.includes(code)) errors.new_code = 'This word is used for a page. Pick another code.';
  return { name, code, errors };
}
export function nameErrors(name, self) {
  if (!name) return { new_name: 'Fill this in.' };
  if (name.length > 80 || /[<>";]/.test(name)) return { new_name: 'Use up to 80 letters, without < > " or ;' };
  return COLLECTIONS.some((c) => c[0] !== self && c[1].toLowerCase() === name.toLowerCase()) ? { new_name: 'This collection is already on the list.' } : {};
}
// A first idea for the code: the initials, or the start of a single word.
export function suggestCode(name) {
  const all = name.normalize('NFD').toUpperCase().split(/[^A-Z\u0300-\u036f]+/).map((w) => w.replace(/[^A-Z]/g, '')).filter((w) => w && !['COLLECTION', 'THE', 'OF', 'AND', 'FOR', 'NG', 'MGA'].includes(w));
  const code = (all.length > 1 ? all.map((w) => w[0]).join('') : all[0] || '').slice(0, 8);
  return checkCollection({ name: '-', code }).errors.new_code ? '' : code;
}
export const collectionName = (code) => (COLLECTIONS.find((c) => c[0] === code) || [code, code])[1];

const FORMATS = ['Documents', 'Photographs (prints)', 'Negatives', 'Books and periodicals', 'Audio', 'Video', 'Objects', 'Digital files'];
const CONDITION = ['Good', 'Fair', 'Poor', 'Needs conservation', 'Urgent'];
const RATING = ['1', '2', '3', '4', '5'];

// type: text, area, date, int, select, checks, year. "checks" values are saved as "Mold; Pests".
export const ACCESSION = [
  { title: 'Identification', fields: [
    { name: 'collection_code', label: 'Collection', type: 'select', options: COLLECTIONS, required: true },
    { name: 'date_received', label: 'Date received', type: 'date', required: true },
    { name: 'received_by', label: 'Received by', type: 'person', required: true },
  ] },
  { title: 'Source', std: 'ISAD(G) 3.2.4', fields: [
    { name: 'source_name', label: 'Donor or source', type: 'text', required: true, hint: 'Name only. Keep phone numbers and addresses in the staff file.' },
    { name: 'method', label: 'How it was acquired', type: 'select', options: ['Donation', 'Transfer', 'Deposit (loan)', 'Purchase'], required: true },
    { name: 'immediate_source', label: 'Who handed it over', type: 'text' },
    { name: 'custodial_history', label: 'Who kept it before', type: 'area' },
    { name: 'prior_location', label: 'Where it was kept before transfer', type: 'area', hint: 'For example: Box 1 was the office cabinet, drawer 1.' },
    { name: 'order_received', label: 'Order it arrived in', type: 'area', hint: 'For example: letters filed by date, photos loose.' },
  ] },
  { title: 'Extent and formats', std: 'ISAD(G) 3.1.5', fields: [
    { name: 'extent_received', label: 'Extent received', type: 'text', required: true, hint: 'For example: 5 boxes and 1 rolled banner.' },
    { name: 'formats_included', label: 'Formats included', type: 'checks', options: FORMATS },
    { name: 'av_extent', label: 'Audio and video, counted per format', type: 'text', hint: 'For example: 4 audio cassettes, 2 Betamax tapes.' },
    { name: 'digital_carriers', label: 'Digital carriers', type: 'text', hint: 'For example: 3 CDs, 1 flash drive.' },
    { name: 'temp_location', label: 'Where the boxes are now', type: 'text' },
  ] },
  { title: 'Condition on arrival', note: 'Inspect at once, even if there is no deed of gift yet. Isolate only the affected material and do not rearrange anything.', fields: [
    { name: 'condition_on_arrival', label: 'What you found', type: 'checks', options: ['None seen', 'Mold', 'Pests', 'Water damage', 'Heavy dirt', 'Broken boxes'], exclusive: 'None seen', hint: 'Leave blank if nobody has checked yet.' },
    { name: 'condition_notes', label: 'Condition notes', type: 'area' },
    { name: 'stabilization', label: 'What was done to make it safe', type: 'area', hint: 'For example: 2 broken boxes replaced, loose papers put in folders in their existing order.' },
  ] },
  { title: 'Agreement and access', std: 'ISAD(G) 3.4.1', fields: [
    { name: 'deed_of_gift', label: 'Deed of gift', type: 'select', options: ['Not yet signed', 'Signed', 'Not needed (internal transfer)'], required: true },
    { name: 'initial_access', label: 'Who may see it for now', type: 'select', options: ['Staff only', 'Approved researchers'], required: true, default: 'Staff only' },
    { name: 'donor_restrictions', label: 'Donor restrictions', type: 'area' },
    { name: 'use_restrictions', label: 'Copyright and copying terms', type: 'area' },
  ] },
  { title: 'Appraisal and survey', std: 'ISAD(G) 3.3.2', fields: [
    { name: 'appraisal_notes', label: 'Appraisal decision and notes', type: 'area' },
    { name: 'packing_decisions', label: 'Decisions made while packing', type: 'area', hint: 'For example: duplicate printed leaflets were not taken.' },
    { name: 'survey_notes', label: 'Survey notes', type: 'area', hint: 'Content, context and languages. Survey without rearranging.' },
    { name: 'privacy_concerns', label: 'Privacy or legal concerns', type: 'area', hint: 'Say what kind of concern it is. Do not copy the private details here.' },
  ] },
  { title: 'Assessment', note: 'Rate from 1 (needs the most work, or lowest value) to 5 (best). Leave blank if not assessed yet.', fields: [
    { name: 'rating_condition', label: 'Physical condition', type: 'select', options: RATING },
    { name: 'rating_housing', label: 'Quality of housing', type: 'select', options: RATING },
    { name: 'rating_physical_access', label: 'Physical access', type: 'select', options: RATING },
    { name: 'rating_intellectual_access', label: 'Intellectual access', type: 'select', options: RATING },
    { name: 'rating_research_value', label: 'Research value', type: 'select', options: RATING },
    { name: 'open_after_accession', label: 'Can it open after accessioning?', type: 'select', options: ['Yes, at Level 1 (collection record)', 'No, it needs processing'] },
  ] },
];

export const BULK = [
  { title: 'Bulk count', note: 'A quick walk past every box in this accession. Do not open folders or sort anything.', fields: [
    { name: 'box_count', label: 'Number of boxes counted', type: 'int', required: true },
    { name: 'rough_extent', label: 'Rough extent', type: 'text', required: true, hint: 'For example: 5 boxes, about 2 shelves.' },
    { name: 'overall_condition', label: 'Overall condition', type: 'select', options: CONDITION, required: true },
    { name: 'priority', label: 'Priority', type: 'select', options: ['Inventory first', 'Normal', 'Low', 'At risk: digitize first'], required: true, default: 'Normal' },
    { name: 'formats_seen', label: 'Formats seen', type: 'checks', options: FORMATS },
    { name: 'notes', label: 'Notes from the walk-through', type: 'area' },
    { name: 'counted_by', label: 'Counted by', type: 'person', required: true },
    { name: 'date_counted', label: 'Date counted', type: 'date', required: true },
  ] },
];

export const BOX = [
  { title: 'Which box', fields: [
    { name: 'box_no', label: 'Box number', type: 'int', required: true, fixed: true, hint: 'Numbers run across the whole collection. Change it only if the box already has one.' },
    { name: 'sub_collection', label: 'Sub-collection', type: 'text' },
    { name: 'site', label: 'Site', type: 'select', options: null, required: true, hint: 'Add or change places in Volunteer program > Locations.' },
    { name: 'shelf_location', label: 'Room and shelf', type: 'text', required: true },
  ] },
  { title: 'What is in it', std: 'ISAD(G) 3.1.3, 3.1.5', fields: [
    { name: 'container_type', label: 'Container', type: 'select', options: ['Box', 'Folder', 'Album', 'Negative sleeve', 'Tape case', 'Flat file', 'Roll'], required: true, default: 'Box' },
    { name: 'main_format', label: 'Main format', type: 'select', options: [...FORMATS, 'Mixed'], required: true },
    { name: 'date_earliest', label: 'Earliest date', type: 'year', hint: '1986, 198X or 1986-05-01. Blank if undated.' },
    { name: 'date_latest', label: 'Latest date', type: 'year', hint: 'Same as above.' },
    { name: 'quantity', label: 'How many', type: 'int' },
    { name: 'counted_as', label: 'Counted as', type: 'select', options: ['Items', 'Folders', 'Linear cm'] },
    { name: 'contents_summary', label: 'Contents summary', type: 'area', required: true, hint: 'One or two lines in your own words.' },
    { name: 'arrangement_found', label: 'Arrangement as found', type: 'select', options: ['Original order kept', 'Partly ordered', 'No order', 'Not known'] },
  ] },
  { title: 'Condition and handling', fields: [
    { name: 'condition', label: 'Overall condition', type: 'select', options: CONDITION, required: true },
    { name: 'hazards', label: 'Problems seen', type: 'checks', options: ['Mold', 'Pests', 'Water damage', 'Vinegar smell', 'Brittle paper', 'Needs rehousing'] },
    { name: 'access_limit', label: 'Who may see it (first guess)', type: 'select', options: ['Staff only', 'Approved researchers', 'Not sure'], required: true, default: 'Staff only' },
    { name: 'staff_flag', label: 'Flag for staff', type: 'select', options: ['None', 'Possible duplicate', 'Review for disposal', 'Urgent: digitize first', 'Sensitive content', 'For reprocessing'] },
  ] },
  { title: 'Next level of listing', fields: [
    { name: 'listing_method', label: 'List this box by', type: 'select', options: ['Count only', 'Folder list', 'Item list'], required: true, hint: 'Photographs usually go by folder. Audio, video and objects go by item. This is the main way only: any box can also take folders and single items.' },
    { name: 'inventoried_by', label: 'Inventoried by', type: 'person', required: true },
    { name: 'date_inventoried', label: 'Date inventoried', type: 'date', required: true },
  ] },
];

// Descriptions follow the ISAD(G) areas. "LEVELS" runs from the top of the finding aid to the bottom.
export const LEVELS = ['Fonds', 'Series', 'Sub-series', 'File', 'Item'];
const RECORD_TYPES = ['Photographic print', 'Contact sheet', 'Document', 'Book or periodical', 'Audio recording', 'Video recording', 'Flag or object'];
export const RIGHTS = [
  ['http://rightsstatements.org/vocab/CNE/1.0/', 'Copyright not evaluated'],
  ['http://rightsstatements.org/vocab/InC/1.0/', 'In copyright'],
  ['http://rightsstatements.org/vocab/NKC/1.0/', 'No known copyright'],
];
// Filled in by the headings above it: what is missing from a list and waits for an admin. See heading-lists.js.
const WANTED = { name: 'wanted', label: 'Headings waiting for an admin', type: 'wanted' };
export const CATALOG = [
  { title: 'Identity statement', std: 'ISAD(G) 3.1', fields: [
    { name: 'level', label: 'Level of description', type: 'select', options: [['Fonds', 'Collection (fonds)'], 'Series', 'Sub-series', 'File', ['Item', 'Item (rare)']], required: true, fixed: true },
    { name: 'record_code', label: 'Its own short code', type: 'text', required: true, fixed: true, hint: 'Letters and numbers only, such as PH, 1 or 00042. It is added to the reference code above it and cannot change later.' },
    { name: 'record_type', label: 'What it is', type: 'select', options: RECORD_TYPES, hint: 'For items and contact sheets. A contact sheet is described as a File. Leave blank for any other series or file.' },
    { name: 'title', label: 'Title', type: 'text', required: true, hint: 'Short and useful. Keep the original language; add a translation. Never put a restriction in the title.' },
    { name: 'date', label: 'Date', type: 'text', hint: '1986, 198X, 1986-05-01, or a span such as 1986/1992.' },
    { name: 'date_estimated', label: 'Is the date an estimate?', type: 'select', options: ['No', 'Yes'] },
    { name: 'bulk_dates', label: 'Bulk dates (collection level)', type: 'text', hint: 'For example: 1986 to 1992.' },
    { name: 'extent', label: 'Extent and medium', type: 'text', hint: 'For example: 1 photographic print, gelatin silver.' },
  ] },
  { title: 'Context', std: 'ISAD(G) 3.2', fields: [
    { name: 'creator', label: 'Name of creator', type: 'text', hint: 'Write "Unknown photographer" if nobody knows.' },
    { name: 'archival_history', label: 'Archival history', type: 'area', hint: 'How it came to PLMA. The public can read this, so leave out private details about donors.' },
    { name: 'bio_history', label: 'Biographical or historical note', type: 'area', hint: 'Brief and verifiable. Do not assume how someone identifies.' },
  ] },
  { title: 'Content and structure', std: 'ISAD(G) 3.3', fields: [
    { name: 'abstract', label: 'Abstract (collection level)', type: 'area', hint: '3 to 5 sentences.' },
    { name: 'description', label: 'Scope and content', type: 'area', hint: 'General first, then specific: what is here, its context, and what is missing.' },
    { name: 'arrangement', label: 'Arrangement and processing information', type: 'area' },
    { name: 'theme', label: 'General Theme', type: 'heading', heads: 'theme', many: true },
    { name: 'sub_theme', label: 'Sub-Theme', type: 'heading', heads: 'sub_theme', many: true },
    { name: 'lcsh', label: 'Subject Headings (Library of Congress)', type: 'heading', heads: 'lcsh', many: true, hint: 'Each one is linked to its page at the Library of Congress.' },
    { name: 'people', label: 'Personalities', type: 'heading', heads: 'people', many: true, hint: 'Named persons, linked to the Library of Congress when it has them. Everyone sees these names once the record is approved and Public. Never guess who someone is.' },
    { name: 'organizations', label: 'Organizations', type: 'heading', heads: 'organizations', many: true, hint: 'Unions, alliances and other groups, linked to the Library of Congress when it has them.' },
    WANTED,
    { name: 'subject', label: 'Other subjects (TGM)', type: 'text', hint: 'Separate them with a semicolon: Demonstrations; Labor unions.' },
    { name: 'location', label: 'Place / Location', type: 'heading', heads: 'location', many: true, hint: 'Where the photograph was taken, or the place the material is about. Pick from the list.' },
    { name: 'administration', label: 'Presidential Administration', type: 'administration', hint: 'Filled in from the date.' },
  ] },
  { title: 'Conditions of access and use', std: 'ISAD(G) 3.4', fields: [
    { name: 'access_level', label: 'Who may see it', type: 'select', options: ['Staff only', 'Approved researchers', 'Public'], required: true, hint: 'Public: anyone can see it once it is approved, if every level above it is Public too. The other two stay behind the admin login.' },
    { name: 'restriction_end', label: 'Restriction ends on', type: 'date' },
    { name: 'restriction_reason', label: 'Why it is restricted', type: 'text', hint: 'Staff only see this.' },
    { name: 'rightsstatement', label: 'Rights (RightsStatements.org)', type: 'select', options: RIGHTS },
    { name: 'rights', label: 'Rights note', type: 'text' },
    { name: 'language', label: 'Language and script', type: 'text', hint: 'For example: Filipino; English.' },
    { name: 'condition', label: 'Condition', type: 'select', options: CONDITION },
  ] },
  { title: 'Allied materials and PLMA inventory', std: 'ISAD(G) 3.5', fields: [
    { name: 'sheet_id', label: 'Contact sheet it was printed from', type: 'select', options: null, hint: 'For prints. Leave blank if unknown.' },
    { name: 'frame_no', label: 'Frame number', type: 'text' },
    { name: 'legacy_id', label: 'Old ID', type: 'text' },
    { name: 'current_location', label: 'Box and shelf', type: 'text', hint: 'Staff only see this.' },
    { name: 'digitization_status', label: 'Digitization', type: 'select', options: ['Not digitized', 'Scanned', 'Scanned and checked'], hint: 'A contact sheet must be scanned before it is described.' },
  ] },
  { title: 'Notes', std: 'ISAD(G) 3.6', fields: [
    { name: 'notes', label: 'Notes', type: 'area', hint: 'Anything that fits nowhere else, such as writing on the back, doubts, or where a fact comes from. Staff only see this.' },
  ] },
];

// ---- Inventory below the box. The folder columns are PLMA's own box and folder inventory notes.
const DATE_HINT = '1986, 198X or 1986-05-01. Leave blank if undated.';
const FLAGS = ['None', 'Possible duplicate', 'Review for disposal', 'Urgent: digitize first', 'Sensitive content'];
// The photo questions are PLMA's own format. So are the document ones: title, type, number and the monitoring.
// `only` says for which folders a question is asked, `optional` where it may stay empty, and `more` where it goes under More details.
export const HOLDS = ['Photographs', 'Documents', 'Photographs and documents'];
const [PHOTOS, PAPERS, BOTH] = HOLDS;
export const holdsFor = (format) => (format === 'Documents' ? PAPERS : format === 'Mixed' ? BOTH : PHOTOS);
export const holdsOf = (r) => r?.holds || PHOTOS; // folders listed before this question was asked
export const isAsked = (f, r) => !f.only || f.only.includes(holdsOf(r));
export const isRequired = (f, r) => !!f.required && isAsked(f, r) && !f.optional?.includes(holdsOf(r));
export const FOLDER = [
  { title: 'Folder', fields: [
    { name: 'holds', label: 'What the folder holds', type: 'select', options: HOLDS, hint: 'The questions below change with this.' },
    { name: 'record_group', label: 'Record Group No.', type: 'text', only: [PHOTOS, BOTH] },
    { name: 'folder_title', label: 'Title', type: 'text', only: [PAPERS, BOTH], required: true },
    { name: 'doc_type', label: 'Type', type: 'text', only: [PAPERS, BOTH], hint: 'The kind of documents, such as letters, minutes, reports or leaflets.' },
    { name: 'doc_count', label: 'Number', type: 'int', only: [PAPERS, BOTH], hint: 'How many documents are in the folder.' },
    // `later`: an imported row may be saved without it, and is then marked as needing an answer. These two only record a decision.
    { name: 'time_value', label: 'Time Value', type: 'select', options: ['Temporary', 'Permanent'], short: { t: 'Temporary', p: 'Permanent' }, only: [PAPERS, BOTH], required: true, later: true },
    { name: 'retention_period', label: 'Retention Period', type: 'text', only: [PAPERS, BOTH], required: true, later: true, hint: 'How long a temporary record is kept, such as 5 years. A permanent record has no limit.' },
    { name: 'theme', label: 'General Theme', type: 'heading', heads: 'theme', required: true, optional: [PAPERS], more: [PAPERS] },
    { name: 'sub_theme', label: 'Particulars 1 (Sub-Theme)', type: 'heading', heads: 'sub_theme', more: [PAPERS] },
    { name: 'lcsh', label: 'LC Subject Headings', type: 'heading', heads: 'lcsh', many: true, more: [PAPERS], hint: 'From the Library of Congress.' },
    { name: 'event_detail', label: 'Particulars 2 (Event Detail)', type: 'text', only: [PHOTOS, BOTH], hint: 'What event, as specific as you can.' },
    { name: 'people', label: 'Personalities / Organizations of Note', type: 'heading', heads: 'people', also: ['organizations'], many: true, more: [PAPERS] },
    WANTED,
    { name: 'photo_count', label: 'No. of Photographs', type: 'int', only: [PHOTOS, BOTH] },
    { name: 'year', label: 'Year', type: 'text', more: [PAPERS], hint: '1986, 198X, 1990-1994, or ud for undated.' },
    { name: 'month', label: 'Month', type: 'text', more: [PAPERS], hint: 'AUG, a range such as AUG-SEP, or ud.' },
    { name: 'day', label: 'Day', type: 'text', more: [PAPERS], hint: '20, 11-12, various or ud.' },
    { name: 'enclosure_label', label: 'Label on Original Enclosure', type: 'text', more: [PAPERS], hint: 'Copy it exactly. Leave blank if there is none.' },
    { name: 'restrictions', staffOnly: true, label: 'Condition or restrictions', type: 'area', only: [PAPERS, BOTH], hint: 'Damage, or personal or sensitive information. Staff only. Do not copy the private details here.' },
    { name: 'monitoring', label: 'Status', type: 'select', options: ['Not started', 'In progress', 'Partial', 'Completed', 'For reprocessing'], only: [PAPERS, BOTH] },
    { name: 'sorted_by', label: 'Sorted By', type: 'person' },
    { name: 'sort_date', label: 'Sort Date', type: 'date' },
    { name: 'entry_no', label: 'Entry No.', type: 'text', auto: true },
    { name: 'encoded_by', label: 'Encoded By', type: 'text', auto: true },
    { name: 'encode_date', label: 'Encode Date', type: 'date', auto: true },
    { name: 'notes', label: 'Archivist Notes', type: 'area', more: [PAPERS] },
  ] },
];
export const SHEET = [
  { title: 'Negative sleeve or contact sheet', note: 'One entry for each sleeve, which becomes one contact sheet. Add a photo of the sleeve below.', fields: [
    { name: 'label_text', label: 'Title or label on the sleeve', type: 'area', required: true, hint: 'Copy it exactly, even if it is only a box number and a date.' },
    { name: 'strips', label: 'Total number of negative strips', type: 'int', required: true },
    { name: 'next_step', label: 'Next step', type: 'select', options: ['For scanning', 'For A-D testing', 'For description', 'Rehouse first'], default: 'For scanning' },
    { name: 'legacy_id', label: 'Old ID', type: 'text', hint: 'For example, the ID it has in the earlier negatives database.' },
    { name: 'date', label: 'Date', type: 'year', hint: DATE_HINT },
    { name: 'notes', label: 'Notes', type: 'area' },
  ] },
];
export const AV = [
  { title: 'Item', note: 'Copy the label exactly as written. Leave a field blank if you do not know; do not type N/A. Do not play a tape to check it.', fields: [
    { name: 'media_format', label: 'Physical media format', type: 'select', options: ['Betamax', 'VHS', 'U-matic', 'Video8 / Hi8', 'MiniDV', 'Audio cassette', 'Open reel audio', 'VCD / DVD', 'Other'], required: true },
    { name: 'legacy_id', label: 'Old identifier', type: 'text', hint: 'Number or code already on the item.' },
  ] },
  { title: 'Label and content', fields: [
    { name: 'label_text', label: 'Title / label on item', type: 'area', hint: 'Copied exactly. Leave blank if there is no label.' },
    { name: 'alt_title', label: 'Alternative, subtitle or translated title', type: 'text', hint: 'A short title in your own words, if the label is unclear.' },
    { name: 'content_type', label: 'Category / content type', type: 'select', options: ['Documentary / labor movement film', 'Rally or event coverage', 'News footage', 'Interview', 'Speech or forum', 'Cultural performance', 'Education or training', 'Raw footage', 'Unknown'] },
    { name: 'language', label: 'Language / dialect spoken', type: 'text', hint: 'Filipino; English; Cebuano.' },
  ] },
  { title: 'People and organizations', fields: [
    { name: 'organizations', label: 'Organizations / unions / alliances', type: 'heading', heads: 'organizations', also: ['people'], many: true },
    { name: 'people', label: 'Key figures / speakers / interviewees', type: 'heading', heads: 'people', many: true },
    WANTED,
    { name: 'maker', label: 'Director / producer / videographer', type: 'text' },
    { name: 'maker_role', label: 'Their role', type: 'select', options: ['Director', 'Producer', 'Videographer', 'Documentor', 'Unknown'] },
  ] },
  { title: 'Date, place, length', fields: [
    { name: 'date', label: 'Date / year', type: 'year', hint: DATE_HINT },
    { name: 'place', label: 'Location / event place', type: 'text' },
    { name: 'duration', label: 'Duration, if printed', type: 'text', hint: 'Hours and minutes, such as 01:30.' },
  ] },
  { title: 'Condition', std: 'look only, IASA TC-05', fields: [
    { name: 'condition', label: 'Physical condition', type: 'select', options: ['Good: clean, intact, no visible defects', 'Fair: minor dust, small casing cracks', 'Poor: broken case, loose or creased tape', 'Critical: mold, sticky or vinegar smell'], required: true },
    { name: 'problems', label: 'Problems seen', type: 'checks', options: ['Mold or white spots', 'Sticky or vinegar smell', 'Broken case or shell', 'Tape loose, creased or cut', 'Record tab removed'] },
    { name: 'condition_notes', label: 'Condition / preservation notes', type: 'area' },
  ] },
  { title: 'Remarks', fields: [
    { name: 'staff_flag', label: 'Flag for staff', type: 'select', options: FLAGS },
    { name: 'notes', label: 'General archival remarks', type: 'area' },
  ] },
];
// One entry for one photograph, for the ones that need their own. The rest stay counted in their folder.
export const PRINT = [
  { title: 'Photograph', note: 'Use this for a photograph that needs its own entry. Hold it by the edges, and do not write on it.', fields: [
    { name: 'folder_id', label: 'Folder it is in', type: 'select', options: null, hint: 'Leave blank if it is loose in the box.' },
    { name: 'photo_format', label: 'Format', type: 'select', options: ['Print, black and white', 'Print, color', 'Slide or transparency', 'Postcard', 'Other'] },
    { name: 'legacy_id', label: 'Old identifier', type: 'text', hint: 'Number or code already on it.' },
    { name: 'description', label: 'What it shows', type: 'area', required: true, hint: 'One or two lines. Never guess who someone is.' },
    { name: 'label_text', label: 'Caption or writing on it', type: 'area', hint: 'Copy it exactly, front and back. Leave blank if there is none.' },
  ] },
  { title: 'Subject and date', fields: [
    { name: 'theme', label: 'General Theme', type: 'heading', heads: 'theme' },
    { name: 'sub_theme', label: 'Sub-Theme', type: 'heading', heads: 'sub_theme' },
    { name: 'lcsh', label: 'LC Subject Headings', type: 'heading', heads: 'lcsh', many: true, hint: 'From the Library of Congress.' },
    { name: 'people', label: 'Personalities / Organizations of Note', type: 'heading', heads: 'people', also: ['organizations'], many: true },
    WANTED,
    { name: 'event_detail', label: 'Event', type: 'text' },
    { name: 'date', label: 'Date', type: 'year', hint: DATE_HINT },
    { name: 'photographer', label: 'Photographer', type: 'text', hint: 'Only if it is written on it or known for certain.' },
  ] },
  { title: 'Condition and remarks', fields: [
    { name: 'condition', label: 'Condition', type: 'select', options: CONDITION },
    { name: 'staff_flag', label: 'Flag for staff', type: 'select', options: FLAGS },
    { name: 'notes', label: 'Archivist Notes', type: 'area' },
  ] },
];
export const OBJECT = [
  { title: 'Object', fields: [
    { name: 'object_type', label: 'Type', type: 'select', options: ['Document', 'Book or periodical', 'Flag', 'Banner', 'Placard or sign', 'Clothing or shirt', 'Badge, pin or button', 'Tool or equipment', 'Plaque or trophy', 'Digital file', 'Other'], required: true },
    { name: 'legacy_id', label: 'Old identifier', type: 'text', hint: 'Tag or number already on it.' },
    { name: 'label_text', label: 'Name or title, as labeled', type: 'text', hint: 'Copy any label exactly.' },
    { name: 'description', label: 'Description', type: 'area', required: true, hint: 'What it is and what it looks like, in a few lines.' },
    { name: 'inscription', label: 'Text or inscription on it', type: 'area', hint: 'Copy it exactly. Mark unclear words [?].' },
    { name: 'maker', label: 'Maker, author, union or organization', type: 'text' },
    { name: 'date', label: 'Date or period', type: 'year', hint: DATE_HINT },
  ] },
  { title: 'Material and size', fields: [
    { name: 'material', label: 'Main material', type: 'select', options: ['Cloth', 'Paper or card', 'Wood', 'Metal', 'Plastic', 'Leather', 'Mixed'] },
    { name: 'colors', label: 'Colors', type: 'text' },
    { name: 'height_cm', label: 'Height (cm)', type: 'num' },
    { name: 'width_cm', label: 'Width (cm)', type: 'num' },
    { name: 'depth_cm', label: 'Depth or thickness (cm)', type: 'num' },
    { name: 'pieces', label: 'Count of identical pieces', type: 'int', default: '1' },
  ] },
  { title: 'Condition', std: 'look only', fields: [
    { name: 'condition', label: 'Overall condition', type: 'select', options: CONDITION, required: true },
    { name: 'problems', label: 'Problems seen', type: 'checks', options: ['Fading', 'Tears or holes', 'Stains', 'Mold', 'Pests or insect damage', 'Rust or corrosion'] },
    { name: 'condition_notes', label: 'Condition notes', type: 'area' },
    { name: 'storage', label: 'How it is stored', type: 'select', options: ['Flat in a box', 'Rolled', 'Folded', 'Hung', 'On a shelf', 'Needs a special mount'] },
  ] },
  { title: 'Remarks', fields: [
    { name: 'staff_flag', label: 'Flag for staff', type: 'select', options: FLAGS },
    { name: 'notes', label: 'General archival remarks', type: 'area' },
  ] },
];

// ---- Preservation and digitization. Each entry is one piece of work on a box or on something in it.
export const TREAT = [
  { title: 'Condition and treatment', std: 'PREMIS event, NEDCC leaflets', fields: [
    { name: 'covers', label: 'What was checked or treated', type: 'select', options: null, required: true },
    { name: 'condition', label: 'Condition now', type: 'select', options: CONDITION, required: true },
    { name: 'treatment', label: 'What was done', type: 'checks', options: ['Checked only', 'Rehoused', 'Surface cleaned', 'Mold treated', 'Pests treated', 'Isolated', 'Moved to cool or cold storage', 'Sent for conservation'], exclusive: 'Checked only' },
    { name: 'ad_level', label: 'A-D strip level (film only)', type: 'select', options: ['0', '0.5', '1', '1.5', '2', '2.5', '3'], hint: 'At 1.5 or higher, keep the film apart and digitize it early.' },
    { name: 'storage', label: 'Where it is stored now', type: 'select', options: ['Room-temperature shelf', 'Cool storage', 'Cold storage (film)', 'Isolation area', 'Outside PLMA'] },
    { name: 'notes', label: 'Notes: materials used, what to watch', type: 'area' },
    { name: 'more_needed', label: 'Is more work needed?', type: 'select', options: ['No, it is safe to handle and scan', 'Yes, more treatment is needed'], required: true },
    { name: 'next_check', label: 'Check it again on', type: 'date' },
    { name: 'done_by', label: 'Done by', type: 'person', required: true },
    { name: 'date_done', label: 'Date', type: 'date', required: true },
  ] },
];
const TARGETS = ['Contact sheet reference scan', 'Still image: FADGI 3-star, TIFF', 'Still image: FADGI 4-star, TIFF', 'Audio: WAV (BWF) 96 kHz / 24-bit', 'Video: lossless (FFV1/MKV)', 'Born-digital: copy with fixity check'];
export const DIGI = [
  { title: 'What to digitize', fields: [
    { name: 'covers', label: 'What it covers', type: 'select', options: null, required: true },
    { name: 'priority', label: 'Priority', type: 'select', options: ['1. At-risk AV and audio', '2. Deteriorating film', '3. Prints and documents', '4. Low priority'], required: true },
    { name: 'target', label: 'Capture target', type: 'select', options: TARGETS, required: true, std: 'FADGI, IASA TC-04' },
  ] },
  { title: 'The master files', note: 'Fill this in once the capture is done. Leave it blank to put the work in the queue.', fields: [
    { name: 'files', label: 'Master files and checksums', type: 'area', hint: 'One file per line: the file name, then its SHA-256 or MD5 checksum. The button below fills this in for you.' },
    { name: 'kept_at', label: 'Where the master files are kept', type: 'text', hint: 'For example: archive drive 1, KMU folder. Never on a personal device.' },
    { name: 'digitized_by', label: 'Digitized by', type: 'person' },
    { name: 'equipment', label: 'Equipment', type: 'text' },
    { name: 'date_digitized', label: 'Date digitized', type: 'date' },
  ] },
  { title: 'Quality check', fields: [
    { name: 'quality', label: 'Result', type: 'select', options: ['Not checked yet', 'Passed', 'Do it again'], default: 'Not checked yet' },
    { name: 'embedded', label: 'Caption, creator, ID and rights are written into the files', type: 'select', options: ['Yes', 'Not yet', 'Does not apply'] },
    { name: 'notes', label: 'Notes', type: 'area' },
  ] },
];

// ---- Arrangement: one survey row for each box. The processing plan itself is in public/records.js.
export const DECISIONS = ['Keep as it is', 'Low value: sample or reappraise', 'Candidate for deaccession', 'Move to the library'];
// One final file: a folder, or several, with everything about one event or activity.
export const FILE = [
  { title: 'File', std: 'ISAD(G)', fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, hint: 'A formal title goes in quotes. A title you made up goes in [square brackets].' },
    { name: 'date', label: 'Dates', type: 'text', hint: 'Blank: worked out from the groups. Or 1986, 1996-04-29/1996-05-09.' },
    { name: 'extent', label: 'Extent', type: 'text', hint: 'Blank: counted from the groups.' },
    { name: 'folders', label: 'Number of folders', type: 'int', hint: 'More than 1 if the file is split. Split it only between separators.' },
    { name: 'storage_box', label: 'Permanent box', type: 'text', hint: 'A new number, such as KMU-B01.' },
    { name: 'scope', label: 'Scope and content', type: 'area' },
    { name: 'access_note', label: 'Access note', type: 'text', hint: 'Such as graphic images. Staff only.' },
    { name: 'notes', label: 'Notes and related files', type: 'area' },
  ] },
];
export const SURVEY = [
  { title: 'Box survey', fields: [
    { name: 'outline', label: 'Rough outline: kinds of material, amounts, date range', type: 'area' },
    { name: 'flags', label: 'Flag what you see', type: 'checks', options: ['Mold or pests', 'Restricted', 'Other language', 'Gap or silence', 'AV or digital'] },
    { name: 'decision', label: 'Appraisal decision', type: 'select', options: DECISIONS },
    { name: 'decision_reason', label: 'Why', type: 'text' },
  ] },
];

// ---- The volunteer program
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// A volunteer's free days also say morning or afternoon. A day on its own was saved before the two were asked.
export const HALVES = ['AM', 'PM'];
const withHalves = (day) => [...HALVES.map((h) => `${day} ${h}`), day];
export const SLOTS = ['9:00 to 12:00', '13:00 to 17:00', '18:00 to 20:00'];
export const STAGE_NAMES = ['1. Intake', '2. Inventory', '3. Arrangement', '4. Preservation', '5. Digitization', '6. Description', '7. Access'];
// Reference was an eighth stage. It is now part of Access, and what was saved with it counts there.
export const stageName = (s) => (s === '8. Reference' ? '7. Access' : s);
export const JOB = [
  { title: 'The work', fields: [
    { name: 'title', label: 'What needs doing', type: 'text', required: true, hint: 'For example: Inventory boxes KMU-BOX-004 to 006.' },
    { name: 'collection_code', label: 'Collection', type: 'select', options: COLLECTIONS, required: true },
    { name: 'stage', label: 'Workflow stage', type: 'select', options: STAGE_NAMES, required: true },
    { name: 'scope', label: 'Covers (box or ID range)', type: 'text' },
    { name: 'due', label: 'Due', type: 'date' },
    { name: 'after', label: 'Starts after this job is done', type: 'select', options: null, hint: 'For example, description starts after scanning.' },
    { name: 'instructions', label: 'Detailed instructions', type: 'area', required: true, hint: 'Step by step: what to bring, what to record, what not to touch, who to tell when done.' },
    { name: 'guides', label: 'How-To guides to read first', type: 'checks', options: null },
  ] },
  { title: 'Where, when and who', fields: [
    { name: 'site', label: 'Location', type: 'select', options: null, required: true },
    { name: 'room', label: 'Room or table', type: 'text' },
    { name: 'focal', label: 'Focal person', type: 'person', required: true },
    { name: 'contact', label: 'Focal person contact', type: 'text', hint: 'Mobile or email. Volunteers see this.' },
    { name: 'days', label: 'Days this job can be done', type: 'checks', options: DAYS, hint: 'Leave blank for any day.' },
    { name: 'slots', label: 'Time slots', type: 'checks', options: SLOTS, hint: 'Leave blank for any time.' },
    { name: 'give_to', label: 'Give to', type: 'select', options: null, hint: 'Leave blank to post it as an open job order that any volunteer can claim.' },
  ] },
];
const WORKED = [
  { name: 'date_worked', label: 'Date worked', type: 'date', required: true },
  { name: 'hours', label: 'Hours', type: 'num', required: true },
];
const PROBLEMS = { name: 'flags', label: 'Anything to flag?', type: 'checks', options: ['Mold or pests', 'Damaged items', 'Items missing or not as listed', 'Sensitive content', 'Instructions unclear'] };
const SESSION = [
  { title: 'This session', fields: [...WORKED,
    { name: 'pct', label: 'How much of the whole job is done', type: 'select', options: ['10', '20', '30', '40', '50', '60', '70', '80', '90'].map((n) => [n, n + '%']), required: true },
    { name: 'done', label: 'What you did', type: 'area', required: true, hint: 'From which ID to which ID, and how many.' },
    { name: 'left_at', label: 'Where you left the materials', type: 'text', required: true },
    PROBLEMS,
    { name: 'flag_notes', label: 'More about the flags', type: 'text' },
  ] },
];
export const PROGRESS = [...SESSION, { title: 'Your next session', note: 'Not sure when? Use "Hand over" instead, so another volunteer can go on.', fields: [
  { name: 'next_date', label: 'Date', type: 'date', required: true },
  { name: 'next_slot', label: 'Time', type: 'select', options: SLOTS, required: true },
] }];
export const HANDOVER = [...SESSION, { title: 'For the next volunteer', note: 'The job goes back to Open job orders with your instructions on top. Your hours stay on your record.', fields: [
  { name: 'start_from', label: 'Start from (next ID or folder)', type: 'text', required: true },
  { name: 'remaining', label: 'What is left', type: 'text', required: true },
  { name: 'instructions', label: 'Instructions for the next volunteer', type: 'area', required: true, hint: 'Where things are, what you already checked, what to watch out for.' },
] }];
const CLOSING = ['All boxes and items are back where they belong', 'All rows are entered in this system', 'The focal person knows I am done'];
export const FINAL = [
  { title: 'Your last session', fields: [...WORKED,
    { name: 'done', label: 'What you did', type: 'area', required: true, hint: 'From which ID to which ID, and how many.' },
    { name: 'left_at', label: 'Where all materials are now', type: 'text', required: true }, PROBLEMS,
    { name: 'flag_notes', label: 'More about the flags', type: 'text' }] },
  { title: 'Before you close the job', fields: [
    { name: 'closing', label: 'Check each one', type: 'checks', options: CLOSING, required: true },
    { name: 'summary', label: 'Summary and suggestions', type: 'area', hint: 'What went well, what to watch out for, how long it really took.' }] },
];
export const VOLUNTEER = [
  { title: 'Volunteer', fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email (used to sign in)', type: 'email', required: true },
    { name: 'sign_in', label: 'May sign in', type: 'select', options: ['No', 'Yes'], default: 'No', hint: 'Yes: they sign in on the website with this Google account and see job orders, the inventory forms, digitization and photo indexing. It opens once the agreement is signed, and only while they are active.' },
    { name: 'phone', label: 'Mobile number', type: 'text' },
    { name: 'other_contact', label: 'Another way to reach them', type: 'text', hint: 'For example, a second email or a messaging app.' },
    { name: 'skills', label: 'Trained in', type: 'checks', options: ['Intake', 'Inventory', 'Arrangement', 'Preservation', 'Digitization', 'Description'] },
    { name: 'days', label: 'Usual days and times', type: 'checks', options: DAYS.flatMap(withHalves), halves: true },
    { name: 'agreement', label: 'Confidentiality agreement', type: 'select', options: ['Pending', 'Signed'], required: true, default: 'Pending' },
    { name: 'agreement_date', label: 'Date signed', type: 'date' },
    { name: 'standing', label: 'Standing', type: 'select', options: ['Active', 'Paused', 'Left'], required: true, default: 'Active' },
    { name: 'notes', label: 'Notes', type: 'area', hint: 'Work notes only. Leave out health or other private details.' },
  ] },
];
// What volunteers may change about themselves. Everything else in their entry is for an admin.
const mine = (name, more) => ({ ...VOLUNTEER[0].fields.find((f) => f.name === name), ...more });
export const PROFILE = [
  { title: 'How to reach you', note: 'Only admins see this.', fields: [mine('phone'), mine('other_contact', { label: 'Another way to reach you' })] },
  { title: 'What you can do, and when', fields: [mine('skills', { label: 'Skills: what you have been trained in' }), mine('days', { label: 'Days and times you are available' })] },
];
export const SITE = [
  { title: 'Location', fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'address', label: 'Address', type: 'text', required: true },
    { name: 'kept_here', label: 'Collections kept here', type: 'checks', options: NAMES },
    { name: 'open_hours', label: 'Open hours', type: 'text' },
    { name: 'contact', label: 'Focal person and contact', type: 'text' },
    { name: 'notes', label: 'Notes', type: 'area', hint: 'Directions, storage conditions, house rules.' },
  ] },
];
export const COLLECTION = [
  { title: 'Collection', fields: [{ name: 'name', label: 'Name', type: 'text', required: true, hint: 'The new name shows everywhere. The code stays the same, because boxes and descriptions are numbered with it.' }] },
];
export const GUIDE = [
  { title: 'Guide', fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'stage', label: 'When it is used', type: 'text', required: true, hint: 'For example: 2. Inventory, or Safety.' },
    { name: 'steps', label: 'The guide', type: 'rich', required: true, hint: 'Use Numbered list for steps. Add photo puts a picture at the end of the text.' },
    { name: 'note', label: 'PLMA rule', type: 'area' },
    { name: 'sources', label: 'Based on', type: 'area', hint: 'One source per line. Put its web address at the end of the line.' },
  ] },
];

// ---- Access and reference
export const RESEARCHER = [
  { title: 'Researcher', std: 'ISAD(G) 3.4.1, RA 10173', fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email (used to sign in)', type: 'email', required: true },
    { name: 'affiliation', label: 'School, union or organization', type: 'text' },
    { name: 'purpose', label: 'Research topic and purpose', type: 'area', required: true },
    { name: 'agreement', label: 'Terms of use', type: 'select', options: ['Not yet signed', 'Signed'], required: true, default: 'Not yet signed' },
    { name: 'identity', label: 'How identity was confirmed', type: 'text', hint: 'For example: an ID seen, or a reference from a union or organization PLMA knows.' },
    { name: 'access_until', label: 'Access ends on', type: 'date', hint: 'Leave blank for no end date.' },
    { name: 'notes', label: 'Notes', type: 'area' },
  ] },
];
export const REQUEST = [
  { title: 'Request', std: 'SAA-ACRL/RBMS public services measures', fields: [
    { name: 'kind', label: 'Kind of request', type: 'select', options: ['Research', 'Archives visit'], default: 'Research' },
    { name: 'visit_on', label: 'Date of the visit', type: 'date', hint: 'Only for a visit.' },
    { name: 'researcher', label: 'Who asked', type: 'text', required: true },
    { name: 'contact', label: 'How to reach them', type: 'text' },
    { name: 'date_asked', label: 'Date', type: 'date', required: true },
    { name: 'channel', label: 'How they asked', type: 'select', options: ['Email', 'In person', 'Phone', 'Online form'], required: true },
    { name: 'purpose', label: 'What they are looking for', type: 'area', required: true },
    { name: 'records_used', label: 'Records used', type: 'area', hint: 'Reference codes or IDs, separated by semicolons.' },
    { name: 'items_count', label: 'Number of items used', type: 'int' },
    { name: 'reproduction', label: 'Copies', type: 'select', options: ['None', 'Scan provided', 'Photocopy', 'Publication permission'], default: 'None' },
    { name: 'outcome', label: 'Outcome and follow-up', type: 'area' },
    { name: 'minutes', label: 'Staff time in minutes', type: 'int' },
    { name: 'handled_by', label: 'Handled by', type: 'person', required: true },
  ] },
];
// A flag that a person puts on a record. The names are the ones in the menu, in the same order.
export const FLAGS_FOR = ['Quarantine', 'For Further Research', 'For Disposal', 'For Corrections'];
export const FLAG = [{ title: 'Flag', note: 'A flag only puts the record on the admins\' list. It does not change, move or remove anything.', fields: [
  { name: 'about', label: 'What is it about', type: 'select', options: null, required: true },
  { name: 'flag', label: 'Flag it as', type: 'select', options: FLAGS_FOR, required: true },
  { name: 'reason', label: 'Why', type: 'area', required: true, hint: 'What did you see, and what should happen next?' },
] }];
// ---- Access: the policy, donor terms, and what is asked about the records.
export const POLICY = [{ title: 'Access policy', fields: [
  { name: 'text', label: 'The policy', type: 'area', required: true, hint: 'Who may use the archive, what is closed and why, and how to ask or appeal.' },
  { name: 'approved_by', label: 'Approved by', type: 'text', hint: 'For example, the board. Leave blank while it is a draft.' },
  { name: 'approved_on', label: 'Date approved', type: 'date' },
] }];
export const TERM = [{ title: 'Donor term', fields: [
  { name: 'accession_no', label: 'Accession', type: 'select', options: null, required: true },
  { name: 'restriction', label: 'What is restricted', type: 'area', required: true },
  { name: 'ends_on', label: 'Ends on', type: 'date' },
  { name: 'ending_event', label: 'Or ends when', type: 'text', hint: 'For an event, such as a death, instead of a date.' },
  { name: 'notes', label: 'Notes', type: 'area' },
] }];
export const RETRIEVAL = [{ title: 'Taken out', fields: [
  { name: 'box', label: 'Box', type: 'select', options: null, required: true },
  { name: 'researcher', label: 'For', type: 'text', required: true, hint: 'The researcher or staff member using it.' },
  { name: 'request', label: 'Research request', type: 'text', hint: 'For example REF-2026-001.' },
  { name: 'taken_on', label: 'Taken out on', type: 'date', required: true },
  { name: 'taken_by', label: 'Taken out by', type: 'person', required: true },
  { name: 'condition_out', label: 'Condition when taken out', type: 'select', options: CONDITION, required: true },
] }, { title: 'Returned', note: 'Fill in when it comes back.', fields: [
  { name: 'returned_on', label: 'Returned on', type: 'date' },
  { name: 'returned_to', label: 'Checked back in by', type: 'person' },
  { name: 'condition_back', label: 'Condition on return', type: 'select', options: CONDITION },
  { name: 'notes', label: 'Notes', type: 'area' },
] }];
export const PERMISSION = [{ title: 'The request', fields: [
  { name: 'researcher', label: 'Who asked', type: 'text', required: true },
  { name: 'date_asked', label: 'Asked on', type: 'date', required: true },
  { name: 'records', label: 'Which closed records', type: 'area', required: true },
  { name: 'purpose', label: 'Research goal, and why these files matter', type: 'area', required: true },
] }, { title: 'Review', fields: [
  { name: 'still_applies', label: 'Does the restriction still apply?', type: 'area' },
  { name: 'donor_asked_on', label: 'Donor asked on', type: 'date' },
  { name: 'donor_replied_on', label: 'Donor replied on', type: 'date' },
  { name: 'harm', label: 'Benefit against harm to people named', type: 'area' },
] }, { title: 'Decision', fields: [
  { name: 'decision', label: 'Decision', type: 'select', options: ['Waiting', 'Yes', 'Yes, with conditions', 'A redacted copy', 'No'], required: true, default: 'Waiting' },
  { name: 'conditions', label: 'Conditions', type: 'area' },
  { name: 'reason', label: 'Reason given', type: 'area', hint: 'For a refusal, as much as can be shared, and how to appeal.' },
  { name: 'proposed_by', label: 'Proposed by', type: 'person' },
  { name: 'confirmed_by', label: 'Confirmed by', type: 'person' },
  { name: 'decided_on', label: 'Decided on', type: 'date' },
  { name: 'told_on', label: 'Researcher told on', type: 'date' },
] }];
export const COPY = [{ title: 'The request', fields: [
  { name: 'researcher', label: 'Who asked', type: 'text', required: true },
  { name: 'date_asked', label: 'Asked on', type: 'date', required: true },
  { name: 'kind', label: 'What they ask for', type: 'select', options: ['Copy', 'Permission to publish'], required: true },
  { name: 'records', label: 'Which items', type: 'area', required: true },
  { name: 'purpose', label: 'What it is for', type: 'area', required: true },
] }, { title: 'Answer', fields: [
  { name: 'checked', label: 'Checked', type: 'checks', options: ['Access level allows it', 'Copyright', 'Physical condition', 'Copyright holder agrees'] },
  { name: 'answer', label: 'Answer', type: 'select', options: ['Waiting', 'Copy made', 'Permission given', 'Refused'], required: true, default: 'Waiting' },
  { name: 'reason', label: 'If refused, why', type: 'area' },
  { name: 'credit_line', label: 'Credit line', type: 'text' },
  { name: 'done_by', label: 'Answered by', type: 'person' },
  { name: 'done_on', label: 'Answered on', type: 'date' },
] }];
export const TAKEDOWN = [{ title: 'What was asked', fields: [
  { name: 'kind', label: 'Kind', type: 'select', options: ['Takedown request', 'Appeal'], required: true, default: 'Takedown request' },
  { name: 'date_received', label: 'Received on', type: 'date', required: true },
  { name: 'from_name', label: 'From', type: 'text', required: true },
  { name: 'contact', label: 'How to reach them', type: 'text' },
  { name: 'relation', label: 'Their connection', type: 'text', hint: 'Named or pictured, family, donor, union.' },
  { name: 'about', label: 'Which record or decision', type: 'text', required: true, hint: 'A reference code, a web link, or the number of the refused request.' },
  { name: 'reason', label: 'Why', type: 'area', required: true },
] }, { title: 'Review and decision', fields: [
  { name: 'removed', label: 'Taken off the public pages', type: 'select', options: ['Not yet', 'Yes', 'Was not public'], required: true, default: 'Not yet', hint: 'The public page goes at the next hourly update. Check that it is gone before you set this to Yes. If it is still there after that, the update may need to be run by hand.' },
  { name: 'acknowledged_on', label: 'Receipt acknowledged on', type: 'date' },
  { name: 'decision', label: 'Decision', type: 'select', options: ['Waiting', 'Stays off', 'Put back', 'Appeal granted', 'Appeal refused'], required: true, default: 'Waiting' },
  { name: 'decided_by', label: 'Decided by', type: 'text', hint: 'For an appeal, someone who did not make the first decision.' },
  { name: 'decided_on', label: 'Decided on', type: 'date' },
  { name: 'told_on', label: 'Requester told on', type: 'date' },
  { name: 'notes', label: 'Notes', type: 'area' },
] }];
// ---- The forms that anyone can fill in on the public pages. What they send waits under Admin > From the website, and becomes
// a volunteer, a researcher, a request or a takedown only when an admin accepts it. tools/public-forms.mjs draws the forms.
const AGREE = 'Yes, PLMA may use these answers to reply to me';
const who = (note) => ({ title: 'About you', note, fields: [
  { name: 'name', label: 'Your name', type: 'text', required: true, fill: 'name' },
  { name: 'email', label: 'Email', type: 'email', required: true, fill: 'email', hint: 'PLMA replies to this address.' },
  { name: 'phone', label: 'Mobile number', type: 'text', fill: 'tel' },
  { name: 'affiliation', label: 'School, union or organization', type: 'text', fill: 'organization' },
] });
const RECORDS = { name: 'records', label: 'Collections or records you have in mind', type: 'area', hint: 'Names of collections, or reference codes such as PH PLMA/KMU. Leave it blank if you are not sure.' };
const agree = { title: 'Your privacy', note: "Only PLMA's admins see what you send here. It is never shown on the public pages.", fields: [{ name: 'agree', label: 'Do you agree?', type: 'checks', options: [AGREE], required: true }] };
// What archives usually ask about an offer: what it is, how much, its years and condition, who owns it and what must stay closed.
const DONATION = [who(), { title: 'What you would like to give', note: 'Please do not send or bring anything yet. This form is an offer only: PLMA replies first, and a gift is complete only with a signed deed of gift.', fields: [
  { name: 'purpose', label: 'Describe the materials and their story', type: 'area', required: true, hint: 'What they are, who made or kept them, and the organization, people and events in them.' },
  { name: 'formats', label: 'What kinds of material', type: 'checks', options: FORMATS },
  { name: 'extent', label: 'How much there is', type: 'text', required: true, hint: 'For example: 2 boxes, 300 photographs, 4 tapes.' },
  { name: 'years', label: 'Years covered', type: 'text', hint: 'For example: 1984 to 1992.' },
  { name: 'relation', label: 'Your connection to the materials', type: 'text', hint: 'For example: I made them, they are my parent\u2019s, our union kept them.' },
  { name: 'ownership', label: 'Are they yours to give?', type: 'select', options: ['Yes', 'I share that right with others', 'I am not sure'], required: true },
  { name: 'condition', label: 'Anything wrong with their condition?', type: 'checks', options: ['None that I know of', 'Mold', 'Pests', 'Water damage', 'Torn or broken', 'I have not checked'] },
  { name: 'restrictions', label: 'Anything that should stay closed', type: 'area', hint: 'For example: letters that name living people. Say for how long, if you know.' },
  { name: 'other', label: 'Anything else', type: 'area', hint: 'A deadline, a list you already have, or where the materials are now.' }] }, agree];
export const WEB_FORMS = {
  donation: { kind: 'Donation offer', becomes: 'donation', form: DONATION },
  volunteer: { kind: 'Volunteer', becomes: 'volunteer', form: [who(), { title: 'Volunteering', fields: [
    { name: 'interests', label: 'What would you like to help with?', type: 'checks', options: ['Listing boxes and folders', 'Sorting and arranging', 'Cleaning and rehousing', 'Scanning', 'Describing photographs', 'Events'] },
    { name: 'days', label: 'Days and times you are usually free', type: 'checks', options: DAYS.flatMap(withHalves), halves: true },
    { name: 'purpose', label: 'Why would you like to volunteer?', type: 'area', required: true, hint: 'Tell us about any experience too. None is needed.' }] }, agree] },
  researcher: { kind: 'Researcher', becomes: 'researcher', form: [who(), { title: 'Your research', fields: [
    { name: 'purpose', label: 'Research topic and purpose', type: 'area', required: true, hint: 'What you are working on, and what it is for: a thesis, a publication, a union project.' }, RECORDS] }, agree] },
  research: { kind: 'Research request', becomes: 'request', form: [who(), { title: 'Your question', fields: [
    { name: 'purpose', label: 'What are you looking for?', type: 'area', required: true, hint: 'People, places, events and years help us search.' }, RECORDS,
    { name: 'wants', label: 'What do you need?', type: 'checks', options: ['An answer or advice', 'A copy', 'Permission to publish'] }] }, agree] },
  visit: { kind: 'Archives visit', becomes: 'request', form: [who(), { title: 'Your visit', note: 'Please wait for a reply before you come. PLMA confirms the day with you.', fields: [
    { name: 'place', label: 'Which office', type: 'select', options: SITES.map((s) => s.name), required: true },
    { name: 'visit_on', label: 'Day you would like to come', type: 'date', required: true },
    { name: 'visit_other', label: 'Another day that works', type: 'date' },
    { name: 'visitors', label: 'How many people', type: 'int', required: true },
    { name: 'purpose', label: 'What is the visit for?', type: 'area', required: true }, RECORDS] }, agree] },
  takedown: { kind: 'Takedown request', becomes: 'takedown', form: [who(), { title: 'What should be taken down', fields: [
    { name: 'about', label: 'Which record', type: 'text', required: true, hint: 'Its web address or reference code.' },
    { name: 'relation', label: 'Your connection to it', type: 'text', hint: 'For example: I am in the photo, I am family, I am the photographer.' },
    { name: 'purpose', label: 'Why should it be taken down?', type: 'area', required: true }] }, agree] },
};
// The staff manual. Its text is kept in the Sheet, never on the website or in the repository.
export const AUDIENCES = ['Everyone', 'Staff and admins', 'Admins only'];
const MANUAL = [{ title: 'Chapter', fields: [
  { name: 'title', label: 'Title', type: 'text', required: true },
  { name: 'position', label: 'Order', type: 'int', required: true, hint: 'Chapters are shown from the lowest number up.' },
  { name: 'audience', label: 'Who may read it', type: 'select', options: AUDIENCES, required: true, default: 'Admins only', hint: 'Everyone means admins, staff and volunteers who have signed in.' },
  { name: 'body', label: 'Text', type: 'rich', required: true },
] }];
export const HOME = [{ title: 'Home page', fields: [{ name: 'intro', label: 'Short introduction to the archive', type: 'area', required: true }] }];

// Photo indexing: the few questions a volunteer answers. The rest comes from the inventory.
const pick = (...names) => names.map((n) => CATALOG.flatMap((s) => s.fields).find((f) => f.name === n));
export const INDEX = [
  { title: 'Where it belongs', fields: pick('record_code') },
  { title: 'Describe what you see', fields: pick('title', 'description', 'creator', 'date', 'administration', 'extent') },
  { title: 'Subjects, names and place', note: 'Type a few letters and pick from the lists. If a heading is missing, ask an admin to add it, and save anyway.', fields: pick('lcsh', 'people', 'organizations', 'location', 'wanted') },
  { title: 'PLMA themes and other search terms', fields: pick('theme', 'sub_theme', 'subject', 'language') },
  { title: 'Link to its negative', fields: pick('sheet_id', 'frame_no') },
  { title: 'Rights and access', fields: pick('rightsstatement', 'access_level', 'restriction_reason') },
  { title: 'Notes', fields: pick('notes') },
];

// News, announcements and public programs. Their long answers are formatted text (public/richtext.js).
const MAX_TEXT = 30000;
export const POST_TYPES = ['News', 'Announcement'];
export const PROGRAM_TYPES = ['Exhibit', 'Forum or talk', 'Workshop', 'Book or film launch', 'Screening', 'Commemoration', 'Other'];
const POST = [{ title: 'The post', fields: [
  { name: 'type', label: 'Kind', type: 'select', options: POST_TYPES, required: true },
  { name: 'date', label: 'Date', type: 'date', required: true, hint: 'The date shown with it.' },
  { name: 'title', label: 'Title', required: true },
  { name: 'summary', label: 'Short summary (optional)', type: 'area', hint: 'One or two sentences for the list. Left blank, the start of the text is used.' },
  { name: 'body', label: 'Text', type: 'rich', required: true },
] }];
const PROGRAM = [{ title: 'Event details', fields: [
  { name: 'title', label: 'Name of the program', required: true },
  { name: 'type', label: 'Kind', type: 'select', options: PROGRAM_TYPES, required: true },
  { name: 'date_start', label: 'First day', type: 'date', required: true },
  { name: 'date_end', label: 'Last day (optional)', type: 'date' },
  { name: 'time', label: 'Time (optional)', hint: 'For example: 2 PM to 5 PM' },
  { name: 'venue', label: 'Venue (optional)' },
  { name: 'organizers', label: 'Organizers and partners (optional)' },
  { name: 'details', label: 'About the program', type: 'rich', required: true },
] }, { title: 'Documentation', note: 'Fill this in after the program: what happened, photos, and links to recordings or files.', fields: [
  { name: 'documentation', label: 'Documentation', type: 'rich' },
] }];
export const FORMS = { accession: ACCESSION, bulk: BULK, box: BOX, catalog: CATALOG, folder: FOLDER, sheet: SHEET, av: AV, object: OBJECT, print: PRINT, treat: TREAT, digi: DIGI, survey: SURVEY, file: FILE, job: JOB, progress: PROGRESS, handover: HANDOVER, final: FINAL,
  collection: COLLECTION, flag: FLAG, policy: POLICY, term: TERM, retrieval: RETRIEVAL, permission: PERMISSION, copy: COPY, takedown: TAKEDOWN, volunteer: VOLUNTEER, profile: PROFILE, site: SITE, guide: GUIDE, researcher: RESEARCHER, request: REQUEST, home: HOME, ...Object.fromEntries(Object.entries(WEB_FORMS).map(([k, w]) => ['web_' + k, w.form])),
  post: POST, program: PROGRAM, manual: MANUAL,
  sent: [{ title: 'What was sent', fields: Object.values(WEB_FORMS).flatMap((w) => w.form).flatMap((s) => s.fields).filter((f, i, all) => all.findIndex((x) => x.name === f.name) === i) }], index: INDEX, index_sheet: INDEX.filter((s) => s.title !== 'Link to its negative') };
export const fieldsOf = (form) => FORMS[form].flatMap((s) => s.fields);

const optionValues = (f) => f.options.map((o) => (Array.isArray(o) ? o[0] : o));
const isDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
};

export const SPAN = /^(\d{3}[\dX]|\d{4}-(0[1-9]|1[0-2])(-\d{2})?)(\/(\d{3}[\dX]|\d{4}-(0[1-9]|1[0-2])(-\d{2})?))?$/;
// The answers a document folder still needs, because it came from an import or from before they were asked.
export const unanswered = (form, r) => fieldsOf(form).filter((f) => f.later && isRequired(f, r) && !r[f.name]);

// Returns { data, errors }. Unknown fields are dropped; every value is saved as text.
export function check(form, input) {
  const data = {}, errors = {};
  for (const f of fieldsOf(form)) {
    const v = String(input?.[f.name] ?? '').trim();
    data[f.name] = v;
    if (!v) { if (isRequired(f, input) && !(f.type === 'heading' && new RegExp(`^${f.name}: *\\S`, 'm').test(input?.wanted || ''))) errors[f.name] = 'Fill this in.'; continue; }
    if (f.type === 'rich') {
      data[f.name] = cleanHtml(v);
      if (data[f.name].length > MAX_TEXT) errors[f.name] = 'This is too long. Make two entries of it.';
      else if (!data[f.name] && f.required) errors[f.name] = 'Fill this in.';
    } else if (v.length > 4000) errors[f.name] = 'Keep this under 4,000 characters.';
    else if (f.type === 'select' && f.options && !optionValues(f).includes(v)) errors[f.name] = 'Pick one from the list.';
    else if (f.type === 'checks') {
      const parts = v.split('; ');
      if (f.options && parts.some((p) => !f.options.includes(p))) errors[f.name] = 'Pick from the list.';
      else if (f.exclusive && parts.length > 1 && parts.includes(f.exclusive)) errors[f.name] = `"${f.exclusive}" cannot go with another choice.`;
    } else if (f.type === 'int' && !/^\d{1,6}$/.test(v)) errors[f.name] = 'Use a whole number.';
    else if (f.type === 'date' && !isDate(v)) errors[f.name] = 'Use a real date.';
    else if (f.type === 'year' && !(/^\d{3}[\dX]$/.test(v) || (/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) || isDate(v))) errors[f.name] = 'Use 1986, 198X, 1986-05 or 1986-05-01.';
    else if (f.type === 'num' && !/^\d{1,5}(\.\d{1,2})?$/.test(v)) errors[f.name] = 'Use a number, such as 2 or 2.5.';
    else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.name] = 'Use a full email address.';
    if (f.type === 'int' && !errors[f.name]) data[f.name] = String(Number(v));
  }
  if (form === 'box' && !errors.box_no && !(Number(data.box_no) >= 1 && Number(data.box_no) <= 999)) errors.box_no = 'Use a number from 1 to 999.';
  if (form === 'box' && data.date_earliest && data.date_latest && !errors.date_earliest && !errors.date_latest
    && data.date_earliest.slice(0, 4).replace('X', '0') > data.date_latest.slice(0, 4).replace('X', '9')) errors.date_latest = 'This is before the earliest date.';
  if (form === 'catalog') {
    if (data.record_code && !/^[A-Za-z0-9]{1,12}$/.test(data.record_code)) errors.record_code = 'Use up to 12 letters and numbers, with no spaces or marks.';
    if (data.date && !SPAN.test(data.date)) errors.date = 'Use 1986, 198X, 1986-05-01 or a span such as 1986/1992.';
    if (!errors.date) data.administration = administrationFor(data.date, data.administration);
    if (data.level === 'Item' && !data.record_type) errors.record_type = 'Say what the item is.';
    if (data.record_type === 'Contact sheet' && data.level !== 'File') errors.level = 'A contact sheet is described as a File.';
    if (data.record_type === 'Contact sheet' && !data.digitization_status.startsWith('Scanned')) errors.digitization_status = 'Scan the contact sheet first, then describe it.';
  }
  if (form === 'program' && data.date_start && data.date_end && data.date_end < data.date_start) errors.date_end = 'This is before the first day.';
  if (form === 'final' && data.closing && data.closing.split('; ').length < CLOSING.length) errors.closing = 'Do all of these before you close the job.';
  if (['progress', 'handover', 'final'].includes(form) && data.hours && !errors.hours && !(Number(data.hours) > 0 && Number(data.hours) <= 24)) errors.hours = 'Use the hours for one session, up to 24.';
  if (form === 'digi') {
    const bad = data.files.split('\n').map((l) => l.trim()).filter(Boolean).find((l) => !/^\S.*\s([0-9a-f]{32}|[0-9a-f]{64})$/i.test(l));
    if (bad) errors.files = `This line needs a file name and then its checksum: ${bad.slice(0, 60)}`;
    if (data.files && !data.date_digitized) errors.date_digitized = 'Say when it was digitized.';
    if (data.files && !data.digitized_by) errors.digitized_by = 'Say who digitized it.';
    if (data.files && !data.kept_at) errors.kept_at = 'Say where the master files are kept.';
    if (!data.files && data.quality && data.quality !== 'Not checked yet') errors.files = 'List the master files before recording a quality check.';
  }
  if (form === 'treat' && !data.treatment) errors.treatment = 'Pick at least one. Use "Checked only" if nothing was done.';
  if (form === 'folder' && data.time_value === 'Permanent') { data.retention_period = 'Permanent'; delete errors.retention_period; }
  if (form === 'folder' && data.time_value === 'Temporary' && !/\S/.test(data.retention_period.replace(/^permanent$/i, ''))) errors.retention_period = 'Say how long a temporary record is kept.';
  if (form === 'folder' && data.year && !/^(\d{3}[\dX]|u\.?d\.?|\d{4} ?[-\u2013/] ?\d{4})$/i.test(data.year)) errors.year = 'Use 1986, 198X, 1990-1994 or ud.';
  if (form === 'file' && data.date && !SPAN.test(data.date)) errors.date = 'Use 1986, 198X, 1986-05-01 or a span such as 1986/1992.';
  return { data, errors };
}
