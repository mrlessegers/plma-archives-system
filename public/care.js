// Stage 4, Preservation, and stage 5, Digitization.
import { h, Component } from './preact.js';
import { button, csvLink, head, jobLink, link, need, note, panel, pickOne, pill, table, tiles } from './parts.js';
import { captureFor } from './lists.js';
import { plural, today } from './ui.js';

// Fills in file names and checksums. The files are read in this browser and are not uploaded.
export class SumTool extends Component {
  state = { text: '' };
  pick = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    const area = this.props.form.form.current.elements.files, skipped = [];
    for (const [i, f] of files.entries()) {
      this.setState({ text: `Reading ${i + 1} of ${files.length}: ${f.name}` });
      try {
        if (f.size > 1.5e9) throw 0;
        const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');
        area.value = [...area.value.split('\n').filter((l) => l.trim() && !l.startsWith(f.name + ' ')), `${f.name} ${sum}`].join('\n');
      } catch { skipped.push(f.name); }
    }
    this.props.form.dirty = true;
    this.setState({ text: `${plural(files.length - skipped.length, 'file')} added.` + (skipped.length ? ` Too large to read here: ${skipped.join(', ')}. Make their checksums with another tool and paste them in.` : '') });
  };
  render(_, { text }) {
    return h('div', { class: 'panel' }, h('strong', null, 'Fill in the file names and checksums'), note('Pick the master files. They are read on this device only and are not uploaded.'),
      h('div', { class: 'save-bar' }, h('label', { class: 'btn' }, 'Pick the master files', h('input', { type: 'file', multiple: true, class: 'hide', onChange: this.pick })), h('span', { class: 'note', role: 'status' }, text)));
  }
}

const latest = (rows, box) => rows.filter((r) => r.parent === box && r.status !== 'Removed').sort((a, b) => (a.date_done + a.id < b.date_done + b.id ? 1 : -1))[0];
export function careState(box, treats) {
  const t = latest(treats, box.container_id);
  if (!t) return box.hazards || ['Poor', 'Needs conservation', 'Urgent'].includes(box.condition) ? 'work' : 'new';
  if (t.more_needed.startsWith('Yes')) return 'work';
  return t.next_check && t.next_check <= today() ? 'due' : 'safe';
}
const CARE = { work: ['Needs work', 'red'], due: ['Check is due', 'amber'], new: ['Not checked yet', 'grey'], safe: ['Safe to handle', 'green'] };
const boxPicker = (app, boxes, label, go) => boxes.length > 0 && pickOne(label, '', [['', 'Pick a box'], ...boxes.map((b) => [b.container_id, `${b.container_id} · ${b.main_format}`])], (id) => id && go(id));

export function preservationPage(app, nav) {
  const { st, recs, boxes } = app.data();
  if (!recs.treat || !boxes) return need(app);
  const f = st.pf || '', state = (b) => careState(b, recs.treat), order = Object.keys(CARE), rows = boxes.filter((b) => !f || state(b) === f).sort((a, b) => order.indexOf(state(a)) - order.indexOf(state(b)));
  const film = recs.treat.filter((t) => Number(t.ad_level) >= 1.5 && t.status !== 'Removed');
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 4', title: 'Preservation', lead: 'Check the condition, isolate mold and pests, rehouse, and test film, so the material is safe to handle and scan. Boxes that need work come first.' }),
    tiles([{ n: boxes.length, label: 'All boxes', on: !f, go: () => app.setState({ pf: '' }) }, ...order.map((k) => ({ n: boxes.filter((b) => state(b) === k).length, label: CARE[k][0], on: f === k, warn: k === 'work' || k === 'due', go: () => app.setState({ pf: k }) }))]),
    film.length > 0 && h('p', { class: 'alert' }, `Film at A-D level 1.5 or higher: ${film.map((t) => t.covers).join(', ')}. Keep it apart from other film and digitize it early.`),
    rows.length ? table(['Box', 'Main format', 'From the box form', 'Last work', 'State', ''], rows.map((b) => { const t = latest(recs.treat, b.container_id); return [b.container_id, b.main_format, [b.condition, b.hazards].filter(Boolean).join('. '), t ? h('span', null, link(t.date_done, nav('entry', { x: `treat-${t.id}` })), ` ${t.treatment}`, t.covers !== b.container_id && ` (${t.covers.slice(b.container_id.length + 1)})`) : 'None yet', pill(...CARE[state(b)]), h('div', { class: 'save-bar' }, button('Record work', nav('entry', { x: `treat-${b.container_id}` })), jobLink(app, { label: b.container_id, coll: b.collection_code, stage: '4. Preservation' }))]; }), 900) : note('No boxes here.'),
    h('div', { class: 'save-bar' }, csvLink(app.props.store, 'treat', 'Preservation work (CSV)'), link('How-To: Rehousing', nav('howto', { x: 'g4' })), link('How-To: A-D strips', nav('howto', { x: 'g3' })), link('How-To: If you find mold', nav('howto', { x: 'g8' }))));
}

export const digiState = (d) => (d.quality === 'Do it again' ? 'again' : !d.files ? 'queue' : d.quality === 'Passed' ? 'done' : 'check');
const DIGI = { again: ['Do it again', 'red'], queue: ['Waiting to be digitized', 'grey'], check: ['Needs a quality check', 'amber'], done: ['Passed', 'green'] };
export function digitizationPage(app, nav) {
  const { st, recs, boxes } = app.data();
  if (!recs.digi || !boxes) return need(app);
  const all = recs.digi.filter((d) => d.status !== 'Removed'), f = st.df || '', rows = all.filter((d) => !f || digiState(d) === f).sort((a, b) => (a.priority + a.id < b.priority + b.id ? -1 : 1));
  const without = boxes.filter((b) => !all.some((d) => d.parent === b.container_id)).map((b) => [b, captureFor(b)]).sort((a, b) => (a[1][0] < b[1][0] ? -1 : 1));
  const files = (d) => d.files.split('\n').filter((l) => l.trim()).length;
  return h('div', { class: 'stack' }, head({ over: 'Processing · Stage 5', title: 'Digitization', lead: 'Make digital copies to a known quality, with a checksum for every master file. At-risk tapes and audio go first. This page keeps the record; the master files stay on the archive drive.' }),
    h('p', { class: 'hint-box' }, 'Rule for negatives: one reference scan of each contact sheet comes before it is described. Full-size scans of single negatives follow later, at-risk film first.'),
    tiles([{ n: all.length, label: 'All entries', on: !f, go: () => app.setState({ df: '' }) }, ...['queue', 'check', 'again', 'done'].map((k) => ({ n: all.filter((d) => digiState(d) === k).length, label: DIGI[k][0], on: f === k, warn: k === 'again', go: () => app.setState({ df: k }) }))]),
    h('div', { class: 'save-bar end' }, boxPicker(app, boxes, 'Add an entry for', (id) => nav('entry', { x: `digi-${id}` })()), button('Index photos and contact sheets', nav('index'))),
    rows.length ? table(['Entry', 'Covers', 'Priority', 'Capture target', 'Master files', 'Digitized', 'State'], rows.map((d) => [link(d.id, nav('entry', { x: `digi-${d.id}` })), d.covers, d.priority, d.target, d.files ? plural(files(d), 'file') : 'None yet', [d.date_digitized, d.digitized_by].filter(Boolean).join(', '), pill(...DIGI[digiState(d)])]), 900) : note(all.length ? 'Nothing in this group.' : 'Nothing is in the queue yet. Add an entry from the boxes below.'),
    without.length > 0 && panel(`Boxes not in the queue yet (${without.length})`, table(['Box', 'Main format', 'Suggested priority', 'Suggested target', ''], without.slice(0, 40).map(([b, [p, t]]) => [b.container_id, b.main_format, p, t, h('div', { class: 'save-bar' }, link('Add to the queue', nav('entry', { x: `digi-${b.container_id}` })), jobLink(app, { label: b.container_id, coll: b.collection_code, stage: '5. Digitization' }))]), 760)),
    h('div', { class: 'save-bar' }, csvLink(app.props.store, 'digi', 'Digitization record (CSV)'), link('How-To: Scanning', nav('howto', { x: 'g6' })), link('How-To: Audio cassettes', nav('howto', { x: 'g7' }))));
}
