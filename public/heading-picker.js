// Picking subject headings: type a few letters, pick from the list, or ask an admin to add what is missing.
import { h, Component } from './preact.js';
import { fitsUnder, plain, words } from './heading-lists.js';

// props: id, label, options (headings), value and asked (lists of words), many, themes, first (shown on top), canAsk, onChange({ value, asked, text })
export class HeadingPicker extends Component {
  state = { text: '', open: false, at: -1 };
  tell(more) { const { value, asked = [], onChange } = this.props; onChange({ value, asked, text: this.state.text, ...more }); }
  type = (text) => { this.setState({ text, open: true, at: -1 }); this.tell({ text }); };
  choose = (c) => {
    const { value, asked = [], many } = this.props, add = (list, w) => (many ? [...list.filter((x) => x !== w), w] : [w]);
    this.setState({ text: '', open: false, at: -1 });
    this.tell(c.ask ? { asked: add(asked, c.ask), text: '', ...(many ? {} : { value: [] }) } : { value: add(value, c.h.heading), text: '', ...(many ? {} : { asked: [] }) });
  };
  choices() {
    const { options, value, asked = [], themes = [], first = [], canAsk } = this.props, text = this.state.text.trim(), q = plain(text), out = [];
    for (const x of options) {
      if (value.includes(x.heading) || !fitsUnder(x.kind === 'sub_theme' ? x : null, themes)) continue;
      const name = plain(x.heading), also = q && !name.includes(q) ? words(x.use_for).find((w) => plain(w).includes(q)) : '';
      if (q && !name.includes(q) && !also) continue;
      out.push({ h: x, also, rank: (first.includes(x.heading) ? 0 : 4) + (name === q ? 0 : name.startsWith(q) ? 1 : also ? 3 : 2) });
    }
    out.sort((a, b) => a.rank - b.rank || (a.h.heading.toLowerCase() < b.h.heading.toLowerCase() ? -1 : 1));
    const exact = options.some((x) => plain(x.heading) === q || words(x.use_for).some((w) => plain(w) === q));
    return [...out.slice(0, 40), ...(canAsk && q && !exact && !asked.includes(text) ? [{ ask: text.replace(/[;\n]+/g, ',') }] : [])];
  }
  // Nothing is marked at first. Enter then takes the best match, but asking an admin needs a click or an arrow key.
  key = (list) => (e) => {
    const { text, open, at } = this.state, { value, asked = [] } = this.props;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.setState({ open: true, at: !list.length ? -1 : e.key === 'ArrowDown' ? (at + 1) % list.length : (at <= 0 ? list.length : at) - 1 }); }
    else if (e.key === 'Enter' && (text.trim() || open)) { e.preventDefault(); const c = list[at] || (text.trim() && !list[0]?.ask && list[0]); if (open && c) this.choose(c); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); this.setState({ open: false }); }
    else if (e.key === 'Backspace' && !text) { if (asked.length) this.tell({ asked: asked.slice(0, -1) }); else if (value.length) this.tell({ value: value.slice(0, -1) }); }
  };
  render({ id, label, options, value, asked = [], many, invalid, describe }, { text, open, at }) {
    const list = open ? this.choices() : [], full = !many && value.length + asked.length > 0, known = new Map(options.map((x) => [x.heading, x]));
    const chip = (w, kind, drop) => h('span', { class: 'head-chip ' + kind, key: kind + w }, w, kind === 'on' && known.get(w).uri && h('a', { href: known.get(w).uri, target: '_blank', rel: 'noopener', title: 'Open at the Library of Congress', 'aria-label': `${w} at the Library of Congress` }, 'LC'), kind === 'ask' && h('em', null, ' waiting for an admin'), kind === 'off' && h('em', null, ' not on the list'),
      h('button', { type: 'button', 'aria-label': `Remove ${w}`, onClick: drop }, '×'));
    return h('div', { class: 'heads' },
      (value.length > 0 || asked.length > 0) && h('div', { class: 'head-chips' }, value.map((w) => chip(w, known.has(w) ? 'on' : 'off', () => this.tell({ value: value.filter((x) => x !== w) }))), asked.map((w) => chip(w, 'ask', () => this.tell({ asked: asked.filter((x) => x !== w) })))),
      h('input', { id, type: 'text', role: 'combobox', class: full ? 'hide' : '', tabIndex: full ? -1 : undefined, 'aria-label': label, 'aria-expanded': open ? 'true' : 'false', 'aria-controls': id + '-list', 'aria-activedescendant': open && list[at] ? `${id}-${at}` : undefined, 'aria-autocomplete': 'list', 'aria-invalid': invalid ? 'true' : undefined, 'aria-describedby': describe,
        autocomplete: 'off', maxLength: 200, placeholder: 'Type to search the list', value: text, onInput: (e) => { e.stopPropagation(); this.type(e.target.value); }, onFocus: () => this.setState({ open: true, at: -1 }), onClick: () => this.setState({ open: true }), onBlur: () => this.setState({ open: false }), onKeyDown: this.key(list) }),
      open && !full && h('ul', { id: id + '-list', role: 'listbox', class: 'head-list', onMouseDown: (e) => e.preventDefault() },
        list.map((c, i) => h('li', { id: `${id}-${i}`, key: c.ask ? '*ask' : c.h.id, role: 'option', 'aria-selected': i === at ? 'true' : 'false', class: i === at ? 'on' : '', onClick: () => this.choose(c) },
          c.ask ? h('span', null, 'Not on the list. Ask an admin to add ', h('strong', null, c.ask)) : [h('span', null, c.h.heading), h('small', null, [c.also && `for ${c.also}`, c.h.kind === 'sub_theme' && words(c.h.broader).join(', '), ['people', 'organizations', 'location'].includes(c.h.kind) && c.h.source === 'LC' && 'LC', c.h.note && c.h.note.slice(0, 90)].filter(Boolean).join(' · '))])),
        !list.length && h('li', { class: 'none' }, options.length ? 'Nothing on the list matches.' : 'The list is empty so far. Type a heading to ask for it.')));
  }
}
