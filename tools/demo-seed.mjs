// Made-up records for the demo, one or more in every module, put in through the same calls the forms make.
import fs from 'node:fs';
import { fakeGoogle } from '../test/fake-google.js';
import { fieldsOf } from '../public/fields.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url));
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const picture = (name) => read(`practice/media/${name}.jpg`).toString('base64');
const AGREE = 'Yes, PLMA may use these answers to reply to me';

export function seed() {
  const g = fakeGoogle(); g.answers.push('Demo Admin', '1-demo.apps.googleusercontent.com'); g.run('setupSignIn()');
  const ask = (...c) => { const r = g.form(c)[0]; if (r?.ok !== true) throw new Error(`${c[0]} ${c[1]}: ${JSON.stringify(r)}`); return r.result; };

  // The same made-up records as the tests and the practice copy, typed straight into their tabs.
  const samples = JSON.parse(read('test/sheet-samples.json')).db, PRACTICE = { catalog: ['catalog', 'objectid'], catalog_log: ['history', 'id'] };
  for (const { path, data } of JSON.parse(read('practice/sample-descriptions.json'))) {
    const [folder, id] = path.split('/'), [kind, key] = PRACTICE[folder] || [];
    if (kind) samples[kind] = [...samples[kind].filter((r) => r[key] !== (data[key] || id)), { ...data, [key]: data[key] || id }];
  }
  delete samples.photo;
  ask('listHeadings'); // makes the tabs and columns that are added by the script
  for (const [kind, rows] of Object.entries(samples)) {
    const names = g.run(`open('${kind}').names`), tab = g.tabs.get(g.run(`TABS['${kind}'][0]`));
    rows.forEach((r) => tab.grid.push(names.map((n) => String(r[n] ?? ''))));
  }

  // Fill the required answers of a form that a sample does not give.
  const full = (form, given) => {
    const out = { ...given };
    for (const f of fieldsOf(form)) {
      if (out[f.name] !== undefined || !f.required) continue;
      const first = f.options?.[0];
      out[f.name] = f.type === 'person' ? 'Demo Admin' : first ? (Array.isArray(first) ? first[0] : first) : f.type === 'date' ? day(0) : f.type === 'int' || f.type === 'num' ? '1' : f.type === 'email' ? 'sample@example.org' : 'Made-up sample';
    }
    return out;
  };
  const add = (kind, data, parent = '') => ask('createRecord', kind, parent, full(kind, data));

  for (const a of [{ collection_code: 'BB', source_name: 'Made-up Photographer', extent_received: '2 boxes of prints' }, { collection_code: 'EILER', source_name: 'Made-up Institute', extent_received: '12 tapes' }]) {
    ask('createAccession', full('accession', { deed_of_gift: 'Signed', initial_access: 'Staff only', ...a }));
  }
  add('volunteer', { name: 'Made-up Volunteer', email: 'new.volunteer@example.org', agreement: 'Signed', standing: 'Active', sign_in: 'No' });
  add('job', { title: 'Sample job: scan the contact sheets', collection_code: 'BB', stage: '5. Digitization', instructions: 'Made-up instructions.', site: 'plma', focal: 'Demo Admin', due: day(14) });
  add('researcher', { name: 'Made-up Researcher', email: 'new.researcher@example.org', purpose: 'A made-up thesis on union history.' });
  add('request', { date_asked: day(-3), researcher: 'Made-up Researcher', purpose: 'Photographs of a 1985 march (made up).' });
  ask('updateRecord', 'policy', 'policy', { text: 'Made-up access policy.\nRecords are open unless a donor or a person’s safety needs them closed.' }, null);
  add('term', { accession_no: '2026.001', restriction: 'Letters stay closed (made up).', ends_on: day(900) });
  add('retrieval', { box: 'KMU-BOX-001' });
  add('permission', { researcher: 'Made-up Researcher' });
  add('copy', { researcher: 'Made-up Researcher' });
  add('takedown', { from_name: 'Made-up Person', about: 'PH PLMA/KMU', reason: 'A made-up reason.' });
  add('flag', { about: 'KMU-BOX-001', flag: fieldsOf('flag').find((f) => f.name === 'flag').options[0], reason: 'Made-up reason.' });

  // A made-up researcher who is approved and signed in, and one description that only researchers and the team may read.
  const reader = add('researcher', { name: 'Made-up Approved Researcher', email: 'reader@example.org', agreement: 'Signed', purpose: 'A made-up study of union leaflets.' });
  ask('actRecord', 'researcher', reader, 'approve', {}, 1);
  const top = g.ask({ what: 'public' }).approved.find((r) => r.level === 'Fonds' && r.collection_code === 'KMU');
  const closed = ask('createCatalog', top.objectid, full('catalog', { level: 'File', record_code: 'DEMOR', title: 'Sample: meeting notes, for researchers (made up)', date: '1987', access_level: 'Approved researchers', description: 'Made-up example of a record that the public pages leave out.' }));
  const id = closed.id || closed;
  ask('actCatalog', id, 'submit', '', 1); ask('actCatalog', id, 'approve', '', 2);
  ask('addPhoto', id, 'p4', picture('p4'));
  g.tokens['r.r.r'] = { aud: '1-demo.apps.googleusercontent.com', iss: 'https://accounts.google.com', email: 'reader@example.org', email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 3600) };
  const me = g.post({ fn: 'signIn', idToken: 'r.r.r' });
  if (!me.session) throw new Error('reader: ' + JSON.stringify(me));
  g.reader = me.session;
  // Kept under the name the demo's stand-in gives it (site/demo/runtime.js), and for as long as the demo is up.
  g.props.set('sess_' + Buffer.from(me.session).toString('base64'), JSON.stringify({ email: 'reader@example.org', ends: '2100-01-01T00:00:00.000Z' }));

  // What came in from the forms on the public pages.
  const send = (form, values) => { const r = g.post({ fn: 'send', form, values: { agree: AGREE, ...values } }); if (!r.ok) throw new Error(`${form}: ${JSON.stringify(r)}`); return r.number; };
  send('donation', { name: 'Made-up Donor', email: 'donor@example.org', purpose: 'Photographs and leaflets from a made-up local union, kept by my late aunt.', formats: 'Photographs (prints)', extent: '2 boxes', years: '1984 to 1992', relation: 'Family', ownership: 'Yes', condition: 'None that I know of' });
  const no = send('donation', { name: 'Made-up Second Donor', email: 'second@example.org', purpose: 'Made-up: a set of old computer magazines.', extent: '1 box', ownership: 'Yes' });
  ask('actRecord', 'sent', no, 'decline', { note: 'Outside what the archive collects (made up).' }, 1);
  send('volunteer', { name: 'Made-up Applicant', email: 'applicant@example.org', purpose: 'I would like to help list boxes.' });
  send('researcher', { name: 'Made-up Student', email: 'student@example.org', purpose: 'A made-up study.' });
  send('visit', { name: 'Made-up Visitor', email: 'visitor@example.org', place: 'PLMA Office', visit_on: day(10), visitors: '2', purpose: 'To see photographs.' });

  const publish = (kind, data, pictures) => {
    const id = add(kind, data);
    pictures.forEach((p) => ask('addPhoto', id, p, picture(p)));
    return id;
  };
  const live = (kind, data, pictures = []) => ask('actRecord', kind, publish(kind, data, pictures), 'publish', {}, 1);
  live('post', { type: 'Announcement', date: day(-2), title: 'Sample announcement: reading room days', body: '<p>Made-up example. The reading room opens on <strong>weekdays</strong>, by appointment.</p>' });
  live('post', { type: 'News', date: day(-20), title: 'Sample news: boxes received', body: '<p>Made-up example. Two boxes of prints arrived and are being listed.</p>' }, ['p3']);
  live('program', { title: 'Sample forum on union history', type: 'Forum or talk', date_start: day(-40), time: '2 PM to 5 PM', venue: 'Balai Obrero, Quezon City', organizers: 'Made-up partners', details: '<p>Made-up example. A short forum with a talk and questions.</p>', documentation: '<p>Made-up example. About forty people came.</p>' }, ['p1', 'p2']);
  live('program', { title: 'Sample photo exhibit', type: 'Exhibit', date_start: day(30), date_end: day(44), venue: 'PLMA Office', details: '<h3>What is shown</h3><ul><li>Prints</li><li>Contact sheets</li></ul>' });
  publish('post', { type: 'News', date: day(0), title: 'Sample draft, not yet published', body: '<p>Made-up draft.</p>' }, []);

  // The staff manual as far as it may be open to anyone: the chapters for admins only are stand-ins.
  for (const c of JSON.parse(read('practice/demo-manual.json')).chapters) {
    const values = { title: c.title, position: String(c.position), audience: c.audience }, plain = c.body.replace(/<img [^>]*>/g, '');
    const id = add('manual', { ...values, body: plain });
    if (!c.pictures.length) continue;
    let body = c.body;
    for (const p of c.pictures) body = body.replace(`data-photo="${p.token}"`, `data-photo="${ask('addPhoto', id, p.file, picture(p.file)).id}"`);
    ask('updateRecord', 'manual', id, { ...values, body }, 1);
  }

  // A picture for a few of the public records.
  g.ask({ what: 'public' }).approved.filter((r) => r.level !== 'Fonds').slice(0, 5).forEach((r, i) => ask('addPhoto', r.objectid, 'sample', picture(['p1', 'p2', 'p3', 'p4', 'p5'][i])));
  return g;
}

// The stand-in Sheet as plain data, for the browser.
export const snapshot = (g) => ({
  made: new Date().toISOString(), reader: g.reader, user: g.user, props: Object.fromEntries(g.props), tabs: [...g.tabs.values()].map((t) => ({ title: t.title, grid: t.grid, max: t.max })),
  files: Object.fromEntries([...g.files].map(([id, f]) => [id, { trashed: f.trashed, data: f.bytes ? Buffer.from(f.bytes).toString('base64') : '' }])),
});
