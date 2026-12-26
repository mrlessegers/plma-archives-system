// Every form, table, printed record and CSV column is made from the lists in this file.
// Adding a field also needs a new column: add a migration, then run the tests.

export const COLLECTIONS = [
  ['BB', 'Boy Bagwis Collection'],
  ['KMU', 'KMU Collection'],
  ['EILER', 'EILER Collection'],
  ['MDM', 'MayDay Multimedia Collection'],
  ['PISTON', 'PISTON Collection'],
];
export const collectionName = (code) => (COLLECTIONS.find((c) => c[0] === code) || [code, code])[1];

const SITES = ['PLMA Office', 'MayDay Multimedia Office'];
const FORMATS = ['Documents', 'Photographs (prints)', 'Negatives', 'Books and periodicals', 'Audio', 'Video', 'Objects', 'Digital files'];
const CONDITION = ['Good', 'Fair', 'Poor', 'Needs conservation', 'Urgent'];
const RATING = ['1', '2', '3', '4', '5'];

// type: text, area, date, int, select, checks, year. "checks" values are saved as "Mold; Pests".
export const ACCESSION = [
  { title: 'Identification', fields: [
    { name: 'collection_code', label: 'Collection', type: 'select', options: COLLECTIONS, required: true },
    { name: 'date_received', label: 'Date received', type: 'date', required: true },
    { name: 'received_by', label: 'Received by', type: 'text', required: true },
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
    { name: 'counted_by', label: 'Counted by', type: 'text', required: true },
    { name: 'date_counted', label: 'Date counted', type: 'date', required: true },
  ] },
];

export const BOX = [
  { title: 'Which box', fields: [
    { name: 'box_no', label: 'Box number', type: 'int', required: true, fixed: true, hint: 'Numbers run across the whole collection. Change it only if the box already has one.' },
    { name: 'sub_collection', label: 'Sub-collection', type: 'text' },
    { name: 'site', label: 'Site', type: 'select', options: SITES, required: true },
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
    { name: 'staff_flag', label: 'Flag for staff', type: 'select', options: ['None', 'Possible duplicate', 'Review for disposal', 'Urgent: digitize first', 'Sensitive content'] },
  ] },
  { title: 'Next level of listing', fields: [
    { name: 'listing_method', label: 'List this box by', type: 'select', options: ['Count only', 'Folder list', 'Item list'], required: true, hint: 'Photographs usually go by folder. Audio, video and objects go by item.' },
    { name: 'inventoried_by', label: 'Inventoried by', type: 'text', required: true },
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
    { name: 'archival_history', label: 'Archival history', type: 'area', hint: 'How it came to PLMA. Researchers can read this, so leave out private details about donors.' },
    { name: 'bio_history', label: 'Biographical or historical note', type: 'area', hint: 'Brief and verifiable. Do not assume how someone identifies.' },
  ] },
  { title: 'Content and structure', std: 'ISAD(G) 3.3', fields: [
    { name: 'abstract', label: 'Abstract (collection level)', type: 'area', hint: '3 to 5 sentences.' },
    { name: 'description', label: 'Scope and content', type: 'area', hint: 'General first, then specific: what is here, its context, and what is missing.' },
    { name: 'arrangement', label: 'Arrangement and processing information', type: 'area' },
    { name: 'subject', label: 'Subjects (TGM)', type: 'text', hint: 'Separate them with a semicolon: Demonstrations; Labor unions.' },
    { name: 'location', label: 'Place', type: 'text', hint: 'City, province.' },
  ] },
  { title: 'Conditions of access and use', std: 'ISAD(G) 3.4', fields: [
    { name: 'access_level', label: 'Who may see it', type: 'select', options: ['Staff only', 'Approved researchers', 'Public candidate'], required: true, hint: 'Staff only keeps it, and everything under it, off the collection pages.' },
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
];

export const FORMS = { accession: ACCESSION, bulk: BULK, box: BOX, catalog: CATALOG };
export const fieldsOf = (form) => FORMS[form].flatMap((s) => s.fields);

const optionValues = (f) => f.options.map((o) => (Array.isArray(o) ? o[0] : o));
const isDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
};

// Returns { data, errors }. Unknown fields are dropped; every value is saved as text.
export function check(form, input) {
  const data = {}, errors = {};
  for (const f of fieldsOf(form)) {
    const v = String(input?.[f.name] ?? '').trim();
    data[f.name] = v;
    if (!v) { if (f.required) errors[f.name] = 'Fill this in.'; continue; }
    if (v.length > 4000) errors[f.name] = 'Keep this under 4,000 characters.';
    else if (f.type === 'select' && f.options && !optionValues(f).includes(v)) errors[f.name] = 'Pick one from the list.';
    else if (f.type === 'checks') {
      const parts = v.split('; ');
      if (parts.some((p) => !f.options.includes(p))) errors[f.name] = 'Pick from the list.';
      else if (f.exclusive && parts.length > 1 && parts.includes(f.exclusive)) errors[f.name] = `"${f.exclusive}" cannot go with another choice.`;
    } else if (f.type === 'int' && !/^\d{1,6}$/.test(v)) errors[f.name] = 'Use a whole number.';
    else if (f.type === 'date' && !isDate(v)) errors[f.name] = 'Use a real date.';
    else if (f.type === 'year' && !(/^\d{3}[\dX]$/.test(v) || (/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) || isDate(v))) errors[f.name] = 'Use 1986, 198X, 1986-05 or 1986-05-01.';
    if (f.type === 'int' && !errors[f.name]) data[f.name] = String(Number(v));
  }
  if (form === 'box' && !errors.box_no && !(Number(data.box_no) >= 1 && Number(data.box_no) <= 999)) errors.box_no = 'Use a number from 1 to 999.';
  if (form === 'box' && data.date_earliest && data.date_latest && !errors.date_earliest && !errors.date_latest
    && data.date_earliest.slice(0, 4).replace('X', '0') > data.date_latest.slice(0, 4).replace('X', '9')) errors.date_latest = 'This is before the earliest date.';
  if (form === 'catalog') {
    if (data.record_code && !/^[A-Za-z0-9]{1,12}$/.test(data.record_code)) errors.record_code = 'Use up to 12 letters and numbers, with no spaces or marks.';
    if (data.date && !/^(\d{3}[\dX]|\d{4}-(0[1-9]|1[0-2])(-\d{2})?)(\/(\d{3}[\dX]|\d{4}-(0[1-9]|1[0-2])(-\d{2})?))?$/.test(data.date)) errors.date = 'Use 1986, 198X, 1986-05-01 or a span such as 1986/1992.';
    if (data.level === 'Item' && !data.record_type) errors.record_type = 'Say what the item is.';
    if (data.record_type === 'Contact sheet' && data.level !== 'File') errors.level = 'A contact sheet is described as a File.';
    if (data.record_type === 'Contact sheet' && !data.digitization_status.startsWith('Scanned')) errors.digitization_status = 'Scan the contact sheet first, then describe it.';
  }
  return { data, errors };
}
