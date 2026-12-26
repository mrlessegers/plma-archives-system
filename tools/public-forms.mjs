// Draws the forms of the public pages from WEB_FORMS in public/fields.js, and puts them where a page says <div data-form="volunteer">.
// Used by tools/build-site.mjs. site/public-form.js sends them.
import { DAYS, HALVES, WEB_FORMS } from '../public/fields.js';

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function field(f, form) {
  const id = `${form}-${f.name}`, about = `aria-describedby="${id}-hint ${id}-error"${f.required ? ' aria-required="true"' : ''}`, needed = f.required ? ' <span class="needed">(required)</span>' : '';
  const under = `<span class="form-text" id="${id}-hint">${esc(f.hint || '')}</span><span class="form-wrong" id="${id}-error"></span>`;
  if (f.halves) return `<fieldset class="ask" data-name="${f.name}" aria-describedby="${id}-hint ${id}-error"><legend>${esc(f.label)}${needed}</legend>${DAYS.map((day) => `<div class="choices halves" role="group" aria-label="${day}"><span class="day">${day}</span>${HALVES.map((h) => `<label><input type="checkbox" name="${f.name}" value="${day} ${h}"> ${h}</label>`).join('')}</div>`).join('')}${under}</fieldset>`;
  if (f.type === 'checks') return `<fieldset class="ask" data-name="${f.name}" aria-describedby="${id}-hint ${id}-error"><legend>${esc(f.label)}${needed}</legend><div class="choices">${f.options.map((o) => `<label><input type="checkbox" name="${f.name}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</div>${under}</fieldset>`;
  const input = f.type === 'area' ? `<textarea class="form-control" id="${id}" name="${f.name}" rows="4" maxlength="1500" ${about}></textarea>`
    : f.type === 'select' ? `<select class="form-select" id="${id}" name="${f.name}" ${about}><option value="">Choose</option>${f.options.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
      : `<input class="form-control" id="${id}" name="${f.name}" type="${{ email: 'email', date: 'date' }[f.type] || 'text'}"${f.type === 'int' ? ' inputmode="numeric"' : ''} maxlength="200"${f.fill ? ` autocomplete="${f.fill}"` : ' autocomplete="off"'} ${about}>`;
  return `<div class="ask" data-name="${f.name}"><label for="${id}">${esc(f.label)}${needed}</label>${input}${under}</div>`;
}
// The button works only once the script is there. Without it a browser would put the answers in the address.
export function formHtml(name) {
  const w = WEB_FORMS[name];
  if (!w) throw new Error(`There is no public form named ${name}.`);
  return `<form class="public-form" data-form="${name}" novalidate>${w.form.map((s) => `<section><h3 class="h5">${esc(s.title)}</h3>${s.note ? `<p>${esc(s.note)}${s.title === 'Your privacy' ? ' <a href="privacy.html">Read our privacy page</a>.' : ''}</p>` : ''}${s.fields.map((f) => field(f, name)).join('')}</section>`).join('')}
<div class="trap" aria-hidden="true"><label>Leave this empty <input type="text" name="trap" tabindex="-1" autocomplete="off"></label></div>
<p class="form-wrong form-message" role="alert"></p><button class="btn btn-primary" type="submit" disabled>Send</button><noscript><p>This form needs JavaScript.</p></noscript></form>`;
}
const SPOT = /<div data-form="(\w+)">[\s\S]*?<\/div>/g;
export const putForms = (html) => html.replace(SPOT, (_, name) => formHtml(name));
export const hasForms = (html) => /<div data-form="\w+">/.test(html);
