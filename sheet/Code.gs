// PLMA records: the forms of the archive, kept inside its Google Sheet (Extensions > Apps Script).
// The PLMA menu opens the forms in a window. The website shows the same forms, and sends what people enter to doPost().
// Every rule is checked here, whichever way someone comes in. Nobody gets in without being on the staff list.

// The address of this script's web app. It is not a secret, and it stays the same when a new version is published.
const WEB_APP = 'https://script.google.com/macros/s/AKfycbzFNnkoVoJ9WVgXJrC9NpjQkvrF4I46dItnqACkvNsUtnn6p1ibc5_AghCrUXeNBHbrYQ/exec';
const SESSION_DAYS = 7, WINDOW_DAYS = 0.5;
const SITE = 'https://mrlessegers.github.io/plma-archives-system/';
const NOTICES_A_DAY = 20; // Google lets an ordinary account write to 100 addresses a day
const LOCK_WAIT = 20000;
const MAX_CALLS = 40, MAX_CELL = 50000, MAX_PHOTO = 1400000;
const HEAD = 2; // Row 1 is the question, row 2 the column's name. Records start in row 3.
// kind: [tab, key column]
const TABS = {
  accession: ['Accessions', 'accession_no'], bulk: ['Bulk counts', 'accession_no'], box: ['Boxes', 'container_id'],
  folder: ['Folders', 'id'], sheet: ['Contact sheets', 'id'], av: ['Tapes and discs', 'id'], object: ['Items', 'id'], print: ['Individual photographs', 'id'],
  survey: ['Box surveys', 'id'], plan: ['Processing plans', 'id'], place: ['Arrangement list', 'id'], file: ['Final files', 'id'], treat: ['Preservation', 'id'], digi: ['Digitization', 'id'],
  catalog: ['Descriptions', 'objectid'], job: ['Job orders', 'id'], report: ['Reports', 'id'], volunteer: ['Volunteers', 'id'],
  site: ['Locations', 'id'], guide: ['Guides', 'id'], researcher: ['Researchers', 'id'], request: ['Requests', 'id'],
  home: ['Home page', 'id'], collection: ['Collections', 'id'], flag: ['Flags', 'id'],
  policy: ['Access policy', 'id'], term: ['Donor terms', 'id'], retrieval: ['Retrievals', 'id'], permission: ['Permissions', 'id'], copy: ['Copy requests', 'id'], takedown: ['Takedowns', 'id'], manual: ['Manual', 'id'], sent: ['From the website', 'id'], post: ['Bulletin', 'id'], program: ['Public programs', 'id'], heading: ['Subject headings', 'id'], photo: ['Photos', 'id'], log: ['Accession log', 'id'], history: ['Description log', 'id'], event: ['Other log', 'id'],
};
const LOGS = ['log', 'history', 'event']; // these are only added to, never changed
const PARENTS = { accession: 'accession_no', bulk: 'accession_no', box: 'accession_no', catalog: 'accession_no', log: 'accession_no', history: 'objectid' }; // all others: 'parent'

const refuse = (code, message) => Object.assign(new Error(message), { code });
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const newId = () => Utilities.getUuid();
const together = (all) => all; // the rules are written to wait for several things at once; here nothing waits
if (!Object.hasOwn) Object.hasOwn = has;
if (!String.prototype.replaceAll) String.prototype.replaceAll = function (a, b) { return this.split(a).join(b); };

// ---- The web address

// What anyone may ask without signing in: the sign-in setting, and what the public pages show.
function doGet(e) {
  const q = (e && e.parameter) || {};
  if (!q.what) return ContentService.createTextOutput('The PLMA records script is on.');
  return reply(() => {
    if (q.what === 'config') return { clientId: setting('google_client_id') || '', version: LAYOUT };
    if (q.what === 'public') return publicRecords();
    if (q.what === 'picture') return publicPicture(String(q.id || ''));
    throw refuse('invalid', 'The request could not be read.');
  });
}

function doPost(e) {
  return reply(() => {
    let req;
    try { req = JSON.parse(e.postData.contents); } catch (x) { req = null; }
    if (!req || typeof req !== 'object') throw refuse('invalid', 'The request could not be read.');
    if (req.fn === 'signIn') return signIn(req.idToken);
    if (req.fn === 'signOut') return signOut(req.session);
    if (req.fn === 'send') return receive(req);
    if (req.fn === 'research') return research(sessionUser(req.session));
    if (req.fn === 'researchPicture') return researchPicture(sessionUser(req.session), String(req.id || ''));
    return { results: runCalls(req.calls, sessionUser(req.session)) };
  });
}

// The forms on the public pages: registering as a volunteer or a researcher, and filing a request. Nobody signs in for these, so
// this only adds a row to the tab "From the website" and answers with its number. An admin decides what happens with it.
function receive(req) {
  const v = req.values;
  if (!v || typeof v !== 'object' || Array.isArray(v) || JSON.stringify(v).length > 20000) throw refuse('invalid', 'The request could not be read.');
  if (req.trap) throw refuse('invalid', 'This form could not be sent. Leave the last question empty.'); // people do not see that question, but programs fill it in
  upgrade();
  tidy();
  const out = locked(() => ({ number: Rules.makeCore(repo(), 'The public pages').receiveWeb(req.form, v) }));
  notify(out.number);
  return out;
}

// Tells the admins that something came in from a form. The email carries no name, address or word that was sent: only the kind,
// the number and where to read it. Nothing here may stop the form from being received.
function notify(number) {
  try {
    if (setting('notices') === 'off' || setting('noticed_number') === number) return; // the button was pressed twice
    const today = new Date().toISOString().slice(0, 10), before = JSON.parse(setting('noticed') || '{}'), count = before.day === today ? before.count : 0;
    const to = admins(staffList());
    if (!to.length || count >= NOTICES_A_DAY) return;
    const row = locked(() => open('sent').find(number));
    if (!row) return;
    const page = row.kind === 'Donation offer' ? 'donations' : 'sent';
    set('noticed_number', number);
    set('noticed', JSON.stringify({ day: today, count: count + 1 }));
    MailApp.sendEmail(to.join(','), 'PLMA website: ' + row.kind.toLowerCase() + ' (' + number + ')',
      'A form came in from the website: ' + row.kind + ', number ' + number + '.\n\nRead it here, after signing in:\n' + SITE + 'admin/#' + page + '-' + number
      + (count + 1 === NOTICES_A_DAY ? '\n\nThis is the last notice for today. Look under Admin > From the website for anything later.' : ''),
      { name: 'Philippine Labor Movement Archive' });
  } catch (x) { console.error(x.message); }
}

// From the PLMA menu. The first time, Google asks the person to allow the script to send email.
function sendTestNotice() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'PLMA website: test notice', 'Email notices work. They are sent from this Google account.', { name: 'Philippine Labor Movement Archive' });
  SpreadsheetApp.getUi().alert('A test notice was sent to ' + Session.getEffectiveUser().getEmail() + '.');
}
function switchNotices() {
  const ui = SpreadsheetApp.getUi();
  if (!admins(staffList()).includes(clean(Session.getEffectiveUser().getEmail()))) { ui.alert('Only an admin can change this.'); return; }
  const on = setting('notices') === 'off';
  set('notices', on ? 'on' : 'off');
  ui.alert(on ? 'Admins now get an email when a form comes in from the website.' : 'Email notices are off.');
}

// ---- The reading room. An approved researcher reads the approved descriptions that are Public or for approved researchers.
// Nothing marked Staff only, nothing under such a level, no note, and no name kept private.

const READERS = ['researcher', 'admin', 'staff'];
const OPENNESS = { Public: 2, 'Approved researchers': 1 };
function researchRecords() {
  const byId = new Map(), loose = new Map();
  open('catalog').rows().filter((r) => r.published).forEach((row) => {
    let p;
    try { p = JSON.parse(row.published); } catch (x) { return; }
    if (!p || p.objectid !== row.objectid) return;
    // The stricter of what was approved and what the record says now.
    if ((OPENNESS[row.access_level] || 0) < (OPENNESS[p.access_level] || 0)) p.access_level = row.access_level || 'Staff only';
    byId.set(p.objectid, p);
    loose.set(p.objectid, Object.assign({}, p, { access_level: OPENNESS[p.access_level] ? 'Public' : 'Staff only' }));
  });
  return new Map([...byId].filter(([id]) => !Rules.hiddenBecause(loose.get(id), loose)));
}

function reader(me) { if (!READERS.includes(me.role)) throw refuse('role', 'The reading room is for approved researchers.'); }

function research(me) {
  reader(me);
  upgrade();
  return locked(() => {
    const shown = researchRecords(), pictures = {};
    const records = [...shown.values()].map((p) => {
      const out = {};
      PUBLIC_COLUMNS.forEach((c) => { out[c] = String(p[c] === undefined || p[c] === null ? '' : p[c]); });
      // It can name the people who gave the material, so it is shown only where the public already reads it.
      if (out.access_level !== 'Public') out.archival_history = '';
      if (!shown.has(out.sheet_id)) out.sheet_id = out.frame_no = '';
      return out;
    });
    Rules.publicHeadings(open('heading').rows(), records, (id) => shown.get(id));
    open('photo').rows().sort((a, b) => (a.added_at < b.added_at ? -1 : 1)).forEach((p) => { if (shown.has(p.parent) && !has(pictures, p.parent)) pictures[p.parent] = p.id; });
    return { name: me.name, until: me.until || '', records, pictures };
  });
}

function researchPicture(me, id) {
  reader(me);
  const photo = locked(() => { const p = open('photo').find(id); return p && researchRecords().has(p.parent) ? p : null; });
  if (!photo) throw photoGone();
  return { data: photoData(photo) };
}

// Called by the forms in the Sheet's own window. Google says who is using the Sheet.
function formCall(text) {
  return answerOf(() => ({ results: runCalls(JSON.parse(text).calls, onStaff(Session.getEffectiveUser().getEmail())) }));
}

const reply = (work) => ContentService.createTextOutput(answerOf(work)).setMimeType(ContentService.MimeType.JSON);
function answerOf(work) { try { return JSON.stringify(Object.assign({ ok: true }, work())); } catch (x) { return JSON.stringify(problem(x)); } }

// What people see when something is refused. A fault in the script itself is only written in its log.
function problem(x) {
  if (x.code) return { ok: false, error: x.code, message: x.message };
  if (x.status) return { ok: false, error: 'refused', message: x.message, errors: x.errors };
  console.error(x.stack || x.message);
  return { ok: false, error: 'failed', message: 'The Google Sheet could not do that. Reload the page and check before you try again.' };
}

// ---- What the forms may ask for: how many answers each call takes, and who may make it.
// `who` is 'staff' for everyone on the list, 'admin', or a test that says whether these answers need an admin.

const ADMIN_KINDS = ['volunteer', 'researcher', 'request', 'site', 'guide', 'home', 'job', 'collection', 'policy', 'term', 'retrieval', 'permission', 'copy', 'takedown', 'sent', 'post', 'program', 'manual'];
const PRIVATE_KINDS = ['researcher', 'request', 'retrieval', 'permission', 'copy', 'takedown', 'sent'];
const JOB_STEPS = ['claim', 'progress', 'handover', 'final', 'attach'];
const reading = (kind) => PRIVATE_KINDS.includes(kind);
const rule = (count, who) => ({ count, who });
const CALLS = {
  listAccessions: rule(0, 'staff'), getAccession: rule(1, 'staff'), createAccession: rule(1, 'staff'), updateAccession: rule(3, 'staff'),
  act: rule(4, (no, key) => key === 'decline'), setStage: rule(3, 'staff'),
  listBoxes: rule(0, 'staff'), moveBox: rule(3, 'staff'), saveBulk: rule(3, 'staff'), createBox: rule(2, 'staff'), updateBox: rule(3, 'staff'),
  listWaiting: rule(0, 'admin'), listCatalog: rule(0, 'staff'), getCatalog: rule(1, 'staff'), createCatalog: rule(2, 'staff'), updateCatalog: rule(3, 'staff'),
  actCatalog: rule(4, (id, key) => key !== 'submit'),
  listRecords: rule(1, reading), getRecord: rule(2, reading), exportRows: rule(1, reading),
  createRecord: rule(3, (kind) => ADMIN_KINDS.includes(kind)), updateRecord: rule(4, (kind) => ADMIN_KINDS.concat('flag').includes(kind)),
  actRecord: rule(5, (kind, id, key) => ADMIN_KINDS.concat('flag').includes(kind) && !(kind === 'job' && JOB_STEPS.includes(key))),
  getPlan: rule(1, 'staff'), savePlan: rule(3, 'staff'), actPlan: rule(4, (code, key) => key !== 'submit'),
  describeSeries: rule(1, 'staff'), arrange: rule(3, 'staff'), saveSurvey: rule(3, 'staff'), indexPhoto: rule(3, 'staff'),
};
const OWN_CALLS = {
  me: { who: 'staff', run: (me) => ({ name: me.name, role: me.role }) },
  photos: { who: 'staff', run: (me, core, parent) => locked(() => repo().list('photo', text(parent)).map((p) => ({ id: p.id, name: p.name, parent: p.parent }))) },
  photoData: { who: 'staff', run: (me, core, id) => photoData(locked(() => open('photo').find(text(id)))) },
  addPhoto: { who: 'staff', run: addPhoto }, removePhoto: { who: 'staff', run: removePhoto },
  importRows: { who: 'admin', run: (me, core, p) => locked(() => imports(me).importRows(p || {})) },
  listImports: { who: 'admin', run: (me) => locked(() => imports(me).listImports()) },
  undoImport: { who: 'admin', run: (me, core, batch) => locked(() => imports(me).undoImport(text(batch))) },
  listHeadings: { who: 'staff', run: (me) => locked(() => headings(me).listHeadings()) },
  listHeadingUse: { who: 'admin', run: (me) => locked(() => headings(me).listHeadingUse()) },
  addHeadings: { who: 'admin', run: (me, core, p) => locked(() => headings(me).addHeadings(p || {})) },
  saveHeading: { who: 'admin', run: (me, core, id, p, version) => locked(() => headings(me).saveHeading(text(id), p || {}, version)) },
  removeHeading: { who: 'admin', run: (me, core, id, into) => locked(() => headings(me).removeHeading(text(id), into)) },
  settleWanted: { who: 'admin', run: (me, core, kind, word, id) => locked(() => headings(me).settleWanted(text(kind), text(word), id)) },
  searchLc: { who: 'admin', run: searchLc }, matchLc: { who: 'admin', run: matchLc },
  // Only names: staff need them for the "... by" questions, and nothing else about anyone.
  listPeople: { who: 'staff', run: () => locked(() => { const list = staffList(); return Rules.peopleOf(Object.keys(list).map((e) => list[e].name), repo().list('volunteer')); }) },
  saveProfile: { who: 'staff', run: saveProfile },
  listStaff: { who: 'admin', run: listStaff }, saveStaff: { who: 'admin', run: (me, core, p) => saveStaff(p) }, removeStaff: { who: 'admin', run: (me, core, email) => removeStaff(email) },
};
const imports = (me) => Rules.makeImports({ repo: repo(), remove: removeRows, who: me.name, newId });
const headings = (me) => Rules.makeHeadings({ repo: repo(), remove: removeRows, rewrite: rewriteRows, who: me.name, newId });
const EXPORTS = ['accession', 'bulk', 'box', 'log', 'catalog'];
const text = (v) => { if (typeof v !== 'string' || !v || v.length > 300) throw refuse('invalid', 'The request could not be read.'); return v; };

function runCalls(calls, me) {
  // Researchers have the reading room and nothing else.
  if (me.role === 'researcher') throw refuse('role', 'Researchers use the reading room.');
  if (!Array.isArray(calls) || !calls.length || calls.length > MAX_CALLS) throw refuse('invalid', 'The request could not be read.');
  upgrade();
  tidy();
  const core = Rules.makeCore(repo(), me.name);
  const all = () => calls.map((call) => { try { return { ok: true, result: runCall(call, me, core) }; } catch (x) { return problem(x); } });
  // A page asks for several lists at once. They are read together, so that each tab is opened once.
  const reads = calls.every((c) => Array.isArray(c) && /^(list|get|photos$)/.test(c[0])), work = () => {
    try { locked(() => Rules.useCollections(open('collection').rows())); } catch (x) { return calls.map(() => problem(x)); }
    return all();
  };
  return reads ? locked(work) : work();
}

function runCall(call, me, core) {
  if (!Array.isArray(call) || typeof call[0] !== 'string') throw refuse('invalid', 'The request could not be read.');
  const name = call[0], args = call.slice(1).map((a) => (a === null ? undefined : a)), known = has(CALLS, name) ? CALLS[name] : has(OWN_CALLS, name) ? OWN_CALLS[name] : null;
  if (!known) throw refuse('invalid', 'The request could not be read.');
  if (me.role !== 'admin') guardManual(name, args, me);
  if (me.role === 'volunteer') return asVolunteer(name, args, known, me, core);
  if (me.role !== 'admin' && (known.who === 'admin' || (typeof known.who === 'function' && known.who(...args)))) throw refuse('role', 'Only an admin can do this.');
  if (known.run) return known.run(me, core, ...args);
  if (name === 'exportRows' && !EXPORTS.includes(args[0]) && !has(Rules.KINDS, String(args[0]))) throw refuse('invalid', 'The request could not be read.');
  // Only the answers the forms give are passed on. The first is always the name of something, except for a new accession.
  if (known.count && name !== 'createAccession') args[0] = text(args[0]);
  const result = locked(() => {
    // Staff never saw who gave the material, so what an admin saved there stays.
    if (me.role !== 'admin' && name === 'updateAccession') args[1] = Object.assign({}, args[1], keptOutside(open('accession').find(args[0])));
    if (args[0] === 'sent' && args[2] === 'accept') { const r = open('sent').find(text(args[1])); if (r && r.kind === 'Volunteer') oneName(r.name, r.email, ''); }
    if (args[0] === 'volunteer' && ['createRecord', 'updateRecord'].includes(name)) { const p = args[2] || {}; oneName(p.name, p.email, name === 'updateRecord' ? args[1] : ''); }
    return core[name](...args.slice(0, known.count));
  });
  if (me.role === 'admin') return result;
  if (name === 'listRecords' && args[0] === 'manual') return result.filter((r) => mayRead(me, r));
  return hideOutsiders(args[0] === 'volunteer' ? hidePersonal(name, result) : result);
}

// Who people outside the team are is for admins. Staff work with the accessions without the donor's name, who handed the material
// over or who kept it before, also where a flag or a download would repeat them.
const FROM_OUTSIDE = ['source_name', 'immediate_source', 'custodial_history'];
const KEPT = 'Kept by admins';
const keptOutside = (r) => { const out = {}; FROM_OUTSIDE.forEach((k) => { out[k] = (r && r[k]) || ''; }); return out; };
function hideOutsiders(value) {
  if (Array.isArray(value)) return value.map(hideOutsiders);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  Object.keys(value).forEach((k) => {
    const secret = value[k] && (FROM_OUTSIDE.includes(k) || (k === 'about_title' && value.about_kind === 'accession'));
    out[k] = secret ? KEPT : hideOutsiders(value[k]);
  });
  return out;
}

// ---- The manual. Each chapter says who may read it, and only admins change it. Its pictures follow the chapter.
const CHAPTER = /^MC-\d+$/;
const mayRead = (me, chapter) => me.role === 'admin' || (me.role === 'staff' ? ['Everyone', 'Staff and admins'] : ['Everyone']).includes(chapter && chapter.audience);
function guardManual(name, args, me) {
  const no = () => { throw refuse('role', 'This part of the manual is not open to you.'); };
  if (['getRecord', 'exportRows'].includes(name) && args[0] === 'manual') no();
  if (!['photos', 'addPhoto', 'photoData', 'removePhoto'].includes(name)) return;
  locked(() => {
    const parent = String((name === 'photoData' || name === 'removePhoto' ? (open('photo').find(String(args[0])) || {}).parent : args[0]) || '');
    if (!CHAPTER.test(parent)) return;
    if (name === 'addPhoto' || name === 'removePhoto' || !mayRead(me, open('manual').find(parent))) no();
  });
}

// ---- A volunteer sign-in: job orders, their own reports, the inventory forms, digitization, and photo indexing up to review. What is not named here is refused.
const LISTING = ['folder', 'sheet', 'print', 'av', 'object'];
const SAVING = LISTING.concat('digi');
const OPEN_KINDS = SAVING.concat('job', 'report', 'volunteer', 'guide', 'site', 'collection', 'manual');
const FOR_VOLUNTEERS = {
  me: () => true, saveProfile: () => true, listPeople: () => true, listHeadings: () => true, listAccessions: () => true, getAccession: () => true, listBoxes: () => true, saveBulk: () => true, createBox: () => true, updateBox: () => true,
  photos: (me, parent) => mayPhoto(parent, me), addPhoto: (me, parent) => mayPhoto(parent, me) && !closed(parent) && !/-step-/.test(parent),
  photoData: (me, id) => { const p = open('photo').find(text(id)); return !!p && mayPhoto(p.parent, me); },
  removePhoto: (me, id) => { const p = open('photo').find(text(id)); return !!p && p.added_by === me.name && mayPhoto(p.parent, me) && !closed(p.parent) && !/-step-/.test(p.parent); },
  listRecords: (me, kind) => OPEN_KINDS.includes(kind), getRecord: (me, kind) => SAVING.concat('job').includes(kind),
  createRecord: (me, kind) => SAVING.includes(kind), updateRecord: (me, kind) => SAVING.includes(kind),
  listCatalog: () => true, indexPhoto: () => true, getCatalog: (me, id) => ownIndexed(me).has(text(id)),
  updateCatalog: (me, id) => ownIndexed(me).has(text(id)) && !closed(id), actCatalog: (me, id, key) => key === 'submit' && ownIndexed(me).has(text(id)) && !closed(id),
  actRecord: (me, kind, id, key, input) => kind === 'job' && (key === 'claim' ? !!input && input.volunteer === me.volunteer
    : ['progress', 'handover', 'final'].includes(key) && (open('job').find(text(id)) || {}).holder === me.volunteer),
};
// The photos this person indexed. They can change one until it is sent for review, and again when it comes back. An approved one stays with staff.
function ownIndexed(me) {
  const by = new Set(open('history').rows().filter((l) => l.action === 'Described' && l.by === me.name).map((l) => l.objectid));
  return new Set(open('catalog').rows().filter((r) => r.source_id && by.has(r.objectid)).map((r) => r.objectid));
}
function closed(id) { const r = open('catalog').find(text(id)); return !!r && (!!r.published || !['Draft', 'Sent back'].includes(r.status)); }
const indexing = () => Rules.fieldsOf('index').map((f) => f.name);
const PLACE_IN_CATALOG = ['objectid', 'identifier', 'part_of', 'collection_code', 'status', 'level', 'record_code', 'record_type', 'source_id', 'access_level', 'language', 'rightsstatement', 'version'];
// Of other descriptions they get what is needed to file a photo: its place, its number, and the name of a series or file.
const catalogFor = (r, own) => (own ? Object.assign(only(r, PLACE_IN_CATALOG.concat(indexing())), { own: 'Yes' }, closed(r.objectid) ? { locked: 'Yes' } : {}) : only(r, r.level === 'Item' ? PLACE_IN_CATALOG : PLACE_IN_CATALOG.concat('title')));
// Photos of boxes, listed items, digitization, reports, guides, and what they indexed themselves. Those of accessions, descriptions and everything else stay with staff.
function mayPhoto(parent, me) {
  const id = text(parent);
  return /^g\d+-step-\d+$/.test(id) || CHAPTER.test(id) || ['box', 'job', 'report'].concat(SAVING).some((kind) => !!open(kind).find(id)) || ownIndexed(me).has(id);
}
function asVolunteer(name, args, known, me, core) {
  if (!has(FOR_VOLUNTEERS, name) || !locked(() => FOR_VOLUNTEERS[name](me, ...args))) throw refuse('role', 'This part is for staff.');
  if (known.run) { const out = known.run(me, core, ...args); return name === 'listHeadings' ? out.filter((x) => x.shown !== 'No') : out; }
  if (known.count) args[0] = text(args[0]);
  // They never see the answers meant for staff, so what is saved there stays as it is.
  const at = { createRecord: 2, updateRecord: 2 }[name], old = name === 'updateRecord' && locked(() => open(args[0]).find(text(args[1])));
  if (at && args[at] && typeof args[at] === 'object') args[at] = Object.assign({}, args[at], { restrictions: (old && old.restrictions) || '' });
  // The questions of the indexing form, and nothing else in a description.
  if (name === 'indexPhoto' || name === 'updateCatalog') { const i = name === 'indexPhoto' ? 2 : 1, was = name === 'updateCatalog' ? locked(() => open('catalog').find(args[0])) : {}, said = {}; indexing().forEach((n) => { said[n] = (args[i] && args[i][n]) || ''; }); args[i] = Object.assign({}, was, said); }
  return locked(() => volunteerSees(name, args[0], core[name](...args.slice(0, known.count)), me));
}
// Volunteers keep their own contact details, skills and days up to date. Their name, sign-in, agreement and standing stay with an admin.
function saveProfile(me, core, p, version) {
  if (me.role !== 'volunteer') throw refuse('role', 'An admin changes this under Manage Volunteers.');
  const may = Rules.fieldsOf('profile').map((f) => f.name);
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw refuse('invalid', 'The request could not be read.');
  if (Object.keys(p).some((k) => !may.includes(k))) throw refuse('role', 'Only an admin can change your name, sign-in, agreement or standing.');
  return locked(() => core.updateRecord('volunteer', me.volunteer, Object.assign({}, open('volunteer').find(me.volunteer), p), version));
}
// Nothing about donors, agreements or appraisal, no logs, no one else's report or contact details.
const ABOUT_ACCESSION = ['accession_no', 'collection_code', 'status', 'date_received', 'extent_received', 'condition_on_arrival', 'stage_path', 'version', 'boxes_done', 'boxes_counted'];
const only = (r, names) => { const out = {}; Object.keys(r).forEach((k) => { out[k] = names.includes(k) ? r[k] : ''; }); return out; };
function volunteerSees(name, kind, result, me) {
  if (name === 'listAccessions') return result.map((a) => only(a, ABOUT_ACCESSION));
  if (name === 'getAccession') return Object.assign({}, result, { acc: only(result.acc, ABOUT_ACCESSION), log: [] });
  const forThem = (r) => ('restrictions' in r ? Object.assign({}, r, { restrictions: '' }) : r);
  if (name === 'listCatalog') { const mine = ownIndexed(me); return result.map((r) => catalogFor(r, mine.has(r.objectid))); }
  if (name === 'getCatalog') return { rec: catalogFor(result.rec, true), log: result.log };
  if (name === 'getRecord') return { rec: forThem(result.rec), log: [] };
  if (name === 'listRecords' && kind === 'manual') return result.filter((r) => mayRead(me, r));
  if (name === 'listRecords' && kind === 'volunteer') return result.map((v) => (v.id === me.volunteer ? Object.assign(only(v, ['id', 'version', 'name', 'standing', 'agreement', 'skills', 'days', 'phone', 'other_contact']), { you: 'Yes' }) : only(v, ['id', 'name'])));
  if (name === 'listRecords' && kind === 'report') { const mine = open('job').rows().filter((j) => j.holder === me.volunteer).map((j) => j.id); return result.filter((r) => r.volunteer === me.volunteer || mine.includes(r.parent)); }
  return name === 'listRecords' ? result.map(forThem) : result;
}

// Staff see who can take a job, but not how to reach them or anything else about them.
function hidePersonal(name, result) {
  const KEEP = ['id', 'version', 'name', 'standing', 'agreement'];
  const few = (r) => { const out = {}; Object.keys(r).forEach((k) => { out[k] = KEEP.includes(k) ? r[k] : ''; }); return out; };
  if (name === 'getRecord') return { rec: few(result.rec), log: [] };
  return name === 'exportRows' ? Object.assign({}, result, { rows: result.rows.map(few) }) : result.map(few);
}

// ---- The sheet

let holding = false, opened = null;
function locked(work) {
  if (holding) return work();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT)) throw refuse('busy', 'Someone else is saving. Nothing was saved. Try again in a moment.');
  holding = true;
  opened = null;
  try { const out = work(); SpreadsheetApp.flush(); return out; } finally { holding = false; lock.releaseLock(); }
}


// One tab. Columns are found by the names in row 2, so a moved column still works.
function open(kind) {
  if (!opened) opened = Object.create(null);
  return opened[kind] || (opened[kind] = readTab(kind));
}
function readTab(kind) {
  if (typeof kind !== 'string' || !has(TABS, kind)) throw refuse('invalid', 'The sheet has no such kind of record.');
  const [title, key] = TABS[kind], tab = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(title);
  if (!tab) throw refuse('invalid', 'The tab "' + title + '" is missing from the sheet.');
  const cells = tab.getRange(1, 1, Math.max(tab.getLastRow(), HEAD), tab.getLastColumn()).getDisplayValues();
  const names = cells[HEAD - 1].map((n) => n.trim()), at = names.indexOf(key);
  if (at < 0) throw refuse('invalid', 'Row 2 of the tab "' + title + '" was changed. Put back the column name ' + key + '.');
  const lineOf = new Map();
  for (let i = HEAD; i < cells.length; i++) { const id = cells[i][at].trim(); if (id && !lineOf.has(id)) lineOf.set(id, i); }
  const row = (i) => {
    const r = {};
    names.forEach((n, c) => { if (n) r[n] = cells[i][c]; });
    r[key] = cells[i][at].trim();
    r.version = Number(r.version) || 1;
    return r;
  };
  return {
    title, key, names, tab,
    last: cells.length,
    line: (id) => lineOf.get(id),
    find: (id) => (lineOf.has(id) ? row(lineOf.get(id)) : null),
    at: (i) => (i < cells.length ? row(i) : null),
    rows: () => [...lineOf.values()].map(row),
    remove: (id) => tab.deleteRow(lineOf.get(id) + 1),
  };
}

// How the rules reach the tabs. A tab is read once for each step, and again after something is saved.
function repo() {
  return {
    get: (kind, id) => open(kind).find(String(id)),
    list: (kind, of) => { const by = PARENTS[kind] || 'parent'; return open(kind).rows().filter((r) => !of || r[by] === of); },
    photoCount: (id) => open('photo').rows().filter((p) => p.parent === id).length,
    boxNumbers: (code) => open('box').rows().filter((b) => b.collection_code === code).map((b) => Number(b.box_no)),
    commit: save,
    headings: () => open('heading').rows(),
  };
}

// For headings that change in many records at once. Each column is written in one piece, and versions stay as they are.
function rewriteRows(kind, change) {
  const t = open(kind), changed = new Map();
  for (let i = HEAD; i < t.last; i++) {
    const r = t.at(i), data = r[t.key] ? change(r) : null;
    if (data) Object.keys(data).forEach((n) => { if (!changed.has(n)) changed.set(n, new Map()); changed.get(n).set(i, String(data[n])); });
  }
  changed.forEach((cells, n) => {
    const column = t.names.indexOf(n), lines = [...cells.keys()], from = lines[0], to = lines[lines.length - 1], values = [];
    if (column < 0) throw refuse('invalid', 'The tab "' + t.title + '" has no column named ' + n + '.');
    for (let i = from; i <= to; i++) values.push([cells.has(i) ? cells.get(i) : t.at(i)[n]]);
    if (values.some(([v]) => v.length > MAX_CELL)) throw refuse('invalid', 'An answer in ' + n + ' would be too long for one cell.');
    write(t.tab, from + 1, values, column + 1);
  });
  opened = null;
}

// ---- New tabs and columns that a newer version of the forms needs. They are added once, to the right of what is there.

const LAYOUT = '22';
const MORE_COLUMNS = {
  folder: [['lcsh', 'LC Subject Headings'], ['wanted', 'Headings waiting for an admin'], ['holds', 'What the folder holds'], ['folder_title', 'Title (documents)'], ['doc_type', 'Type (documents)'], ['doc_count', 'Number of documents'],
    ['time_value', 'Time Value'], ['retention_period', 'Retention Period'], ['restrictions', 'Condition or restrictions'],
    ['monitoring', 'Status (monitoring)'], ['encoded_by', 'Encoded By'], ['encode_date', 'Encode Date'], ['entry_no', 'Entry No.']],
  researcher: [['identity', 'How identity was confirmed']],
  sent: [['formats', 'What kinds of material'], ['extent', 'How much there is'], ['years', 'Years covered'], ['ownership', 'Are they yours to give?'], ['condition', 'Condition'], ['restrictions', 'What should stay closed'], ['other', 'Anything else'],
    ['was', 'Status before the waste bin'], ['binned_on', 'Moved to the waste bin on'], ['restored_on', 'Taken out of the waste bin on']],
  request: [['kind', 'Kind of request'], ['visit_on', 'Date of the visit'], ['contact', 'How to reach them'],
    ['was', 'Status before the waste bin'], ['binned_on', 'Moved to the waste bin on'], ['restored_on', 'Taken out of the waste bin on']],
  takedown: [['contact', 'How to reach them']],
  volunteer: [['sign_in', 'May sign in'], ['phone', 'Mobile number'], ['other_contact', 'Another way to reach them']],
  plan: [['storage', 'Where the permanent boxes are']],
  av: [['wanted', 'Headings waiting for an admin']],
  catalog: [['theme', 'General Theme'], ['sub_theme', 'Sub-Theme'], ['lcsh', 'LC Subject Headings'], ['wanted', 'Headings waiting for an admin'], ['organizations', 'Organizations'], ['administration', 'Presidential Administration'], ['notes', 'Notes']],
};
const HEADING_TAB = [['id', 'Heading ID'], ['kind', 'Kind'], ['heading', 'Heading'], ['source', 'Source'], ['uri', 'Library of Congress address'], ['use_for', 'Other spellings'], ['broader', 'Theme above it'], ['related', 'Related headings'], ['note', 'Note'], ['shown', 'Show to researchers'],
  ['updated_by', 'Changed by'], ['updated_at', 'Changed at'], ['version', 'Version']];
const FIRST_SUB_THEMES = ['Protest', 'Event documentation', 'Meeting or conference', 'Strike or picket', 'Portrait', 'Cultural activity']; // what the folder form offered before

// The columns of a tab that this script makes, worded like its form.
const OWN_WORDS = { id: 'ID', parent: 'Belongs to', collection_code: 'Collection', accession_no: 'Accession', status: 'Status', objectid: 'Description ID', wanted: 'Headings waiting for an admin', removed_why: 'Why it was removed', updated_by: 'Changed by', updated_at: 'Changed at', version: 'Version',
  goes_to: 'Series it goes to (ID)', to_check: 'To check', see_also: 'Cross-reference (series ID)', note: 'Note', working_folder: 'Working folder', staging_box: 'Staging box', moved_by: 'Moved by', moved_on: 'Moved on', file: 'Final file', about_kind: 'Kind of record', about_title: 'What it is', flagged_by: 'Flagged by', flagged_on: 'Flagged on', settled_by: 'Settled by', settled_on: 'Settled on', settled_note: 'How it was settled', kind: 'Kind', received_at: 'Received', became: 'What it became', published_on: 'Published on', decided_by: 'Decided by', decided_on: 'Decided on', was: 'Status before the waste bin', binned_on: 'Moved to the waste bin on', restored_on: 'Taken out of the waste bin on', series: 'Series (ID)', number: 'File number' };
function columnsOf(kind) {
  const asked = {};
  if (kind !== 'place') Rules.fieldsOf(kind).forEach((f) => { asked[f.name] = f.label; });
  const start = kind === 'print' ? ['id', 'parent', 'collection_code', 'accession_no', 'status'] : ['id', 'parent'], end = (kind === 'print' ? ['objectid', 'removed_why'] : []).concat('updated_by', 'updated_at', 'version');
  const names = start.concat(kind === 'print' ? Object.keys(asked) : Rules.recordCols(kind).filter((n) => !start.includes(n) && !end.includes(n)), end);
  return names.map((n) => [n, asked[n] || OWN_WORDS[n]]);
}

function upgrade() {
  if (setting('layout') === LAYOUT) return;
  locked(() => {
    if (setting('layout') === LAYOUT) return;
    const book = SpreadsheetApp.getActiveSpreadsheet(), title = TABS.heading[0], looks = (tab, column, count) => {
      try { book.getSheetByName('Boxes').getRange(1, 1, HEAD, 1).copyTo(tab.getRange(1, column, HEAD, count), { formatOnly: true }); } catch (x) { console.warn(x.message); }
    };
    const label = (tab, column, columns) => { looks(tab, column, columns.length); write(tab, 1, [columns.map((c) => c[1]), columns.map((c) => c[0])], column); };
    [[title, HEADING_TAB], [TABS.print[0], columnsOf('print')], [TABS.place[0], columnsOf('place')], [TABS.file[0], columnsOf('file')], [TABS.collection[0], columnsOf('collection')], [TABS.flag[0], columnsOf('flag')]].concat(['manual', 'policy', 'term', 'retrieval', 'permission', 'copy', 'takedown', 'sent', 'post', 'program'].map((k) => [TABS[k][0], columnsOf(k)])).forEach(([name, columns]) => {
      const tab = book.getSheetByName(name) || book.insertSheet(name);
      if (tab.getLastRow() < HEAD) { if (tab.getMaxColumns() < columns.length) tab.insertColumnsAfter(tab.getMaxColumns(), columns.length - tab.getMaxColumns()); label(tab, 1, columns); tab.setFrozenRows(HEAD); }
    });
    opened = null;
    Object.keys(MORE_COLUMNS).forEach((kind) => {
      const t = open(kind), missing = MORE_COLUMNS[kind].filter((c) => !t.names.includes(c[0])), at = t.names.length;
      if (!missing.length) return;
      if (t.tab.getMaxColumns() < at + missing.length) t.tab.insertColumnsAfter(t.tab.getMaxColumns(), at + missing.length - t.tab.getMaxColumns());
      label(t.tab, at + 1, missing);
    });
    opened = null;
    if (!open('heading').rows().length) Rules.makeHeadings({ repo: repo(), remove: removeRows, rewrite: rewriteRows, who: 'The first list', newId }).addHeadings({ kind: 'sub_theme', items: FIRST_SUB_THEMES.map((heading) => ({ heading })) });
    if (!open('heading').rows().some((h) => h.kind === 'location')) Rules.makeHeadings({ repo: repo(), remove: removeRows, rewrite: rewriteRows, who: 'The first list', newId }).addHeadings({ kind: 'location', items: Rules.FIRST_PLACES });
    set('layout', LAYOUT);
  });
}

// ---- The waste bin. Old forms and requests move there the first time the script is used on a day. It needs no timer,
// so it asks for no new permission. A fault here is logged and never stops what someone came to do.
function tidy() {
  const today = new Date().toISOString().slice(0, 10);
  if (setting('tidied') === today) return;
  try {
    locked(() => {
      Rules.makeCore(repo(), 'Automatic cleanup').tidy();
      if (Rules.EMPTY_BIN) emptyBin(today);
      set('tidied', today);
    });
  } catch (x) { console.error(x.stack || x.message); }
}
// What has been in the bin for six months is deleted, with its lines in the history. The forms cannot bring it back.
function emptyBin(today) {
  opened = null;
  const before = Rules.daysBefore(today, Rules.BIN_DAYS), events = [];
  ['sent', 'request'].forEach((kind) => {
    const gone = open(kind).rows().filter((r) => r.status === 'Binned' && r.binned_on && r.binned_on <= before).map((r) => r.id);
    if (!gone.length) return;
    open('event').rows().forEach((e) => { if (gone.some((id) => e.parent === kind + ':' + id)) events.push(e.id); });
    removeRows(kind, gone);
  });
  if (events.length) removeRows('event', events);
  opened = null;
}

// ---- The Library of Congress. Only the words that an admin types are sent there, and nothing about a record.

// Places are in both files: cities and provinces under names, streets and rivers under subjects.
const LC_FROM = { lcsh: ['subjects'], people: ['names'], organizations: ['names'], location: ['names', 'subjects'] };
const lcAddress = (file, words, way, count) => ({ url: 'https://id.loc.gov/authorities/' + file + '/suggest2?q=' + encodeURIComponent(words) + '&searchtype=' + way + '&count=' + count, muteHttpExceptions: true });
function askLc(kind, requests) {
  let answers;
  try { answers = UrlFetchApp.fetchAll(requests).map((res) => { if (res.getResponseCode() !== 200) throw new Error('code ' + res.getResponseCode()); return JSON.parse(res.getContentText()); }); }
  catch (x) { console.warn(x.message); throw refuse('invalid', 'The Library of Congress did not answer. Try again in a moment.'); }
  return answers.map((a) => Rules.fromLc(kind, a));
}
const lcKind = (kind) => { if (typeof kind !== 'string' || !has(LC_FROM, kind)) throw refuse('invalid', 'Only LC Subject Headings, names and places come from the Library of Congress.'); return kind; };

function searchLc(me, core, kind, words) {
  const q = text(words).trim(), found = askLc(lcKind(kind), LC_FROM[kind].flatMap((file) => [lcAddress(file, q, 'leftanchored', 15), lcAddress(file, q, 'keyword', 15)])), out = new Map();
  found.forEach((list) => list.forEach((h) => { if (!out.has(h.uri)) out.set(h.uri, h); }));
  return [...out.values()].slice(0, 25);
}

// For a pasted list: the LC heading that has exactly these words, or null.
function matchLc(me, core, kind, list) {
  if (!Array.isArray(list) || !list.length || list.length > 40) throw refuse('invalid', 'The request could not be read.');
  const names = list.map((w) => text(w).trim()), is = Rules.plain;
  const files = LC_FROM[lcKind(kind)], found = askLc(kind, names.flatMap((w) => files.map((file) => lcAddress(file, w, 'leftanchored', 10))));
  return names.map((name, i) => {
    const q = is(name), hits = found.slice(i * files.length, (i + 1) * files.length).flat();
    return hits.find((h) => is(h.heading) === q) || hits.find((h) => is(h.found) === q || Rules.words(h.use_for).some((w) => is(w) === q)) || null;
  });
}

// Only for undoing an import. Rows that follow each other are deleted together, from the bottom up.
function removeRows(kind, ids) {
  const t = open(kind), lines = [...ids].map((id) => t.line(id)).filter((i) => i !== undefined).sort((a, b) => b - a);
  for (let i = 0; i < lines.length;) {
    let n = 1;
    while (i + n < lines.length && lines[i + n] === lines[i] - n) n++;
    t.tab.deleteRows(lines[i + n - 1] + 1, n);
    i += n;
  }
  opened = null;
}

// Everything is checked before the first cell is written, because a sheet cannot undo half a save.
function save(ops) {
  const tabs = Object.create(null), work = new Map();
  opened = null;
  ops.forEach((o) => {
    const { op, kind, id, data } = o, t = tabs[kind] || (tabs[kind] = open(kind));
    if (!id || id !== id.trim() || id.length > 200) throw refuse('invalid', 'That ID cannot be used.');
    if (op === 'update' && LOGS.includes(kind)) throw refuse('invalid', 'The logs cannot be changed.');
    const slot = kind + '\n' + id, before = work.has(slot) ? work.get(slot).row : t.find(id);
    if (op === 'insert' && before) throw Object.assign(refuse('taken', id + ' is already used.'), { taken: true });
    if (op === 'update' && (!before || before.version !== o.version)) throw refuse('changed', 'Someone else saved this record at the same moment. Reload and try again.');
    const row = Object.assign({}, before);
    Object.keys(data).forEach((n) => {
      if (n === 'version') return;
      if (!t.names.includes(n)) throw refuse('invalid', 'The tab "' + t.title + '" has no column named ' + n + '.');
      row[n] = data[n] === null || data[n] === undefined ? '' : String(data[n]);
      if (row[n].length > MAX_CELL) throw refuse('invalid', 'The answer in ' + n + ' is too long for one cell.');
    });
    row[t.key] = id;
    row.version = op === 'insert' ? 1 : before.version + 1;
    const fresh = (work.has(slot) ? work.get(slot).fresh : []).concat(Object.keys(data).filter((n) => n !== t.key), 'version');
    work.set(slot, { kind, id, row, fresh });
  });
  const added = Object.create(null);
  work.forEach(({ kind, id, row, fresh }) => {
    const t = tabs[kind], values = t.names.map((n) => (n && n in row ? String(row[n]) : ''));
    if (t.line(id) === undefined) { (added[kind] || (added[kind] = [])).push(values); return; }
    // Only the changed cells are written, so columns that PLMA adds by hand stay as they are.
    for (let c = 0; c < t.names.length; c++) {
      const from = c;
      while (c < t.names.length && t.names[c] && fresh.includes(t.names[c])) c++;
      if (c > from) write(t.tab, t.line(id) + 1, [values.slice(from, c)], from + 1);
    }
  });
  Object.keys(added).forEach((kind) => write(tabs[kind].tab, tabs[kind].last + 1, added[kind]));
  opened = null;
}

// Written as text, never as typed: an answer starting with = must not run as a formula, and 2026.001 must keep its zeros.
// Sheets reads an apostrophe at the start as "this is text" and does not keep it. Without one it turns +63 into =+63.
const asText = (v) => (/^[=+\-@']/.test(v) ? "'" + v : v);
function write(tab, line, rows, column = 1, mark = asText) {
  const more = line + rows.length - 1 - tab.getMaxRows();
  if (more > 0) tab.insertRowsAfter(tab.getMaxRows(), more + 100);
  tab.getRange(line, column, rows.length, rows[0].length).setNumberFormat('@')
    .setRichTextValues(rows.map((r) => r.map((v) => SpreadsheetApp.newRichTextValue().setText(mark(v)).build())));
}

// ---- Photos go in one private folder, made by this script. It can open only the files it made itself.
// Google ties those files to the person who made them, so only the owner of the folder can use it.

function photoFolder() {
  const me = Session.getEffectiveUser().getEmail(), owner = setting('photo_owner'), saved = setting('photo_folder');
  if (owner && owner !== me) throw refuse('invalid', 'Photos can only be opened and added on the website.');
  if (!owner) set('photo_owner', me);
  if (saved) { try { if (!Drive.Files.get(saved, { fields: 'id,trashed' }).trashed) return saved; } catch (x) { console.warn('The photo folder is gone. Making a new one.'); } }
  const made = Drive.Files.create({ name: 'PLMA records: photos', mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' });
  set('photo_folder', made.id);
  return made.id;
}
function bin(fileId) { try { Drive.Files.update({ trashed: true }, fileId); } catch (x) { console.warn('A photo file could not be moved to the trash: ' + x.message); } }

const photoGone = () => refuse('invalid', 'That photo is gone.');

function photoData(row) {
  if (!row || !/^[\w-]+$/.test(row.drive_file_id || '')) throw photoGone();
  const owner = setting('photo_owner');
  if (owner && owner !== Session.getEffectiveUser().getEmail()) throw refuse('invalid', 'Photos can only be opened and added on the website.');
  const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + row.drive_file_id + '?alt=media', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw photoGone();
  return Utilities.base64Encode(res.getContent());
}

function addPhoto(me, core, parent, name, data) {
  if (typeof data !== 'string' || data.length > MAX_PHOTO || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(data)) throw refuse('invalid', 'That photo could not be saved. Use a JPEG or PNG.');
  locked(() => core.photoParent(text(parent)));
  const id = newId(), title = String(name || 'photo').slice(0, 120);
  const file = Drive.Files.create({ name: id + '.jpg', mimeType: 'image/jpeg', parents: [photoFolder()] }, Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', id + '.jpg'), { fields: 'id' });
  try {
    locked(() => {
      const owner = core.photoParent(parent);
      save([{ op: 'insert', kind: 'photo', id, data: { parent, name: title, drive_file_id: file.id, added_by: me.name, added_at: new Date().toISOString() } }]);
      core.logPhoto(owner, 'Photo added', parent + ': ' + title);
    });
  } catch (x) { bin(file.id); throw x; }
  return { id, name: title, parent };
}

function removePhoto(me, core, id) {
  const gone = locked(() => {
    const tab = open('photo'), row = tab.find(text(id));
    if (!row) throw photoGone();
    const owner = core.photoParent(row.parent);
    tab.remove(id);
    opened = null;
    core.logPhoto(owner, 'Photo removed', row.parent + ': ' + row.name);
    return row.drive_file_id;
  });
  if (gone) bin(gone);
}

// ---- What the public pages may show. The website asks for this, so the Sheet itself stays private.

const PUBLIC_COLUMNS = ['objectid', 'part_of', 'collection_code', 'identifier', 'level', 'record_type', 'title', 'date', 'date_estimated', 'bulk_dates', 'extent', 'creator', 'archival_history', 'bio_history',
  'abstract', 'description', 'arrangement', 'administration', 'subject', 'location', 'language', 'rights', 'rightsstatement', 'legacy_id', 'sheet_id', 'frame_no', 'access_level'];

// The approved wording of each record that is Public, with every level above it. One unreadable record stops the whole
// answer, because the website would take a missing record off its pages.
function shownRecords() {
  const rows = open('catalog').rows(), byId = new Map();
  if (!rows.length) throw refuse('empty', 'There are no descriptions in the Sheet, so the public pages stay as they are.');
  rows.filter((r) => r.published).forEach((row) => {
    let p;
    try { p = JSON.parse(row.published); } catch (x) { p = null; }
    if (!p || p.objectid !== row.objectid || typeof p.access_level !== 'string') throw refuse('unreadable', 'An approved description could not be read, so the public pages stay as they are.');
    // A limit typed straight into the tab counts at once.
    if (row.access_level !== 'Public') p.access_level = row.access_level || 'Staff only';
    byId.set(p.objectid, p);
  });
  return new Map([...byId].filter(([, p]) => !Rules.hiddenBecause(p, byId)));
}

function publicRecords() {
  const shown = shownRecords(), pictures = {}, list = setting('layout') === LAYOUT ? open('heading').rows() : [];
  const approved = [...shown.values()].map((p) => {
    const out = {};
    PUBLIC_COLUMNS.forEach((c) => { out[c] = String(p[c] === undefined || p[c] === null ? '' : p[c]); });
    if (!shown.has(out.sheet_id)) out.sheet_id = out.frame_no = '';
    return out;
  });
  const headings = Rules.publicHeadings(list, approved, (id) => shown.get(id));
  open('photo').rows().sort((a, b) => (a.added_at < b.added_at ? -1 : 1)).forEach((p) => { if (shown.has(p.parent) && !has(pictures, p.parent)) pictures[p.parent] = p.id; });
  return Object.assign({ approved, headings, pictures }, entries());
}

// The published news, announcements and public programs. Their tabs are there once the forms have been used.
function entries() {
  const out = {};
  if (setting('layout') !== LAYOUT) return out;
  const photos = open('photo').rows(), add = (name, kind, columns) => { const list = Rules.publicEntries(open(kind).rows(), columns, photos); if (list.length) out[name] = list; };
  add('posts', 'post', Rules.POST_COLUMNS);
  add('programs', 'program', Rules.PROGRAM_COLUMNS);
  return out;
}

function publicPicture(id) {
  const photo = open('photo').find(id);
  const { posts = [], programs = [] } = entries(), posted = posts.concat(programs).some((e) => e.photos.includes(id));
  if (!photo || !(posted || shownRecords().has(photo.parent))) throw photoGone();
  return { data: photoData(photo) };
}

// ---- Staff list and sign-in. The list and the sessions are kept in the script's settings, not in a tab.

const ROLES = ['admin', 'staff'];
const setting = (name) => PropertiesService.getScriptProperties().getProperty(name);
const set = (name, value) => PropertiesService.getScriptProperties().setProperty(name, value);
const staffList = () => JSON.parse(setting('staff') || '{}');
const clean = (email) => String(email || '').trim().toLowerCase();
const admins = (list) => Object.keys(list).filter((e) => list[e].role === 'admin');

function onStaff(email) {
  const list = staffList(), at = clean(email);
  if (!at || !has(list, at)) return outsider(at);
  return { email: at, name: list[at].name, role: list[at].role };
}

// Not on the staff list: a volunteer, or else an approved researcher.
function outsider(at) {
  let volunteer = null, held = null;
  try { volunteer = volunteerWith(at); } catch (x) { held = x; }
  const found = volunteer || researcherWith(at);
  if (found) return found;
  throw held || refuse('signin', (at || 'This Google account') + ' is not on the staff list. Ask an admin to add it under Staff accounts. Researchers are let in once an admin approves them.');
}

// Researchers sign in while their entry under Access > Researchers is approved, the terms are signed and the end date has not passed.
function researcherWith(email) {
  if (!email) return null;
  upgrade();
  const today = new Date().toISOString().slice(0, 10);
  const r = locked(() => open('researcher').rows().find((x) => clean(x.email) === email && x.status === 'Approved' && x.agreement === 'Signed' && !(x.access_until && x.access_until < today)));
  return r ? { email, name: r.name, role: 'researcher', until: r.access_until || '' } : null;
}

// Volunteers sign in through their entry under Manage Volunteers. It is read on every request, so a change there counts at once.
function volunteerWith(email) {
  if (!email) return null;
  upgrade();
  const v = locked(() => open('volunteer').rows().find((r) => clean(r.email) === email));
  if (!v) return null;
  if (v.sign_in !== 'Yes' || v.standing !== 'Active' || v.agreement !== 'Signed') throw refuse('signin', email + ' cannot sign in yet. An admin opens it under Manage Volunteers, once the confidentiality agreement is signed.');
  locked(() => oneName(v.name, email, v.id)); // also when a name was typed in the tab
  return { email, name: v.name, role: 'volunteer', volunteer: v.id };
}

// The history goes by name, so two people never share one. Someone who is both staff and volunteer has one Google account.
function oneName(name, email, volunteer) {
  const same = (n) => String(n || '').trim().toLowerCase() === String(name || '').trim().toLowerCase(), list = staffList(), at = clean(email);
  if (Object.keys(list).some((e) => e !== at && same(list[e].name)) || open('volunteer').rows().some((v) => v.id !== volunteer && clean(v.email) !== at && same(v.name))) throw refuse('invalid', 'Someone else among the staff or volunteers has this name. The history shows only names, so make them different.');
}

function listStaff() {
  const list = staffList();
  return Object.keys(list).map((email) => ({ email, name: list[email].name, role: list[email].role })).sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

function saveStaff(p) {
  const email = clean(p && p.email), name = String((p && p.name) || '').trim(), role = p && p.role;
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) || email.length > 120) throw refuse('invalid', 'Enter the full email address of the Google account.');
  if (!name || name.length > 80 || /[<>&"\n]/.test(name)) throw refuse('invalid', 'Enter a name of up to 80 letters, without < > & or quotation marks.');
  if (!ROLES.includes(role)) throw refuse('invalid', 'Pick a role.');
  return locked(() => {
    const list = staffList();
    oneName(name, email, '');
    if (role !== 'admin' && admins(list).join() === email) throw refuse('invalid', 'This is the only admin. Make someone else an admin first.');
    list[email] = { name, role };
    set('staff', JSON.stringify(list));
    return listStaff();
  });
}

function removeStaff(address) {
  const email = clean(address);
  return locked(() => {
    const list = staffList();
    if (!has(list, email)) throw refuse('invalid', email + ' is not on the staff list.');
    if (admins(list).join() === email) throw refuse('invalid', 'This is the only admin. Make someone else an admin first.');
    delete list[email];
    set('staff', JSON.stringify(list));
    return listStaff();
  });
}

const sessionName = (token) => 'sess_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8));

// Google gives the website a signed note that says who signed in. It is checked with Google before anyone is let in.
function signIn(idToken) {
  const client = setting('google_client_id');
  if (!client) throw refuse('setup', 'Google sign-in is not set up yet. In the Sheet, open PLMA > Set up staff sign-in.');
  if (typeof idToken !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken) || idToken.length > 5000) throw refuse('invalid', 'The request could not be read.');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + idToken, { muteHttpExceptions: true });
  let t;
  try { t = JSON.parse(res.getContentText()); } catch (x) { t = null; }
  const good = res.getResponseCode() === 200 && t && t.aud === client && ['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) && String(t.email_verified) === 'true' && Number(t.exp) * 1000 > Date.now();
  if (!good) throw refuse('signin', 'Google could not confirm this sign-in. Try again.');
  const me = onStaff(t.email);
  return Object.assign(newSession(me.email, SESSION_DAYS), { name: me.name, role: me.role });
}

function newSession(email, days) {
  const session = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''), ends = new Date(Date.now() + days * 864e5).toISOString();
  forgetOldSessions();
  set(sessionName(session), JSON.stringify({ email, ends }));
  return { session, ends };
}

function signOut(session) { if (typeof session === 'string') PropertiesService.getScriptProperties().deleteProperty(sessionName(session)); return {}; }

function forgetOldSessions() {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties(), now = new Date().toISOString();
  Object.keys(all).filter((k) => k.startsWith('sess_') && !(JSON.parse(all[k]).ends > now)).forEach((k) => props.deleteProperty(k));
}

// The staff list is read on every request, so a removed person or a changed role counts at once.
function sessionUser(session) {
  const saved = typeof session === 'string' && /^[0-9a-f]{64}$/.test(session) && setting(sessionName(session)), s = saved && JSON.parse(saved);
  if (!s || !(s.ends > new Date().toISOString())) throw refuse('signin', 'Your sign-in has ended. Sign in again.');
  return onStaff(s.email);
}

// ---- The PLMA menu in the sheet

function onOpen() {
  SpreadsheetApp.getUi().createMenu('PLMA').addItem('Open the archive', 'openArchive').addItem('New accession record', 'openAccession').addItem('Overview', 'openProcessing').addItem('Descriptions', 'openDescriptions').addItem('Volunteer program', 'openProgram')
    .addSeparator().addItem('Subject headings', 'openHeadings').addItem('Import an old inventory', 'openImport').addItem('Staff accounts', 'openStaff').addItem('Set up staff sign-in', 'setupSignIn').addItem('Check the setup', 'checkSetup').addSeparator().addItem('Send me a test notice', 'sendTestNotice').addItem('Email notices on or off', 'switchNotices').addToUi();
}
function openArchive() { showForms('home'); }
function openAccession() { showForms('flow'); }
function openProcessing() { showForms('proc'); }
function openDescriptions() { showForms('desc'); }
function openProgram() { showForms('tasks'); }
function openHeadings() { showForms('headings'); }
function openImport() { showForms('import'); }
function openStaff() { showForms('staff'); }

function showForms(page) {
  let way;
  try {
    const me = onStaff(Session.getEffectiveUser().getEmail());
    PropertiesService.getUserProperties().setProperty('name', me.name); // for what this person types straight into the tabs
    way = { address: WEB_APP, session: newSession(me.email, WINDOW_DAYS).session };
  } catch (x) { way = { problem: problem(x).message }; }
  const html = HtmlService.createHtmlOutputFromFile('Form').append('<script>PLMA.open("' + page + '", ' + JSON.stringify(way).replace(/</g, '\\u003c') + ')</script>').setWidth(1240).setHeight(800);
  SpreadsheetApp.getUi().showModalDialog(html, 'Philippine Labor Movement Archive');
}

// The first admin is whoever runs this first, so the owner of the Sheet should do it before sharing it.
function setupSignIn() {
  const ui = SpreadsheetApp.getUi(), asked = (title, about) => { const a = ui.prompt(title, about, ui.ButtonSet.OK_CANCEL); return a.getSelectedButton() === ui.Button.OK ? a.getResponseText().trim() : null; };
  const email = Session.getEffectiveUser().getEmail();
  if (!admins(staffList()).length) {
    const name = asked('First admin', 'You are the first admin, with the Google account ' + email + '. Type your name as it should appear in the history.');
    if (name === null) return;
    try { saveStaff({ email, name, role: 'admin' }); } catch (x) { ui.alert(x.message); return; }
  } else if (!admins(staffList()).includes(clean(email))) { ui.alert('Only an admin can change this.'); return; }
  // The access keys of the first version are not used any more.
  const props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).filter((k) => k.startsWith('key_')).forEach((k) => props.deleteProperty(k));
  const now = setting('google_client_id'), id = asked('Google sign-in for the website', 'Paste the Client ID from Google. It ends in .apps.googleusercontent.com.' + (now ? '\n\nNow: ' + now + '\nLeave this empty to keep it.' : '\n\nYou can leave this empty for now. The forms in this Sheet work without it.'));
  if (id && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) { ui.alert('That is not a Client ID. It should end in .apps.googleusercontent.com. Nothing was changed.'); return; }
  if (id) set('google_client_id', id);
  ui.alert(id || now ? 'Staff sign-in is set up. Add people under PLMA > Staff accounts.' : 'You are an admin now, and the forms in this Sheet work. Run this again when you have the Client ID, so that people can sign in on the website.');
}

// Checks the tabs, then writes awkward answers to a spare tab and one small file to Drive, and removes both.
function setupProblems() {
  const book = SpreadsheetApp.getActiveSpreadsheet(), out = [];
  Object.keys(TABS).forEach((kind) => { try { const t = open(kind); if (!t.names.includes('version')) out.push('The tab "' + t.title + '" has no version column.'); } catch (x) { out.push(x.message); } });
  try { HtmlService.createHtmlOutputFromFile('Form'); } catch (x) { out.push('The file Form is missing from Apps Script.'); }
  const hard = ['=1+1', '=SUM(', '+63', '+63 912 000 0000', '+ added', '-5', '- a list', '@home', "'quoted", "''twice", "'80s", '001', '2026.001', '2026-12-01', '1/2', 'TRUE', '198X', 'two\nlines', 'Ñ ñ é', ''];
  const spare = book.insertSheet('PLMA check ' + Utilities.getUuid().slice(0, 8));
  try {
    write(spare, 1, [hard]);
    write(spare, 2, [hard], 1, (v) => v);
    SpreadsheetApp.flush();
    const range = spare.getRange(1, 1, 2, hard.length), [seen, plain] = range.getDisplayValues(), formulas = range.getFormulas()[0];
    hard.forEach((v, i) => { if (seen[i] !== v || formulas[i]) out.push('The sheet changed the answer ' + JSON.stringify(v) + ' to ' + JSON.stringify(seen[i]) + (formulas[i] ? ' and runs it as a formula' : '') + '. Written the plain way it becomes ' + JSON.stringify(plain[i]) + '.'); });
  } finally { book.deleteSheet(spare); }
  try {
    const bytes = [1, 2, 3, 100], file = Drive.Files.create({ name: 'plma-check.bin', parents: [photoFolder()] }, Utilities.newBlob(bytes, 'application/octet-stream', 'plma-check.bin'), { fields: 'id' });
    const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + file.id + '?alt=media', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200 || res.getContent().join() !== bytes.join()) out.push('Photos can be saved in Drive but not opened again.');
    bin(file.id);
  } catch (x) { out.push('Photos cannot be saved in Drive: ' + x.message); }
  return out;
}

function checkSetup() {
  try { PropertiesService.getScriptProperties().deleteProperty('layout'); upgrade(); } catch (x) { console.warn(x.message); }
  const wrong = setupProblems();
  SpreadsheetApp.getUi().alert(wrong.length ? 'Something needs fixing. Please send this list to Claude. It has no records in it:\n\n' + wrong.join('\n') : 'Everything works. The script can use the sheet and its photo folder.');
}

// ---- Typing straight into the tabs. Google runs this after each change made by hand, never after a form is saved.
// It keeps the history complete, and sends a changed description back to review.

function onEdit(e) {
  const tab = e.range.getSheet(), kind = Object.keys(TABS).find((k) => TABS[k][0] === tab.getName());
  if (!kind) return;
  const book = SpreadsheetApp.getActiveSpreadsheet(), tell = (words) => book.toast(words, 'PLMA', 10);
  const first = Math.max(e.range.getRow(), HEAD + 1), last = e.range.getRow() + e.range.getNumRows() - 1;
  if (e.range.getRow() <= HEAD) tell('The first two rows name the columns. Press Ctrl+Z to undo a change there, or the forms will stop working.');
  if (last < first) return;
  if (kind === 'heading') { tell('Change headings under PLMA > Subject headings, so that the records follow. Press Ctrl+Z to undo this change.'); return; }
  if (LOGS.includes(kind) || kind === 'photo') { tell('This tab is filled in by the forms. Press Ctrl+Z to undo the change.'); return; }
  if (last - first >= 200) { tell('That is too many rows to log at once. Press Ctrl+Z, then change up to 200 rows at a time.'); return; }
  let name = '';
  try { name = PropertiesService.getUserProperties().getProperty('name') || ''; } catch (x) { console.warn(x.message); }
  try {
    locked(() => {
      const t = open(kind), from = e.range.getColumn() - 1, touched = t.names.slice(from, from + e.range.getNumColumns()).filter(Boolean);
      if (touched.some((n) => [t.key, 'published', 'version'].includes(n))) tell('The columns ' + t.key + ', published and version are filled in by the forms. Press Ctrl+Z to undo a change there.');
      const by = name || 'Typed in the Sheet', at = new Date().toISOString(), ops = [];
      for (let line = first; line <= last; line++) {
        const r = t.at(line - 1);
        if (!r) continue;
        if (!r[t.key]) { if (touched.some((n) => r[n])) tell('This row has no ID yet, so the forms cannot see it. Add new records with PLMA > Open the archive.'); continue; }
        const id = r[t.key], data = { updated_by: by, updated_at: at }, notes = 'Changed: ' + touched.join(', ');
        if (kind === 'catalog' && r.status === 'Approved' && !touched.includes('status')) data.status = 'Submitted for review';
        ops.push({ op: 'update', kind, id, version: r.version, data });
        if (kind === 'catalog') ops.push({ op: 'insert', kind: 'history', id: newId(), data: { objectid: id, at, action: 'Edited in the Sheet', notes, by } });
        else if (r.accession_no) ops.push({ op: 'insert', kind: 'log', id: newId(), data: { accession_no: r.accession_no, at, action: 'Edited in the Sheet', notes: (id === r.accession_no ? '' : id + '. ') + notes, by } });
        else ops.push({ op: 'insert', kind: 'event', id: newId(), data: { parent: kind + ':' + id, at, action: 'Edited in the Sheet', notes, by } });
      }
      const asks = ['folder', 'av', 'catalog'].includes(kind) ? Rules.headingFields(kind).filter((f) => touched.includes(f.name)) : [];
      if (asks.length && setting('layout') === LAYOUT) {
        const find = Rules.finder(open('heading').rows()), off = [];
        for (let line = first; line <= last; line++) { const r = t.at(line - 1); if (r) asks.forEach((f) => Rules.words(r[f.name]).forEach((w) => { if (!Rules.findFor(find, f, w)) off.push(w); })); }
        if (off.length) tell('Not on the list of subject headings: ' + off.slice(0, 5).join('; ') + '. Researchers will not see it.');
      }
      if (ops.length) save(ops);
    });
  } catch (x) { tell('This change could not be added to the history: ' + (x.code ? x.message : 'try again.')); console.error(x.message); }
}
