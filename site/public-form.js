// Sends the forms on the public pages to the script of the Google Sheet, which checks every answer again and gives a number.
// tools/public-forms.mjs draws the forms.
const about = new URLSearchParams(location.search).get('about') || '';

for (const form of document.querySelectorAll('.public-form')) {
  const button = form.querySelector('button[type=submit]'), message = form.querySelector('.form-message'), asks = [...form.querySelectorAll('.ask')];
  const inputs = (ask) => [...ask.querySelectorAll('input, select, textarea')];
  const read = () => Object.fromEntries(asks.map((ask) => { const all = inputs(ask); return [ask.dataset.name, all[0].type === 'checkbox' ? all.filter((c) => c.checked).map((c) => c.value).join('; ') : all[0].value.trim()]; }));
  const show = (errors, words) => {
    let first = null;
    for (const ask of asks) {
      const wrong = errors[ask.dataset.name] || '';
      ask.querySelector('.form-wrong').textContent = wrong;
      for (const el of inputs(ask)) wrong ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
      if (wrong) first ||= inputs(ask)[0];
    }
    message.textContent = words;
    first?.focus();
  };
  // A page about one record hands over its reference code.
  const target = form.elements.about || form.elements.records;
  if (about && target) target.value = about.slice(0, 200);
  button.disabled = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const values = read(), errors = {};
    for (const ask of asks) if (ask.querySelector('.needed') && !values[ask.dataset.name]) errors[ask.dataset.name] = 'Please fill this in.';
    if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Use a full email address.';
    if (Object.keys(errors).length) return show(errors, 'Some answers need fixing before this can be sent.');
    show({}, '');
    button.disabled = true; button.textContent = 'Sending…';
    try {
      const { number } = await PLMA.ask({ fn: 'send', form: form.dataset.form, values, trap: form.elements.trap.value });
      const done = document.createElement('div'), title = document.createElement('h3');
      done.className = 'form-sent'; done.tabIndex = -1;
      title.className = 'h5'; title.textContent = 'Sent. Thank you.';
      const p = document.createElement('p'); p.textContent = `Your number is ${number}. Please keep it. PLMA will reply to ${values.email}.`;
      done.append(title, p); form.replaceWith(done); done.focus(); done.scrollIntoView({ block: 'center' });
    } catch (x) {
      // An entry that arrived is not saved twice, so trying again is safe.
      show(x.errors || {}, x.errors ? 'Some answers need fixing before this can be sent.' : x.code ? x.message : 'The archive did not answer. Check your connection and press Send again.');
      button.disabled = false; button.textContent = 'Send';
    }
  });
}

// "File a request" has three forms. The one named after # is shown.
const picks = [...document.querySelectorAll('[data-pick]')];
function pick() {
  const now = picks.some((a) => a.hash === location.hash) ? location.hash.slice(1) : 'research';
  for (const a of picks) a.hash === '#' + now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  for (const s of document.querySelectorAll('[data-request]')) s.hidden = s.dataset.request !== now;
}
if (picks.length) { addEventListener('hashchange', pick); pick(); }
