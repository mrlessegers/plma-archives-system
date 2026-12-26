// Every page of the archive. The pages that save records get their content from public/live.js;
// the rest still run on the made-up samples in this file, until their stage is built.
import { LivePages } from './live.js';
import { screens } from './screens.js';
import { practice } from './store.js';

export class Archive extends LivePages {
  constructor(props) { super(props); this.state = { ...this.state, role: 'admin', claimFor: null, pickDay: '', pickSlot: '', guide: 'g1', nj: { title: '', coll: 'KMU Collection', stage: '2. Inventory', scope: '', due: '', who: 'Anyone (open job order)', site: 'plma', loc: '', focal: '', contact: '', instr: '', days: ['Tue', 'Thu', 'Sat'], slots: ['9:00–12:00'], guides: ['g1', 'g9'] }, jobs: [
      { id: 'JO-001', site: 'plma', title: 'Inventory boxes KMU-BOX-001 to 003', coll: 'KMU Collection', stage: '2. Inventory', scope: 'KMU-BOX-001 to 003', due: '[DATE]', loc: '[ROOM, TABLE]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: '1. Get the boxes from shelf A2.\n2. Fill one Inventory row per box.\n3. Return boxes and tell the focal person.', guides: ['g9', 'g1', 'g2'], days: ['Tue', 'Thu', 'Sat'], slots: ['9:00–12:00', '13:00–17:00'], commit: '', open: true, who: '', status: 'Open' },
      { id: 'JO-002', site: 'plma', title: 'Index prints in folder 3', coll: 'KMU Collection', stage: '6. Description', scope: 'PH-00042 to PH-00080', due: '[DATE]', loc: '[ROOM, TABLE]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: 'Describe each print with the catalog form.', guides: ['g1', 'g5'], days: ['Mon', 'Wed'], slots: ['13:00–17:00'], commit: 'Wed, 13:00–17:00', open: true, who: 'Volunteer B', status: 'In progress' },
      { id: 'JO-003', site: 'plma', title: 'Test negatives with A-D strips', coll: 'EILER Collection', stage: '2. Inventory', scope: 'Box N-04', due: '[DATE]', loc: '[VENTILATED ROOM]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: '1. Set up strips with each sleeve group.\n2. Read and record levels when the test time is up.', guides: ['g9', 'g1', 'g3'], days: ['Sat'], slots: ['9:00–12:00'], commit: '', open: true, who: '', status: 'Open' },
      { id: 'JO-004', site: 'plma', title: 'Rehouse prints in archival sleeves', coll: 'KMU Collection', stage: '4. Preservation', scope: 'Box P-12', due: '[DATE]', loc: '[ROOM, TABLE]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: 'Sleeve each print and update its location.', guides: ['g1', 'g4'], days: ['Fri'], slots: ['13:00–17:00'], commit: 'Fri, 13:00–17:00', open: true, who: 'Volunteer C', status: 'Needs review' },
      { id: 'JO-005', site: 'mdm', title: 'Item list for MiniDV tapes', coll: 'MayDay Multimedia Collection', stage: '2. Inventory', scope: 'MDM-BOX-002', due: '[DATE]', loc: '[ROOM, TABLE]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: 'List each tape with its label.', guides: ['g2'], days: ['Tue'], slots: ['9:00–12:00'], commit: 'Tue, 9:00–12:00', open: true, who: 'Volunteer A', status: 'Done' },
      { id: 'JO-006', site: 'plma', title: 'Scan contact sheets', coll: 'KMU Collection', stage: '5. Digitization', scope: 'NG-0118 to NG-0130', due: '[DATE]', loc: '[SCANNING ROOM]', focal: '[FOCAL PERSON]', contact: '[CONTACT]', instr: 'Scan each contact sheet to the job settings.', guides: ['g1', 'g6'], days: ['Thu'], slots: ['13:00–17:00'], commit: 'Thu, 13:00–17:00', open: false, who: 'Volunteer A', status: 'In progress' }
    ], coll: 'kmu', screen: 'login', tab: 'prints', pid: 'p42', sid: 's118', saved: false, ...props.start }; }
  render() { return screens(this.renderVals()); }
  renderVals() {
    const st = this.state;
    const nav = (screen, extra) => () => this.setState(Object.assign({ screen: screen, saved: false }, extra || {}));
    const live = this.liveValues(nav);
    const P = {
      p42: { ref: 'PH PLMA/PH/1/00042', file: 'Sample: public assembly, 198X', id: 'PH-00042', title: 'Sample: crowd at a public assembly', date: '198X', loc: 'Box P-12, folder 3', access: 'Staff only', neg: 'NG-0118', frame: '07', sib: ['p51', 'p43'] },
      p43: { ref: 'PH PLMA/PH/1/00043', file: 'Sample: public assembly, 198X', id: 'PH-00043', title: 'Sample: speakers on a stage', date: '198X', loc: 'Box P-12, folder 3', access: 'Approved researchers', neg: 'NG-0118', frame: '09', sib: ['p42', 'p51'] },
      p51: { ref: 'PH PLMA/PH/1/00051', file: 'Sample: public assembly, 198X', id: 'PH-00051', title: 'Sample: crowd at a public assembly (enlargement)', date: '198X', loc: 'Box P-12, folder 4', access: 'Staff only', neg: 'NG-0118', frame: '07', sib: ['p42', 'p43'] },
      p107: { ref: 'PH PLMA/PH/2/00107', file: 'Sample: office group portraits, 199X', id: 'PH-00107', title: 'Sample: group portrait outside an office', date: '199X', loc: 'Box P-30, folder 1', access: 'Approved researchers', neg: '', frame: '', sib: [] }
    };
    const S = {
      s118: { id: 'NG-0118', title: 'Sample: public assembly, crowd and stage', loc: 'Box N-04, sleeve 18', prints: ['p42', 'p43', 'p51'], label: 'Sample label: rally 6/28/8X', strips: '6', next: 'Scanned', dg: true, creator: '[PHOTOGRAPHER]', date: '198X', desc: 'Sample: crowd gathered at a public plaza; speakers on a stage. Frames 1 to 12.', subject: 'Labor unions; Demonstrations', place: 'Quezon City', frames: '1–12' },
      s119: { id: 'NG-0119', title: 'Sample: street scenes after the assembly', loc: 'Box N-04, sleeve 19', prints: [], label: 'Sample label: box 4, streets', strips: '4', next: 'For scanning', dg: false, creator: '', date: '', desc: '', subject: '', place: '', frames: '' },
      s120: { id: 'NG-0120', title: 'Sample: picket line at a factory gate', loc: 'Box N-04, sleeve 20', prints: [], label: 'Sample label: picket 12/20', strips: '5', next: 'For description', dg: true, creator: '[PHOTOGRAPHER]', date: '199X', desc: 'Sample: workers on a picket line; banners and placards. Frames 1 to 15.', subject: 'Strikes and lockouts; Picketing', place: 'Valenzuela', frames: '1–15' }
    };
    const openP = (k) => nav('print', { pid: k });
    const openS = (k) => nav('strip', { sid: k });
    const pr = P[st.pid];
    const sr = S[st.sid];
    const d = (on) => on ? 'flex' : 'none';
    const sc = st.screen;
    const T = (l, std, ph, wide) => ({ l: l, std: std, ph: ph || '', isText: true, isSel: false, isArea: false, opts: [], span: wide ? '1 / -1' : 'auto' });
    const Sl = (l, std, opts) => ({ l: l, std: std, ph: '', isText: false, isSel: true, isArea: false, opts: opts, span: 'auto' });
    const A = (l, std, ph) => ({ l: l, std: std, ph: ph || '', isText: false, isSel: false, isArea: true, opts: [], span: '1 / -1' });
    const MODS = [
      { title: 'Intake and accession', tab: 'Accessions', purpose: 'Decide whether to accept material and record the legal and physical transfer before anything is moved or sorted.', stds: ['ISAD(G) 3.2.4 Immediate source of acquisition', 'ISAD(G) 3.3.2 Appraisal', 'ISAAR(CPF) for donors', 'SAA Guide to Deeds of Gift'], output: 'Accession record, signed deed of gift, donor authority record.', fields: [
        T('Accession number', 'Local: YYYY.NNN', '2026.001'), T('Date received', 'ISAD(G) 3.2.4', 'YYYY-MM-DD'),
        Sl('Collection (fonds)', 'ISAD(G) 3.1.4 Level: fonds', ['Boy Bagwis Collection', 'KMU Collection', 'EILER Collection', 'MayDay Multimedia Collection', 'PISTON Collection', 'New collection…']),
        T('Source or donor', 'ISAD(G) 3.2.4 · ISAAR(CPF) 5.1.2', 'Linked authority record'),
        Sl('Method of acquisition', 'ISAD(G) 3.2.4', ['Donation', 'Transfer', 'Deposit (loan)', 'Purchase']),
        Sl('Deed of gift', 'SAA Guide to Deeds of Gift', ['Not yet signed', 'Signed', 'Not needed (internal transfer)']),
        T('Extent received', 'ISAD(G) 3.1.5', 'e.g. 3 boxes, 1 bag of tapes'), T('Received by', 'ISAD(G) 3.7.1 Archivist', ''),
        A('Donor restrictions requested', 'ISAD(G) 3.4.1', 'Anything the donor asked to keep closed'),
        A('Appraisal decision and notes', 'ISAD(G) 3.3.2', 'What was kept, returned or destroyed, and why') ] },
      { title: 'Inventory', tab: 'Inventory', purpose: 'A quick, box-level list of what came in and where it sits, so nothing is lost before full processing.', stds: ['ISAD(G) 3.1.5 Extent and medium', 'Getty AAT for formats', 'IPI A-D Strips for acetate film'], output: 'Container list with locations and condition flags.', fields: [
        T('Container ID', 'Local: COLL-BOX-NNN', 'KMU-BOX-001'), T('Accession number', 'Links to module 1', '2026.001'),
        Sl('Container type', 'Local list', ['Box', 'Folder', 'Album', 'Negative sleeve', 'Tape case', 'Flat file', 'Roll']),
        Sl('Format (AAT)', 'Getty AAT', ['Photographic prints', 'Negatives (photographic)', 'Documents', 'Books', 'Audiocassettes', 'Betamax', 'MiniDV', 'Flags']),
        T('Quantity and unit', 'ISAD(G) 3.1.5', 'e.g. 240 prints'), T('Approximate dates', 'ISAD(G) 3.1.3', '198X-199X'),
        T('Shelf location', 'Local', 'Room, shelf, position'),
        Sl('Listing method', 'Box by box choice', ['Count only (bulk material)', 'Item list (countable things)']),
        Sl('Condition flag', 'Preservation survey', ['Good', 'Fair', 'Poor', 'Urgent']),
        Sl('Film deterioration (A-D strip)', 'IPI A-D Strips', ['Not tested', 'Level 0', 'Level 1', 'Level 1.5', 'Level 2', 'Level 3']),
        A('Hazards and notes', 'Preservation survey', 'Mold, pests, water damage, vinegar smell') ] },
      { title: 'Arrangement', tab: 'Arrangement', purpose: 'Organize each collection into series and files, respecting who created it (provenance) and any original order.', stds: ['Respect des fonds and original order', 'ISAD(G) 3.1.4 Level of description', 'ISAD(G) 3.3.4 System of arrangement', 'MPLP processing levels (Greene and Meissner 2005)'], output: 'Processing plan, series list, updated shelf list.', fields: [
        Sl('Collection', 'ISAD(G) 3.1.4', ['Boy Bagwis Collection', 'KMU Collection', 'EILER Collection', 'MayDay Multimedia Collection', 'PISTON Collection']),
        T('Series code and title', 'ISAD(G) 3.1.1 · 3.1.2', 'PH Photographic prints'),
        Sl('Level', 'ISAD(G) 3.1.4', ['Series', 'Sub-series', 'File', 'Item']), T('Parent', 'ISAD(G) multilevel rules', 'Where it sits in the tree'),
        Sl('Original order found', 'Respect des fonds', ['Kept as found', 'Partly reconstructed', 'No order, imposed by archivist']),
        Sl('Processing level', 'MPLP', ['Minimal (collection level)', 'Intermediate (series and file)', 'Full (item level)']),
        T('Original container (provenance)', 'Kept from module 2', 'KMU-BOX-003'), T('New location after rehousing', 'Local', ''),
        T('Processed by', 'ISAD(G) 3.7.1', ''),
        A('System of arrangement note', 'ISAD(G) 3.3.4', 'How the collection is organized and why') ] },
      { title: 'Description', tab: 'Description', purpose: 'Write the finding aid and the photo index. This is the catalog visitors search.', stds: ['ISAD(G) 2nd ed.', 'ISAAR(CPF) authority records', 'Dublin Core (CollectionBuilder columns)', 'LC Thesaurus for Graphic Materials'], output: 'Finding aid, item records, photo index linking prints and negative strips.', fields: [
        T('Reference code', 'ISAD(G) 3.1.1', 'PH PLMA/KMU/PH/1/00042'), T('Title', 'ISAD(G) 3.1.2', ''), T('Date(s)', 'ISAD(G) 3.1.3', '198X'),
        Sl('Level', 'ISAD(G) 3.1.4', ['Fonds', 'Series', 'Sub-series', 'File', 'Item']), T('Extent and medium', 'ISAD(G) 3.1.5', ''),
        T('Name of creator', 'ISAD(G) 3.2.1 · ISAAR(CPF)', 'Linked authority record'),
        T('Subjects', 'LC TGM', 'Labor unions; Strikes'), T('Linked negative strip and frame', 'VRA Core work/image link', 'NG-0118 / 07'),
        A('Scope and content', 'ISAD(G) 3.3.1', '') ] },
      { title: 'Preservation', tab: 'Preservation', purpose: 'Keep the material safe before it is handled further: record condition, treat or rehouse it, and test acetate film for vinegar syndrome.', stds: ['IPI A-D Strips (acetate film)', 'NEDCC Preservation Leaflets', 'PREMIS (preservation events)'], output: 'Condition and treatment recorded per box or item, rehousing logged.', fields: [
        T('Box or item ID', 'Links to module 2', ''),
        Sl('Condition', 'Preservation survey', ['Good', 'Fair', 'Poor', 'Needs conservation']),
        Sl('Treatment or rehousing', 'PREMIS event', ['None', 'Rehoused in archival sleeves', 'Surface cleaned', 'Mold treated', 'Sent for conservation']),
        T('A-D strip level (film only)', 'IPI A-D Strips', '0 to 3'),
        Sl('Storage', 'Local', ['Room-temperature shelf', 'Cool storage', 'Cold storage (film)']),
        A('Treatment notes', 'PREMIS event', 'What was done and with what materials') ] },
      { title: 'Digitization', tab: 'Digitization', purpose: 'Create digital copies to a known quality, with fixity checks. At-risk AV and audio go first.', stds: ['FADGI Still Image Guidelines', 'IASA TC-04 (audio)', 'PREMIS (fixity)', 'IPTC Photo Metadata (embedded)'], output: 'Master files with checksums and a log of who scanned what, on which equipment.', fields: [
        T('Box or item ID', 'Links to module 2', ''),
        Sl('Digitization priority', 'Risk-based', ['1. At-risk AV and audio', '2. Deteriorating film', '3. Prints and documents', '4. Low priority']),
        Sl('Capture target', 'FADGI / IASA TC-04', ['Still image: FADGI 3-star, TIFF', 'Still image: FADGI 4-star, TIFF', 'Audio: WAV (BWF) 96 kHz / 24-bit', 'Video: lossless (FFV1/MKV)']),
        T('Master file name', 'Local naming rule', 'PLMA-KMU-PH-00042_m.tif'), T('Checksum (MD5 or SHA-256)', 'PREMIS fixity', ''),
        T('Digitized on / by / equipment', 'PREMIS event and agent', ''),
        A('Embedded metadata check', 'IPTC Photo Metadata', 'Caption, creator, ID and rights written into the file') ] },
      { title: 'Access', tab: 'Access', purpose: 'Records reach the Browse page by themselves when an archivist approves their description. This module only decides who may see each record and who may sign in (approved email list).', stds: ['ISAD(G) 3.4.1 Conditions governing access', 'RightsStatements.org', 'Data Privacy Act of 2012 (RA 10173)', 'Cloudflare Access email allowlist'], output: 'Access level on every record, approved-researcher list, public-release candidates.', fields: [
        T('Record or collection', 'Links to module 6', ''),
        Sl('Access level', 'ISAD(G) 3.4.1', ['Staff only', 'Approved researchers', 'Public candidate']),
        Sl('Reason for restriction', 'ISAD(G) 3.4.1 · RA 10173', ['Personal information', 'Donor restriction', 'Security of persons named', 'Under review', 'None']),
        T('Restriction ends', 'ISAD(G) 3.4.1', 'YYYY or event'),
        Sl('Rights statement', 'RightsStatements.org', ['In copyright', 'Copyright not evaluated', 'No known copyright', 'In copyright, educational use permitted']),
        T('Reviewed by and date', 'ISAD(G) 3.7.3', ''),
        T('Researcher to approve (email)', 'Cloudflare Access', 'Added to the sign-in allowlist'),
        A('Researcher agreement and purpose', 'Researcher registration', 'Signed terms of use, research topic') ] },
      { title: 'Reference', tab: 'Reference', purpose: 'Log every research request so you know who used what, and can report on use.', stds: ['SAA-ACRL/RBMS Standardized Statistical Measures and Metrics for Public Services (2018)'], output: 'Request log, items-used counts, reproduction records.', fields: [
        T('Request ID', 'Local: REF-YYYY-NNN', 'REF-2026-001'), T('Researcher', 'Approved list (module 7)', ''), T('Date', 'SAA-ACRL/RBMS: transactions', 'YYYY-MM-DD'),
        Sl('Request type', 'SAA-ACRL/RBMS: reference questions', ['Email', 'In person', 'Phone', 'Online form']),
        T('Records used (IDs)', 'SAA-ACRL/RBMS: collection use', 'PH-00042, NG-0118'),
        Sl('Reproduction', 'SAA-ACRL/RBMS: reproductions', ['None', 'Scan provided', 'Photocopy', 'Publication permission']),
        T('Handled by', 'Local', ''),
        A('Purpose and outcome', 'SAA-ACRL/RBMS', 'Research topic, what was found, follow-up') ] }
    ];
    MODS.splice(5, 0, MODS.splice(3, 1)[0]);
    const mi = st.mod || 0;
    const MM = MODS[mi];
    const GUIDES = [
      { id: 'g1', title: 'Handling photographs and negatives', stage: 'All stages', steps: ['Wash and dry your hands. Wear clean nitrile gloves for prints and negatives.', 'Work on a clean, clear table. No food, drinks or pens near the items. Use pencil only.', 'Hold prints by the edges and support them with both hands or a folder. Hold negatives by the edges only.', 'Never unroll, flatten, tape or clean anything yourself.', 'If something tears, flakes or sticks, stop and tell the focal person.'], note: 'Do not photograph records on your own phone unless the job order asks you to.', srcs: [{ label: 'NEDCC Preservation Leaflet 5.3: Care of Photographs', url: 'https://nedcc.org/free-resources/preservation-leaflets/5.-photographs/5.3-care-of-photographs' }] },
      { id: 'g2', title: 'Box-level inventory', stage: '2. Inventory', steps: ['Keep the contents in the order you found them. Do not sort or regroup.', 'Write the box ID on a label or tag in pencil, never on the items.', 'Record the format, rough count or extent, date range and shelf location.', 'Choose Count only or Item list. List items one by one only if they are distinct things like tapes, flags or books.', 'Flag mold, pests, water damage or a vinegar smell, and tell the focal person.'], note: 'One row per box in the Inventory tab, with the accession number on every row.', srcs: [{ label: 'ISAD(G) 2nd ed., 3.1.5 Extent and medium', url: 'https://www.archives.go.jp/thinktank/pdf/ISADG_2nd_EN.pdf' }] },
      { id: 'g3', title: 'Testing negatives with A-D strips', stage: '2. Inventory', steps: ['Put the negatives and one A-D strip together in a closed box or bag.', 'Leave them for the time the IPI instructions give for your room temperature.', 'Compare the strip with the color chart and record the level.', 'Write the level on the box record, not on the film.', 'Separate any film at level 1.5 or higher and tell the focal person.'], note: 'Do this in a ventilated room, away from other film.', srcs: [{ label: 'Image Permanence Institute, A-D Strips instructions', url: 'https://filmcare.org/pdf/adstrips_instructions.pdf' }] },
      { id: 'g4', title: 'Rehousing photographs and negatives', stage: '4. Preservation', steps: ['Use only enclosures that pass the Photographic Activity Test (PAT).', 'Put one print or one negative strip in each sleeve or envelope.', 'Store negatives apart from prints.', 'Label the enclosure in pencil before the item goes in.', 'Copy the item ID onto the new enclosure and update the location in the sheet.'], note: 'Keep the old envelope if it has writing on it. It is part of the record.', srcs: [{ label: 'NEDCC Preservation Leaflet 5.5: Storage Enclosures for Photographic Materials', url: 'https://nedcc.org/free-resources/preservation-leaflets/5.-photographs/5.5-storage-enclosures-for-photographic-materials' }] },
      { id: 'g5', title: 'Describing a photograph at item level', stage: '6. Description', steps: ['Check what the file and series already say. Do not repeat it.', 'Give a short devised title: who or what, where, and the event if known.', 'Give a date, or a decade like 198X if unsure.', 'Write scope and content: what is visible, any writing on the back.', 'Add subjects from the TGM list, and link the negative strip and frame if known.'], note: 'If you are unsure about a name or event, write [UNVERIFIED]. Never guess identities.', srcs: [{ label: 'ISAD(G) 2nd ed., rules of multilevel description', url: 'https://www.archives.go.jp/thinktank/pdf/ISADG_2nd_EN.pdf' }] },
      { id: 'g6', title: 'Scanning photographs to FADGI', stage: '5. Digitization', steps: ['Turn on the scanner and lights early so they warm up.', 'Scan the color target and check it meets the star level in the job order.', 'Scan the item with no cropping, sharpening or color edits. Save as TIFF.', 'Name the file by the rule, for example PLMA-KMU-PH-00042_m.tif.', 'Record the checksum, date, operator and equipment in the Preservation tab.'], note: 'Master files go to the archive drive only, never to personal storage.', srcs: [{ label: 'FADGI Technical Guidelines for Digitizing Cultural Heritage Materials, 3rd ed. (2023)', url: 'https://digitizationguidelines.gov/guidelines/FADGITechnicalGuidelinesforDigitizingCulturalHeritageMaterials_ThirdEdition_05092023.pdf' }] },
      { id: 'g7', title: 'Digitizing audio cassettes', stage: '5. Digitization', steps: ['Check the tape for mold, stickiness or breaks. If you find any, do not play it.', 'Clean the deck heads before each session.', 'Capture each side as WAV at 96 kHz / 24-bit with no processing.', 'Name files by tape ID and side.', 'Log the deck used and any problems heard.'], note: 'At-risk tapes come first. Ask the focal person which ones.', srcs: [{ label: 'IASA-TC 04: Guidelines on the Production and Preservation of Digital Audio Objects', url: '' }] },
      { id: 'g8', title: 'If you find mold', stage: 'Safety', steps: ['Stop work on that item. Do not brush or wipe it.', 'Put on an N95 mask and gloves before touching it again.', 'Seal it in a plastic bag and label the bag.', 'Move it away from other items, and tell the focal person.', 'Wash your hands and clean the table.'], note: 'Health comes first. Leave the room if you feel unwell.', srcs: [{ label: 'NEDCC Preservation Leaflet 3.8: Emergency Salvage of Moldy Books and Paper', url: 'https://nedcc.org/free-resources/preservation-leaflets/3.-emergency-management/3.8-emergency-salvage-of-moldy-books-and-paper' }] },
      { id: 'g10', title: 'Arrangement project (NYU manual)', stage: '3. Arrangement', steps: ['Prepare: read the accession record and deed of gift, check earlier inventories, talk to whoever acquired it, and do a few hours of research at most.', 'Survey every box without sorting. Use out cards. Write a rough outline per box and flag mold, restricted material, other languages, gaps and AV.', 'Appraise at the highest level you can. Check the deed of gift before anything is deaccessioned.', 'Write the processing plan: choose Level 1, 2 or 3, state the current order, propose series top down, and estimate the hours.', 'Submit the plan. An admin approves it before anything moves.', 'Arrange top down: whole boxes at Level 2, folders at Level 3, nothing at Level 1. Keep box numbers consecutive across the collection.'], note: 'Volunteers never discard anything. Weeding is a staff decision, recorded in the plan.', srcs: [{ label: 'SAA Dictionary: Original order; Respect des fonds', url: 'https://dictionary.archivists.org/entry/original-order.html' }, { label: 'ISAD(G) 2nd ed., 3.3.4 System of arrangement', url: '' }, { label: 'Greene and Meissner (2005), More Product, Less Process', url: '' }] },
      { id: 'g9', title: 'Confidentiality and personal data', stage: 'Before any job', steps: ['Sign the PLMA confidentiality agreement before your first job.', 'Do not share names, faces or content of records outside PLMA.', 'Do not copy, photograph or post records unless the job order says to.', 'Lock your screen and sign out when you leave.', 'Report any leak or lost item to the focal person the same day.'], note: 'Many records identify union members. Treat every item as sensitive.', srcs: [{ label: 'Data Privacy Act of 2012 (Republic Act 10173)', url: '' }] }
    ];
    const gById = (id) => GUIDES.find((g) => g.id === id);
    const openGuide = (id) => nav('howto', { guide: id, gedit: false });
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const SLOTS = ['9:00–12:00', '13:00–17:00', '18:00–20:00'];
    const CN0 = { bb: 'Boy Bagwis Collection', kmu: 'KMU Collection', eiler: 'EILER Collection', mdm: 'MayDay Multimedia Collection', piston: 'PISTON Collection' };
    const SITES = [
      { id: 'plma', name: 'PLMA Office', addr: 'Balai Obrero, 63 Narra St., Project 3, Quezon City' },
      { id: 'mdm', name: 'MayDay Multimedia Office', addr: '56-C Matimtiman St., Teachers Village, Quezon City' }
    ];
    const mapUrl = (s) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.addr);
    const siteOf = (id) => SITES.find((s) => s.id === id) || SITES[0];
    const JOBS = st.jobs;
    const upd = (id, patch) => () => this.setState({ jobs: this.state.jobs.map((j) => j.id === id ? Object.assign({}, j, patch) : j) });
    const isAdmin = (st.role || 'admin') === 'admin';
    const deco = (j) => Object.assign({}, j, {
      siteName: siteOf(j.site).name, siteAddr: siteOf(j.site).addr, mapUrl: mapUrl(siteOf(j.site)),
      hasItems: (j.items || []).length > 0, itemsLabel: (j.items || []).join(', '),
      kind: j.open ? 'Job order' : 'Assigned', whoLabel: j.who ? 'With ' + j.who + (j.commit ? ' · ' + j.commit : '') : 'Waiting for a volunteer',
      daysLabel: j.days.join(', ') || 'Any day', slotsLabel: j.slots.join(', ') || 'Any time', commitLabel: j.commit || 'Not set',
      guideLinks: j.guides.map((id) => ({ title: gById(id).title, open: openGuide(id) })),
      canApprove: j.status === 'Needs review', approve: upd(j.id, { status: 'Done' }), sendBack: upd(j.id, { status: 'In progress' }),
      picking: st.claimFor === j.id, notPicking: st.claimFor !== j.id,
      claim: () => this.setState({ claimFor: j.id, pickDay: j.days[0] || 'Mon', pickSlot: j.slots[0] || SLOTS[0] }),
      pickDay: st.pickDay, pickSlot: st.pickSlot,
      setDay: (e) => this.setState({ pickDay: e.target.value }), setSlot: (e) => this.setState({ pickSlot: e.target.value }),
      confirm: () => this.setState({ claimFor: null, jobs: this.state.jobs.map((x) => x.id === j.id ? Object.assign({}, x, { status: 'In progress', who: 'Volunteer A', commit: this.state.pickDay + ', ' + this.state.pickSlot }) : x) }),
      canSubmit: j.status === 'In progress', submit: upd(j.id, { status: 'Needs review' })
    });
    const TODAY = '2026-12-19';
    const DUE = { 'JO-001': '2026-12-31', 'JO-002': '2026-12-15', 'JO-003': '2027-01-10', 'JO-004': '2026-12-18', 'JO-005': '2026-12-05', 'JO-006': '2026-12-22' };
    const RSEED = {
      'JO-002': [{ type: 'Progress', date: '2026-12-10', who: 'Volunteer B', hours: '4', done: 'PH-00042 to PH-00055 (14 prints)', pct: 35, issues: 'None', left: 'Box P-12 back on shelf A2', next: 'Wed, 13:00–17:00' }],
      'JO-004': [{ type: 'Progress', date: '2026-12-12', who: 'Volunteer C', hours: '3', done: 'Folders 1 to 4 rehoused', pct: 60, issues: 'None', left: 'Box P-12 on table 1, labeled', next: 'Fri, 13:00–17:00' },
        { type: 'Final', date: '2026-12-18', who: 'Volunteer C', hours: '3', done: 'All 6 folders rehoused; locations updated', pct: 100, issues: '2 prints with silvering, flagged', left: 'All returned to shelf A2', next: 'Job finished' }],
      'JO-005': [{ type: 'Final', date: '2026-12-05', who: 'Volunteer A', hours: '3', done: '22 MiniDV tapes listed', pct: 100, issues: 'None', left: 'MDM-BOX-002 back on shelf', next: 'Job finished' }],
      'JO-006': [{ type: 'Progress', date: '2026-12-11', who: 'Volunteer A', hours: '3', done: 'NG-0118 to NG-0122 (5 contact sheets)', pct: 40, issues: 'None', left: 'Sheets in scan room drawer 2', next: 'Thu, 13:00–17:00' }]
    };
    const SESS = { 'JO-002': '2026-12-17', 'JO-006': '2026-12-18' };
    const STC = { 'Open': ['#EDEAE1', '#4A4F55'], 'In progress': ['#E4EEEC', '#1F5F5B'], 'Needs review': ['#FBEFD9', '#8A5A12'], 'Done': ['#E3E9F3', '#2C4A7A'] };
    const reportsOf = (j) => j.reports || RSEED[j.id] || [];
    const deco2 = (j) => { const c = deco(j); const rs = reportsOf(j); const last = rs[rs.length - 1]; const due = j.due === '[DATE]' ? (DUE[j.id] || '') : j.due;
      const pct = j.status === 'Done' ? 100 : last ? last.pct : 0; const sess = SESS[j.id] || '';
      const reportDue = j.status === 'In progress' && !!sess && (!last || last.date < sess); const overdue = !!due && due < TODAY && j.status !== 'Done';
      const tmRep = (type) => () => this.setState({ rep: { id: j.id, type: type, pct: type === 'Final' ? 100 : Math.min(90, pct + 20) }, volMsg: '' });
      return Object.assign(c, { dueLabel: due ? due + (overdue ? ' · overdue' : '') : 'No due date', dueFg: overdue ? '#8A2E1C' : '#1D2125', dueW: overdue ? '600' : '400',
        overdue: overdue, reportDue: reportDue, sessDate: sess, pctW: pct + '%', nReports: rs.length, noReports: rs.length === 0, lastLabel: last ? last.type + ', ' + last.date : 'None yet',
        sbg: (STC[j.status] || STC.Open)[0], sfg: (STC[j.status] || STC.Open)[1], whoShort: j.who || '—', rowBg: st.tsel === j.id ? '#F3F8F7' : '#FFFFFF',
        reportList: rs.slice().reverse().map((r) => Object.assign({ color: r.type === 'Final' ? '#1F5F5B' : '#C9C3B4', hasHand: !!r.hand, hand: r.hand || '' }, r)),
        handed: !!j.handBy && j.status === 'Open', handBy: j.handBy || '', handNote: j.handNote || '',
        canReport: j.status === 'In progress', blocked: !!j.after && j.status === 'Open' && (JOBS.find((x) => x.id === j.after) || { status: 'Done' }).status !== 'Done', afterLabel: j.after ? j.after + ' (' + ((JOBS.find((x) => x.id === j.after) || {}).title || '') + ')' : '', canClaim: c.notPicking && !(!!j.after && j.status === 'Open' && (JOBS.find((x) => x.id === j.after) || { status: 'Done' }).status !== 'Done'), openProgress: tmRep('Progress'), openFinal: tmRep('Final'),
        select: () => this.setState({ tsel: st.tsel === j.id ? null : j.id }), openLabel: st.tsel === j.id ? 'Close' : 'Open',
        reminded: (st.reminded || {})[j.id] && reportDue, remind: () => this.setState({ reminded: Object.assign({}, st.reminded || {}, { [j.id]: true }) }) }); };
    const TF = st.tf || '';
    const allD = JOBS.map(deco2);
    const passF = (c) => (!st.tcoll || c.coll === st.tcoll) && (!st.twho || (st.twho === '-' ? !c.who : c.who === st.twho));
    const byTile = { '': () => true, open: (c) => c.status === 'Open', prog: (c) => c.status === 'In progress', review: (c) => c.status === 'Needs review', overdue: (c) => c.overdue, due: (c) => c.reportDue, done: (c) => c.status === 'Done' };
    const TL = { '': 'All jobs', open: 'Open', prog: 'In progress', review: 'Waiting for review', overdue: 'Overdue', due: 'Report missing', done: 'Done' };
    const tmRows = allD.filter(passF).filter(byTile[TF]);
    const selJ = allD.find((c) => c.id === st.tsel);
    const RP = st.rep;
    const TM = {
      tiles: Object.keys(TL).map((k) => ({ label: TL[k], n: allD.filter(passF).filter(byTile[k]).length, fg: k === 'overdue' || k === 'due' ? '#8A2E1C' : '#1D2125', border: TF === k ? '#1F5F5B' : '#D9D4C7', pick: () => this.setState({ tf: k }) })),
      coll: st.tcoll || '', who: st.twho || '', setColl: (e) => this.setState({ tcoll: e.target.value }), setWho: (e) => this.setState({ twho: e.target.value }),
      tableView: (st.tview || 'table') === 'table', boardView: st.tview === 'board',
      tableBg: (st.tview || 'table') === 'table' ? '#1F5F5B' : 'transparent', tableFg: (st.tview || 'table') === 'table' ? '#FFFFFF' : '#1D2125',
      boardBg: st.tview === 'board' ? '#1F5F5B' : 'transparent', boardFg: st.tview === 'board' ? '#FFFFFF' : '#1D2125',
      viewTable: () => this.setState({ tview: 'table' }), viewBoard: () => this.setState({ tview: 'board' }),
      showNew: !!st.tnew, newLabel: st.tnew ? 'Close the form' : '+ New job order or task', toggleNew: () => this.setState({ tnew: !st.tnew }),
      rows: tmRows, shown: tmRows.length, total: JOBS.length, filterLabel: TL[TF] + (st.tcoll ? ' · ' + st.tcoll : '') + (st.twho ? ' · ' + (st.twho === '-' ? 'not claimed' : st.twho) : ''),
      hasSel: !!selJ && (st.tview || 'table') === 'table', close: () => this.setState({ tsel: null }),
      sel: selJ ? Object.assign({}, selJ, { approve: upd(selJ.id, { status: 'Done' }), sendBack: upd(selJ.id, { status: 'In progress' }) }) : { reportList: [] },
      mine: allD.filter((c) => c.who === 'Volunteer A'),
      hasForm: !!RP, volMsg: !!st.volMsg, volMsgText: st.volMsg || '',
      form: RP ? { heading: (RP.type === 'Final' ? 'Final report · ' : 'Progress report · ') + RP.id, isFinal: RP.type === 'Final', isProgress: RP.type !== 'Final', pct: String(RP.pct),
        pctOpts: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].filter((v) => RP.type !== 'Final' || v === 100).map((v) => ({ v: String(v) })),
        setPct: (e) => this.setState({ rep: Object.assign({}, this.state.rep, { pct: +e.target.value }) }),
        doneLabel: RP.type === 'Final' ? 'What you did in this last session' : 'What you did today (from which ID to which ID, how many)',
        leftLabel: RP.type === 'Final' ? 'Where all materials are now' : 'Where you left the materials',
        nextOpts: (() => { const jj = JOBS.find((j) => j.id === RP.id) || { days: [], slots: [] }; const o = []; jj.days.forEach((d) => (jj.slots.length ? jj.slots : ['9:00–12:00']).forEach((s) => o.push({ v: d + ', ' + s }))); return o; })(),
        submitLabel: RP.type === 'Final' ? 'Send final report for review' : RP.next === 'hand' ? 'Send report and hand over' : 'Send progress report',
        isMe: RP.next !== 'hand', isHand: RP.next === 'hand', meBorder: RP.next !== 'hand' ? '#1F5F5B' : '#D9D4C7', handBorder: RP.next === 'hand' ? '#1F5F5B' : '#D9D4C7',
        pickMe: () => this.setState({ rep: Object.assign({}, this.state.rep, { next: 'me' }) }), pickHand: () => this.setState({ rep: Object.assign({}, this.state.rep, { next: 'hand' }) }),
        handNote: RP.handNote || '', setHandNote: (e) => this.setState({ rep: Object.assign({}, this.state.rep, { handNote: e.target.value }) }),
        cancel: () => this.setState({ rep: null }),
        submit: () => { const s = this.state; const fin = RP.type === 'Final'; const r = { type: RP.type, date: TODAY, who: 'Volunteer A', hours: '3', done: 'Sample: work done this session', pct: fin ? 100 : RP.pct, issues: 'None', left: 'Sample: returned to shelf', next: fin ? 'Job finished' : 'Next session as committed' };
          const hand = !fin && RP.next === 'hand'; const note = (RP.handNote || '').trim() || 'Sample: start from folder F07. Folders F01 to F06 are done and back in the box. F09 has loose prints; keep them in order.';
          if (hand) { r.next = 'Handed over to the next volunteer'; r.hand = note; }
          this.setState({ rep: null, volMsg: fin ? RP.id + ': final report sent. An admin will review it and close the job.' : hand ? RP.id + ': report sent and the job is back in Open job orders with your instructions. Thank you!' : RP.id + ': progress report sent. Thank you!',
            jobs: s.jobs.map((j) => j.id === RP.id ? Object.assign({}, j, { reports: reportsOf(j).concat([r]), status: fin ? 'Needs review' : hand ? 'Open' : j.status },
              hand ? { open: true, who: '', commit: '', handBy: 'Volunteer A', handNote: note, title: j.title.indexOf('(continued)') >= 0 ? j.title : j.title + ' (continued)' } : {}) : j) }); } } : {}
    };
    const NJ = st.nj;
    const setNj = (k) => (e) => this.setState({ nj: Object.assign({}, this.state.nj, { [k]: e.target.value }) });
    const togNj = (k, v) => () => { const cur = this.state.nj[k]; this.setState({ nj: Object.assign({}, this.state.nj, { [k]: cur.indexOf(v) >= 0 ? cur.filter((x) => x !== v) : cur.concat([v]) }) }); };
    const boardCols = ['Open', 'In progress', 'Needs review', 'Done'].map((s) => { const cs = JOBS.filter((j) => j.status === s).map(deco); return { name: s, count: cs.length, cards: cs }; });
    const openJobs = JOBS.filter((j) => j.status === 'Open').map(deco2);
    const vc = (n) => JOBS.filter((j) => j.who === n && j.status !== 'Done').length;
    const GD = gById(st.guide || 'g1');
    const NAVG = [
      { id: 'c', label: 'Collections', items: [['Home', 'home', null, ['tree', 'browse', 'photos', 'print', 'strip']], ['Collection pages', 'cb', { page: 'home' }], ['Browse', 'cb', { page: 'browse' }], ['Photo index', 'cb', { page: 'photos' }]] },
      { id: 'p', label: 'Processing', items: [['Overview', 'proc', null, ['mod', 'journey', 'acc', 'manifest']], ['Log an intake', 'flow'], ['Inventory path', 'invh', null, ['boxform']], ['Inventory table', 'dash'], ['Box inventory', 'folders', null, ['plan']], ['Arrangement project', 'arr'], ['AV inventory form', 'avform'], ['Object inventory form', 'objform'], ['Photo indexing', 'index'], ['Description', 'desc', null, ['form']]] },
      { id: 'v', label: 'Volunteer program', items: [['Tasks', 'tasks'], ['Volunteers', 'vols'], ['How-To guides', 'howto'], ['Locations', 'sites']] }
    ];
    const curG = NAVG.find((g) => g.items.some((it) => it[1] === st.screen || (it[3] || []).indexOf(st.screen) >= 0)) || NAVG[0];
    const gStore = st.gstore || {};
    const gCur = gStore[GD.id] || { steps: GD.steps.map((x) => ({ text: x, photo: false })), note: GD.note };
    const ph = (on) => ({ photoBg: on ? '#5E6A63' : '#E3DFD4', photoFg: on ? '#FFFFFF' : '#5A6066' });
    const dr = st.gdraft;
    const setDraft = (steps) => this.setState({ gdraft: Object.assign({}, this.state.gdraft, { steps: steps }) });
    const GX = {
      canEdit: isAdmin && !st.gedit, volNote: !isAdmin, viewing: !st.gedit, editing: !!st.gedit, note: gCur.note,
      steps: gCur.steps.map((s, i) => Object.assign({ n: i + 1, text: s.text, photoLabel: s.photo ? 'Step ' + (i + 1) + ' photo (sample)' : 'Photo for step ' + (i + 1) + ' not added yet' }, ph(s.photo))),
      startEdit: () => this.setState({ gedit: true, gdraft: { steps: gCur.steps.map((s) => Object.assign({}, s)), note: gCur.note } }),
      cancel: () => this.setState({ gedit: false }),
      save: () => { const d = this.state.gdraft; this.setState({ gedit: false, gstore: Object.assign({}, this.state.gstore || {}, { [GD.id]: { steps: d.steps, note: d.note } }) }); },
      noteDraft: dr ? dr.note : '', setNote: (e) => this.setState({ gdraft: Object.assign({}, this.state.gdraft, { note: e.target.value }) }),
      addStep: () => setDraft(this.state.gdraft.steps.concat([{ text: '', photo: false }])),
      draft: (dr ? dr.steps : []).map((s, i) => Object.assign({ n: i + 1, text: s.text, photoLabel: s.photo ? 'Photo added (sample)' : 'No photo', photoBtn: s.photo ? 'Remove photo' : 'Upload photo',
        setText: (e) => setDraft(this.state.gdraft.steps.map((x, k) => k === i ? Object.assign({}, x, { text: e.target.value }) : x)),
        togglePhoto: () => setDraft(this.state.gdraft.steps.map((x, k) => k === i ? Object.assign({}, x, { photo: !x.photo }) : x)),
        remove: () => setDraft(this.state.gdraft.steps.filter((x, k) => k !== i)),
        up: () => { const a = this.state.gdraft.steps.slice(); if (i > 0) { const tmp = a[i - 1]; a[i - 1] = a[i]; a[i] = tmp; } setDraft(a); } }, ph(s.photo)))
    };
    const cc0name = CN0[st.coll || 'kmu'];
    const CN = { bb: 'Boy Bagwis Collection', kmu: 'KMU Collection', eiler: 'EILER Collection', mdm: 'MayDay Multimedia Collection', piston: 'PISTON Collection' };
    const attachFn = (label, collName) => () => this.setState({ att: { label: label, coll: collName }, attJob: (this.state.jobs.find((j) => j.status !== 'Done') || {}).id, attMsg: '' });
    const ATT = st.att;
    const ATTX = {
      open: !!ATT, label: ATT ? ATT.label : '', done: !ATT && !!st.attMsg, msg: st.attMsg || '', job: st.attJob,
      jobs: JOBS.filter((j) => j.status !== 'Done').map((j) => ({ id: j.id, label: j.id + ' · ' + j.title + ' (' + j.status + ')' })),
      setJob: (e) => this.setState({ attJob: e.target.value }),
      cancel: () => this.setState({ att: null }),
      addExisting: () => { const s = this.state; this.setState({ att: null, attMsg: s.att.label + ' added to ' + s.attJob + '.', jobs: s.jobs.map((j) => j.id === s.attJob ? Object.assign({}, j, { items: (j.items || []).concat([s.att.label]) }) : j) }); },
      addNew: () => { const s = this.state; this.setState({ att: null, attMsg: '', screen: 'tasks', role: 'admin', nj: Object.assign({}, s.nj, { scope: s.att.label, coll: s.att.coll || s.nj.coll, title: 'Work on ' + s.att.label }) }); }
    };
    const ATTACH = { cbb: attachFn('Boy Bagwis Collection', CN.bb), ckmu: attachFn('KMU Collection', CN.kmu), ceiler: attachFn('EILER Collection', CN.eiler), cmdm: attachFn('MayDay Multimedia Collection', CN.mdm), cpiston: attachFn('PISTON Collection', CN.piston),
      print: attachFn(P[st.pid].id, cc0name), strip: attachFn(S[st.sid].id, cc0name), box: attachFn('KMU-BOX-003', CN.kmu) };
    const SCOL = { 'Not started': ['#EDEAE1', '#33383D', '#8A8F95'], 'In progress': ['#DCEBF7', '#123A5C', '#2F6EA5'], 'Partial': ['#F3E3C3', '#4A3A12', '#B9862B'], 'Completed': ['#DDEFE2', '#1D4A2B', '#2F7A45'], 'For reprocessing': ['#F6DCD5', '#6B2414', '#B3472F'] };
    const SUBS = [
      ['bb', 'Sample sub-collection: event prints', 'Photographs', 'Prints', 'Inventory list', 'By event', 'Inventory', 'Not set: surveyed only', 'Completed', 'Volunteer A', 3],
      ['bb', 'Sample sub-collection: negatives', 'Photographs', 'Negatives', 'Inventory list', 'By roll', 'Inventory', 'Level 2 (by box)', 'In progress', 'Volunteer B', 4],
      ['kmu', 'Sample sub-collection: books and pamphlets', 'Print materials', 'Books', 'Inventory list', 'By title', 'Cataloging', 'Level 2 (by box)', 'Partial', 'Volunteer A', 2],
      ['kmu', 'Sample sub-collection: event photographs', 'Photographs', 'Prints', 'None yet', 'As found', 'Inventory', 'Not set: surveyed only', 'For reprocessing', '', 5],
      ['kmu', 'Sample sub-collection: documents', 'Archival materials', 'Documents', 'None yet', 'As found', 'Inventory', 'Not set: surveyed only', 'Not started', '', 4],
      ['eiler', 'Sample sub-collection: negatives', 'Photographs', 'Negatives', 'Inventory list', 'By roll', 'Inventory', 'Not set: surveyed only', 'Completed', 'Volunteer C', 2],
      ['eiler', 'Sample sub-collection: reports', 'Print materials', 'Reports', 'None yet', 'As found', 'Inventory', 'Level 1 (collection)', 'In progress', 'Volunteer C', 1],
      ['mdm', 'Sample sub-collection: MiniDV tapes', 'Moving image', 'MiniDV', 'Inventory list', 'By tape number', 'Digitization', 'Level 3 (folders)', 'In progress', 'Volunteer A', 2],
      ['mdm', 'Sample sub-collection: Betamax tapes', 'Moving image', 'Betamax', 'None yet', 'As found', 'Inventory', 'Not set: surveyed only', 'Not started', '', 3],
      ['mdm', 'Sample sub-collection: digital files', 'Digital collections', 'Born-digital', 'Inventory list', 'By folder', 'Inventory', 'Level 2 (by box)', 'Completed', 'Volunteer B', 1],
      ['piston', 'Sample sub-collection: photographs', 'Photographs', 'Prints', 'None yet', 'As found', 'Inventory', 'Not set: surveyed only', 'For reprocessing', '', 2],
      ['piston', 'Sample sub-collection: audio cassettes', 'Sound recordings', 'Cassettes', 'Inventory list', 'By cassette', 'Inventory', 'Level 2 (by box)', 'Partial', 'Volunteer B', 1]
    ];
    const PF = st.pfilter || '';
    const popen = st.popen || { kmu: true };
    const codeOf = { bb: 'BB', kmu: 'KMU', eiler: 'EILER', mdm: 'MDM', piston: 'PISTON' };
    const statuses = ['Not started', 'In progress', 'Partial', 'Completed', 'For reprocessing'];
    const STG = [
      ['Intake', 'Intake and accession', ['Log an intake|flow']],
      ['Inventory', 'Inventory', ['Inventory path|invh', 'Box inventory form|boxform', 'Box and folder list (sample)|folders', 'AV inventory form (sample)|avform', 'Object inventory form (sample)|objform', 'Inventory table (sample)|dash']],
      ['Arrangement', 'Arrangement', ['Arrangement project|arr', 'Box moves after approval|plan', 'Finding aid|tree']],
      ['Preservation', 'Preservation', ['How-To: Rehousing|g4']],
      ['Digitization', 'Digitization', ['Upload scans (Photo indexing)|index', 'How-To: Scanning|g6', 'How-To: Audio cassettes|g7']],
      ['Description', 'Description', ['Photo indexing|index', 'Describe a level|form', 'Finding aid|tree']],
      ['Access', 'Access', ['Browse|browse']],
      ['Reference', 'Reference', []]
    ];
    const pstage = st.pstage || 0;
    const stJobs = (n) => JOBS.filter((j) => j.status !== 'Done' && j.stage.indexOf(n + '.') === 0);
    const stageObj = (n) => { const x = STG[n - 1]; const m = MODS[n - 1];
      const tools = x[2].map((s) => { const a = s.split('|'); return { label: a[0], go: /^g\d/.test(a[1]) ? openGuide(a[1]) : a[1] === 'plan' ? nav('plan', { fBox: 'BB-BOX-002' }) : nav(a[1]) }; });
      const jl = stJobs(n);
      const note = n === 4 ? 'Preservation comes first: check condition, quarantine mold, rehouse and test film, so the material is safe to handle and scan. AV and audio at risk go to Digitization as soon as they are stable.' : n === 5 ? 'Firm rule for negatives and contact sheets: one reference scan of the contact sheet unlocks description in stage 6. Full-resolution scans of individual negatives follow later, at-risk film first (vinegar, mold, brittle base). Audio and AV are also usually scanned first, by risk (IASA TC-04). For prints, scanning first is recommended, and uploading the scan creates the print record.' : n === 6 ? 'Description comes after the scan for photographs and AV. When an archivist approves a description, the record appears in Browse (stage 7) by itself.' : n === 7 ? 'Not a review step. Records reach Browse when their description is approved. This stage only manages who may sign in (the approved email list) and the access level chosen on each record.' : '';
      return { n: n, name: x[0], note: note, hasNote: !!note, purpose: m.purpose, tools: tools, noTools: tools.length === 0, tab: m.tab, stds: m.stds.join('; '), nJobs: jl.length, noJobs: jl.length === 0,
        jobList: jl.slice(0, 4).map((j) => ({ id: j.id, title: j.title, status: j.status, who: j.who || 'not claimed' })),
        newJob: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: Object.assign({}, this.state.nj, { stage: n + '. ' + x[0] }) }),
        openMod: nav('mod', { mod: n - 1 }) }; };
    // Made-up boxes for the arrangement sample page only.
    const SAMPLE_ACC = [
      { no: '2026.001', k: 'kmu', coll: 'KMU Collection', donor: '[DONOR NAME]', date: '2026-12-01', method: 'Donation', deed: 'Signed', extent: '5 boxes', nBoxes: 5, formats: 'Documents, prints, negatives, tapes, a flag', restr: 'None stated', appraisal: 'Accepted in full. Nothing excluded.', by: '[STAFF NAME]', cond: 'None seen', status: 'Bulk inventoried', baseDone: [2],
        boxes: [['KMU-BOX-001', 'Documents', 'Count only'], ['KMU-BOX-002', 'Photographic prints', 'By folder'], ['KMU-BOX-003', 'Mixed: tapes and a flag', 'By item'], ['KMU-BOX-004', 'Negatives', 'By folder'], ['KMU-BOX-005', 'Books and pamphlets', 'By item']],
        log: [['2026-12-01', 'Received', 'Five boxes delivered', '[STAFF NAME]'], ['2026-12-01', 'Cleared', 'No mold, pests or water damage seen', '[STAFF NAME]'], ['2026-12-03', 'Bulk inventory done', '5 boxes counted', '[VOLUNTEER]']] },
      { no: '2026.002', k: 'bb', coll: 'Boy Bagwis Collection', donor: '[DONOR NAME]', date: '2026-12-05', method: 'Donation', deed: 'Not yet signed', extent: '3 boxes', nBoxes: 3, formats: 'Prints and negatives', restr: 'To be asked', appraisal: 'Under review. Box 2 isolated first.', by: '[STAFF NAME]', cond: 'Mold seen in one box', status: 'Quarantined',
        boxes: [['BB-BOX-001', 'Photographic prints', 'By folder'], ['BB-BOX-002', 'Photographic prints', 'By folder'], ['BB-BOX-003', 'Negatives', 'By folder']],
        log: [['2026-12-05', 'Received', 'Three boxes delivered', '[STAFF NAME]'], ['2026-12-05', 'Quarantined', 'White mold on prints in box 2. All three boxes isolated', '[STAFF NAME]']] },
      { no: '2026.003', k: 'eiler', coll: 'EILER Collection', donor: '[DONOR NAME]', date: '2026-12-12', method: 'Transfer', deed: 'Not needed (internal transfer)', extent: '2 boxes', nBoxes: 2, formats: 'Betamax and VHS tapes', restr: 'None stated', appraisal: 'Accepted. Duplicates to be checked at item level.', by: '[STAFF NAME]', cond: 'Not checked yet', status: 'Received',
        boxes: [['EILER-BOX-003', 'Betamax tapes', 'By item'], ['EILER-BOX-004', 'VHS tapes', 'By item']],
        log: [['2026-12-12', 'Received', 'Two boxes delivered', '[STAFF NAME]']] },
      { no: '2026.004', k: 'mdm', coll: 'MayDay Multimedia Collection', donor: '[DONOR NAME]', date: '2026-12-15', method: 'Donation', deed: 'Signed', extent: '4 boxes', nBoxes: 4, formats: 'MiniDV tapes, born-digital files', restr: 'None stated', appraisal: 'Accepted in full.', by: '[STAFF NAME]', cond: 'None seen', status: 'Cleared',
        boxes: [['MDM-BOX-001', 'MiniDV tapes', 'By item'], ['MDM-BOX-002', 'MiniDV tapes', 'By item'], ['MDM-BOX-003', 'Digital files on drives', 'By item'], ['MDM-BOX-004', 'Digital files on drives', 'By item']],
        log: [['2026-12-15', 'Received', 'Four boxes delivered', '[STAFF NAME]'], ['2026-12-15', 'Cleared', 'No problems seen', '[STAFF NAME]']] },
      { no: '2026.005', k: 'piston', coll: 'PISTON Collection', donor: '[DONOR NAME]', date: '2026-12-17', method: 'Donation', deed: 'Signed', extent: '1 box', nBoxes: 1, formats: 'Audio cassettes', restr: 'None stated', appraisal: 'Accepted.', by: '[STAFF NAME]', cond: 'None seen', status: 'Cleared',
        boxes: [['PISTON-BOX-001', 'Audio cassettes', 'By item']],
        log: [['2026-12-17', 'Received', 'One box delivered', '[STAFF NAME]'], ['2026-12-17', 'Cleared', 'No problems seen', '[STAFF NAME]']] }
    ];
    const PV = {
      stages: STG.map((x, i) => { const n = i + 1; const c = stJobs(n).length; return { n: n, name: x[0], jobs: c ? c + ' open job' + (c > 1 ? 's' : '') : 'no open jobs', jobFg: c ? '#1F5F5B' : '#5A6066',
        bg: pstage === n ? '#E4EEEC' : '#FFFFFF', border: pstage === n ? '#1F5F5B' : '#D9D4C7', pick: () => this.setState({ pstage: pstage === n ? 0 : n }) }; }),
      invDisp: pstage === 2 ? 'flex' : 'none', accDisp: pstage === 1 ? 'flex' : 'none', collsDisp: pstage >= 1 && pstage <= 5 ? 'none' : 'flex', stDisp: pstage >= 3 && pstage <= 5 ? 'flex' : 'none',
      stw: live.later, ac: live.accessions, mf: live.manifests, inv: live.inv,
      hasStage: pstage > 0, stage: pstage > 0 ? stageObj(pstage) : {},
      filterLabel: PF || 'All sub-collections',
      tiles: [{ n: SUBS.length, label: 'All sub-collections', key: '' }].concat(statuses.map((s) => ({ n: SUBS.filter((x) => x[8] === s).length, label: s, key: s }))).map((k) => Object.assign(k, {
        pick: () => this.setState({ pfilter: k.key }), bg: PF === k.key ? '#E4EEEC' : '#FFFFFF', border: PF === k.key ? '#1F5F5B' : '#D9D4C7' })),
      colls: ['bb', 'kmu', 'eiler', 'mdm', 'piston'].map((k) => {
        const all = SUBS.filter((x) => x[0] === k);
        let bi = 0; const boxes = [];
        all.forEach((x, si) => { for (let i = 0; i < x[10]; i++) { bi++; const bid = codeOf[k] + '-BOX-' + String(bi).padStart(3, '0'); boxes.push({ id: bid, sub: 'Sub-coll. ' + (si + 1), status: x[8], color: SCOL[x[8]][2], open: nav('folders', { fBox: bid, fAdd: false }) }); } });
        const subs = all.filter((x) => !PF || x[8] === PF).map((x) => ({ name: x[1], cat: x[2], type: x[3], fa: x[4], arr: x[5], proc: x[6], lvl: x[7], status: x[8], who: x[9] || '—', boxesLabel: x[10] + ' boxes', sbg: SCOL[x[8]][0], sfg: SCOL[x[8]][1] }));
        const done = all.filter((x) => x[8] === 'Completed').length;
        const isOpen = !!popen[k];
        return { name: CN0[k], subCount: all.length, boxCount: bi, doneCount: done, pct: Math.round(100 * done / Math.max(1, all.length)) + '%',
          open: isOpen, expanded: isOpen ? 'true' : 'false', arrow: isOpen ? '▼' : '▶', subs: subs, noSubs: subs.length === 0, boxes: PF ? boxes.filter((b) => b.status === PF) : boxes,
          toggle: () => this.setState({ popen: Object.assign({}, this.state.popen || { kmu: true }, { [k]: !isOpen }) }),
          attach: attachFn(CN0[k], CN0[k]), openTree: nav('cb', { page: k }) };
      })
    };
    const C = { bb: ['Boy Bagwis Collection', 'BB'], kmu: ['KMU Collection', 'KMU'], eiler: ['EILER Collection', 'EILER'], mdm: ['MayDay Multimedia Collection', 'MDM'], piston: ['PISTON Collection', 'PISTON'] };
    const cc = C[st.coll];
    const oc = (k) => nav('cb', { page: k });
    return {
      dsc: live.dsc, cbFrame: live.cbFrame, ac: live.ac, mf: live.mf, intake: live.intake, bx: live.bx, banner: live.banner, problem: live.problem, who: live.who,
      rp: (() => {
        const RP = st.rp || {};
        const mk = (key) => ({ list: (RP[key] || []).map((n, i) => ({ name: n, remove: () => this.setState({ rp: Object.assign({}, st.rp || {}, { [key]: (RP[key] || []).filter((x, j) => j !== i) }) }) })),
          add: () => this.setState({ rp: Object.assign({}, st.rp || {}, { [key]: (RP[key] || []).concat(['ref-photo-' + key + '-' + String((RP[key] || []).length + 1).padStart(2, '0') + '.jpg (sample)']) }) }) });
        return { folder: mk('folder'), av: mk('av') };
      })(),
      arr: (() => {
        const ck = st.arrColl || 'kmu'; const CKS = ['bb', 'kmu', 'eiler', 'mdm', 'piston']; const step = st.arrStep || 1;
        const D = Object.assign({ prep: {}, svNote: {}, svFlag: {}, svWho: '', svGaps: '', ap: {}, level: 2, cond: 'avg', orderNote: '', nodes: null, asg: {}, state: 'draft', supOk: false, curOk: false, desc: {}, fin: {}, rate: {} }, (st.arrData || {})[ck] || {});
        const set = (p, m) => this.setState(Object.assign({ arrData: Object.assign({}, st.arrData || {}, { [ck]: Object.assign({}, D, p) }) }, m !== undefined ? { arrMsg: m } : {}));
        const bxs = []; SAMPLE_ACC.filter((a) => a.k === ck).forEach((a) => a.boxes.forEach((b) => bxs.push({ id: b[0], fmt: b[1], acc: a.no })));
        const WHAT = ['Sample: letters and minutes', 'Sample: leaflets and flyers', 'Sample: event photographs', 'Sample: meeting notices', 'Sample: banners, folded', 'Sample: newsletters'];
        const flds = []; bxs.forEach((b, i) => { for (let f = 1; f <= 2; f++) flds.push({ id: b.id + '-F0' + f, what: WHAT[(i * 2 + f) % WHAT.length] }); });
        const pill = (on) => ({ bg: on ? '#1F5F5B' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1F5F5B' });
        const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
        const nodes = D.nodes || [{ id: 'n1', lv: 'Series', parent: '', title: 'Sample: administrative records' }, { id: 'n2', lv: 'Series', parent: '', title: 'Sample: events and campaigns' }, { id: 'n3', lv: 'Sub-series', parent: 'n2', title: 'Sample: strikes and pickets' }];
        const tree = []; const ref = {}; let si = 0;
        nodes.filter((n) => n.lv === 'Series').forEach((s0) => { ref[s0.id] = ROM[si++] || String(si); tree.push({ n: s0, indent: '0px', ref: 'Series ' + ref[s0.id] + '.' });
          let k = 0; nodes.filter((n) => n.lv === 'Sub-series' && n.parent === s0.id).forEach((ss) => { ref[ss.id] = ref[s0.id] + '.' + String.fromCharCode(65 + k++); tree.push({ n: ss, indent: '24px', ref: 'Series ' + ref[ss.id] + '.' }); }); });
        const lbl = (id) => 'Series ' + ref[id] + '. ' + (nodes.find((n) => n.id === id) || { title: '' }).title;
        const approved = !!D.supOk; const lvl = D.level;
        const STEPNAMES = ['Prepare', 'Survey', 'Appraise', 'Plan', 'Arrange', 'Describe', 'Finish'];
        const prepL = [['Set up the workspace', 'Clean table, no mixing with other collections. Gloves, pencils, out cards, spacers, folders and empty cartons ready.'], ['Orient', 'Accession and call numbers match the records, and every box is located.'], ['Read the documentation', 'Accession record, deed of gift, restrictions, copyright, donor correspondence, notes from acquisition.'], ['Understand prior work', 'Legacy inventories, earlier finding aids, catalog records, and anything already separated out.'], ['Talk to whoever acquired it', 'An admin or the person who brought it in: custodial history, appraisal decisions, restrictions, languages, anything unusual.'], ['Note your positionality', 'Your standpoint shapes what you notice. Write down how you will represent the creator and the people in the records.'], ['Do brief research', 'Main activities of the creator, the period, people and places. A few hours at most.']];
        const prepOn = prepL.filter((x, i) => D.prep[i]).length;
        const flagL = [['mold', 'Mold or pests'], ['rest', 'Restricted'], ['lang', 'Other language'], ['gap', 'Gap or silence'], ['av', 'AV or digital']];
        const DEC = ['Keep as it is', 'Low value: sample or reappraise', 'Candidate for deaccession', 'Move to the library'];
        const DECFG = ['#123E3B', '#8A5A12', '#8A2A1A', '#33383D'];
        const hrsT = { 1: { poor: [1, 3], avg: [1, 2], exc: [1, 1] }, 2: { poor: [4, 8], avg: [3, 6], exc: [2, 4] }, 3: { poor: [9, 14], avg: [7, 11], exc: [5, 8] } };
        const lf = bxs.length; const hr = hrsT[lvl][D.cond];
        const flagCount = (k) => bxs.filter((b) => (D.svFlag[b.id] || {})[k]).length;
        const deacc = bxs.filter((b) => (D.ap[b.id] || 0) === 2).length;
        const lv = st.arrLv || 'Series';
        const parentList = tree.filter((t) => t.n.lv === 'Series');
        const parent = lv === 'Series' ? '' : (parentList.find((t) => t.n.id === st.arrParent) || parentList[0] || { n: { id: '' } }).n.id;
        const LVL = [{ n: 1, title: 'Level 1 · collection level', desc: 'Collection record. Container list is optional.', arr: 'None. Folder loose items in broad groups only.', av: 'Housed, counted and described at collection level.' }, { n: 2, title: 'Level 2 · by box', desc: 'Collection record with a box list, or a box list under each series.', arr: 'Rough sort of folders to unite series, if needed.', av: 'Arranged roughly, counted, housed, each piece listed.' }, { n: 3, title: 'Level 3 · folders', desc: 'Multilevel record with a folder list, or ranges of alike boxes.', arr: 'Folders may be moved within series, not required.', av: 'Arranged in series, counted and housed; described after digitization.' }];
        const canAsg = approved && lvl >= 2; const units = lvl === 3 ? flds : bxs.map((b) => ({ id: b.id, what: b.fmt }));
        const asgOpts = [{ v: '', label: 'Not assigned' }].concat(tree.map((t) => ({ v: t.n.id, label: lbl(t.n.id) })));
        const unassigned = units.filter((u) => !D.asg[u.id]).length;
        const prev = tree.map((t) => { const us = units.filter((u) => D.asg[u.id] === t.n.id).map((u) => u.id); return { ref: t.ref, title: t.n.title, boxes: us.length ? us.join(', ') : 'Nothing assigned yet' }; });
        const descL = [['Abstract', 'Three to five sentences: title, date range, bulk dates, a little history and the scope.'], ['Scope and content note', 'What is there and the context it was made in. Say what is missing and why it matters. Start general, then get specific.'], ['Biographical or historical note', 'Brief, verifiable, and respectful. Do not assume how someone identifies.'], ['File titles and dates', 'Short, useful titles. Estimate a date range if five to ten minutes is not enough, and say it is an estimate.'], ['Processing information', 'How you arranged it, the appraisal decisions, deaccessions, treatments, and what earlier work is unknown.'], ['Conditions governing access', 'Restrictions, the end date and why. Do not write the restriction into a file title.'], ['Names and subjects', 'Only terms explained in the scope note, with where the related material is.']];
        const finL = [['Rehouse only as needed', 'Replace broken boxes and folders. Score folders. Fill boxes so nothing slumps.'], ['Folder labels', 'Title and date at the upper left; box.folder at the upper right.'], ['Separate restricted material', 'A box of its own with a pink RESTRICTED label, and each folder marked until the date.'], ['Separate audiovisual and digital media', 'Move to their own boxes and fill in a separation sheet for each removal.'], ['Missing material', 'Add a note at the lowest level of description. Do not delete the listing.'], ['Box labels and barcodes', 'Remove old labels. Two barcodes on each box and one on the offsite list.'], ['Update locations', 'Box and shelf locations recorded in the system.'], ['Approval and publication', 'An admin approves the finding aid, then it is published to Browse.']];
        const RATE = [['Physical condition', 'State of the materials and how fast they may decline in this storage.'], ['Quality of housing', 'Boxes and folders: archival, suited to the contents, clearly labeled.'], ['Physical access', 'How well the arrangement lets people reach the material.'], ['Intellectual access', 'How good and how findable the description is.'], ['Research value', 'Combined interest and quality, rated for the whole collection.']];
        const chkRow = (src, key, L) => L.map((x, i) => ({ label: x[0], detail: x[1], bg: src[i] ? '#1F5F5B' : '#FFFFFF', mark: src[i] ? '✓' : '', tog: () => set({ [key]: Object.assign({}, src, { [i]: !src[i] }) }) }));
        const stDone = [prepOn === prepL.length, bxs.length > 0 && bxs.every((b) => D.svNote[b.id]), bxs.length > 0 && bxs.every((b) => D.ap[b.id] !== undefined), approved, approved && (lvl === 1 || unassigned === 0), descL.every((x, i) => D.desc[i]), finL.every((x, i) => D.fin[i])];
        const statusText = approved ? 'Approved by an admin. Arrangement may begin.' : D.state === 'draft' ? 'Draft. Not yet submitted.' : 'Submitted. Waiting for an admin to approve.';
        return { collName: CN0[ck], back: nav('proc', { pstage: 3 }), hasMsg: !!st.arrMsg, msg: st.arrMsg || '',
          colls: CKS.map((k) => ({ label: codeOf[k], bg: pill(k === ck).bg, fg: pill(k === ck).fg, pick: () => this.setState({ arrColl: k, arrMsg: '' }) })),
          steps: STEPNAMES.map((nm, i) => ({ label: (stDone[i] ? '✓ ' : '') + (i + 1) + '. ' + nm, bg: pill(step === i + 1).bg, fg: pill(step === i + 1).fg, pick: () => this.setState({ arrStep: i + 1, arrMsg: '' }) })),
          step1: step === 1, step2: step === 2, step3: step === 3, step4: step === 4, step5: step === 5, step6: step === 6, step7: step === 7,
          prep: chkRow(D.prep, 'prep', prepL), prepStat: prepOn + ' of ' + prepL.length + ' done.',
          svRows: bxs.map((b) => ({ id: b.id, fmt: b.fmt, note: D.svNote[b.id] || '', setNote: (e) => set({ svNote: Object.assign({}, D.svNote, { [b.id]: e.target.value }) }),
            flags: flagL.map((f) => { const on = (D.svFlag[b.id] || {})[f[0]]; return { label: f[1], bg: on ? '#8A5A12' : '#FFFFFF', fg: on ? '#FFFFFF' : '#8A5A12', tog: () => set({ svFlag: Object.assign({}, D.svFlag, { [b.id]: Object.assign({}, D.svFlag[b.id] || {}, { [f[0]]: !on }) }) }) }; }) })),
          svWho: D.svWho, setWho: (e) => set({ svWho: e.target.value }), svGaps: D.svGaps, setGaps: (e) => set({ svGaps: e.target.value }),
          svStat: bxs.filter((b) => D.svNote[b.id]).length + ' of ' + bxs.length + ' boxes surveyed. Mold or pests: ' + flagCount('mold') + '. Restricted: ' + flagCount('rest') + '. Other languages: ' + flagCount('lang') + '.',
          apRows: bxs.map((b) => { const d = D.ap[b.id] || 0; return { id: b.id, dec: DEC[d], fg: DECFG[d], cycle: () => set({ ap: Object.assign({}, D.ap, { [b.id]: (d + 1) % DEC.length }) }) }; }), hasDeacc: deacc > 0,
          levels: LVL.map((l) => ({ title: l.title, desc: l.desc, arr: l.arr, av: l.av, bd: l.n === lvl ? '#1F5F5B' : '#D9D4C7', bg: l.n === lvl ? '#E4EEEC' : '#FFFFFF', pick: () => set({ level: l.n }) })),
          conds: [['poor', 'Poor or unorganized'], ['avg', 'Average'], ['exc', 'Excellent or well organized']].map((c) => ({ label: c[1], bg: pill(D.cond === c[0]).bg, fg: pill(D.cond === c[0]).fg, pick: () => set({ cond: c[0] }) })),
          estLine: 'About ' + (lf * hr[0]) + ' to ' + (lf * hr[1]) + ' hours for ' + lf + ' linear feet (sample: 1 linear foot per box)',
          estNote: 'Rate used: ' + hr[0] + ' to ' + hr[1] + ' hours per linear foot at Level ' + lvl + '. Anything beyond moderate effort, or under 5 linear feet a week, must be agreed with an admin.',
          orderNote: D.orderNote, setOrder: (e) => set({ orderNote: e.target.value }), lv1: lvl === 1,
          tree: tree.map((t) => ({ ref: t.ref, title: t.n.title, indent: t.indent, rmLabel: 'Remove', rmOp: 1, remove: () => { const rm = {}; rm[t.n.id] = 1; nodes.forEach((n) => { if (n.parent === t.n.id) rm[n.id] = 1; }); const na = Object.assign({}, D.asg); Object.keys(na).forEach((k) => { if (rm[na[k]]) delete na[k]; }); set({ nodes: nodes.filter((n) => !rm[n.id]), asg: na, state: 'draft', supOk: false, curOk: false }, 'Removed. The plan went back to draft.'); } })),
          lv: lv, setLv: (e) => this.setState({ arrLv: e.target.value }), parent: parent, setParent: (e) => this.setState({ arrParent: e.target.value }),
          parentOpts: lv === 'Series' ? [{ v: '', label: 'The collection (top level)' }] : parentList.map((t) => ({ v: t.n.id, label: t.ref + ' ' + t.n.title })),
          title: st.arrTitle || '', setTitle: (e) => this.setState({ arrTitle: e.target.value }),
          addNode: () => { const tt = (st.arrTitle || '').trim(); if (!tt) return this.setState({ arrMsg: 'Give the new level a title.' }); if (lv !== 'Series' && !parent) return this.setState({ arrMsg: 'Add a series first.' });
            set({ nodes: nodes.concat([{ id: 'n' + (Date.now() % 1e9) + nodes.length, lv: lv, parent: parent, title: tt }]), state: 'draft', supOk: false, curOk: false }, lv + ' "' + tt + '" added. The plan is a draft again.'); this.setState({ arrTitle: '' }); },
          summary: [{ label: 'Level', n: lvl }, { label: 'Series and sub-series', n: tree.length }, { label: 'Restricted boxes', n: flagCount('rest') }, { label: 'Deaccession candidates', n: deacc }, { label: 'Mold or pest boxes', n: flagCount('mold') }, { label: 'Estimate, hours', n: (lf * hr[0]) + '–' + (lf * hr[1]) }],
          statusText: statusText, canSubmit: D.state === 'draft', canApprove: D.state === 'submitted' && st.role !== 'vol', canReopen: D.state === 'submitted' && st.role !== 'vol' && !approved,
          submit: () => set({ state: 'submitted' }, 'Plan submitted. An admin must approve it.'),
          supOk: () => set({ supOk: !D.supOk }, D.supOk ? 'Approval removed.' : 'Plan approved by an admin. Step 5 is open.'), curOk: () => set({ curOk: !D.curOk }, D.curOk ? 'Curator approval removed.' : 'Curator approved.'),
          supLabel: D.supOk ? '✓ Approved (click to undo)' : 'Approve the plan (admin)', curLabel: D.curOk ? '✓ Curator approved' : 'Curator approves',
          reopen: () => set({ state: 'draft', supOk: false, curOk: false }, 'Plan reopened as a draft.'),
          savePlan: () => this.setState({ arrMsg: 'Plan saved as a row in the ProcessingPlans tab (mock).' }),
          locked: !approved, open5: approved,
          levelRule: lvl === 1 ? 'Level 1 has no physical arrangement. The collection stays in its received order, and loose items are foldered in broad groups. Nothing to assign.' : lvl === 2 ? 'Level 2: a rough sort. Assign whole boxes (or runs of boxes) to a series. Only unite series where it is needed.' : 'Level 3: assign folders to series or sub-series. Folders may move within a series, but you do not have to. Never arrange material inside a folder.',
          hasUnits: canAsg, unitHead: lvl === 3 ? 'Folder' : 'Box', units: canAsg ? units.map((u) => ({ id: u.id, what: u.what, asg: D.asg[u.id] || '', opts: asgOpts, set: (e) => set({ asg: Object.assign({}, D.asg, { [u.id]: e.target.value }) }) })) : [],
          preview: prev, makeJob: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: Object.assign({}, this.state.nj, { stage: '3. Arrangement', coll: CN0[ck], scope: units.length + (lvl === 3 ? ' folders' : ' boxes'), title: 'Carry out the approved arrangement plan for ' + CN0[ck] }) }),
          openDesc: nav('proc', { pstage: 6 }),
          desc: chkRow(D.desc, 'desc', descL), fin: chkRow(D.fin, 'fin', finL),
          rates: RATE.map((r, i) => ({ label: r[0], detail: r[1], val: D.rate[i] ? D.rate[i] + ' of 5' : 'Not rated', bump: () => set({ rate: Object.assign({}, D.rate, { [i]: ((D.rate[i] || 0) % 5) + 1 }) }) })),
          saveAssess: () => this.setState({ arrMsg: 'Assessment saved as one row for the collection in the Assessments tab (mock).' }) };
      })(),
      hm: (() => {
        const CNm = { bb: 'Boy Bagwis Collection', kmu: 'KMU Collection', eiler: 'EILER Collection', mdm: 'MayDay Multimedia Collection', piston: 'PISTON Collection' };
        const line = {};
        Object.keys(CNm).forEach((k) => { const sb = SUBS.filter((x) => x[0] === k); const bx = sb.reduce((a, x) => a + x[10], 0); const dn = sb.filter((x) => x[8] === 'Completed').length;
          line[k] = 'Now: ' + (dn === sb.length ? 'Description' : 'Inventory') + ' · ' + bx + ' boxes · ' + dn + ' of ' + sb.length + ' sub-collections completed'; });
        const sub = Object.keys(st.ixSub || {}).filter((k) => (st.ixSub || {})[k] && !(st.ixOk || {})[k]).length;
        const okN = Object.keys(st.ixOk || {}).filter((k) => (st.ixOk || {})[k]).length;
        return { line: line,
          jobs: { n: JOBS.filter((j) => j.status !== 'Done').length, go: nav('tasks') },
          todo: { n: live.left, go: nav('proc', { pstage: 2 }) },
          review: { n: sub, go: nav('index', { role: 'admin' }) },
          browse: { n: 6 + okN, go: nav('cb', { page: 'browse' }) },
          go: { browse: nav('cb', { page: 'browse' }), proc: nav('proc'), tasks: nav('tasks'), howto: nav('howto') } };
      })(),
      isAdmin: isAdmin, isVol: !isAdmin, collName: cc[0], collCode: cc[1], pv: PV, att: ATTX, attach: ATTACH, gx: GX,
      groups: NAVG.map((g) => ({ label: g.label, open: nav(g.items[0][1]), cur: g.id === curG.id ? 'true' : 'false', weight: g.id === curG.id ? '600' : '400', bg: g.id === curG.id ? '#2C3238' : 'transparent' })),
      subs: curG.items.map((it) => ({ label: it[0], open: nav(it[1], it[2] || {}), line: (it[1] === sc && (it[2]?.page || '') === (sc === 'cb' ? (['browse', 'photos'].includes(st.page) ? st.page : 'home') : '')) || (it[3] || []).indexOf(sc) >= 0 ? '#7FC4BC' : 'transparent', fg: (it[1] === sc && (it[2]?.page || '') === (sc === 'cb' ? (['browse', 'photos'].includes(st.page) ? st.page : 'home') : '')) || (it[3] || []).indexOf(sc) >= 0 ? '#FFFFFF' : '#C9C5BA' })),

      sites: SITES.map((s) => ({ name: s.name, addr: s.addr, map: mapUrl(s) })),
      tm: TM, isAdmin: isAdmin, isVol: !isAdmin,
      setRole: { admin: () => this.setState({ role: 'admin' }), vol: () => this.setState({ role: 'vol' }) },
      roleAdminBg: isAdmin ? '#1F5F5B' : 'transparent', roleAdminFg: isAdmin ? '#FFFFFF' : '#1D2125',
      roleVolBg: !isAdmin ? '#1F5F5B' : 'transparent', roleVolFg: !isAdmin ? '#FFFFFF' : '#1D2125',
      board: boardCols, openJobs: openJobs, openCount: openJobs.length, noOpen: openJobs.length === 0,
      myJobs: JOBS.filter((j) => j.who === 'Volunteer A').map(deco),
      vcount: { a: vc('Volunteer A'), b: vc('Volunteer B'), c: vc('Volunteer C') },
      guides: GUIDES.map((g) => ({ title: g.title, stage: g.stage, open: openGuide(g.id), bg: g.id === GD.id ? '#E4EEEC' : '#FFFFFF', border: g.id === GD.id ? '#1F5F5B' : '#D9D4C7' })),
      gd: Object.assign({}, GD, { srcs: GD.srcs.map((s) => ({ label: s.label, url: s.url, hasUrl: !!s.url, noUrl: !s.url })) }),
      nj: Object.assign({}, NJ, {
        setTitle: setNj('title'), setColl: setNj('coll'), setStage: setNj('stage'), setScope: setNj('scope'), setDue: setNj('due'), setWho: setNj('who'),
        setLoc: setNj('loc'), setSite: setNj('site'), setFocal: setNj('focal'), setContact: setNj('contact'), setInstr: setNj('instr'),
        dayOpts: DAYS.map((d) => ({ name: d, on: NJ.days.indexOf(d) >= 0, toggle: togNj('days', d) })),
        slotOpts: SLOTS.map((d) => ({ name: d, on: NJ.slots.indexOf(d) >= 0, toggle: togNj('slots', d) })),
        guideOpts: GUIDES.map((g) => ({ name: g.title, on: NJ.guides.indexOf(g.id) >= 0, toggle: togNj('guides', g.id) })),
        add: () => { const s = this.state; const n = s.jobs.length + 1; const open = s.nj.who.indexOf('Anyone') === 0;
          this.setState({ jobs: s.jobs.concat([{ id: 'JO-' + String(n).padStart(3, '0'), title: s.nj.title || 'New job order', coll: s.nj.coll, stage: s.nj.stage, scope: s.nj.scope || '[SCOPE]', due: s.nj.due || '[DATE]', site: s.nj.site, loc: s.nj.loc || '[ROOM OR TABLE]', focal: s.nj.focal || '[FOCAL PERSON]', contact: s.nj.contact || '[CONTACT]', instr: s.nj.instr || '[INSTRUCTIONS]', guides: s.nj.guides.slice(), items: s.nj.scope ? [s.nj.scope] : [], days: s.nj.days.slice(), slots: s.nj.slots.slice(), commit: '', open: open, who: open ? '' : s.nj.who, status: open ? 'Open' : 'In progress' }]),
            nj: Object.assign({}, s.nj, { title: '', scope: '', due: '', instr: '' }) }); }
      }),

      modList: MODS.map((x, i) => ({ n: i + 1, title: x.title, std: x.stds[0], open: nav('mod', { mod: i }) })),
      m: Object.assign({}, MM, { n: mi + 1, isDesc: mi === 3, isInv: mi === 1, hasPrev: mi > 0, hasNext: mi < 6, prev: nav('mod', { mod: Math.max(0, mi - 1) }), next: nav('mod', { mod: Math.min(6, mi + 1) }) }),
      coll: { bb: oc('bb'), kmu: oc('kmu'), eiler: oc('eiler'), mdm: oc('mdm'), piston: oc('piston') },
      show: {
        login: d(sc === 'login'), app: d(sc !== 'login'), dash: d(sc === 'dash'), photos: d(sc === 'photos'), invh: d(sc === 'invh'), acc: d(sc === 'acc'), arr: d(sc === 'arr'), manifest: d(sc === 'manifest'), boxform: d(sc === 'boxform'), objform: d(sc === 'objform'), browse: d(sc === 'browse'),
        printsTab: st.tab === 'prints' ? 'block' : 'none', stripsTab: st.tab === 'strips' ? 'block' : 'none',
        print: d(sc === 'print'), home: d(sc === 'home'), tasks: d(sc === 'tasks'), proc: d(sc === 'proc'), sites: d(sc === 'sites'), howto: d(sc === 'howto'), vols: d(sc === 'vols'), flow: d(sc === 'flow'), mod: d(sc === 'mod'), journey: d(sc === 'journey'), tree: d(sc === 'tree'), strip: d(sc === 'strip'), form: d(sc === 'form' || sc === 'desc'), cb: d(sc === 'cb'), avform: d(sc === 'avform'), folders: d(sc === 'folders'), index: d(sc === 'index'), plan: d(sc === 'plan')
      },
      fv: (() => {
        const ALLB = [];
        ['bb', 'kmu', 'eiler', 'mdm', 'piston'].forEach((k) => { let bi = 0; SUBS.filter((x) => x[0] === k).forEach((x) => { for (let i = 0; i < x[10]; i++) { bi++; ALLB.push({ id: codeOf[k] + '-BOX-' + String(bi).padStart(3, '0'), k: k, x: x, n: i }); } }); });
        const SR = [
          ['BB-BOX-002', '2', 'Sample theme A', 'Protest', 'Sample: rally at a public plaza', '', 18, '198X', 'AUG', '20', 'Sample label', 'AB 2026-08-12', 'CD 2026-08-14'],
          ['BB-BOX-002', '2', 'Sample theme A', 'Event documentation', 'Sample: two-day conference', '', 27, '198X', 'DEC', '11-12', '', 'AB 2026-08-12', 'CD 2026-08-14'],
          ['BB-BOX-002', '6', 'Sample theme A', '', 'Sample: solidarity visit', '', 8, 'ud', 'ud', 'ud', 'Sample photographer names', 'AB 2026-08-12', 'CD 2026-08-14'],
          ['BB-BOX-002', '6', 'Sample theme B', '', 'Sample: Labor Day march', '', 3, '198X', 'APR', '30', '', 'AB 2026-08-12', 'CD 2026-08-14'],
          ['BB-BOX-002', '6', 'Sample theme A', 'Protest', 'Sample: rally against foreign troops', '[LEADER]; [UNION]', 20, 'ud', 'ud', 'ud', 'Sample photographer names', 'AB 2026-08-12', 'CD 2026-08-14']
        ];
        const box = st.fBox || 'BB-BOX-002';
        const B = ALLB.find((b) => b.id === box) || ALLB[0]; const x = B.x;
        const cn = CN0[B.k];
        const kind = x[3] === 'Negatives' ? 'sheets' : x[2] === 'Photographs' ? 'folders' : (x[2] === 'Moving image' || x[2] === 'Sound recordings') ? 'av' : 'items';
        const seed = B.n + 1;
        const att = (id) => attachFn(id, cn);
        let rows = []; let cols = [];
        if (kind === 'folders') {
          let mine = SR.filter((r) => r[0] === box);
          if (!mine.length) mine = [0, 1, 2, 3].slice(0, 2 + (seed % 3)).map((i) => [box, String(seed), 'Sample theme ' + 'ABC'[i % 3], ['Protest', 'Event documentation', ''][i % 3], 'Sample event ' + (i + 1), '', 6 + i * 5, i === 2 ? 'ud' : '198X', i === 2 ? 'ud' : ['MAY', 'JUN', 'SEP', 'NOV'][i], i === 2 ? 'ud' : String(10 + i), '', 'AB 2026-09-0' + (i + 1), i ? '' : 'CD 2026-09-05']);
          mine = mine.concat((st.fExtra || []).filter((r) => r[0] === box));
          rows = mine.map((r, i) => { const id = box + '-F' + String(i + 1).padStart(2, '0');
            return { id: id, rg: r[1], theme: r[2], sub: r[3] || '—', event: r[4], people: r[5] || '—', n: r[6], y: r[7], m: r[8], d: r[9], label: r[10] || '—', sorted: r[11], enc: r[12] || '—', attach: att(id + ' (folder)') }; });
        } else {
          const n = 3 + (seed % 3);
          const mk = (i) => { const nn = String(i + 1).padStart(4, '0');
            if (kind === 'sheets') return { id: codeOf[B.k] + '_Box_' + box.slice(-2) + '_ID_' + String(i + 1).padStart(3, '0'), c1: 'Sample sleeve label ' + (i + 1), c2: String(3 + (i % 4)) + ' strips', c3: ['For scanning', 'For A-D testing', 'For description'][i % 3], c4: i % 2 ? 'Yes' : 'Not yet', c5: 'AB 2026-10-0' + (i + 1) };
            if (kind === 'av') return { id: box + '-' + nn, c1: x[3], c2: 'Sample label ' + (i + 1), c3: ['Rally or event coverage', 'Interview', 'Documentary / labor movement film'][i % 3], c4: i % 3 === 1 ? 'Undated' : '199X', c5: ['Good', 'Fair', 'Poor'][i % 3] };
            return { id: box + '-' + nn, c1: x[3], c2: 'Sample label ' + (i + 1), c3: i % 2 ? '199X' : '198X', c4: ['Good', 'Fair', 'Good'][i % 3], c5: i % 2 ? 'Folder ' + (i + 1) : '—' }; };
          rows = Array.from({ length: n }, (_, i) => Object.assign(mk(i), { attach: null })).map((r) => Object.assign(r, { attach: att(r.id) }));
          cols = (kind === 'sheets' ? ['Contact sheet ID', 'Sleeve label (as written)', 'Strips', 'Next step', 'Sleeve photo', 'Logged']
            : kind === 'av' ? ['Item ID', 'Format', 'Label on item', 'Content type', 'Date', 'Condition']
            : ['Item ID', 'Record type', 'Label or short description', 'Date', 'Condition', 'Folder']).map((h) => ({ t: h }));
        }
        const SER = { folders: ['S1 Protests and rallies', 'S2 International solidarity', 'S3 Conferences and meetings', 'S4 Portraits and people', 'Unassigned'],
          sheets: ['S1 Negatives, by roll', 'S2 Negatives, unidentified', 'Unassigned'],
          av: ['S1 Event coverage', 'S2 Interviews and speeches', 'S3 Documentaries', 'Unassigned'],
          items: ['S1 Organizational records', 'S2 Correspondence', 'S3 Reports and publications', 'Unassigned'] }[kind];
        const ACT = ['Keep in place', 'Move', 'Rehouse in place', 'Separate: duplicate', 'Staff review: weed'];
        const keep = st.planMode === 'keep';
        const pe = st.pe || {};
        const guess = (r, i) => kind === 'folders' ? (r.sub === 'Protest' ? SER[0] : r.sub === 'Event documentation' ? SER[2] : /B$/.test(r.theme) ? SER[0] : SER[1]) : SER[i % (SER.length - 1)];
        const cnt = {}; const pstat = (st.planStatus || {})[box] || 'Draft';
        const prow = rows.map((r, i) => { const e = pe[r.id] || {}; const s = e.s || guess(r, i); const a = e.a || (keep ? 'Keep in place' : 'Move');
          let np = r.id;
          if (a === 'Move') { const sn = s.split(' ')[0]; cnt[sn] = (cnt[sn] || 0) + 1; np = s === 'Unassigned' ? 'Holding shelf' : codeOf[B.k] + '-' + sn + '-BOX-001 / F' + String(cnt[sn]).padStart(2, '0'); }
          else if (a === 'Separate: duplicate') np = 'Duplicates box';
          else if (a === 'Staff review: weed') np = 'Hold for staff decision';
          return { id: r.id, what: kind === 'folders' ? r.event + ' · ' + r.n + ' photos' : r.c2, series: s, action: a, newPlace: np, newColor: a === 'Keep in place' || a === 'Rehouse in place' ? '#5A6066' : '#1F5F5B',
            setSeries: (ev) => this.setState({ pe: Object.assign({}, this.state.pe || {}, { [r.id]: Object.assign({}, e, { s: ev.target.value }) }) }),
            setAction: (ev) => this.setState({ pe: Object.assign({}, this.state.pe || {}, { [r.id]: Object.assign({}, e, { a: ev.target.value }) }) }) }; });
        const setPS = (v) => () => this.setState({ planStatus: Object.assign({}, this.state.planStatus || {}, { [box]: v }) });
        const order = ['Draft', 'Submitted for approval', 'Approved'];
        const plan = { rows: prow, unit: kind === 'folders' ? 'folder' : kind === 'sheets' ? 'contact sheet' : 'item',
          seriesOpts: SER.map((v) => ({ v: v })), actionOpts: ACT.map((v) => ({ v: v })),
          keepBorder: keep ? '#1F5F5B' : '#D9D4C7', rearrBorder: keep ? '#D9D4C7' : '#1F5F5B',
          modeHint: keep ? 'Respect des fonds: the creator\u2019s order is evidence. Items stay where they are; only rehousing is planned. (ISAD(G) 3.3.4)' : 'No usable order, so items are grouped into series. Each still records its original box and folder. Keep it light: arrange to folder level, not item level, unless the folder is mixed (MPLP).',
          setKeep: () => this.setState({ planMode: 'keep', pe: {} }), setRearr: () => this.setState({ planMode: 'rearrange', pe: {} }),
          totals: [['To move', 'Move'], ['Stay in place', 'Keep in place'], ['Rehouse in place', 'Rehouse in place'], ['Flagged for staff', 'Staff review: weed']].map((x) => ({ label: x[0], n: prow.filter((r) => r.action === x[1]).length })),
          status: pstat, canSubmit: pstat === 'Draft', canApprove: pstat === 'Submitted for approval', approved: pstat === 'Approved',
          submit: setPS('Submitted for approval'), approve: setPS('Approved'), reopen: setPS('Draft'),
          makeJob: attachFn('Rearrangement plan ' + box, cn), guide: openGuide('g10'), back: nav('folders', { fBox: box }),
          steps: ['Inventory list', 'Rearrangement plan', 'Approval', 'Job order', 'Shelf list updated'].map((l, i) => { const cur = 1 + order.indexOf(pstat) + (pstat === 'Approved' ? 1 : 0); const on = i <= Math.min(cur, 1) || i < cur;
            return { label: (i + 1) + '. ' + l, bg: on ? '#E4EEEC' : '#F3F1EC', fg: on ? '#123E3B' : '#5A6066' }; }) };
        const mkJobs = (which) => () => { const s0 = this.state; let n = s0.jobs.length; const made = []; let digId = '';
          const what = kind === 'folders' ? rows.length + ' folders' : kind === 'sheets' ? rows.length + ' contact sheets' : rows.length + ' items';
          const photo = kind === 'folders' || kind === 'sheets'; const unit = kind === 'folders' ? 'photo' : kind === 'sheets' ? 'contact sheet' : 'item';
          which.forEach((w) => { n++; const id = 'JO-' + String(n).padStart(3, '0'); const dig = w === 'dig';
            if (dig) digId = id;
            made.push({ id: id, title: (dig ? 'Digitize ' : photo ? 'Enrich metadata for ' : 'Describe ') + box + ' (' + what + ')', coll: cn, stage: dig ? '5. Digitization' : '6. Description', scope: box, due: '[DATE]', site: 'plma', loc: dig ? '[SCANNING ROOM]' : '[ROOM, TABLE]', focal: '[FOCAL PERSON]', contact: '[CONTACT]',
              instr: dig ? (kind === 'sheets' ? '1. Take the box from its shelf and keep the sleeves in order.\n2. Scan each contact sheet as a reference scan (JPEG or TIFF), named with its ID, e.g. NG-0119_ref.jpg.\n3. Upload each scan in Photo indexing, step 2.\n4. Return the box and write any problems in your report.' : '1. Take the box from its shelf and keep the folders in order.\n2. Scan each ' + unit + ' to the job settings, named with its ID.\n3. Upload each scan in Photo indexing, step 2.\n4. Return the box and write any problems in your report.')
                : '1. Open Photo indexing and pick the items from ' + box + ' that already have a scan.\n2. Fill in what is new; folder details are already filled in.\n3. Submit each one for review.\n4. Do not start on items without a scan; list them in your report.',
              guides: dig ? ['g6', 'g1'] : ['g5', 'g9'], items: [box], days: ['Tue', 'Thu', 'Sat'], slots: ['9:00–12:00', '13:00–17:00'], commit: '', open: true, who: '', status: 'Open', after: !dig && digId ? digId : '' }); });
          this.setState({ jobs: s0.jobs.concat(made), fJobMsg: made.length === 2 ? made[0].id + ' (digitization) and ' + made[1].id + ' (' + (photo ? 'metadata enrichment' : 'description') + ', starts after ' + made[0].id + ') posted as open job orders.' : made[0].id + ' posted as an open job order.' }); };
        const method = kind === 'folders' ? 'Folder list' : kind === 'sheets' ? 'Contact sheet list' : 'Item list';
        return { box: box, color: SCOL[x[8]][2], sbg: SCOL[x[8]][0], sfg: SCOL[x[8]][1], status: x[8], collName: cn, subName: x[1], cat: x[2], type: x[3], method: method,
          isPhoto: kind === 'folders' || kind === 'sheets', goIndex: nav('index', { ixType: kind === 'sheets' ? 'sheet' : 'print', ixItem: kind === 'sheets' ? 's119' : 'p108' }), plan: plan, openPlan: nav('plan', { fBox: box }), isFolders: kind === 'folders', isSimple: kind !== 'folders', cols: cols, rows: rows,
          countLabel: kind === 'folders' ? 'Folders' : kind === 'sheets' ? 'Contact sheets' : 'Items',
          nFolders: rows.length, nPhotos: kind === 'folders' ? rows.reduce((a, r) => a + r.n, 0) : 0,
          nextId: box + '-F' + String(rows.length + 1).padStart(2, '0'),
          adding: !!st.fAdd, addFolder: !!st.fAdd && kind === 'folders', addOther: !!st.fAdd && kind !== 'folders',
          addHint: kind === 'av' ? 'Tapes and cassettes are added one at a time with the AV inventory form.' : kind === 'sheets' ? 'Contact sheets are added with the negative sleeve intake form (photo of the sleeve, label, strips).' : 'Items are added with the catalog form, or as quick rows in BoxItems.',
          goForm: nav(kind === 'av' ? 'avform' : 'desc'),
          addLabel: st.fAdd ? 'Close' : (kind === 'folders' ? '+ Add folder' : '+ Add item'),
          boxes: ALLB.map((b) => ({ id: b.id, label: b.id + ' · ' + b.x[1].replace('Sample sub-collection: ', '') + ' · ' + b.x[8] })),
          isAdminRole: (st.role || 'admin') === 'admin',
          enrLabel: kind === 'folders' || kind === 'sheets' ? '+ Metadata enrichment job order' : '+ Description job order',
          hasJobMsg: !!st.fJobMsg, jobMsg: st.fJobMsg || '', goTasks: nav('tasks', { role: 'admin', tview: 'table' }),
          jobDig: mkJobs(['dig']), jobEnr: mkJobs(['enr']), jobBoth: mkJobs(['dig', 'enr']),
          back: nav('proc'), attachBox: att(box),
          setBox: (e) => this.setState({ fBox: e.target.value, fAdd: false, fJobMsg: '' }),
          toggleAdd: () => this.setState({ fAdd: !st.fAdd }),
          save: () => this.setState({ fAdd: false, fExtra: (st.fExtra || []).concat([[box, '—', 'New sample folder', '', 'Saved from the form (mock)', '', 5, 'ud', 'ud', 'ud', '', 'You, today', 'You, today']]) }) };
      })(),
      br: (() => {
        const viewer = st.bview || 'staff'; const typ = st.btype || ''; const q = (st.bq || '').toLowerCase();
        const ok = st.ixOk || {};
        const noDet = (id) => () => this.setState({ bnote: id + ': the detail page for this new sample record is not part of the mock-up.' });
        const rec = [];
        Object.keys(P).forEach((k) => rec.push({ type: 'print', id: P[k].id, title: P[k].title, date: P[k].date, access: P[k].access, open: openP(k), isNew: false }));
        [['s118', 'Staff only'], ['s120', 'Approved researchers']].forEach((a) => rec.push({ type: 'sheet', id: S[a[0]].id, title: S[a[0]].title, date: S[a[0]].date, access: a[1], open: openS(a[0]), isNew: false }));
        const NEWR = { s119: ['sheet', 'NG-0119', 'Sample: street scenes after the assembly', '198X', 'Approved researchers'], s122: ['sheet', 'NG-0122', 'Sample: picket on 12/20, second sleeve', '198X', 'Staff only'], p108: ['print', 'PH-00108', 'Sample: rally at a public plaza', '198X', 'Approved researchers'], p109: ['print', 'PH-00109', 'Sample: two-day conference, opening session', '198X', 'Staff only'] };
        const fresh = Object.keys(NEWR).filter((k) => ok[k]).map((k) => ({ type: NEWR[k][0], id: NEWR[k][1], title: NEWR[k][2], date: NEWR[k][3], access: NEWR[k][4], open: noDet(NEWR[k][1]), isNew: true }));
        const all = fresh.concat(rec);
        const seen = all.filter((r) => viewer === 'staff' || r.access !== 'Staff only');
        const hidden = all.length - seen.length;
        const rows = seen.filter((r) => (!typ || r.type === typ) && (!q || (r.id + ' ' + r.title + ' ' + r.date).toLowerCase().indexOf(q) >= 0));
        const pill = (on) => ({ bg: on ? '#1F5F5B' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1F5F5B' });
        const mails = st.bmails || ['[RESEARCHER EMAIL 1]', '[RESEARCHER EMAIL 2]'];
        const setT = (t) => () => this.setState({ btype: t, bnote: '' });
        return { q: st.bq || '', setQ: (e) => this.setState({ bq: e.target.value }),
          asStaff: () => this.setState({ bview: 'staff' }), asRes: () => this.setState({ bview: 'researcher' }),
          staffBg: pill(viewer === 'staff').bg, staffFg: pill(viewer === 'staff').fg, resBg: pill(viewer !== 'staff').bg, resFg: pill(viewer !== 'staff').fg,
          tAll: setT(''), tPrint: setT('print'), tSheet: setT('sheet'),
          allBg: pill(!typ).bg, allFg: pill(!typ).fg, prBg: pill(typ === 'print').bg, prFg: pill(typ === 'print').fg, shBg: pill(typ === 'sheet').bg, shFg: pill(typ === 'sheet').fg,
          summary: rows.length + (rows.length === 1 ? ' record' : ' records') + (viewer === 'staff' ? ' (staff see everything)' : ' · ' + hidden + (hidden === 1 ? ' Staff-only record is' : ' Staff-only records are') + ' hidden from approved researchers'),
          rows: rows.map((r) => ({ title: r.title, open: r.open, meta: (r.type === 'print' ? 'Print' : 'Contact sheet') + ' · ' + r.id + ' · ' + r.date, access: r.access, newDisp: r.isNew ? 'inline-block' : 'none',
            accFg: r.access === 'Staff only' ? '#4A3A12' : '#123E3B', accBg: r.access === 'Staff only' ? '#F3E3C3' : '#E4EEEC' })),
          none: rows.length === 0, hasNote: !!st.bnote, note: st.bnote || '',
          mailDisp: viewer === 'staff' ? 'flex' : 'none', mails: mails.map((t) => ({ text: t })), mailIn: st.bmailIn || '',
          setMail: (e) => this.setState({ bmailIn: e.target.value }),
          addMail: () => { const v = (st.bmailIn || '').trim(); if (v) this.setState({ bmails: mails.concat([v]), bmailIn: '' }); } };
      })(),
      hb: { skipItem: nav('objform'), skipArr: nav('plan', { fBox: 'BB-BOX-002' }), overview: nav('proc'), box: nav('boxform'), folders: nav('folders', { fBox: 'BB-BOX-002', fAdd: false }), photo: nav('folders', { fBox: 'BB-BOX-002', fAdd: false }), av: nav('avform'), obj: nav('objform') },
      ob: (() => {
        const OBX = [['KMU-BOX-005', 'KMU-BOX-005 · Flags and banners', 3], ['PISTON-BOX-001', 'PISTON-BOX-001 · Memorabilia', 0]];
        const box = st.obBox || OBX[0][0]; const done = (st.obDone || {})[box] || 0; const b = OBX.find((x) => x[0] === box);
        const id = box + '-' + String(b[2] + done + 1).padStart(4, '0');
        return { box: box, id: id, boxes: OBX.map((x) => ({ id: x[0], label: x[1] })), setBox: (e) => this.setState({ obBox: e.target.value, obMsg: '' }),
          photo: () => this.setState({ obPhoto: true }), photoLabel: st.obPhoto ? 'Photo attached: ' + id + '_01.jpg (sample)' : 'No photo yet. A photo of the whole object is recommended.',
          saved: !!st.obMsg, msg: st.obMsg || '',
          save: () => { const dd = Object.assign({}, st.obDone || {}); dd[box] = done + 1; this.setState({ obDone: dd, obPhoto: false, obMsg: id + ' saved to ObjectItems. Ready for the next object. (mock)' }); } };
      })(),
      ix: (() => {
        const IT = [
          { k: 's119', t: 'sheet', acc: 'Approved researchers', id: 'NG-0119', label: 'Sample label: box 4, streets', loc: 'Box N-04, sleeve 19', info: '4 strips · next step: for scanning', inherit: 'Collection: Boy Bagwis · box N-04 · sleeve label and strip count · access: staff only' },
          { k: 's122', t: 'sheet', acc: 'Staff only', id: 'NG-0122', label: 'Sample label: picket 12/20 (2)', loc: 'Box N-04, sleeve 22', info: '5 strips · next step: for scanning', inherit: 'Collection: Boy Bagwis · box N-04 · sleeve label and strip count · access: staff only' },
          { k: 'p108', t: 'print', acc: 'Approved researchers', id: 'PH-00108', label: 'Sample envelope label', loc: 'BB-BOX-002-F01', info: 'Folder: Protest · Sample: rally at a public plaza · 198X, AUG 20 · 18 photos', inherit: 'Theme, sub-theme, event detail, people and organizations of note, year, month and day come from folder BB-BOX-002-F01.' },
          { k: 'p109', t: 'print', acc: 'Staff only', id: 'PH-00109', label: 'Sample envelope label', loc: 'BB-BOX-002-F02', info: 'Folder: Event documentation · Sample: two-day conference · 198X, DEC 11-12 · 27 photos', inherit: 'Theme, sub-theme, event detail, people and organizations of note, year, month and day come from folder BB-BOX-002-F02.' }
        ];
        const ty = st.ixType || 'sheet'; const opts = IT.filter((x) => x.t === ty);
        const cur = IT.find((x) => x.k === st.ixItem && x.t === ty) || opts[0];
        const has = !!(st.ixFile || {})[cur.k]; const ext = ty === 'sheet' ? 'jpg' : 'tif'; const fname = cur.id + (ty === 'sheet' ? '_ref.' : '_m.') + ext;
        const stat = (st.ixStat || {})[cur.k] || '';
        const mk = (l, on) => ({ label: l, bg: on ? '#E4EEEC' : '#F3F1EC', fg: on ? '#123E3B' : '#5A6066' });
        const sub = (st.ixSub || {})[cur.k]; const ok = (st.ixOk || {})[cur.k]; const stage = ok ? 5 : sub ? 4 : has ? 3 : 2;
        return { type: ty, isSheet: ty === 'sheet', isPrint: ty === 'print', item: cur.k, cur: cur,
          options: opts.map((x) => ({ k: x.k, label: x.id + ' · ' + x.loc })),
          sheetBg: ty === 'sheet' ? '#1F5F5B' : '#FFFFFF', sheetFg: ty === 'sheet' ? '#FFFFFF' : '#1F5F5B', printBg: ty === 'print' ? '#1F5F5B' : '#FFFFFF', printFg: ty === 'print' ? '#FFFFFF' : '#1F5F5B',
          steps: [mk('1. From the inventory', true), mk('2. Upload scan (creates record)', true), mk('3. Metadata enrichment', stage >= 3), mk('4. Review', stage >= 4), mk('5. In Browse', stage >= 5)],
          created: ty === 'sheet' ? cur.id + ' now has a reference scan: status Scanned, ready to describe.' : 'Print record ' + cur.id + ' created from the scan. It starts with the details of its folder.',
          job: { title: 'Index prints in folder 3 (JO-002)', line: 'Due [DATE] · ' + Object.keys(st.ixSub || {}).filter((k) => (st.ixSub || {})[k]).length + ' of ' + IT.length + ' items submitted' },
          qCount: IT.filter((x) => (st.ixSub || {})[x.k] && !(st.ixOk || {})[x.k]).length, qEmpty: IT.filter((x) => (st.ixSub || {})[x.k] && !(st.ixOk || {})[x.k]).length === 0,
          queue: IT.filter((x) => (st.ixSub || {})[x.k] && !(st.ixOk || {})[x.k]).map((x) => ({ id: x.id, who: 'Volunteer B',
            open: () => this.setState({ ixType: x.t, ixItem: x.k }),
            approve: () => this.setState({ ixOk: Object.assign({}, st.ixOk || {}, { [x.k]: true }), ixStat: Object.assign({}, st.ixStat || {}, { [x.k]: x.id + ': approved. It now appears in Browse. (mock)' }) }),
            back: () => this.setState({ ixSub: Object.assign({}, st.ixSub || {}, { [x.k]: false }), ixStat: Object.assign({}, st.ixStat || {}, { [x.k]: x.id + ': sent back to the volunteer with a note. (mock)' }) }) })),
          jobScan: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: Object.assign({}, this.state.nj, { stage: '5. Digitization', title: 'Scan the next photographs for indexing' }) }),
          jobDesc: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: Object.assign({}, this.state.nj, { stage: '6. Description', title: 'Enrich metadata for scanned photographs' }) }),
          canApprove: isAdmin && !!sub && !ok, waitVol: !isAdmin && !!sub && !ok, isPublished: !!ok, openBrowse: nav('browse'),
          approve: () => this.setState({ ixOk: Object.assign({}, st.ixOk || {}, { [cur.k]: true }), ixStat: Object.assign({}, st.ixStat || {}, { [cur.k]: cur.id + ': approved. It now appears in Browse for staff' + (cur.acc === 'Staff only' ? ' only (its access level is Staff only).' : ' and approved researchers.') + ' (mock)' }) }),
          rule: ty === 'sheet' ? 'One reference scan of the whole contact sheet. JPEG or TIFF, named ' + cur.id + '_ref.jpg' : 'One scan per print. TIFF (preferred) or JPEG, named ' + cur.id + '_m.tif',
          noFile: !has, hasFile: has, fileName: fname, fmt: ty === 'sheet' ? 'JPEG' : 'TIFF', size: ty === 'sheet' ? '2.4 MB, 4200 px' : '38 MB, 4800 px',
          locked: !has, unlocked: has,
          hasMsg: !!stat, msg: stat,
          setItem: (e) => this.setState({ ixItem: e.target.value }), pickSheet: () => this.setState({ ixType: 'sheet', ixItem: 's119' }), pickPrint: () => this.setState({ ixType: 'print', ixItem: 'p108' }),
          attach: () => this.setState({ ixFile: Object.assign({}, st.ixFile || {}, { [cur.k]: true }) }), remove: () => this.setState({ ixFile: Object.assign({}, st.ixFile || {}, { [cur.k]: false }) }),
          saveDraft: () => this.setState({ ixStat: Object.assign({}, st.ixStat || {}, { [cur.k]: cur.id + ': draft saved. It stays in your list until you submit it.' }) }),
          submit: () => this.setState({ ixSub: Object.assign({}, st.ixSub || {}, { [cur.k]: true }), ixStat: Object.assign({}, st.ixStat || {}, { [cur.k]: cur.id + ': submitted for review. An archivist checks the scan and the description. Approving it publishes the record to Browse. (mock)' }) }) };
      })(),
      av: (() => {
        const AVB = [['EILER-BOX-003', 'EILER-BOX-003 · Betamax tapes', 12], ['EILER-BOX-004', 'EILER-BOX-004 · VHS tapes', 3], ['MDM-BOX-002', 'MDM-BOX-002 · MiniDV tapes', 0], ['KMU-BOX-003', 'KMU-BOX-003 · Audio cassettes', 5]];
        const box = st.avBox || AVB[0][0]; const done = (st.avDone || {})[box] || 0; const b = AVB.find((x) => x[0] === box);
        const id = box + '-' + String(b[2] + done + 1).padStart(4, '0');
        return { box: box, itemId: id, saved: !!st.avMsg, msg: st.avMsg || '',
          boxes: AVB.map((x) => ({ id: x[0], label: x[1] })),
          setBox: (e) => this.setState({ avBox: e.target.value, avMsg: '' }),
          save: () => { const dd = Object.assign({}, st.avDone || {}); dd[box] = done + 1; this.setState({ avDone: dd, avMsg: id + ' saved to AVItems. The form is ready for the next item in this box. (mock)' }); } };
      })(),
      go: {
        login: practice ? nav('login') : () => { location.href = '/cdn-cgi/access/logout'; }, proc: nav('proc'), home: nav('home'), tasks: nav('tasks'), howto: nav('howto'), vols: nav('vols'), flow: nav('flow'), journey: nav('journey'), dash: nav('dash'), photos: nav('cb', { page: 'photos' }), form: nav('desc'), tree: nav('cb', { page: 'home' }),
        prints: nav('photos', { tab: 'prints' }), strips: nav('photos', { tab: 'strips' })
      },
      open: { p42: openP('p42'), p43: openP('p43'), p51: openP('p51'), p107: openP('p107'), s118: openS('s118'), s119: openS('s119'), s120: openS('s120') },
      tabPrintsBg: st.tab === 'prints' ? '#1F5F5B' : '#FFFFFF', tabPrintsFg: st.tab === 'prints' ? '#FFFFFF' : '#1F5F5B',
      tabStripsBg: st.tab === 'strips' ? '#1F5F5B' : '#FFFFFF', tabStripsFg: st.tab === 'strips' ? '#FFFFFF' : '#1F5F5B',
      p: Object.assign({}, pr, { ref: pr.ref.replace('PH PLMA/', 'PH PLMA/' + cc[1] + '/'),
        hasNeg: !!pr.neg, noNeg: !pr.neg,
        siblings: pr.sib.map((k) => ({ label: P[k].id + ' · frame ' + P[k].frame, open: openP(k) }))
      }),
      s: Object.assign({}, sr, (() => { const ids = Object.keys(S); const i = ids.indexOf(st.sid); const nb = (k) => nav('strip', { sid: ids[(i + k + ids.length) % ids.length] });
        const dg = sr.dg; const blank = 'Not indexed yet'; const f = (k, v) => ({ k: k, v: v || blank, fg: v ? '#1D2125' : '#8A8F95' });
        return { collName: 'Boy Bagwis Collection', position: (i + 1) + ' of ' + ids.length, prevOpen: nb(-1), nextOpen: nb(1), locked: !dg,
          dgLabel: dg ? 'Digitized' : 'Not digitized: ' + sr.next, dgBg: dg ? '#E4EEEC' : '#FBEFD9', dgFg: dg ? '#123E3B' : '#8A5A12', dlFg: dg ? '#1D2125' : '#8A8F95',
          viewerText: dg ? 'Zoomable scan of the contact sheet (sample)' : 'No scan yet', guide: openGuide('g6'),
          scanJob: () => this.setState({ screen: 'tasks', role: 'admin', tnew: true, nj: Object.assign({}, this.state.nj, { stage: '5. Digitization', scope: sr.id, coll: 'Boy Bagwis Collection', title: 'Scan contact sheet ' + sr.id }) }),
          fields: [f('Title', dg ? sr.title : ''), f('Creator', sr.creator), f('Date', sr.date), f('Description', sr.desc), f('Subject', sr.subject), f('Location', sr.place), f('Source', 'Boy Bagwis Collection'), f('Identifier', 'PH PLMA/BB/NG/' + sr.id.slice(3)),
            f('Type', dg ? 'StillImage' : ''), f('Format', dg ? 'image/jpeg' : ''), f('Language', dg ? 'fil; eng' : ''), f('Rights', dg ? 'Copyright not evaluated' : ''), f('Rights statement', dg ? 'In Copyright - Rights-holder(s) Unlocatable or Unidentifiable' : '')],
          physical: [{ k: 'Strips in sleeve', v: sr.strips }, { k: 'Frames', v: sr.frames || blank }, { k: 'Location', v: sr.loc }, { k: 'Next step', v: sr.next }, { k: 'Access', v: 'Staff only' }] }; })(), {
        hasPrints: sr.prints.length > 0, noPrints: sr.prints.length === 0,
        prints: sr.prints.map((k) => ({ label: P[k].id + ' · frame ' + P[k].frame, open: openP(k) }))
      }),
      saved: st.saved,
      save: () => this.setState({ saved: true })
    };
  }
}
