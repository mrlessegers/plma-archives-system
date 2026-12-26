// Subject headings: the lists behind General Theme, Sub-Theme, LC Subject Headings and Personalities. Only admins can open this page,
// and the script checks that too. Staff pick from the lists in the forms, and ask here for what is missing.
import { h, Component } from '../public/preact.js';
import { HEADINGS, TWIN, plain, words } from '../public/heading-lists.js';
import { HeadingPicker } from '../public/heading-picker.js';
import { button, chips, head, link, note, panel, pill, table } from '../public/parts.js';
import { ask, plural, toast } from '../public/ui.js';
import { PAGE } from './staff.js';

const SHOWN = 100, PART = 500, LC_PART = 40, FROM_LC = ['lcsh', 'people', 'organizations', 'location'], EITHER = ['people', 'organizations', 'location'];
const RELATED = { theme: ['lcsh', 'theme'], sub_theme: ['lcsh', 'sub_theme'], lcsh: ['theme', 'sub_theme', 'lcsh'], people: ['people', 'organizations'], organizations: ['organizations', 'people'], location: ['location'] };
const PUBLIC_WORDS = 'Researchers see these too, so leave out a name that someone must keep private.';
const EMPTY = { text: '', source: 'PLMA', broader: [], related: [], q: '', hits: null, report: null, find: '', edit: null, swap: null, meant: null };

// One heading on each line. Columns pasted from a spreadsheet: heading, other spellings, note.
export const readLines = (text) => text.split('\n').map((l) => l.split(/\t|\s\|\s/).map((x) => x.trim())).filter((c) => c[0]).map(([heading, use_for = '', note = '']) => ({ heading, use_for, note }));

export class HeadingsPage extends Component {
  constructor(props) { super(props); this.state = { ...EMPTY, kind: 'theme', busy: '', problem: '' }; }
  componentDidMount() { if (this.props.user.role === 'admin') this.load(); }
  async load() {
    const { store } = this.props;
    try { const [all, use] = await Promise.all([store.listHeadings(), store.listHeadingUse()]); this.setState({ all, ...use, problem: '' }); } catch (e) { this.setState({ problem: e.message }); }
  }
  // Does one thing in the script, then shows the lists as they are now.
  async run(busy, work) {
    if (this.state.busy) return;
    this.setState({ busy, problem: '', errors: {} });
    try { await work(); await this.load(); } catch (e) { this.setState({ problem: e.errors ? Object.values(e.errors).join(' ') : e.message }); await this.load().then(() => this.setState({ problem: e.errors ? Object.values(e.errors).join(' ') : e.message })); }
    this.setState({ busy: '' });
  }
  under() { const { broader, related } = this.state; return { broader: broader.join('; '), related: related.join('; ') }; }
  async add(kind, items, more) {
    const sum = { added: [], already: [], wrong: [], records: 0 };
    for (let i = 0; i < items.length; i += PART) { const r = await this.props.store.addHeadings({ kind, items: items.slice(i, i + PART), ...more }); for (const k of ['added', 'already', 'wrong']) sum[k].push(...r[k]); sum.records += r.records; }
    return sum;
  }
  addMany = () => this.run('Adding the headings…', async () => {
    const { kind, text, source } = this.state, seen = new Set(), lines = readLines(text).filter((l) => !seen.has(plain(l.heading)) && seen.add(plain(l.heading)));
    let items = lines.map((l) => ({ ...l, source: 'PLMA' })), missing = [];
    if (kind === 'lcsh' || (EITHER.includes(kind) && source === 'LC')) {
      items = [];
      for (let i = 0; i < lines.length; i += LC_PART) {
        const part = lines.slice(i, i + LC_PART), found = await this.props.store.matchLc(kind, part.map((l) => l.heading.slice(0, 200)));
        found.forEach((x, k) => { if (x) items.push(this.fromLc(x, part[k])); else missing.push(part[k].heading); });
      }
    }
    const report = items.length ? await this.add(kind, items, this.under()) : { added: [], already: [], wrong: [], records: 0 };
    this.setState({ report: { ...report, missing }, text: [...missing, ...report.wrong.map((w) => w.heading)].join('\n') });
  });
  // The typed words lead to the LC heading as another spelling, unless they are its own words.
  fromLc = (x, typed) => ({ heading: x.heading, uri: x.uri, source: 'LC', note: typed?.note || '', use_for: [...new Set([...words(x.use_for), ...words(typed?.use_for), ...(typed && plain(typed.heading) !== plain(x.heading) ? [typed.heading.replace(/;/g, ',')] : [])])].join('; ') });
  search = (q) => this.run('Asking the Library of Congress…', async () => { this.setState({ hits: null, q }); const hits = await this.props.store.searchLc(this.state.kind, q.slice(0, 200)); this.setState({ hits }); });
  addHit = (x) => this.run('Adding…', async () => {
    const { kind, wantedFor } = this.state, r = await this.add(kind, [this.fromLc(x, wantedFor && { heading: wantedFor })], this.under());
    if (r.wrong.length) throw new Error(r.wrong[0].why);
    if (wantedFor && r.already.length) { const h0 = this.state.all.find((y) => y.kind === kind && y.heading === r.already[0]); if (h0) await this.props.store.settleWanted(kind, wantedFor, h0.id); }
    toast(r.added.length ? `${x.heading} is on the list.` : `${r.already[0]} was already on the list.`); this.setState({ wantedFor: '' });
  });
  show = (kind, more) => this.setState({ ...EMPTY, kind, source: 'PLMA', wantedFor: '', ...more });

  picker(id, label, kinds, value, set, many = true) {
    return h('div', { class: 'fld' }, label, h(HeadingPicker, { id, label, options: this.state.all.filter((x) => kinds.includes(x.kind)), value, many, onChange: (x) => set(x.value) }));
  }

  render({ user }, s) {
    const top = head({ title: 'Subject headings', lead: 'Staff pick from these lists in the forms, and only admins can change them. Researchers see a heading once an approved Public record uses it.' });
    const page = (...kids) => h('main', { class: 'mainp stack', style: { ...PAGE, maxWidth: '1100px' } }, top, kids);
    if (user.role !== 'admin') return page(note('Only admins can open this page.'));
    const alarm = s.problem && h('p', { class: 'alert', role: 'alert' }, s.problem);
    if (!s.all) return page(alarm || note('Opening the lists…'));
    return page(alarm, s.busy && h('p', { class: 'hint-box', role: 'status' }, s.busy), this.asked(),
      chips(Object.entries(HEADINGS).map(([k, x]) => ({ label: `${x.many} (${s.all.filter((y) => y.kind === k).length})`, on: s.kind === k, go: () => this.show(k) }))),
      this.adding(), this.listed());
  }

  // What staff asked for in the forms, and what an import could not find.
  asked() {
    const s = this.state, { store } = this.props, busy = !!s.busy;
    if (!s.waiting.length) return null;
    const row = (w) => {
      const key = w.kind + '|' + w.word, up = w.kind === 'sub_theme' ? w.themes.filter((t) => s.all.some((x) => x.kind === 'theme' && x.heading === t)) : [];
      return [w.word, HEADINGS[w.kind].label, `${plural(w.count, 'record')}: ${w.records.join(', ')}${w.count > w.records.length ? '…' : ''}`,
        s.meant?.key === key ? h('div', { class: 'stack tight' }, this.picker('meant', 'It means', [w.kind, TWIN[w.kind]], s.meant.value, (value) => this.setState({ meant: { key, value } }), false),
          h('div', { class: 'save-bar' }, button('Use this one', () => this.run('Changing the records…', async () => { await store.settleWanted(w.kind, w.word, s.all.find((x) => [w.kind, TWIN[w.kind]].includes(x.kind) && x.heading === s.meant.value[0]).id); this.setState({ meant: null }); toast('The records use that heading now.'); }), true, { disabled: busy || !s.meant.value.length }), link('Cancel', () => this.setState({ meant: null }))))
          : h('div', { class: 'save-bar' }, w.kind !== 'lcsh' && button(up.length ? `Add under ${up.join(', ')}` : 'Add to the list', () => this.run('Adding…', async () => { const r = await this.add(w.kind, [{ heading: w.word, source: 'PLMA' }], { broader: up.join('; ') }); if (r.wrong.length) throw new Error(r.wrong[0].why); toast(`${w.word} is on the list.`); }), false, { disabled: busy }),
            TWIN[w.kind] && button(`Add to ${HEADINGS[TWIN[w.kind]].many.toLowerCase()}`, () => this.run('Adding…', async () => { const r = await this.add(TWIN[w.kind], [{ heading: w.word, source: 'PLMA' }]); if (r.wrong.length) throw new Error(r.wrong[0].why); toast(`${w.word} is on the list.`); }), false, { disabled: busy }),
            FROM_LC.includes(w.kind) && button('Find in LC', () => { this.show(w.kind, { source: 'LC', wantedFor: w.word }); this.search(w.word); }, false, { disabled: busy }),
            button('It means another one', () => this.setState({ meant: { key, value: [] } }), false, { disabled: busy }),
            link('Not needed', async () => { if (await ask({ title: `Take "${w.word}" out of ${plural(w.count, 'record')}? It will not be asked for any more.`, ok: 'Take it out' })) this.run('Changing the records…', () => store.settleWanted(w.kind, w.word)); }))];
    };
    return panel(`Waiting for you (${s.waiting.length})`, note('Staff asked for these, or an import had them. When you add one, the records that wait for it get it at once, approved ones too.'), table(['Asked for', 'As', 'In', ''], s.waiting.slice(0, SHOWN).map(row), 820));
  }

  adding() {
    const s = this.state, info = HEADINGS[s.kind], lc = s.kind === 'lcsh' || (EITHER.includes(s.kind) && s.source === 'LC'), busy = !!s.busy, n = readLines(s.text).length, r = s.report;
    const place = [s.kind === 'sub_theme' && this.picker('add-broader', 'Under which general theme? Leave this empty if it goes with any theme.', ['theme'], s.broader, (broader) => this.setState({ broader })),
      s.kind === 'lcsh' && this.picker('add-related', 'Matches which PLMA theme? (optional)', ['theme', 'sub_theme'], s.related, (related) => this.setState({ related }))];
    return panel(`Add ${info.many.replace(/^(?!LC)./, (c) => c.toLowerCase())}`, h('div', { class: 'stack' },
      EITHER.includes(s.kind) && chips([['PLMA', 'Supplied by PLMA'], ['LC', 'From the Library of Congress']].map(([k, label]) => ({ label, on: s.source === k, go: () => this.setState({ source: k, hits: null, report: null }) }))),
      place,
      lc && h('form', { class: 'stack tight', onSubmit: (e) => { e.preventDefault(); if (s.q.trim()) this.search(s.q.trim()); } },
        h('label', { class: 'fld' }, `Search the Library of Congress for a ${{ lcsh: 'subject', location: 'place' }[s.kind] || 'name'}`, h('input', { type: 'search', value: s.q, maxLength: 200, onInput: (e) => this.setState({ q: e.currentTarget.value }) })),
        h('div', { class: 'save-bar' }, h('button', { class: 'btn main', disabled: busy || !s.q.trim() }, 'Search'), note('Only the words you type here are sent to id.loc.gov.')),
        s.hits && (s.hits.length ? table(['LC heading', 'Other spellings', 'Broader in LC', ''], s.hits.map((x) => [h('a', { href: x.uri, target: '_blank', rel: 'noopener' }, x.heading), x.use_for, x.broader, s.all.some((y) => y.kind === s.kind && y.uri === x.uri) ? pill('On the list', 'green') : button('Add', () => this.addHit(x), false, { disabled: busy })]), 760)
          : note(`The Library of Congress has nothing for "${s.q}".${EITHER.includes(s.kind) ? ' You can add it as supplied by PLMA.' : ''}`))),
      h('label', { class: 'fld' }, lc ? 'Or paste many LC headings, one on each line' : 'One heading on each line', h('textarea', { rows: 6, value: s.text, onInput: (e) => this.setState({ text: e.currentTarget.value }) }),
        h('span', { class: 'hint' }, lc ? 'Each one is looked up in the Library of Congress. Those it does not have stay in the box.' : `You can paste columns from a spreadsheet: heading, other spellings, note. Separate spellings with a semicolon. ${PUBLIC_WORDS}`)),
      h('div', { class: 'save-bar' }, button(`Add ${plural(n, 'heading')}`, this.addMany, !lc, { disabled: busy || !n })),
      r && h('div', { class: 'hint-box', role: 'status' }, `${plural(r.added.length, 'heading')} added.`, r.already.length > 0 && ` ${r.already.length} already there: ${r.already.slice(0, 10).join('; ')}${r.already.length > 10 ? '…' : ''}.`, r.records > 0 && ` ${plural(r.records, 'record')} that waited for one ${r.records === 1 ? 'has' : 'have'} it now.`,
        r.missing.length > 0 && ` Not in the Library of Congress: ${r.missing.slice(0, 20).join('; ')}${r.missing.length > 20 ? '…' : ''}.`, r.wrong.map((w) => h('div', null, `${w.heading}: ${w.why}`)))));
  }

  listed() {
    const s = this.state, q = plain(s.find), rows = s.all.filter((x) => x.kind === s.kind && (!s.find.trim() || plain([x.heading, x.use_for, x.broader].join(' ')).includes(q))).sort((a, b) => (a.heading.toLowerCase() < b.heading.toLowerCase() ? -1 : 1));
    const name = (x) => [x.heading, x.source === 'LC' && [' ', h('a', { href: x.uri, target: '_blank', rel: 'noopener', 'aria-label': `${x.heading} at the Library of Congress` }, 'LC')], x.shown === 'No' && [' ', pill('Staff only', 'amber')]];
    return panel('On the list', h('label', { class: 'fld' }, 'Search this list', h('input', { type: 'search', value: s.find, onInput: (e) => this.setState({ find: e.currentTarget.value }) })), s.edit && this.editing(), s.swap && this.swapping(),
      rows.length ? table(['Heading', 'Other spellings', s.kind === 'sub_theme' ? 'Under' : 'Related', 'Records', ''], rows.slice(0, SHOWN).map((x) => [name(x), x.use_for, s.kind === 'sub_theme' ? x.broader || 'Any theme' : x.related, s.uses[x.id] || 0,
        h('div', { class: 'save-bar' }, button('Change', () => this.setState({ edit: { ...x, broader: words(x.broader), related: words(x.related) }, swap: null }), false, { disabled: !!s.busy }), link('Remove', () => this.drop(x)))]), 760) : note(s.find ? 'Nothing matches.' : 'This list is empty.'),
      rows.length > SHOWN && note(`The first ${SHOWN} of ${rows.length} are shown. Search to find the others.`));
  }
  editing() {
    const { edit: e, busy } = this.state, set = (k) => (v) => this.setState({ edit: { ...this.state.edit, [k]: v?.currentTarget ? v.currentTarget.value : v } });
    return h('form', { class: 'panel edge', onSubmit: (ev) => { ev.preventDefault(); this.run('Saving…', async () => {
      const r = await this.props.store.saveHeading(e.id, { kind: e.kind, heading: e.heading, use_for: e.use_for, note: e.note, shown: e.shown, broader: e.broader.join('; '), related: e.related.join('; ') }, e.version);
      this.setState({ edit: null }); toast(`Saved.${r.records ? ` ${plural(r.records, 'record')} changed with it.` : ''}`); }); } },
      h('h3', null, `Change "${this.state.all.find((x) => x.id === e.id)?.heading}"`),
      h('label', { class: 'fld' }, 'Heading', h('input', { type: 'text', value: e.heading, maxLength: 200, readOnly: e.source === 'LC', onInput: set('heading') }), h('span', { class: 'hint' }, e.source === 'LC' ? 'This is the wording of the Library of Congress.' : 'New words are changed in every record. The old words stay as another spelling, which you can take out below afterwards.')),
      TWIN[e.kind] && h('label', { class: 'fld' }, 'This is', h('select', { value: e.kind, onChange: set('kind') }, h('option', { value: 'people' }, 'A person'), h('option', { value: 'organizations' }, 'An organization')), h('span', { class: 'hint' }, 'The records follow when you change this.')),
      h('label', { class: 'fld' }, 'Other spellings, separated by semicolons', h('input', { type: 'text', value: e.use_for, maxLength: 2000, onInput: set('use_for') }), h('span', { class: 'hint' }, PUBLIC_WORDS)),
      e.kind === 'sub_theme' && this.picker('edit-broader', 'Under which general theme? Empty means any theme.', ['theme'], e.broader, set('broader')),
      this.picker('edit-related', { theme: 'Matching LC headings, and related themes', sub_theme: 'Matching LC headings, and related sub-themes', lcsh: 'Matching PLMA themes, and related LC headings', people: 'Related people and organizations', organizations: 'Related people and organizations', location: 'Related places' }[e.kind], RELATED[e.kind], e.related, set('related')),
      h('label', { class: 'fld' }, 'Note', h('textarea', { rows: 2, maxLength: 2000, value: e.note, onInput: set('note') }), h('span', { class: 'hint' }, 'When to use this heading, or who this is. Researchers see the note too.')),
      h('label', { class: 'fld' }, 'Show to researchers', h('select', { value: e.shown || 'Yes', onChange: set('shown') }, h('option', { value: 'Yes' }, 'Yes, with approved Public records'), h('option', { value: 'No' }, 'No, staff only'))),
      h('div', { class: 'save-bar' }, h('button', { class: 'btn main', disabled: !!busy }, 'Save'), button('Cancel', () => this.setState({ edit: null }))));
  }
  drop = async (x) => {
    if (this.state.uses[x.id]) return this.setState({ swap: { from: x, to: [] }, edit: null });
    if (await ask({ title: `Remove "${x.heading}" from the list?`, ok: 'Remove' })) this.run('Removing…', async () => { await this.props.store.removeHeading(x.id); toast('Removed.'); });
  };
  swapping() {
    const { from, to } = this.state.swap, other = to.length && this.state.all.find((x) => x.kind === from.kind && x.heading === to[0]);
    return h('div', { class: 'panel edge' }, h('h3', null, `Remove "${from.heading}"`), note(`${plural(this.state.uses[from.id], 'record')} ${this.state.uses[from.id] === 1 ? 'uses' : 'use'} it. Pick the heading that takes its place. The old words become another spelling of that one.`),
      this.picker('swap-to', 'Heading to use instead', [from.kind], to, (v) => this.setState({ swap: { from, to: v } }), false),
      h('div', { class: 'save-bar' }, button('Replace and remove', () => this.run('Changing the records…', async () => { const r = await this.props.store.removeHeading(from.id, other.id); this.setState({ swap: null }); toast(`Done. ${plural(r.records, 'record')} changed.`); }), true, { disabled: !!this.state.busy || !other || other.id === from.id }), button('Cancel', () => this.setState({ swap: null }))));
  }
}
