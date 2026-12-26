// Small pieces shared by the pages: headings, tiles, tables, buttons, and the job-order link.
import { h, Component } from './preact.js';
import { Photos } from './forms.js';
import { recordCsv } from './store.js';
import { shrink, toast } from './ui.js';

export const TONES = { grey: ['#ECEEF2', '#33383D'], amber: ['#F3E3C3', '#4A3A12'], green: ['#DDEFE2', '#1D4A2A'], red: ['#F6DADA', '#5A1818'], blue: ['#DCEBF7', '#123A5C'], teal: ['#E9EBEF', '#672D32'] };
export const pill = (text, tone = 'grey') => h('span', { class: 'pill', style: { background: TONES[tone][0], color: TONES[tone][1] } }, text);
// A page that this person cannot open marks its way in as `closed`, and the button or link is left out.
export const button = (label, onClick, main, props) => !onClick?.closed && h('button', { type: 'button', class: main ? 'btn main' : 'btn', onClick, ...props }, label);
export const link = (label, onClick) => !onClick?.closed && h('button', { type: 'button', class: 'lnk', onClick }, label);
export const note = (...text) => h('p', { class: 'note' }, text);
export const bar = (...kids) => h('div', { class: 'save-bar' }, kids);
export const panel = (title, ...kids) => h('section', { class: 'panel' }, title && h('h3', null, title), kids);
export const head = ({ back, over, title, lead, side }) => [back && link('‹ ' + back[0], back[1]),
  h('div', { class: 'page-head' }, h('div', { class: 'stack tight' }, over && h('span', { class: 'note' }, over), h('h2', { class: 'serif' }, title), lead && h('p', { class: 'lead' }, lead)), side)];
export const tiles = (items) => h('div', { class: 'tiles' }, items.filter(Boolean).map((t) => h(t.go ? 'button' : 'div', { type: t.go ? 'button' : undefined, class: 'tile' + (t.on ? ' on' : ''), 'aria-pressed': t.on === undefined ? undefined : t.on ? 'true' : 'false', onClick: t.go }, h('strong', { class: t.warn && t.n ? 'warn' : '' }, t.n), h('span', null, t.label))));
export const chips = (items) => h('div', { class: 'chips' }, items.map((c) => h('button', { type: 'button', class: 'chip' + (c.on ? ' on' : ''), 'aria-pressed': c.on ? 'true' : 'false', onClick: c.go }, c.label)));
// rows: arrays of cells; the first cell is the row's heading.
export const table = (heads, rows, min = 640, empty = 'Nothing matches this choice. Pick another one to see the rest.') => h('div', { class: 'scroll' }, h('table', { class: 't', style: { minWidth: min + 'px' } }, h('thead', null, h('tr', null, heads.map((x) => h('th', { scope: 'col' }, x)))),
  h('tbody', null, rows.length ? rows.map((r) => h('tr', null, r.map((c, i) => h(i ? 'td' : 'th', i ? null : { scope: 'row' }, c)))) : h('tr', null, h('td', { colSpan: heads.length }, empty)))));
export const pickOne = (label, value, options, onPick, props) => h('label', { class: 'fld', ...props }, label, h('select', { value, onChange: (e) => onPick(e.target.value) }, options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
export const progress = (pct) => h('span', { class: 'bar', role: 'img', 'aria-label': `${pct}% done` }, h('span', { style: { width: pct + '%' } }));
export const csvLink = (store, kind, label) => !store.limited && link(label || 'Download this list (CSV)', () => store.exportCsv(...recordCsv(kind)).catch((e) => toast(e.message || 'The download did not finish.')));
export const facts = (fields, rec, show = (f) => rec[f.name]) => { const rows = fields.filter(show); return rows.length > 0 && h('dl', { class: 'facts' }, rows.map((f) => [h('dt', null, f.label), h('dd', null, show(f))])); };
export const jobLink = (app, item) => !app.state.vol && h('button', { type: 'button', class: 'dash', onClick: () => app.setState({ att: item, attDone: '' }) }, '+ Add to job order');
export const lines = (text) => (text || '').split('\n').map((x) => x.trim()).filter(Boolean);
export const need = (app, msg) => (app.state.problem ? h('div', { class: 'stack' }, h('p', null, app.state.problem), h('div', null, button('Try again', () => app.load()))) : h('p', { class: 'note' }, msg || 'Opening the records…'));

// Photos that can be added to while looking at a record.
export class PhotoBox extends Component {
  state = { round: 0, busy: false };
  pick = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    this.setState({ busy: true });
    for (const f of files) { try { await this.props.store.addPhoto(this.props.parent, f.name, await shrink(f)); } catch (x) { toast(x.message === 'too large' || x.name ? `${f.name} could not be saved. Use a JPEG or PNG.` : x.message); } }
    this.setState((s) => ({ busy: false, round: s.round + 1 }));
  };
  render({ store, parent, title, add, label }, { round, busy }) {
    return h('div', { class: 'stack tight' }, h(Photos, { key: parent + round, store, parent, title, edit: add }), add && h('div', null, h('label', { class: 'btn small' }, busy ? 'Saving…' : label || 'Add a photo', h('input', { type: 'file', accept: 'image/*', class: 'hide', disabled: busy, onChange: this.pick }))));
  }
}
