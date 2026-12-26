// The Philippine president in office on the date of a photograph. The form fills it in from the date.
// Terms as listed at https://en.wikipedia.org/wiki/List_of_presidents_of_the_Philippines . Add the end date and the next name when a term ends.
export const TERMS = [
  ['Emilio Aguinaldo', '1899-01-23', '1901-04-19'], ['Manuel L. Quezon', '1935-11-15', '1944-08-01'], ['Jose P. Laurel', '1943-10-14', '1945-08-17'], ['Sergio Osmeña', '1944-08-01', '1946-05-28'],
  ['Manuel Roxas', '1946-05-28', '1948-04-15'], ['Elpidio Quirino', '1948-04-17', '1953-12-30'], ['Ramon Magsaysay', '1953-12-30', '1957-03-17'], ['Carlos P. Garcia', '1957-03-18', '1961-12-30'],
  ['Diosdado Macapagal', '1961-12-30', '1965-12-30'], ['Ferdinand E. Marcos', '1965-12-30', '1986-02-25'], ['Corazon C. Aquino', '1986-02-25', '1992-06-30'], ['Fidel V. Ramos', '1992-06-30', '1998-06-30'],
  ['Joseph E. Estrada', '1998-06-30', '2001-01-20'], ['Gloria Macapagal Arroyo', '2001-01-20', '2010-06-30'], ['Benigno S. Aquino III', '2010-06-30', '2016-06-30'], ['Rodrigo R. Duterte', '2016-06-30', '2022-06-30'], ['Ferdinand R. Marcos Jr.', '2022-06-30', '9999-12-31'],
];
export const PRESIDENTS = TERMS.map(([name]) => name);
const names = (v) => String(v || '').split(';').map((x) => x.trim()).filter(Boolean);
const day = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5;

// The first and last day that a date can mean: 198X, 1986, 1986-02, 1986-02-25, or a span such as 1986/1992.
function days(date) {
  const [from, to = from] = String(date || '').split('/'), full = (v, digit, month, end) => {
    const [y, m, d] = v.replace('X', digit).split('-'), mm = m || month;
    return `${y}-${mm}-${d || (end ? String(new Date(Date.UTC(Number(y), Number(mm), 0)).getUTCDate()).padStart(2, '0') : '01')}`;
  };
  const a = full(from, '0', '01'), b = full(to, '9', '12', true);
  return isNaN(day(a)) || isNaN(day(b)) || day(a) > day(b) ? null : [day(a), day(b)];
}
// Who was in office at some time in that date, and for how many of its days.
function inOffice(date) {
  const span = date && days(date);
  return span ? TERMS.map(([name, a, b]) => ({ name, days: Math.min(span[1], day(b)) - Math.max(span[0], day(a)) + 1, of: span[1] - span[0] + 1 })).filter((x) => x.days > 0) : [];
}
export const fitting = (date) => inOffice(date).map((x) => x.name);
// Filled in at first: everyone in office then. The last days of a year, when a new term began on December 30, do not count for a whole year.
export const preset = (date) => inOffice(date).filter((x) => x.of < 300 || x.days > 3).map((x) => x.name).join('; ');
// What someone picked stays only while it fits the date. Without a date, any one from the list may be picked.
export function administrationFor(date, picked) {
  const said = names(picked);
  if (!date) return said.filter((x) => PRESIDENTS.includes(x)).join('; ');
  const fit = fitting(date);
  return said.length && said.every((x) => fit.includes(x)) ? said.join('; ') : preset(date);
}
// The choices for a date, each with its words.
export function administrationChoices(date) {
  if (!date) return PRESIDENTS;
  const fit = fitting(date), all = preset(date);
  return names(all).length > 1 ? [[all, `Not sure: ${names(all).join(' or ')}`], ...fit] : fit;
}
