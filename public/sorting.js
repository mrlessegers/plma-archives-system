// Step 2 of the arrangement project: sort every group into a series, move it to a working folder, and make the final files.
// The rules are in public/arrangement.js. Every change saves at once.
import { h, Component } from './preact.js';
import { bar, button, chips, link, note, pickOne, pill, progress, table } from './parts.js';
import { byDate, cite, extentOf, fileCode, groupsOf, inFile, spanOf } from './arrangement.js';
import { lastPeople, loadPeople, personOptions } from './people.js';
import { parse } from './records.js';
import { ask, plural, today } from './ui.js';

const PAGE = 100, STEPS = [['sort', 'A. Sort list'], ['move', 'B. Move'], ['files', 'C. Final files'], ['boxes', 'D. Boxes']];
const uniq = (list) => [...new Set(list.filter(Boolean))].sort();
const sum = (list) => list.reduce((n, g) => n + g.count, 0);

export class Sorting extends Component {
  state = { part: 'sort', show: 'none', pass: 'dated', box: '', theme: '', node: '', page: 0, ticks: new Set(), bulk: '', folder: '', staging: '', by: '', title: '', open: '', ...(this.props.app.sortedAt?.code === this.props.code && this.props.app.sortedAt.state) };
  componentDidMount() { const { app } = this.props; app.sortedAt = null; loadPeople(app.props.store).then(() => this.forceUpdate(), () => {}); }
  run = (action, input, message = 'Saved.', then) => this.props.app.saveSoon(async () => { await this.props.app.props.store.arrange(this.props.code, action, input); if (then) this.setState(then); }, message);
  look = (x) => this.setState({ page: 0, ticks: new Set(), ...x });
  tick = (ids, on) => this.setState((s) => { const t = new Set(s.ticks); ids.forEach((i) => (on ? t.add(i) : t.delete(i))); return { ticks: t }; });

  seriesPick(label, value, onPick, empty = 'Not decided') {
    return h('select', { class: 'inline', 'aria-label': label, value, onChange: (e) => onPick(e.target.value) }, h('option', { value: '' }, empty), this.props.tree.map((n) => h('option', { value: n.id, selected: n.id === value }, `${n.ref} ${n.title}`)));
  }
  box = (g) => h('input', { type: 'checkbox', 'aria-label': `Tick ${g.id}`, checked: this.state.ticks.has(g.id), onChange: (e) => this.tick([g.id], e.target.checked) });
  // A group as PLMA writes it: box and record group, with what is known about it.
  about = (g) => h('div', null, h('strong', null, g.what || 'No title'), h('br'), h('span', { class: 'note' }, [g.theme !== g.what && g.theme, g.label && `Label: ${g.label}`, g.place.note && `Note: ${g.place.note}`, g.place.see_also && `See also ${this.name(g.place.see_also)}`].filter(Boolean).join(' · ')));
  name = (id) => { const n = this.props.tree.find((x) => x.id === id); return n ? `${n.ref} ${n.title}` : ''; };
  passes = (groups) => chips([['dated', 'Dated: this pass'], ['later', 'Undated or a range: later pass'], ['all', 'Both']].map(([k, l]) => ({ label: `${l} (${groups.filter((g) => k === 'all' || g.dated === (k === 'dated')).length})`, on: this.state.pass === k, go: () => this.look({ pass: k }) })));
  inPass = (g) => this.state.pass === 'all' || g.dated === (this.state.pass === 'dated');
  tickAll = (shown) => { const all = shown.length > 0 && shown.every((g) => this.state.ticks.has(g.id)); return button(all ? 'Untick all' : `Tick all ${shown.length} shown here`, () => this.tick(shown.map((g) => g.id), !all), false, { disabled: !shown.length }); };
  paged(rows, draw) {
    const p = Math.min(this.state.page, Math.max(0, Math.ceil(rows.length / PAGE) - 1));
    return [draw(rows.slice(p * PAGE, p * PAGE + PAGE)), rows.length > PAGE && bar(button('Back', () => this.setState({ page: p - 1 }), false, { disabled: !p }), note(`${p * PAGE + 1} to ${Math.min(rows.length, p * PAGE + PAGE)} of ${rows.length}`), button('Next', () => this.setState({ page: p + 1 }), false, { disabled: (p + 1) * PAGE >= rows.length }))];
  }

  render({ P, tree, code, cat, app }, s) {
    const groups = groupsOf(P).sort((a, b) => (a.id < b.id ? -1 : 1));
    if (!groups.length) return note('Nothing is listed in this collection yet. Add folders in the box lists, or import your sorting notes.');
    const dated = groups.filter((g) => g.dated);
    return h('div', { class: 'stack' }, h('p', { class: 'hint-box' }, 'A group is one entry of the inventory: a folder, or a single item that is in no folder. Each group goes to its own series, so one old box can feed many series. The old boxes keep their numbers.'),
      h('div', { class: 'kv' }, [['Groups', groups.length], ['With a series', groups.filter((g) => g.to).length], ['Dated, this pass', `${dated.length} (${dated.filter((g) => g.moved).length} moved)`], ['Final files', P.files.length]].map(([k, v]) => h('div', null, h('span', { class: 'note' }, k), h('strong', null, v)))),
      chips(STEPS.map(([k, label]) => ({ label, on: s.part === k, go: () => this.look({ part: k, pass: 'dated' }) }))),
      { sort: () => this.sortList(groups), move: () => this.moveList(groups), files: () => this.fileList(groups, cat), boxes: () => this.boxList(groups) }[s.part]());
  }

  sortList(groups) {
    const s = this.state, base = groups.filter((g) => this.inPass(g) && (!s.box || g.box === s.box) && (!s.theme || g.theme === s.theme)), SHOW = [['none', 'No series yet', (g) => !g.to], ['check', 'To check', (g) => g.place.to_check], ['all', 'All', () => true]];
    const rows = base.filter(SHOW.find((x) => x[0] === s.show)[2]), ids = [...s.ticks];
    return [note('Give every group a series. Filter by theme, tick what belongs together, and set the series for all of it at once. Tick "To check" when you are not sure. The group cannot be moved until that is settled.'),
      this.passes(groups), chips(SHOW.map(([k, l, is]) => ({ label: `${l} (${base.filter(is).length})`, on: s.show === k, go: () => this.look({ show: k }) }))),
      h('div', { class: 'save-bar end' }, pickOne('Old box', s.box, [['', 'All boxes'], ...uniq(groups.map((g) => g.box)).map((b) => [b, b])], (box) => this.look({ box })), pickOne('Theme', s.theme, [['', 'All themes'], ...uniq(groups.map((g) => g.theme)).map((t) => [t, t])], (theme) => this.look({ theme }))),
      h('div', { class: 'hint-box save-bar' }, this.tickAll(rows), h('strong', null, `${ids.length} ticked go to`), this.seriesPick('Series for the ticked groups', s.bulk, (bulk) => this.setState({ bulk }), 'Choose a series'), button('Set the series', () => this.run('place', { ids, data: { goes_to: s.bulk } }, `${plural(ids.length, 'group')} sorted.`, { ticks: new Set() }), true, { disabled: !ids.length || !s.bulk })),
      this.paged(rows, (part) => (part.length ? table(['', 'Box and group', 'What it is', 'Date', 'Count', 'Goes to', 'To check', ''], part.flatMap((g) => {
        const one = [this.box(g), cite(g), this.about(g), g.written, g.kind === 'box' ? 'Whole box' : g.count || 'Not counted', this.seriesPick(`Series for ${g.id}`, g.to, (to) => this.run('place', { ids: [g.id], data: { goes_to: to } })),
          h('input', { type: 'checkbox', 'aria-label': `${g.id} needs checking`, checked: !!g.place.to_check, onChange: (e) => this.run('place', { ids: [g.id], data: { to_check: e.target.checked ? 'Yes' : '' } }) }), link(s.open === g.id ? 'Close' : 'Note', () => this.setState({ open: s.open === g.id ? '' : g.id }))];
        return s.open !== g.id ? [one] : [one, ['', '', h('label', { class: 'fld' }, 'Note, such as a date to confirm', h('input', { class: 'inline', maxLength: 1000, defaultValue: g.place.note || '', onChange: (e) => this.run('place', { ids: [g.id], data: { note: e.target.value } }) })), '', '', h('div', { class: 'fld' }, 'Cross-reference from', this.seriesPick(`Cross-reference for ${g.id}`, g.place.see_also || '', (to) => this.run('place', { ids: [g.id], data: { see_also: to } }), 'None')), '', '']];
      }), 1000) : note('No groups here.')))];
  }

  // The series and sub-series that something goes to, the ones to do first on top.
  nodePick(groups) {
    const { tree } = this.props, first = (n) => Number(n.first || tree.find((x) => x.id === n.parent)?.first || 99), used = tree.filter((n) => groups.some((g) => g.to === n.id)).map((n, i) => [n, i]).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map(([n]) => n);
    const node = used.find((n) => n.id === this.state.node) || used[0];
    return { node, pick: used.length ? pickOne('Series or sub-series', node.id, used.map((n) => { const all = groups.filter((g) => g.to === n.id && g.dated); return [n.id, `${n.ref} ${n.title} (${all.filter((g) => g.moved).length} of ${all.length} dated groups moved)`]; }), (id) => this.look({ node: id }), { class: 'fld grow' }) : note('No group has a series yet. Start with the sort list.') };
  }

  moveList(groups) {
    const s = this.state, me = this.props.app.data().who, { node, pick } = this.nodePick(groups);
    if (!node) return pick;
    const mine = groups.filter((g) => g.to === node.id), rows = mine.filter(this.inPass).sort(byDate), ids = rows.filter((g) => s.ticks.has(g.id)).map((g) => g.id), other = groups.filter((g) => g.place.see_also === node.id);
    const set = (g, key, label) => h('input', { class: 'inline', style: { minWidth: '120px' }, 'aria-label': `${label} for ${g.id}`, maxLength: 200, disabled: !!g.place.file, key: g.id + key + (g.place[key] || ''), defaultValue: g.place[key] || '', onChange: (e) => this.run('place', { ids: [g.id], data: { [key]: e.target.value } }) });
    const typed = { ...(s.folder.trim() && { working_folder: s.folder }), ...(s.staging.trim() && { staging_box: s.staging }) };
    return [h('ol', { class: 'flat' }, ['Check the date and the count against the backs of the photos and the label. Settle everything marked "to check".', 'Take the group out of its old box with its separator. Leave a removal slip in pencil.', 'Put it in its working folder, oldest in front, in a staging box for this series. Update the provisional slip.', 'Mark it as moved here.'].map((x) => h('li', null, x))),
      h('div', { class: 'save-bar end' }, pick), this.passes(mine),
      h('div', { class: 'hint-box stack tight' }, h('div', { class: 'save-bar end' }, this.tickAll(rows), h('label', { class: 'fld' }, 'Working folder', h('input', { value: s.folder, placeholder: `${node.ref}-A`, maxLength: 200, onInput: (e) => this.setState({ folder: e.target.value }) })), h('label', { class: 'fld' }, 'Staging box', h('input', { value: s.staging, placeholder: `Staging ${node.ref}`, maxLength: 200, onInput: (e) => this.setState({ staging: e.target.value }) })), button(`Set for the ${ids.length} ticked`, () => this.run('place', { ids, data: typed }), false, { disabled: !ids.length || !Object.keys(typed).length })),
        h('div', { class: 'save-bar end' }, h('label', { class: 'fld' }, 'Moved by', h('select', { onChange: (e) => this.setState({ by: e.target.value }) }, personOptions(lastPeople() || [], s.by || me, me))), button(`Mark ${ids.length} as moved`, () => this.run('move', { ids, by: s.by || me }, 'Marked as moved.', { ticks: new Set() }), true, { disabled: !ids.length }), button('Take the move back', () => this.run('move', { ids, undo: true }, 'Taken back.', { ticks: new Set() }), false, { disabled: !ids.length }),
          button('Print provisional slips', () => this.print('slips', node, rows.filter((g) => g.place.working_folder)), false, { disabled: !rows.some((g) => g.place.working_folder) }))),
      this.paged(rows, (part) => (part.length ? table(['', 'Box and group', 'What it is', 'Date', 'Count', 'Working folder', 'Staging box', 'State'], part.map((g) => [this.box(g), cite(g), this.about(g), g.written, g.count || 'Not counted', set(g, 'working_folder', 'Working folder'), set(g, 'staging_box', 'Staging box'),
        g.place.file ? pill('In a final file', 'teal') : g.moved ? h('span', null, pill('Moved', 'green'), h('br'), h('span', { class: 'note' }, `${g.place.moved_by}, ${g.place.moved_on}`)) : g.place.to_check ? pill('To check first', 'amber') : pill('Not moved yet')]), 1000) : note('No groups in this pass.'))),
      other.length > 0 && note(`Kept in another series, with a cross-reference here: ${other.map((g) => `${cite(g)} in ${this.name(g.to) || 'no series yet'}`).join('; ')}.`)];
  }

  fileList(groups, cat) {
    const s = this.state, { P, code } = this.props, { node, pick } = this.nodePick(groups);
    if (!node) return pick;
    const mine = groups.filter((g) => g.to === node.id), pass = mine.filter((g) => g.dated), left = pass.filter((g) => !g.moved).length, free = mine.filter((g) => g.moved && !g.place.file).sort((a, b) => (a.place.working_folder + a.date + a.id < b.place.working_folder + b.date + b.id ? -1 : 1)), ids = free.filter((g) => s.ticks.has(g.id)).map((g) => g.id);
    const files = P.files.filter((f) => f.series === node.id).sort((a, b) => (a.number < b.number ? -1 : 1)), creator = cat.find((r) => r.objectid === code.toLowerCase())?.creator;
    const edit = (f, patch) => this.run('file', { id: f.id, data: { ...f, ...patch } });
    const text = (f, key, label, hint, wide) => h('label', { class: 'fld' + (wide ? ' wide' : ''), key: f.id + key }, label, h('input', { class: 'inline', maxLength: 4000, defaultValue: f[key] || '', placeholder: hint, onChange: (e) => edit(f, { [key]: e.target.value }) }));
    return [h('div', { class: 'save-bar end' }, pick), h('div', { class: 'stack tight' }, progress(pass.length ? Math.round((100 * (pass.length - left)) / pass.length) : 0), note(left ? `${plural(left, 'dated group')} still to move. Final numbers and labels are best made when the sub-series is complete.` : 'Every dated group is moved. You can make the final files.')),
      free.length > 0 && h('div', { class: 'stack tight' }, h('h3', null, `Moved, and not in a final file yet (${free.length})`), note('Tick the groups of one event or activity, also from different old boxes, and make them one file.'),
        table(['', 'Working folder', 'Box and group', 'What it is', 'Date', 'Count'], free.map((g) => [this.box(g), g.place.working_folder, cite(g), this.about(g), g.written, g.count || 'Not counted']), 760),
        h('div', { class: 'hint-box save-bar end' }, this.tickAll(free), h('label', { class: 'fld grow' }, 'Title of the file', h('input', { value: s.title, maxLength: 500, placeholder: '[Sample event, city]', onInput: (e) => this.setState({ title: e.target.value }) })), button(`Make one file of the ${ids.length} ticked`, () => this.run('file', { ids, data: { title: s.title } }, 'The file is made.', { ticks: new Set(), title: '' }), true, { disabled: !ids.length || !s.title.trim() }))),
      h('h3', null, `Final files in ${node.ref} (${files.length})`), !files.length && note('None yet.'),
      files.map((f) => { const g = inFile(groups, f); return h('div', { class: 'row-card', key: f.id }, h('div', { class: 'save-bar' }, h('strong', null, fileCode(code, node, f)), h('span', { class: 'grow' }, f.title), link('Print its label', () => this.print('labels', node, groups, [f], creator)), f.objectid ? link('Open its description', this.props.nav('form', { rid: f.objectid })) : link('Take apart', async () => { if (await ask({ title: `Take ${fileCode(code, node, f)} apart? Its groups stay moved.`, ok: 'Take it apart' })) this.run('unfile', { id: f.id }, 'Taken apart.'); })),
        note(`From ${g.map(cite).join('; ')}`),
        h('div', { class: 'two' }, text(f, 'title', 'Title', '', true), text(f, 'date', 'Dates', spanOf(g) || 'Undated'), text(f, 'extent', 'Extent', extentOf(g) || 'Not counted'), text(f, 'folders', 'Number of folders', '1'), text(f, 'storage_box', 'Permanent box', `${code}-B01`), text(f, 'access_note', 'Access note, staff only', 'Such as graphic images'), text(f, 'scope', 'Scope and content', '', true))); }),
      files.length > 0 && bar(button('Number them by date: 010, 020, 030', () => this.run('number', { series: node.id }, 'Numbered.')), button(`Print all ${files.length} folder labels`, () => this.print('labels', node, groups, files, creator), true), button('Make draft descriptions', () => this.run('describe', { series: node.id }, 'The drafts are in Description.'))),
      files.length > 0 && note('A draft description keeps the former boxes, groups and enclosure labels as its archival history. PLMA and the collection code in the reference code stay as they are now until you confirm the official ones.')];
  }

  boxList(groups) {
    const { P, tree, code } = this.props, where = parse(P.plan.storage, {}), files = P.files.map((f) => ({ ...f, node: tree.find((n) => n.id === f.series) })).filter((f) => f.node).sort((a, b) => tree.indexOf(a.node) - tree.indexOf(b.node) || (a.number < b.number ? -1 : 1)), perm = uniq(files.map((f) => f.storage_box)), waiting = groups.filter((g) => g.moved && !(g.place.file && files.find((f) => f.id === g.place.file)?.storage_box));
    return [h('div', { class: 'save-bar' }, h('strong', { class: 'grow' }, 'Permanent boxes'), perm.length > 0 && button('Print box labels', () => this.print('boxes', null, groups, files), true)), perm.length ? table(['Box', 'Reference codes', 'Files', 'Where it is'], perm.map((b) => { const f = files.filter((x) => x.storage_box === b), codes = f.map((x) => fileCode(code, x.node, x)); return [b, codes.length > 1 ? `${codes[0]} to ${codes[codes.length - 1]}` : codes[0], f.length, h('input', { class: 'inline', 'aria-label': `Where ${b} is`, maxLength: 300, defaultValue: where[b] || '', placeholder: 'Room and shelf', onChange: (e) => this.run('storage', { box: b, place: e.target.value }) })]; }), 760) : note('None yet. Give each final file a permanent box.'),
      h('strong', null, 'Staging boxes in use'), waiting.length ? table(['Staging box', 'Series', 'Groups'], uniq(waiting.map((g) => g.place.staging_box)).map((b) => { const g = waiting.filter((x) => x.place.staging_box === b); return [b, uniq(g.map((x) => this.name(x.to))).join('; '), g.length]; }), 500) : note('None.'),
      h('strong', null, 'Old boxes'), table(['Box', 'Groups', 'Moved out', 'Dated, still inside', 'Later pass, still inside'], uniq(groups.map((g) => g.box)).map((b) => { const g = groups.filter((x) => x.box === b), still = g.filter((x) => !x.moved); return [b, g.length, g.length - still.length, still.filter((x) => x.dated).length, still.filter((x) => !x.dated).length]; }), 600)];
  }

  // Slips and labels are drawn on a page of their own, so that nothing else is printed.
  print(what, node, groups, files, creator) {
    const { code, app, P } = this.props, where = parse(P.plan.storage, {}), card = (title, rows, foot) => ({ title, rows: rows.filter(([, v]) => v), foot });
    const cards = what === 'boxes' ? uniq(files.map((f) => f.storage_box)).map((b) => { const f = files.filter((x) => x.storage_box === b), codes = f.map((x) => fileCode(code, x.node, x)); return card(b, [['Collection', code], ['Series', [...new Set(f.map((x) => `${x.node.ref} ${x.node.title}`))].join('; ')], ['Files', codes.length > 1 ? `${codes[0]} to ${codes[codes.length - 1]}` : codes[0]], ['Dates', spanOf(f.flatMap((x) => inFile(groups, x))) || 'Undated'], ['Where', where[b]]]); })
      : what === 'slips' ? uniq(groups.map((g) => g.place.working_folder)).map((f) => { const g = groups.filter((x) => x.place.working_folder === f).sort(byDate); return card('PROVISIONAL', [['Series', `${node.ref} ${node.title}`], ['Working folder', f], ['Working title', uniq(g.map((x) => x.what)).join('; ').slice(0, 200)], ['Dates', spanOf(g) || 'Undated'], ['From', g.map(cite).join('; ')], ['Extent', extentOf(g) || 'Not counted'], ['Staging box', uniq(g.map((x) => x.place.staging_box)).join('; ')], ['Sorted by', uniq(g.map((x) => x.place.moved_by)).join('; ') || '____________'], ['Date', uniq(g.map((x) => x.place.moved_on)).pop() || today()]]); })
      : files.flatMap((f) => { const g = inFile(groups, f), n = Math.max(1, Number(f.folders) || 1); return Array.from({ length: n }, (_, i) => card(fileCode(code, node, f), [['Title', f.title], ['Dates', f.date || spanOf(g) || 'Undated'], ['Level', 'File'], ['Extent', f.extent || extentOf(g)], ['Creator', creator || 'Not set yet'], ['Series', `${node.ref} ${node.title}`], ['Folder', n > 1 && `${i + 1} of ${n}`], ['Storage box', f.storage_box]])); });
    app.sortedAt = { code, state: this.state };
    app.setState({ printing: { title: { slips: 'Provisional slips', labels: 'Folder labels', boxes: 'Box labels' }[what], help: what === 'boxes' ? 'One label for each permanent box. Print them again when a box gets more files.' : what === 'slips' ? 'Print, cut, and clip one to each working folder. Update it in pencil. Use nothing adhesive.' : 'Final ISAD(G) labels. Print them when the sub-series is complete.', cards } });
    scrollTo(0, 0);
  }
}
export const Printing = ({ job, close }) => h('div', { class: 'stack' }, h('div', { class: 'noprint stack' }, link('‹ Back to the arrangement', close), h('h2', { class: 'serif' }, job.title), note(job.help), bar(button('Print', () => window.print(), true))),
  h('div', { class: 'slips' }, job.cards.map((c) => h('article', { class: 'slip' }, h('strong', null, c.title), h('dl', null, c.rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))))));
