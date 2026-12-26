// A small text editor for news, announcements and public programs: buttons for the usual formatting, photos, and the
// HTML itself. The answer of the question is the textarea; what is typed in the box above is copied into it.
import { h, Component, createRef } from './preact.js';
import { cleanHtml } from './richtext.js';
import { ask, shrink, toast } from './ui.js';

const TOOLS = [['Bold', 'bold'], ['Italic', 'italic'], ['Heading', 'formatBlock', 'h2'], ['Subheading', 'formatBlock', 'h3'], ['Paragraph', 'formatBlock', 'p'], ['Bulleted list', 'insertUnorderedList'], ['Numbered list', 'insertOrderedList'], ['Quote', 'formatBlock', 'blockquote']];

export class Editor extends Component {
  box = createRef();
  area = createRef();
  urls = new Map();
  state = { source: false, busy: false };
  componentDidMount() { this.area.current.value = this.props.value || ''; this.show(); }
  componentWillUnmount() { this.gone = true; }
  // Saved text names its photos only by ID, so their pictures are fetched for the box.
  async show() {
    document.execCommand('defaultParagraphSeparator', false, 'p');
    this.box.current.innerHTML = cleanHtml(this.area.current.value) || '<p><br></p>';
    const imgs = [...this.box.current.querySelectorAll('img[data-photo]')];
    if (!imgs.length || !this.props.parent) return;
    const photos = await this.props.store.photos(this.props.parent).catch(() => []);
    for (const img of imgs) {
      const p = photos.find((x) => x.id === img.dataset.photo);
      if (!p) continue;
      if (!this.urls.has(p.id)) this.urls.set(p.id, await this.props.store.photoUrl(p).catch(() => ''));
      if (!this.gone) img.src = this.urls.get(p.id);
    }
  }
  copy = () => { this.area.current.value = cleanHtml(this.box.current.innerHTML); };
  // After a change made by a button, the form is told the same way as after typing.
  changed() { this.copy(); this.area.current.dispatchEvent(new Event('input', { bubbles: true })); }
  run(command, value) {
    this.box.current.focus();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(command, false, value);
    this.changed();
  }
  place() { const s = getSelection(); return s.rangeCount && this.box.current.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
  back(range) { this.box.current.focus(); if (!range) return; const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
  link = async () => {
    const range = this.place(), got = await ask({ title: 'Add a link', label: 'Web address, starting with https://', ok: 'Add the link', required: true });
    if (!got) return;
    const address = got.note.trim();
    if (!/^(https?:\/\/|mailto:)/i.test(address)) return toast('Start the address with https://');
    this.back(range);
    if (!range || range.collapsed) this.run('insertHTML', cleanHtml(`<a href="${address.replace(/"/g, '%22')}">${address.replace(/</g, '&lt;')}</a>`));
    else this.run('createLink', address);
  };
  photo = async (e) => {
    const picked = [...e.target.files]; e.target.value = '';
    const { store, parent } = this.props;
    this.setState({ busy: true });
    for (const file of picked) {
      try {
        const blob = await shrink(file), name = file.name.replace(/\.\w+$/, ''), p = await store.addPhoto(parent, name, blob);
        if (this.gone) return;
        this.urls.set(p.id, URL.createObjectURL(blob));
        this.box.current.insertAdjacentHTML('beforeend', `<p><img data-photo="${p.id}" alt="" src="${this.urls.get(p.id)}"></p><p><br></p>`);
        this.changed();
        this.props.added?.();
      } catch (x) { toast(x.message || `${file.name} could not be added.`); }
    }
    if (!this.gone) this.setState({ busy: false });
  };
  paste = (e) => {
    const html = e.clipboardData.getData('text/html');
    if (!html) return;
    e.preventDefault();
    this.run('insertHTML', cleanHtml(html));
  };
  swap = () => {
    const source = !this.state.source;
    if (source) this.copy(); else { this.area.current.value = cleanHtml(this.area.current.value); this.show(); }
    this.setState({ source });
  };
  render({ id, name, parent, label }, { source, busy }) {
    const tool = (words, act) => h('button', { type: 'button', class: 'btn', disabled: source, onMouseDown: (e) => e.preventDefault(), onClick: act }, words);
    return h('div', { class: 'editor' },
      h('div', { class: 'editor-tools', role: 'toolbar', 'aria-label': `Formatting for ${label}` }, TOOLS.map(([words, command, value]) => tool(words, () => this.run(command, value))), tool('Link', this.link),
        parent && h('label', { class: 'btn' }, busy ? 'Adding…' : 'Add photo', h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hide', disabled: source || busy, onChange: this.photo })),
        h('button', { type: 'button', class: 'btn' + (source ? ' main' : ''), 'aria-pressed': source, onClick: this.swap }, 'HTML')),
      h('div', { ref: this.box, class: 'editor-box', style: { display: source ? 'none' : '' }, contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, onInput: this.copy, onPaste: this.paste }),
      h('textarea', { ref: this.area, id, name, rows: 14, style: { display: source ? '' : 'none' }, spellcheck: false, 'aria-label': `${label}, as HTML` }),
      !parent && h('span', { class: 'hint' }, 'Save it once, then you can add photos.'));
  }
}
