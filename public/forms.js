// The saving forms, drawn from public/fields.js and placed inside the pages.
import { h, Component, createRef } from './preact.js';
import { FORMS, fieldsOf, check } from './fields.js';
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
export class Form extends Component {
  form = createRef();
  dirty = !!this.props.draft;
  state = { errors: {}, message: '', busy: false, files: this.props.files || [] };
  start = Object.fromEntries(fieldsOf(this.props.kind).map((f) => [f.name, this.props.draft?.[f.name] ?? this.props.values[f.name] ?? (this.props.rec ? '' : f.default) ?? '']));

  componentDidMount() { this.props.mounted(this); }
  componentWillUnmount() { this.props.mounted(null, this); }

  read() {
    const el = this.form.current, out = {};
    for (const f of fieldsOf(this.props.kind)) out[f.name] = f.type === 'checks' ? [...el.querySelectorAll(`[name="${f.name}"]:checked`)].map((c) => c.value).join('; ') : el.elements[f.name].value;
    return out;
  }
  touch = (e) => {
    const f = fieldsOf(this.props.kind).find((x) => x.name === e.target.name);
    if (f?.exclusive && e.target.checked) this.form.current.querySelectorAll(`[name="${f.name}"]`).forEach((c) => { if ((c.value === f.exclusive) !== (e.target.value === f.exclusive)) c.checked = false; });
    if (f) { this.dirty = true; this.props.touched(this); }
  };
  fail(errors, message) {
    const n = Object.keys(errors).length, first = fieldsOf(this.props.kind).find((f) => errors[f.name]);
    this.setState({ busy: false, errors, message: n ? `${plural(n, 'answer')} ${n === 1 ? 'needs' : 'need'} fixing before this can be saved.` : message }, () => {
      if (first) this.form.current?.querySelector(`[name="${first.name}"]`)?.focus();
    });
  }
  submit = async (e) => {
    e.preventDefault();
    if (this.state.busy) return;
    const again = e.submitter?.value === 'again', values = this.read(), { errors } = check(this.props.kind, values);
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

  field(f) {
    const err = this.state.errors[f.name], v = this.start[f.name], id = 'f-' + f.name;
    const about = { 'aria-describedby': `${id}-h`, 'aria-invalid': err ? 'true' : undefined };
    const label = [f.label, f.required && h('span', { class: 'req' }, ' (required)')];
    const extra = h('span', { id: id + '-h', class: 'hint' }, f.hint, err && h('span', { class: 'err' }, err));
    if (f.type === 'checks') {
      const on = v.split('; ');
      return h('div', { class: 'fld wide', role: 'group', 'aria-labelledby': id + '-l', ...about }, h('span', { id: id + '-l' }, label),
        h('div', { class: 'checks' }, (this.props.choices?.[f.name] || f.options).map((o) => { const [val, text] = Array.isArray(o) ? o : [o, o]; return h('label', null, h('input', { type: 'checkbox', name: f.name, value: val, defaultChecked: on.includes(val) }), text); })), extra);
    }
    const props = { id, name: f.name, ...about }, locked = !!this.props.locked?.includes(f.name), options = this.props.choices?.[f.name] || f.options;
    const input = f.type === 'select' ? h('select', { ...props, disabled: locked }, h('option', { value: '' }, 'Choose'), options.map((o) => { const [val, text] = Array.isArray(o) ? o : [o, o]; return h('option', { value: val, defaultSelected: val === v }, text); }))
      : f.type === 'area' ? h('textarea', { ...props, rows: 3, maxLength: 4000, defaultValue: v })
        : h('input', { ...props, type: f.type === 'date' || f.type === 'email' ? f.type : 'text', inputMode: { int: 'numeric', num: 'decimal' }[f.type], maxLength: 4000, autocomplete: 'off', defaultValue: v, readOnly: locked || !!(this.props.rec && f.fixed) });
    return h('div', { class: 'fld' + (f.type === 'area' ? ' wide' : '') }, h('label', { for: id }, label), input, extra);
  }

  render({ kind, rec, parent, store, again, againLabel, cancel, label, photoTitle, photoNote, noPhotos, after }, { busy, message, files }) {
    return h('form', { ref: this.form, class: 'live-form', noValidate: true, onInput: this.touch, onSubmit: this.submit },
      FORMS[kind].map((s, i) => h('fieldset', null, h('legend', null, `${FORMS[kind].length > 1 ? i + 1 + '. ' : ''}${s.title}`),
        (s.note || s.std) && h('p', { class: 'wide note' }, s.note, s.note && s.std ? ' ' : '', s.std && `(${s.std})`), s.fields.map((f) => this.field(f)))),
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
