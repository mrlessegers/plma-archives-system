// The reading room: what an approved researcher may read, asked from the Sheet's script each time and never stored in the site.
// Everything is put on the page as plain text.
const room = document.getElementById('plma-room');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const FIELDS = [['identifier', 'Reference code'], ['level', 'Level'], ['record_type', 'Type'], ['date', 'Date'], ['bulk_dates', 'Bulk dates'], ['extent', 'Extent'], ['creator', 'Creator'],
  ['abstract', 'Abstract'], ['description', 'Description'], ['bio_history', 'Biography or history'], ['archival_history', 'Archival history'], ['arrangement', 'Arrangement'],
  ['administration', 'Presidential administration'], ['theme', 'Theme'], ['sub_theme', 'Sub-theme'], ['lcsh', 'Subject headings'], ['people', 'People'], ['organizations', 'Organizations'], ['location', 'Places'], ['language', 'Language'], ['rights', 'Rights']];
const signIn = (words) => room.replaceChildren(el('p', { textContent: words }), el('p', {}, el('a', { className: 'btn btn-primary', href: PLMA.base + 'sign-in.html', textContent: 'Sign in' })));

async function begin() {
  const me = PLMA.who?.();
  if (!PLMA.who) return room.replaceChildren(el('p', { textContent: 'Signing in is not part of the demo.' }));
  if (!me) return signIn('Sign in with the Google account of the email you registered.');
  room.replaceChildren(el('p', { textContent: 'Opening the records…' }));
  let got;
  try { got = await PLMA.ask({ fn: 'research', session: me.session }); }
  catch (e) {
    if (e.code === 'signin') { PLMA.forget(); return signIn(e.message); }
    return room.replaceChildren(el('p', { textContent: e.message }));
  }
  show(me, got);
}

function show(me, { name, until, records, pictures }) {
  const count = el('p', { className: 'form-text' }), list = el('div'), find = el('input', { type: 'search', className: 'form-control mb-2', placeholder: 'Search titles, names, subjects and reference codes' });
  find.setAttribute('aria-label', 'Search the records');
  const entries = records.sort((a, b) => (a.identifier < b.identifier ? -1 : 1)).map((r) => {
    const more = el('dl'), box = el('details', { className: 'border-bottom py-2' }, el('summary', {}, el('strong', { textContent: r.title }), ` · ${r.identifier}${r.date ? ' · ' + r.date : ''}${r.access_level === 'Public' ? '' : ' · for researchers'}`), more);
    box.addEventListener('toggle', async () => {
      if (!box.open || more.childElementCount) return;
      for (const [key, label] of FIELDS) if (r[key]) more.append(el('dt', { textContent: label }), el('dd', { textContent: r[key] }));
      if (!pictures[r.objectid]) return;
      try {
        const { data } = await PLMA.ask({ fn: 'researchPicture', session: me.session, id: pictures[r.objectid] });
        more.before(el('img', { className: 'img-fluid my-2', alt: r.title, src: 'data:image/jpeg;base64,' + data }));
      } catch (e) { more.before(el('p', { textContent: 'The picture could not be opened.' })); }
    });
    return [box, FIELDS.map(([k]) => r[k]).concat(r.title).join(' ').toLowerCase()];
  });
  const sift = () => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean), found = entries.filter(([, text]) => words.every((w) => text.includes(w)));
    list.replaceChildren(...found.map(([box]) => box));
    count.textContent = found.length === 1 ? '1 record' : `${found.length} records`;
  };
  find.addEventListener('input', sift);
  room.replaceChildren(el('p', {}, `Signed in as ${name}.${until ? ` Your access ends on ${until}.` : ''} `, el('a', { href: PLMA.base + 'sign-in.html#out', textContent: 'Sign out' })), find, count, list);
  sift();
}
begin();
