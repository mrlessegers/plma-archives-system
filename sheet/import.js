// Import an old inventory: pick a .csv or .xlsx, match its columns to the questions, look at the rows, save them.
// The file is read here, in the browser. Only the rows that someone chooses to save go to the Google Sheet.
import { h, Component } from '../public/preact.js';
import { boxId, canInventory } from '../public/core.js';
import { finder, kindsOf, words } from '../public/heading-lists.js';
import { HeadingPicker } from '../public/heading-picker.js';
import { HOLDS, collectionName, unanswered } from '../public/fields.js';
import { button, head, note, panel, pill, table } from '../public/parts.js';
import { ask, plural, toast, today, when } from '../public/ui.js';
import { BOX, IMPORTS, NOTES, SKIP, boxNumber, fitRow, guess, headRow, likeness, needed, questions, unknownWords } from './import-fit.js';
import { readFile } from './read-file.js';

const PART = 100, SHOWN = 100, LISTS = ['folder', 'sheet', 'print', 'av', 'object'];
const things = (n, kind) => (kind === 'av' ? `${n} ${n === 1 ? 'tape or disc' : 'tapes and discs'}` : plural(n, IMPORTS[kind].one));
const NEW = { file: '', sheets: null, tab: 0, headAt: 0, map: [], answers: {}, choices: {}, dayFirst: false, carry: false, oneBox: '', numbers: {}, picks: {}, show: 'all', saving: null, done: null, boxAnswers: null };

export class ImportPage extends Component {
  constructor(props) { super(props); this.state = { ...NEW, kind: '', accession: '', problem: '' }; }
  componentDidMount() {
    if (this.props.user.role !== 'admin') return;
    this.load();
    addEventListener('beforeunload', (e) => { if (this.state.sheets && !this.state.done) e.preventDefault(); });
  }
  // A file that is open and not saved yet is asked about before another page opens.
  componentDidUpdate() { const on = !!this.state.sheets && !this.state.done; if (on !== !!this.held) { this.held = on; this.props.hold?.(on); } }
  componentWillUnmount() { if (this.held) this.props.hold?.(false); }
  async load() {
    const { store } = this.props;
    try {
      const [accessions, boxes, sites, imports, headings, ...lists] = await Promise.all([store.listAccessions(), store.listBoxes(), store.listRecords('site'), store.listImports(), store.listHeadings(), ...LISTS.map((k) => store.listRecords(k))]);
      this.setState({ accessions, boxes, sites, imports, headings, find: finder(headings), lists: Object.fromEntries(LISTS.map((k, i) => [k, lists[i]])), problem: '' });
    } catch (e) { this.setState({ problem: e.message }); }
  }

  // ---- What the person chose
  pick = async (e) => {
    const file = e.currentTarget.files[0]; e.currentTarget.value = '';
    if (!file) return;
    try { const sheets = await readFile(file); const { holds } = this.state.answers; this.setState({ ...NEW, answers: { holds }, sheets, file: file.name, problem: '' }); this.open(sheets, 0, undefined, undefined, holds); } catch (x) { this.setState({ ...NEW, problem: x.message }); }
  };
  open(sheets, tab, headAt = headRow(sheets[tab].rows), kind = this.state.kind, holds = this.state.answers.holds) { this.setState({ tab, headAt, map: guess(kind, this.heads(sheets[tab].rows, headAt), holds), numbers: {}, picks: {}, choices: {}, batch: crypto.randomUUID() }); }
  heads(rows, at) { const wide = Math.max(...rows.map((r) => r.length)); return Array.from({ length: wide }, (_, i) => rows[at]?.[i] || ''); }
  setIn = (what, key, value) => this.setState((s) => ({ [what]: { ...s[what], [key]: value } }));

  // Everything the page shows is worked out again from the file and the choices.
  work() {
    const s = this.state, all = s.sheets[s.tab].rows, heads = this.heads(all, s.headAt), acc = s.accessions.find((a) => a.accession_no === s.accession);
    const plan = { kind: s.kind, heads, map: s.map, answers: s.answers, choices: s.choices, dayFirst: s.dayFirst, find: s.find };
    const boxAt = s.map.indexOf(BOX), rows = [];
    let above = '';
    all.slice(s.headAt + 1).forEach((cells, i) => {
      if (!cells.some(Boolean)) return;
      const row = [...cells];
      if (boxAt >= 0) { if (!row[boxAt] && s.carry) row[boxAt] = above; above = row[boxAt] || above; }
      rows.push({ line: s.headAt + 2 + i, cells: row });
    });
    const words = unknownWords(plan, rows.map((r) => r.cells)), names = new Map(), missing = new Map();
    const here = new Set(s.boxes.map((b) => b.container_id)), closed = new Set(s.boxes.filter((b) => !canInventory(s.accessions.find((a) => a.accession_no === b.accession_no) || {})).map((b) => b.container_id));
    const seen = new Map((s.kind === 'box' ? [] : s.lists[s.kind]).filter((r) => r.status !== 'Removed').map((r) => [likeness(s.kind, r.parent, r), r.id])), before = new Set(seen.keys());
    for (const r of rows) {
      Object.assign(r, fitRow(plan, r.cells));
      const name = boxAt >= 0 ? r.box : s.oneBox;
      r.no = boxAt >= 0 ? s.numbers[name] ?? boxNumber(name) : boxNumber(name);
      if (boxAt >= 0 && name) names.set(name, (names.get(name) || 0) + 1);
      const id = r.no && acc ? boxId(acc.collection_code, r.no) : '';
      if (!(Number(r.no) >= 1 && Number(r.no) <= 999)) r.problems.unshift(name ? 'Box: give it a number from 1 to 999' : 'Box: missing');
      else if (s.kind === 'box' && here.has(id)) r.problems.unshift(`${id} already exists`);
      else if (s.kind !== 'box' && !here.has(id)) { r.problems.unshift(`${id} is not in the archive yet`); missing.set(r.no, id); }
      else if (s.kind !== 'box' && closed.has(id)) r.problems.unshift(`${id} belongs to an accession that is closed`);
      const like = likeness(s.kind, id, { ...r.data });
      if (seen.has(like)) r.twin = before.has(like) ? `Looks like ${seen.get(like)}` : `Same as row ${seen.get(like)}`; else seen.set(like, r.line);
      if (s.kind === 'box' && r.twin) r.problems.unshift('Box: ' + r.twin.replace('Same as', 'same number as'));
      r.on = !r.problems.length && (s.picks[r.line] ?? !r.twin);
    }
    return { heads, plan, rows, words, names, missing: [...missing.keys()].sort((a, b) => a - b), acc, boxAt };
  }

  // ---- Saving. Each part is saved whole, and the same part is never saved twice, so trying again is safe.
  async save(kind, rows, done) {
    const { store } = this.props, { file, accession, batch } = this.state, parts = [];
    for (let i = 0; i < rows.length; i += PART) parts.push({ part: crypto.randomUUID(), rows: rows.slice(i, i + PART) });
    const run = async (from) => {
      for (let i = from; i < parts.length; i++) {
        this.setState({ saving: { text: `Saving ${Math.min((i + 1) * PART, rows.length)} of ${rows.length}…` }, problem: '' });
        try { await store.importRows({ part: parts[i].part, batch, file, accession, kind, rows: parts[i].rows }); } catch (e) {
          return this.setState({ saving: { text: `${i * PART} of ${rows.length} rows are saved.`, retry: () => run(i) }, problem: e.message });
        }
      }
      await this.load();
      this.setState({ saving: null });
      done();
    };
    await run(0);
  }
  saveRows = (w) => { const rows = w.rows.filter((r) => r.on), { kind } = this.state; this.save(kind, rows.map((r) => ({ box: r.no, data: r.data })), () => this.setState({ ...NEW, done: { n: rows.length, kind } })); };
  makeBoxes = (w) => {
    const { kind, boxAnswers } = this.state, first = { listing_method: kind === 'folder' ? 'Folder list' : 'Item list', ...boxAnswers };
    this.save('box', w.missing.map((no) => ({ box: no, data: first })), () => { this.setState({ boxAnswers: null }); toast('The boxes are made.'); });
  };
  undo = async (one) => {
    if (!await ask({ title: `Undo the import of ${one.file}? Its records leave the Sheet. Records that someone has changed or used since then stay.`, ok: 'Undo the import' })) return;
    this.setState({ saving: { text: 'Taking the records out…' }, problem: '' });
    try { const r = await this.props.store.undoImport(one.batch); toast(`${plural(r.removed, 'record')} taken out.${r.kept.length ? ` ${r.kept.length} stayed.` : ''}`); this.setState({ kept: r.kept }); await this.load(); } catch (e) { this.setState({ problem: e.message }); }
    this.setState({ saving: null, batch: crypto.randomUUID() });
  };

  // ---- The page
  input(f, value, set) {
    if (f.type === 'heading') return h(HeadingPicker, { id: 'imp-' + ++this.pickers, label: f.label, options: this.state.headings.filter((x) => kindsOf(f).includes(x.kind)), value: words(value), many: f.many, onChange: (x) => set(x.value.join('; ')) });
    const options = f.name === 'site' ? this.state.sites.map((x) => x.name) : f.options, on = (e) => set(e.currentTarget.value);
    return options && f.type !== 'checks' ? h('select', { 'aria-label': f.label, value, onChange: on }, h('option', { value: '' }, 'Choose'), options.map((o) => (Array.isArray(o) ? o : [o, o])).map(([v, l]) => h('option', { value: v, selected: v === value }, l)))
      : h('input', { 'aria-label': f.label, type: f.type === 'date' ? 'date' : 'text', value, maxLength: 4000, onInput: on });
  }
  render({ user }, s) {
    this.pickers = 0;
    const top = head({ title: 'Import an old inventory', lead: 'Add the rows of a .csv or .xlsx file to the archive. The file is read in your browser and is not sent anywhere. Only the rows you save go to the Google Sheet. Existing records are never changed.' });
    const page = (...kids) => h('div', { class: 'stack wide' }, top, kids);
    if (user.role !== 'admin') return page(note('Only admins can open this page.'));
    const alarm = s.problem && h('p', { class: 'alert', role: 'alert' }, s.problem);
    if (!s.accessions) return page(alarm || note('Opening the records…'));
    const open = s.accessions.filter(canInventory), ready = s.kind && s.accession, busy = !!s.saving;
    const w = s.sheets && this.work();
    return page(alarm, s.done && h('p', { class: 'hint-box' }, `${things(s.done.n, s.done.kind)} saved. You can undo the whole import at the bottom of this page.`),
      panel('1. The list', h('div', { class: 'stack' },
        !open.length && h('p', { class: 'alert' }, 'No accession is open for inventory yet. First log an intake for this material and clear it. Old material without a record needs one too.'),
        h('div', { class: 'kv' },
          h('label', { class: 'fld' }, 'What does it list?', h('select', { value: s.kind, disabled: busy, onChange: (e) => { const kind = e.currentTarget.value; this.setState({ kind, answers: {}, done: null }); if (s.sheets) this.open(s.sheets, s.tab, s.headAt, kind, ''); } }, h('option', { value: '' }, 'Choose'), Object.entries(IMPORTS).map(([k, i]) => h('option', { value: k }, i.label)))),
          s.kind === 'folder' && h('label', { class: 'fld' }, 'What do the folders hold?', h('select', { value: s.answers.holds || HOLDS[0], disabled: busy, onChange: (e) => { const holds = e.currentTarget.value; this.setState({ answers: { holds }, done: null }); if (s.sheets) this.open(s.sheets, s.tab, s.headAt, s.kind, holds); } }, HOLDS.map((x) => h('option', { value: x }, x)))),
          h('label', { class: 'fld' }, 'Which accession does it belong to?', h('select', { value: s.accession, disabled: busy, onChange: (e) => this.setState({ accession: e.currentTarget.value }) }, h('option', { value: '' }, 'Choose'), open.map((a) => h('option', { value: a.accession_no }, `${a.accession_no} · ${collectionName(a.collection_code)}`))))),
        h('div', { class: 'save-bar' }, h('label', { class: 'btn' + (s.sheets ? '' : ' main'), style: ready && !busy ? null : { opacity: 0.5 } }, s.sheets ? 'Pick another file' : 'Pick the file', h('input', { type: 'file', accept: '.csv,.tsv,.txt,.xlsx', class: 'hide', disabled: !ready || busy, onChange: this.pick })), s.file && note(s.file)))),
      w && this.matching(w, busy), w && this.preview(w, busy), !w && s.saving && note(s.saving.text), this.past(busy));
  }

  matching(w, busy) {
    const s = this.state, fields = questions(s.kind, s.answers.holds), left = needed(s.kind, s.answers.holds), must = new Set(left.map((f) => f.name)), text = (r, i) => (r.cells[i] || '').slice(0, 60);
    const targets = [...(s.kind === 'box' ? [[BOX, 'Box number']] : [[BOX, 'Box']]), ...fields.map((f) => [f.name, f.label + (must.has(f.name) ? ' (required)' : '')]), [NOTES, 'Keep it in the notes'], [SKIP, 'Leave it out']];
    return [panel('2. The columns', h('fieldset', { class: 'stack', disabled: busy, style: { border: 0, padding: 0, margin: 0 } },
      h('div', { class: 'kv' },
        s.sheets.length > 1 && h('label', { class: 'fld' }, 'Sheet in the workbook', h('select', { value: s.tab, onChange: (e) => this.open(s.sheets, Number(e.currentTarget.value)) }, s.sheets.map((x, i) => h('option', { value: i }, x.name)))),
        h('label', { class: 'fld' }, 'The headings are in row', h('input', { type: 'number', min: 1, max: 50, value: s.headAt + 1, onChange: (e) => this.open(s.sheets, s.tab, Math.min(50, Math.max(1, Number(e.currentTarget.value) || 1)) - 1) })),
        h('label', { class: 'fld' }, 'A date such as 3/4/1986 is', h('select', { value: s.dayFirst ? 'd' : 'm', onChange: (e) => this.setState({ dayFirst: e.currentTarget.value === 'd' }) }, h('option', { value: 'm' }, 'March 4'), h('option', { value: 'd' }, '3 April')))),
      note('Check what each column becomes. The first guesses come from the headings.'),
      table(['Column in the file', 'Example', 'Becomes'], w.heads.map((name, i) => [name || `Column ${i + 1}`, text(w.rows.find((r) => r.cells[i]) || { cells: [] }, i),
        h('div', { class: 'fld' }, h('select', { 'aria-label': `${name || 'Column ' + (i + 1)} becomes`, value: s.map[i], onChange: (e) => { const map = [...s.map]; map[i] = e.currentTarget.value; this.setState({ map, picks: {} }); } }, targets.map(([v, l]) => h('option', { value: v, selected: v === s.map[i] }, l))))])),
      w.boxAt >= 0 && s.kind !== 'box' && h('label', { class: 'save-bar' }, h('input', { type: 'checkbox', checked: s.carry, onChange: (e) => this.setState({ carry: e.currentTarget.checked }) }), 'Where the box is blank, use the box from the row above'),
      w.boxAt < 0 && s.kind !== 'box' && h('label', { class: 'fld' }, 'No column says which box. Box number for every row', h('input', { type: 'text', value: s.oneBox, onInput: (e) => this.setState({ oneBox: e.currentTarget.value }) })))),
    panel('3. What the file does not say', h('fieldset', { class: 'stack', disabled: busy, style: { border: 0, padding: 0, margin: 0 } },
      left.length > 0 && note('These answers are required. What you give here is used for every row where the file has none.'),
      h('div', { class: 'kv' }, left.map((f) => h(f.type === 'heading' ? 'div' : 'label', { class: 'fld', key: f.name }, f.label, this.input(f, s.answers[f.name] || '', (v) => this.setIn('answers', f.name, v))))),
      w.names.size > 0 && h('details', { open: [...w.names.keys()].some((n) => !(s.numbers[n] ?? boxNumber(n))) }, h('summary', null, `Box names in the file (${w.names.size})`),
        table(['In the file', 'Rows', 'Box number here'], [...w.names].map(([n, times]) => [n, times, h('div', { class: 'fld' }, h('input', { type: 'text', inputMode: 'numeric', 'aria-label': `Number for ${n}`, value: s.numbers[n] ?? boxNumber(n), onInput: (e) => this.setIn('numbers', n, e.currentTarget.value.trim()) }))]), 400)),
      w.words.length > 0 && h('div', { class: 'stack tight' }, h('strong', null, 'Words that are not on the lists'), note('Pick what each one means. Without a choice, a theme or name waits for an admin under PLMA > Subject headings, and any other word is kept in the notes.'),
        table(['Question', 'In the file', 'Rows', 'Means'], w.words.slice(0, 60).map((x) => [x.field.label, x.word, x.times, h('div', { class: 'fld' }, this.input(x.field, s.choices[x.key] || '', (v) => this.setIn('choices', x.key, v)))]), 500))))];
  }

  preview(w, busy) {
    const s = this.state, on = w.rows.filter((r) => r.on), later = on.filter((r) => unanswered(s.kind, r.data).length).length, bad = w.rows.filter((r) => r.problems.length), twins = w.rows.filter((r) => r.twin && !r.problems.length);
    const list = { all: w.rows, bad, twins, on }[s.show], tab = (k, l, n) => h('button', { type: 'button', class: 'btn', 'aria-pressed': s.show === k, style: s.show === k ? { background: '#E4EEEC' } : null, onClick: () => this.setState({ show: k }) }, `${l} (${n})`);
    const cols = questions(s.kind, s.answers.holds).filter((f) => w.rows.some((r) => r.data[f.name])), boxForm = questions('box').filter((f) => f.required);
    const answers = s.boxAnswers || {}, boxDone = boxForm.every((f) => answers[f.name]);
    return [w.missing.length > 0 && panel(plural(w.missing.length, 'box') + ' in the file ' + (w.missing.length === 1 ? 'is' : 'are') + ' not in the archive yet', h('div', { class: 'stack' },
      note(`Numbers: ${w.missing.join(', ')}. Make them here with the same answers for all, and correct each box later. If you have a list of boxes, import that first. They start as Staff only, and undoing this import takes them out too.`),
      s.boxAnswers ? [h('div', { class: 'kv' }, boxForm.map((f) => h('label', { class: 'fld', key: f.name }, f.label, this.input(f, answers[f.name] || '', (v) => this.setIn('boxAnswers', f.name, v))))), h('div', { class: 'save-bar' }, button(`Make ${plural(w.missing.length, 'box')}`, () => this.makeBoxes(w), true, { disabled: busy || !boxDone }), !boxDone && note('Answer every question first.'))]
        : h('div', { class: 'save-bar' }, button('Make these boxes', () => this.setState({ boxAnswers: { inventoried_by: this.props.user.name, date_inventoried: today(), contents_summary: `From the old inventory ${s.file}`.slice(0, 300) } }))))),
    panel('4. Look before you save', h('div', { class: 'stack' },
      h('div', { class: 'save-bar' }, tab('all', 'All rows', w.rows.length), tab('on', 'Will be saved', on.length), tab('bad', 'With a problem', bad.length), tab('twins', 'Probably here already', twins.length)),
      note('Rows with a problem are not saved. Rows that are probably here already are saved only if you tick them.'),
      list.length ? table(['Save', 'Row', 'Check', s.kind === 'box' ? 'Box number' : 'Box', ...cols.map((f) => f.label)], list.slice(0, SHOWN).map((r) => [
        h('input', { type: 'checkbox', 'aria-label': `Save row ${r.line}`, checked: r.on, disabled: busy || r.problems.length > 0, onChange: (e) => this.setIn('picks', r.line, e.currentTarget.checked) }), r.line,
        r.problems.length ? h('div', null, pill('Problem', 'red'), ' ', r.problems.join('. ')) : r.twin ? h('div', null, pill('Probably here', 'amber'), ' ', r.twin) : r.moved.length || r.asked.length ? h('div', null, pill('Ready', 'green'), r.moved.length > 0 && ` In the notes: ${r.moved.join(', ')}.`, r.asked.length > 0 && [' ', pill('Not on the list', 'amber'), ' ' + r.asked.join('; ')]) : pill('Ready', 'green'),
        r.no || r.box, ...cols.map((f) => (r.data[f.name] || '').slice(0, 120))]), 700 + cols.length * 130) : note('No rows here.'),
      list.length > SHOWN && note(`The first ${SHOWN} of ${list.length} rows are shown.`),
      later > 0 && note(`${things(later, s.kind)} ${later === 1 ? 'has' : 'have'} no time value or retention period. They can be saved now, and are marked on the box list until someone fills them in.`),
      h('div', { class: 'save-bar' }, button(`Save ${things(on.length, s.kind)}`, () => this.saveRows(w), true, { disabled: busy || !on.length }), s.saving && note(s.saving.text), s.saving?.retry && button('Try again', s.saving.retry))))];
  }

  past(busy) {
    const s = this.state;
    return panel('Earlier imports', !s.imports.length ? note('Nothing has been imported yet.') : h('div', { class: 'stack' },
      s.kept?.length > 0 && h('p', { class: 'hint-box' }, `These stayed, because someone has changed or used them since: ${s.kept.slice(0, 50).join(', ')}${s.kept.length > 50 ? ' and more' : ''}.`),
      table(['File', 'Saved', 'By', 'When', ''], s.imports.map((i) => [i.file, Object.entries(i.counts).map(([k, n]) => things(n, k)).join(', '), i.by, when(i.at), i.undone ? pill(i.kept ? `Undone, ${i.kept} stayed` : 'Undone') : button('Undo', () => this.undo(i), false, { disabled: busy })]))));
  }
}
