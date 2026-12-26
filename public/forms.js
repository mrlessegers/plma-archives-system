// The saving forms, drawn from public/fields.js and placed inside the pages.
import { h, Component, createRef } from './preact.js';
import { administrationChoices, administrationFor } from './administrations.js';
import { DAYS, HALVES, COLLECTIONS, FORMS, NEW_COLLECTION, SPAN, checkCollection, fieldsOf, holdsOf, isAsked, isRequired, suggestCode } from './fields.js';
import { checkWith, finder, headingFields, kindsOf, rehome, waiting, words, writeWanted } from './heading-lists.js';
import { HeadingPicker } from './heading-picker.js';
import { Editor } from './editor.js';
import { lastPeople, loadPeople, personOptions } from './people.js';
import { ask, plural, shrink, toast } from './ui.js';

export class Photos extends Component {
  state = { photos: null };
  componentDidMount() { this.load(); }
  componentWillUnmount() { this.gone = true; }
  async load() {
    try {
      const photos = await this.props.store.photos(this.props.parent);
      if (this.gone) return;
      this.setState({ photos });
      await Promise.all(photos.map(async (p) => { p.url = await this.props.store.photoUrl(p).catch(() => ''); }));
      if (!this.gone) this.setState({ photos: [...photos] });
    } catch { toast('The saved photos could not be loaded.'); }
  }
  async remove(p) {
    if (!(await ask({ title: `Remove ${p.name}?`, ok: 'Remove the photo' }))) return;
    try { await this.props.store.removePhoto(p); } catch (e) { toast(e.message); }
    this.load();
  }
  render({ edit, title }, { photos }) {
    if (!photos?.length) return null;
    return h('div', { class: 'noprint' }, title && h('strong', { class: 'photo-title' }, title),
      h('div', { class: 'photos' }, photos.map((p) => figure(p, edit && (() => this.remove(p))))));
  }
}
const figure = (p, remove) => h('figure', { key: p.id || p.url }, p.url ? h('img', { src: p.url, alt: p.name }) : h('span', { class: 'ph' }),
  h('figcaption', { title: p.name }, p.name), remove && h('button', { type: 'button', class: 'lnk', onClick: remove }, 'Remove'));

// props: kind, values, rec (when editing), parent (what saved photos hang on), save(values, again) → id, saved(id, values, again), again, cancel, touched
// The lists last seen, so that the next form does not have to wait for them.
let lists = null;

export class Form extends Component {
  form = createRef();
  dirty = !!this.props.draft;
  state = { errors: {}, message: '', busy: false, files: this.props.files || [] };
  start = Object.fromEntries(fieldsOf(this.props.kind).map((f) => [f.name, this.props.draft?.[f.name] ?? this.props.values[f.name] ?? (this.props.rec ? '' : f.default) ?? '']));

  fresh = { name: '', code: '' }; // a collection that starts with this intake
  first = this.fillIn();
  fillIn() { if (fieldsOf(this.props.kind).some((f) => f.type === 'administration')) this.start.administration = administrationFor(this.start.date, this.start.administration); }

  // A store without lists of headings gets plain text questions instead.
  usesLists = !!this.props.store.listHeadings && headingFields(this.props.kind).length > 0;
  heads = Object.fromEntries(headingFields(this.props.kind).map((f) => [f.name, { value: words(this.start[f.name]), asked: waiting(this.start, f.name), text: '' }]));
  // The folder notes hold people and organizations together. Here each goes to its own question.
  sortNames() { const moved = lists ? rehome(this.props.kind, Object.fromEntries(Object.entries(this.heads).map(([n, x]) => [n, x.value.join('; ')])), finder(lists)) : {}; for (const n in moved) this.heads[n].value = words(moved[n]); }
  sorted = this.usesLists && this.sortNames();

  componentDidMount() { this.props.mounted(this); if (this.usesLists) this.openLists(); if (fieldsOf(this.props.kind).some((f) => f.type === 'person')) this.openPeople(); }
  componentWillUnmount() { this.gone = true; this.props.mounted(null, this); }
  // While the list cannot be read, the question takes a typed name.
  async openPeople() {
    const before = lastPeople(), now = await loadPeople(this.props.store).catch(() => null);
    if (this.gone || !now || before?.length) return;
    for (const f of fieldsOf(this.props.kind)) { const el = f.type === 'person' && this.form.current?.elements[f.name]; if (el) this.start[f.name] = el.value; }
    this.forceUpdate();
  }
  async openLists() {
    try { lists = await this.props.store.listHeadings(); } catch (e) { if (!this.gone) toast(e.message); return; }
    this.sortNames();
    if (!this.gone) this.forceUpdate();
  }

  read() {
    const el = this.form.current, out = {};
    for (const f of fieldsOf(this.props.kind)) out[f.name] = f.auto || !this.shows(f) ? this.start[f.name] : f.type === 'wanted' ? (this.usesLists ? writeWanted(Object.entries(this.heads).flatMap(([n, x]) => x.asked.map((w) => [n, w]))) : this.start[f.name]) : f.type === 'heading' && this.usesLists ? this.heads[f.name].value.join('; ') : f.type === 'checks' ? [...el.querySelectorAll(`[name="${f.name}"]:checked`)].map((c) => c.value).join('; ') : el.elements[f.name].value;
    return out;
  }
  touch = (e) => {
    const f = fieldsOf(this.props.kind).find((x) => x.name === e.target.name);
    // Ticking AM or PM replaces "no time" for that day.
    if (f?.halves && e.target.checked && e.target.value.includes(' ')) this.form.current.querySelectorAll(`[name="${f.name}"][value="${e.target.value.split(' ')[0]}"]`).forEach((c) => { c.checked = false; });
    if (f?.exclusive && e.target.checked) this.form.current.querySelectorAll(`[name="${f.name}"]`).forEach((c) => { if ((c.value === f.exclusive) !== (e.target.value === f.exclusive)) c.checked = false; });
    // Another answer here changes the questions. What is already filled in stays, and stays in sight.
    if (f?.name === 'holds') { this.start = this.read(); this.forceUpdate(); }
    // Another date can mean another president. Half a date is left alone until it is whole.
    if (f?.name === 'date' && this.form.current.elements.administration && (!e.target.value.trim() || SPAN.test(e.target.value.trim()))) { this.start = this.read(); this.fillIn(); this.forceUpdate(); }
    const period = f?.name === 'time_value' && this.form.current.elements.retention_period;
    if (period && (e.target.value === 'Permanent' || period.value === 'Permanent')) period.value = e.target.value === 'Permanent' ? 'Permanent' : '';
    if (f?.name === 'collection_code' && this.props.newCollection) { this.start = this.read(); this.forceUpdate(); }
    if (e.target.name === 'new_name') { if (this.fresh.code === suggestCode(this.fresh.name)) this.fresh.code = suggestCode(e.target.value); this.fresh.name = e.target.value; }
    if (e.target.name === 'new_code') this.fresh.code = e.target.value.toUpperCase();
    if (/^new_(name|code)$/.test(e.target.name)) { this.dirty = true; this.forceUpdate(); }
    if (f) { this.dirty = true; this.props.touched(this); }
  };
  fail(errors, message) {
    const n = Object.keys(errors).length, fresh = Object.keys(errors).find((k) => /^new_/.test(k)), first = fieldsOf(this.props.kind).find((f) => errors[f.name]);
    this.setState({ busy: false, errors, message: n ? `${plural(n, 'answer')} ${n === 1 ? 'needs' : 'need'} fixing before this can be saved.` : message }, () => {
      if (fresh) this.form.current?.elements[fresh]?.focus();
      else if (first) this.form.current?.querySelector(`[name="${first.name}"], #f-${first.name}`)?.focus();
    });
  }
  submit = async (e) => {
    e.preventDefault();
    if (this.state.busy) return;
    const again = e.submitter?.value === 'again', values = this.read(), isNew = values.collection_code === NEW_COLLECTION[0];
    if (isNew) Object.assign(values, { collection_code: COLLECTIONS[0][0], new_collection: { ...this.fresh } });
    const { errors } = checkWith(this.usesLists ? lists : null, this.props.kind, values, this.props.rec);
    if (isNew) { values.collection_code = NEW_COLLECTION[0]; Object.assign(errors, checkCollection(this.fresh).errors); }
    if (this.usesLists) for (const [n, x] of Object.entries(this.heads)) if (x.text.trim()) errors[n] = `Pick "${x.text.trim()}" from the list, or choose to ask an admin to add it.`;
    if (Object.keys(errors).length) return this.fail(errors);
    this.setState({ busy: true, errors: {}, message: '' });
    let id;
    try { id = await this.props.save(values, this.props.rec?.version); } catch (x) { return this.fail(x.errors || {}, x.message); }
    this.dirty = false;
    let lost = 0;
    for (const p of this.state.files) { try { await this.props.store.addPhoto(id, p.name, p.blob); } catch { lost++; } }
    if (lost) toast(`${id} is saved, but ${plural(lost, 'photo')} did not upload. Open it and add ${lost === 1 ? 'it' : 'them'} again.`);
    this.props.saved(id, values, again);
  };
  pick = async (e) => {
    const picked = [...e.target.files]; e.target.value = '';
    for (const file of picked) {
      try { const blob = await shrink(file); this.dirty = true; this.setState((s) => ({ files: [...s.files, { name: file.name, blob, url: URL.createObjectURL(blob) }] })); } catch { toast(`${file.name} could not be read. Use a JPEG or PNG.`); }
    }
  };

  pickHeading(f, label, extra, id, err) {
    const now = this.heads[f.name], themes = this.heads.theme && f.name !== 'theme' ? this.heads.theme.value : [], all = lists || [];
    // LC headings that an admin matched with the chosen theme come first.
    const first = f.heads === 'lcsh' ? all.filter((x) => themes.some((t) => words(x.related).includes(t) || all.some((y) => y.heading === t && words(y.related).includes(x.heading)))).map((x) => x.heading) : [];
    return h('div', { class: 'fld' + (f.many ? ' wide' : '') }, h('label', { for: id }, label),
      lists ? h(HeadingPicker, { id, options: all.filter((x) => kindsOf(f).includes(x.kind)), value: now.value, asked: now.asked, many: f.many, themes: f.name === 'sub_theme' ? themes : [], first, canAsk: true, invalid: !!err, describe: id + '-h',
        onChange: (next) => { this.heads[f.name] = next; this.dirty = true; this.props.touched(this); this.forceUpdate(); } }) : h('input', { id, disabled: true, placeholder: 'Opening the list…' }), extra);
  }

  shows = (f) => !(f.staffOnly && this.props.store.limited) && (f.type === 'wanted' || isAsked(f, this.start) || !!this.start[f.name]);
  field(f) {
    if (f.type === 'wanted' || f.auto || !this.shows(f)) return null;
    const err = this.state.errors[f.name], v = this.start[f.name], id = 'f-' + f.name;
    const about = { 'aria-describedby': `${id}-h`, 'aria-invalid': err ? 'true' : undefined };
    const label = [f.label, isRequired(f, this.start) && h('span', { class: 'req' }, ' (required)')];
    const extra = h('span', { id: id + '-h', class: 'hint' }, f.hint, err && h('span', { class: 'err' }, err));
    if (f.type === 'heading' && this.usesLists) return this.pickHeading(f, label, extra, id, err);
    if (f.halves) {
      // One line for each day. "no time" shows only where a day was saved without one.
      const on = v.split('; '), box = (value, text) => h('label', null, h('input', { type: 'checkbox', name: f.name, value, defaultChecked: on.includes(value) }), text);
      return h('div', { class: 'fld wide', role: 'group', 'aria-labelledby': id + '-l', ...about }, h('span', { id: id + '-l' }, label),
        h('div', { class: 'halves' }, DAYS.map((day) => h('div', { class: 'checks', role: 'group', 'aria-label': day }, h('span', { class: 'day' }, day), HALVES.map((half) => box(`${day} ${half}`, half)), on.includes(day) && box(day, 'no time')))), extra);
    }
    if (f.type === 'checks') {
      const on = v.split('; ');
      return h('div', { class: 'fld wide', role: 'group', 'aria-labelledby': id + '-l', ...about }, h('span', { id: id + '-l' }, label),
        h('div', { class: 'checks' }, (this.props.choices?.[f.name] || f.options).map((o) => { const [val, text] = Array.isArray(o) ? o : [o, o]; return h('label', null, h('input', { type: 'checkbox', name: f.name, value: val, defaultChecked: on.includes(val) }), text); })), extra);
    }
    if (f.type === 'administration') {
      const date = this.start.date.trim(), options = administrationChoices(date).map((o) => (Array.isArray(o) ? o : [o, o]));
      return h('div', { class: 'fld' }, h('label', { for: id }, label), h('select', { key: date, id, name: f.name, ...about }, (!date || !options.length) && h('option', { value: '' }, options.length ? 'Choose, or fill in the date' : 'No president for this date'), v && !options.some(([x]) => x === v) && h('option', { value: v, defaultSelected: true }, v), options.map(([x, text]) => h('option', { value: x, defaultSelected: x === v }, text))),
        h('span', { id: id + '-h', class: 'hint' }, options.length > 1 && date ? 'The date fits more than one. Pick one if you know.' : f.hint));
    }
    if (f.type === 'rich') return h('div', { class: 'fld wide', key: f.name }, h('label', { for: id }, label), h(Editor, { id, name: f.name, label: f.label, value: v, parent: this.props.parent, store: this.props.store, added: this.props.added }), extra);
    const props = { id, name: f.name, ...about }, locked = !!this.props.locked?.includes(f.name), starts = f.name === 'collection_code' && !!this.props.newCollection, options = [...(this.props.choices?.[f.name] || f.options || []), ...(starts ? [NEW_COLLECTION] : [])];
    const input = f.type === 'person' && lastPeople()?.length ? h('select', props, personOptions(lastPeople(), v, this.props.who)) : f.type === 'select' ? h('select', { ...props, disabled: locked }, h('option', { value: '' }, 'Choose'), options.map((o) => { const [val, text] = Array.isArray(o) ? o : [o, o]; return h('option', { value: val, defaultSelected: val === v }, text); }))
      : f.type === 'area' ? h('textarea', { ...props, rows: 3, maxLength: 4000, defaultValue: v })
        : h('input', { ...props, type: f.type === 'date' || f.type === 'email' ? f.type : 'text', inputMode: { int: 'numeric', num: 'decimal' }[f.type], maxLength: 4000, autocomplete: 'off', defaultValue: v, readOnly: locked || !!(this.props.rec && f.fixed) });
    const own = h('div', { class: 'fld' + (f.type === 'area' ? ' wide' : ''), key: f.name }, h('label', { for: id }, label), input, extra);
    return starts && v === NEW_COLLECTION[0] ? [own, this.freshCollection()] : own;
  }
  freshCollection() {
    const { errors } = this.state, { name, code } = this.fresh;
    const ask = (key, label, value, hint, more) => h('div', { class: 'fld' }, h('label', { for: 'f-' + key }, label, h('span', { class: 'req' }, ' (required)')), h('input', { id: 'f-' + key, name: key, type: 'text', autocomplete: 'off', value, 'aria-describedby': `f-${key}-h`, 'aria-invalid': errors[key] ? 'true' : undefined, ...more }), h('span', { id: `f-${key}-h`, class: 'hint' }, hint, errors[key] && h('span', { class: 'err' }, errors[key])));
    return h('div', { class: 'wide fresh', key: 'fresh', role: 'group', 'aria-label': 'The new collection' }, ask('new_name', 'Name of the new collection', name, 'As it should appear everywhere, for example: Sample Union Collection.', { maxLength: 80 }),
      ask('new_code', 'Short code', code, `2 to 8 letters. It cannot change later, because boxes are numbered with it: ${code || 'CODE'}-BOX-001.`, { maxLength: 8, autocapitalize: 'characters' }));
  }

  isMore = (f) => !!f.more?.includes(holdsOf(this.start));
  more(s) {
    const fields = s.fields.filter(this.isMore);
    if (!fields.length) return null;
    const open = fields.some((f) => this.state.errors[f.name] || this.start[f.name]);
    return h('details', { class: 'wide more', open: open || undefined }, h('summary', null, 'More details (optional)'), h('div', { class: 'live-form more-in' }, fields.map((f) => this.field(f))));
  }

  render({ kind, rec, parent, store, again, againLabel, cancel, label, photoTitle, photoNote, noPhotos, after }, { busy, message, files }) {
    return h('form', { ref: this.form, class: 'live-form', noValidate: true, onInput: this.touch, onSubmit: this.submit },
      FORMS[kind].map((s, i) => h('fieldset', null, h('legend', null, `${FORMS[kind].length > 1 ? i + 1 + '. ' : ''}${s.title}`),
        (s.note || s.std) && h('p', { class: 'wide note' }, s.note, s.note && s.std ? ' ' : '', s.std && `(${s.std})`), s.fields.map((f) => (this.isMore(f) ? null : this.field(f))), this.more(s))),
      after && after(this),
      !noPhotos && h('div', { class: 'refphotos' }, h('strong', null, photoTitle || 'Reference photos (optional)'),
        h('span', { class: 'note' }, photoNote || 'Quick phone photos of the material as found: the box, labels, condition. They are made smaller when saved and are not the preservation scans.'),
        parent && h(Photos, { store, parent, edit: true }),
        files.length > 0 && h('div', { class: 'photos' }, files.map((p) => figure(p, () => this.setState({ files: files.filter((x) => x !== p) })))),
        h('label', { class: 'btn' }, 'Add photos', h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hide', onChange: this.pick }))),
      h('p', { class: 'err', role: 'alert' }, message),
      h('div', { class: 'save-bar' }, h('button', { class: 'btn main', value: 'done', disabled: busy }, busy ? 'Saving…' : label || 'Save'),
        again && !rec && h('button', { class: 'btn', value: 'again', disabled: busy }, againLabel || 'Save and add the next box'),
        cancel && h('button', { type: 'button', class: 'lnk', onClick: cancel }, 'Cancel')));
  }
}
