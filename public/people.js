// Every "... by" question is answered from one list: the people with an account, then the volunteers.
import { h } from './preact.js';

export const GROUPS = ['Staff', 'Volunteers', 'No longer active'];
let people = null; // The list last seen, so that the next form does not have to wait for it.
export const lastPeople = () => people;
export async function loadPeople(store) { return (people = store.listPeople ? await store.listPeople() : []); }

// The choices of a <select>. A name or initials from an older record stay, also when that person is not on the list.
export function personOptions(list, value, me) {
  const mine = list.some((p) => p.name === me), known = (n) => list.some((p) => p.name === n);
  const one = (n, label = n) => h('option', { value: n, selected: n === value, defaultSelected: n === value }, label);
  return [h('option', { value: '' }, 'Choose a person'), value && !known(value) && one(value, `${value} (not on the list)`), mine && one(me, `${me} (you)`),
    GROUPS.map((g) => { const some = list.filter((p) => p.group === g && !(mine && p.name === me)); return some.length > 0 && h('optgroup', { label: g }, some.map((p) => one(p.name))); })];
}
// Staff accounts and volunteers as one list, each name once.
export function peopleOf(staff, volunteers) {
  const all = [...staff.map((name) => ({ name, group: GROUPS[0] })), ...volunteers.filter((v) => v.name).map((v) => ({ name: v.name, group: GROUPS[v.standing === 'Left' ? 2 : 1] }))], seen = new Set();
  return all.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1)).filter((p) => !seen.has(p.name) && seen.add(p.name));
}
