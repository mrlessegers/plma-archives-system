// What someone with a volunteer sign-in can open: job orders, reports, guides, locations, the inventory forms, digitization and photo indexing.
// This only decides what the pages show. The script in the Sheet checks every request again (sheet/Code.gs).
import { h } from './preact.js';
import { collectionName } from './fields.js';
import { canInventory } from './core.js';
import { bar, button, head, link, need, note, pill, table } from './parts.js';
import { plural } from './ui.js';

const FORMS = /^(folder|sheet|av|object|print|digi)-/;
export function mayOpen({ screen, x = '', mStage = 2 }) {
  if (['tasks', 'howto'].includes(screen)) return !/^(new$|edit-)/.test(x);
  if (screen === 'sites') return !x;
  if (screen === 'entry') return FORMS.test(x);
  return screen === 'manifest' ? Number(mStage) === 2 : ['invh', 'folders', 'boxform', 'digit', 'index', 'cb'].includes(screen);
}
export const VOLUNTEER_MENU = [
  ['Volunteer program', [['My job orders', 'tasks'], ['How-To guides', 'howto'], ['Locations', 'sites']]],
  ['Inventory', [['Accessions', 'invh', {}, ['manifest', 'boxform']], ['Box lists', 'folders']]],
  ['Digitization and indexing', [['Digitization', 'digit'], ['Photo indexing', 'index']]],
];

export function volunteerInventory(app, nav) {
  const { list, boxes } = app.data();
  if (!boxes) return need(app);
  const open = list.filter(canInventory), to = (a, mTab) => nav('manifest', { mStage: 2, aid: a.accession_no, mTab, mMsg: '' });
  return h('div', { class: 'stack' }, head({ over: 'Inventory', title: 'Accessions open for inventory', lead: 'Work on what your job order names. Count the boxes first, then fill in a form for each box, then list its folders or items.' }),
    open.length ? table(['Accession', 'Collection', 'Boxes', 'Status', ''], open.map((a) => [a.accession_no, collectionName(a.collection_code), a.boxes_counted ? `${a.boxes_done} of ${plural(a.boxes_counted, 'box')} listed` : `${plural(a.boxes_done, 'box')} listed`, pill(a.status, 'green'),
      bar(link('Count the boxes', to(a, 'bulk')), link('Box forms', to(a, 'box')), link('Folders', to(a, 'folder')), link('Single items', to(a, 'item')))]), 820) : note('No accession is open for inventory now.'),
    bar(button('Open the box lists', nav('folders'))));
}
