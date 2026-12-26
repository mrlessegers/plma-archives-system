// Stage 3, Arrangement: one project for each collection, in four steps. What the inventory already says about each box is shown in the plan and never asked again. Every change saves at once.
import { h } from './preact.js';
import { COLLECTIONS, DECISIONS, collectionName } from './fields.js';
import { FINISH, HOURS, LEVELS_OF_WORK, PREP, RATINGS, list, parse, planActions, seriesTree } from './records.js';
import { bar, button, chips, csvLink, head, link, need, note, pill, table } from './parts.js';
import { ask, plural, when } from './ui.js';
import { groupsOf, readSeries } from './arrangement.js';
import { Printing, Sorting } from './sorting.js';

const STEPS = ['Plan', 'Arrange', 'Describe', 'Finish'];
const ORDER = [['poor', 'Poor or unorganized'], ['avg', 'Average'], ['exc', 'Excellent or well organized']];
const KEEP = DECISIONS[0];
// What the box form and an older survey say needs care.
const cares = (b, s) => [...new Set([...list(b.hazards), b.staff_flag !== 'None' && b.staff_flag, ...list(s.flags)].filter(Boolean))];

export function arrangePage(app, nav) {
  const { st, cat } = app.data(), { store } = app.props, m = st.x.match(/^([A-Z]+)(?:-(\d))?$/), code = COLLECTIONS.some((c) => c[0] === m?.[1]) ? m[1] : COLLECTIONS[0][0], step = Math.min(STEPS.length, Number(m?.[2]) || 1);
  const go = (c, s) => nav('arr', { x: `${c}-${s}` }), P = st.plan?.code === code ? st.plan : null;
  const top = [head({ back: ['Back to the Arrangement stage', nav('proc', { pstage: 3 })], over: 'Processing · Stage 3 Arrangement', title: `Arrangement project · ${collectionName(code)}`, lead: 'Follows the NYU Archival Collections Management manual. Write a processing plan from the inventory, get it approved, then sort each group into its series, move it, and make the final files. Nothing moves until an admin approves the plan.' }),
    chips(COLLECTIONS.map(([c]) => ({ label: c, on: c === code, go: go(c, step) })))];
  if (!P || !cat) return h('div', { class: 'stack' }, top, need(app));
  if (st.printing) return h(Printing, { job: st.printing, close: () => app.setState({ printing: null }) });
  const { plan, boxes, surveys } = P, sv = (b) => surveys.find((s) => s.id === b.container_id) || {}, tree = seriesTree(plan), approved = plan?.status === 'Approved', draft = !plan || plan.status === 'Draft', level = plan?.level || '';
  const save = (patch, message = 'Saved.') => app.saveSoon(() => store.savePlan(code, typeof patch === 'function' ? patch(app.planNow.plan || {}) : patch, app.planNow.plan?.version), message);
  const survey = (b, patch) => app.saveSoon(() => { const now = app.planNow.surveys.find((s) => s.id === b.container_id) || {}; return store.saveSurvey(b.container_id, { outline: now.outline, flags: now.flags, decision: now.decision, decision_reason: now.decision_reason, ...patch }, now.version); }, 'Saved.');
  const ticks = (key) => list(plan?.[key]), toggle = (key, i) => save((p) => { const on = list(p[key]); return { [key]: (on.includes(String(i)) ? on.filter((x) => x !== String(i)) : [...on, String(i)]).join('; ') }; });
  const checklist = (key, rows) => [h('ul', { class: 'ticks' }, rows.map(([t, d], i) => { const on = ticks(key).includes(String(i)); return h('li', null, h('label', null, h('input', { type: 'checkbox', checked: on, onChange: () => toggle(key, i) }), h('span', null, h('strong', null, t), h('span', { class: 'note' }, d)))); })), note(`${ticks(key).length} of ${rows.length} done.`)];
  const area = (label, key, patch, hint, off) => h('label', { class: 'fld wide' }, label, h('textarea', { rows: 3, key: code + key, maxLength: 4000, defaultValue: plan?.[key] || '', disabled: off, onChange: (e) => patch(e.target.value) }), hint && h('span', { class: 'hint' }, hint));
  const groups = groupsOf(P);
  const done = [approved, approved && (level === '1' || (groups.some((g) => g.dated) && groups.every((g) => !g.dated || g.moved))), tree.length > 0 && tree.every((n) => cat.some((r) => r.objectid === codeOf(n))), ticks('finish').length === FINISH.length];
  function codeOf(n) { const up = n.parent && tree.find((t) => t.id === n.parent); return [code, up?.code, n.code].filter(Boolean).join('_').toLowerCase(); }
  const act = (a) => async () => { const got = a.note ? await ask({ title: a.label, label: a.note, ok: a.label, required: true }) : { note: '' }; if (got) app.saveSoon(() => store.actPlan(code, a.key, got.note, app.planNow.plan?.version), 'Saved.'); };
  const noBoxes = !boxes.length && h('p', { class: 'hint-box' }, 'This collection has no boxes yet. They appear here once their box forms are saved in Inventory.');

  const body = {
    1: () => {
      const feet = Number(plan?.feet || boxes.length || 0), rate = HOURS[level || '2'][plan?.order_state || 'avg'], nodes = parse(plan?.series, []), parents = nodes.filter((n) => !n.parent);
      const addNode = async (parent) => { const got = await ask({ title: parent ? `Add a sub-series under "${parent.title}"` : 'Add a series', label: 'Title, such as Meeting minutes', ok: 'Add', required: true }); if (got) save((p) => ({ series: JSON.stringify([...parse(p.series, []), { id: 'n' + Date.now().toString(36), parent: parent?.id || '', title: got.note }]) })); };
      const move = (n, by) => save((p) => { const all = parse(p.series, []), same = all.filter((x) => (x.parent || '') === (n.parent || '')), i = same.findIndex((x) => x.id === n.id), other = same[i + by]; if (!other) return {}; const a = all.findIndex((x) => x.id === n.id), b = all.findIndex((x) => x.id === other.id); [all[a], all[b]] = [all[b], all[a]]; return { series: JSON.stringify(all) }; });
      const paste = async () => {
        const got = await ask({ title: 'Paste a list of series', label: 'One on each line, with its number: "S1 Title" for a series and "1.1 Title" for a sub-series below it.', ok: 'Add them', required: true }), { nodes: more, skipped } = readSeries(got?.note || '');
        if (!got) return;
        if (!more.length) return void ask({ title: 'No numbered lines were found. Start each line with a number, such as S1 or 1.1.', ok: 'Close' });
        save((p) => ({ series: JSON.stringify([...parse(p.series, []), ...more]) }), `${more.length} added.${skipped.length ? ` ${plural(skipped.length, 'line')} without a number left out: ${skipped[0].slice(0, 60)}` : ''}`);
      };
      const found = Object.entries(boxes.reduce((n, b) => ({ ...n, [b.arrangement_found || 'Not known']: (n[b.arrangement_found || 'Not known'] || 0) + 1 }), {})).map(([k, n]) => `${k}: ${plural(n, 'box')}`).join(' · '), other = boxes.filter((b) => sv(b).decision && sv(b).decision !== KEEP).length;
      return [h('h3', { class: 'serif' }, '1. Write the processing plan'), note('The plan is the record of your decisions. An admin must approve it before arrangement begins.'), !draft && h('p', { class: 'hint-box' }, approved ? `Approved by ${plan.approved_by} on ${plan.approved_at}. The plan is locked.` : 'Submitted. The plan is locked while it waits for an admin.'),
        h('strong', null, 'What the inventory says'), noBoxes,
        boxes.length > 0 && [note('Filled in from your box forms and lists. To correct something, edit the box in Inventory. Every box is kept unless you choose something else here.'),
          table(['Box', 'What it holds', 'Dates', 'Listed', 'Take care', 'Decision'], boxes.map((b) => { const s = sv(b), set = s.decision || KEEP; return [b.container_id, h('div', null, b.contents_summary, h('br'), h('span', { class: 'note' }, b.main_format)), [...new Set([b.date_earliest, b.date_latest].filter(Boolean))].join(' to ') || 'Undated', plural(groups.filter((g) => g.box === b.container_id && g.kind !== 'box').length, 'group'), cares(b, s).join(', ') || 'Nothing noted',
            h('div', null, h('select', { 'aria-label': `Decision for ${b.container_id}`, class: 'inline', disabled: !draft, onChange: (e) => survey(b, { decision: e.target.value }) }, DECISIONS.map((d) => h('option', { value: d, selected: d === set }, d))), set !== KEEP && h('input', { 'aria-label': `Reason for ${b.container_id}`, class: 'inline', placeholder: 'Why', maxLength: 500, disabled: !draft, defaultValue: s.decision_reason || '', onChange: (e) => survey(b, { decision_reason: e.target.value }) }))]; }), 860)],
        boxes.some((b) => sv(b).decision === 'Candidate for deaccession') && h('p', { class: 'alert' }, 'Check the deed of gift before anything is deaccessioned. Volunteers never discard anything.'),
        h('strong', null, 'Level of processing'), h('div', { class: 'cards' }, LEVELS_OF_WORK.map((l) => h('button', { type: 'button', class: 'choice' + (l.n === level ? ' on' : ''), disabled: !draft, 'aria-pressed': l.n === level ? 'true' : 'false', onClick: () => save({ level: l.n }) }, h('strong', null, l.title), h('span', null, h('b', null, 'Description: '), l.desc), h('span', null, h('b', null, 'Arrangement: '), l.arr), h('span', null, h('b', null, 'Audiovisual: '), l.av)))),
        h('strong', null, 'Condition and order of the material'), chips(ORDER.map(([k, label]) => ({ label, on: (plan?.order_state || 'avg') === k, go: () => draft && save({ order_state: k }) }))),
        h('div', { class: 'save-bar end' }, h('label', { class: 'fld' }, 'Linear feet', h('input', { inputMode: 'decimal', class: 'short', key: code + 'feet', defaultValue: plan?.feet || '', placeholder: String(boxes.length), disabled: !draft, onChange: (e) => /^\d*(\.\d+)?$/.test(e.target.value) && save({ feet: e.target.value }) })),
          h('p', { class: 'grow' }, h('strong', null, `About ${Math.round(feet * rate[0])} to ${Math.round(feet * rate[1])} hours. `), note(`${rate[0]} to ${rate[1]} hours per linear foot at Level ${level || '2'}. Until you enter the feet, each box counts as one.`))),
        area('Notes on the current order (optional)', 'order_note', (v) => save({ order_note: v }), `From the box forms: ${found || 'nothing yet'}. Add only what they do not say.`, !draft),
        h('strong', null, 'Proposed series'), note('Base series on how the creator used the records. Do not split material by format only. Where there is no order to follow, use subjects. The numbers come from the order here.', level === '1' && ' Level 1 is collection level only, so series are optional.'),
        tree.length > 0 && h('ul', { class: 'tree' }, tree.map((n) => h('li', { key: n.id, style: { paddingLeft: n.depth * 24 + 'px' } }, h('strong', null, n.ref), h('span', { class: 'grow' }, n.title), draft && [h('label', { class: 'note' }, 'Priority ', h('select', { 'aria-label': `Priority of ${n.ref}`, class: 'inline', onChange: (e) => { const first = e.target.value; save((p) => ({ series: JSON.stringify(parse(p.series, []).map((x) => (x.id === n.id ? { ...x, first } : x))) })); } }, ['', '1', '2', '3', '4', '5', '6', '7', '8', '9'].map((v) => h('option', { value: v, selected: v === (n.first || '') }, v || 'None')))), !n.parent && link('+ Sub-series', () => addNode(parents.find((x) => x.id === n.id))), link('Move up', () => move(n, -1)), link('Remove', () => save((p) => ({ series: JSON.stringify(parse(p.series, []).filter((x) => x.id !== n.id && x.parent !== n.id)) })))]))),
        draft && h('div', null, bar(button('+ Series', () => addNode(null)), button('Paste a list of series', paste))),
        h('p', { class: 'note' }, `Boxes to take care with: ${boxes.filter((b) => cares(b, sv(b)).length).length} · Boxes not simply kept: ${other} · Series and sub-series: ${tree.length}`),
        h('details', null, h('summary', null, 'Background notes and reminders (optional)'), h('div', { class: 'stack tight' }, h('div', { class: 'two' }, area('Who created the records, and through what activities?', 'created_by_whom', (v) => save({ created_by_whom: v })), area('What is missing or muted? Gaps, silences, voices not recorded', 'gaps', (v) => save({ gaps: v }))), checklist('prep', PREP))),
        bar(planActions(plan).map((a) => button(a.label, act(a), a.main))), P.log.length > 0 && h('details', null, h('summary', null, 'History of this plan'), h('ul', { class: 'history' }, P.log.map((l) => h('li', null, `${when(l.at)} · ${l.action}${l.notes ? ': ' + l.notes : ''} · ${l.by}`))))];
    },
    2: () => [h('h3', { class: 'serif' }, '2. Arrange'), !approved ? h('p', { class: 'alert' }, 'Locked. The plan in step 1 needs an admin\'s approval first.') : level === '1' ? h('p', { class: 'hint-box' }, 'Level 1 has no physical arrangement. The collection stays in its received order.') : [
      h(Sorting, { key: code, app, nav, P, tree, code, cat }),
      bar(button('+ Job order to carry it out', () => app.newJob({ title: `Sort and move groups for ${code}`, collection_code: code, stage: '3. Arrangement', scope: plural(groups.filter((g) => g.to && g.dated && !g.moved).length, 'dated group'), guides: 'g10; g1', instructions: '1. Open the arrangement project, step 2, part B, and pick your sub-series.\n2. Check the date and the count. Do not move anything marked "to check".\n3. Take each group out with its separator, and leave a removal slip in pencil.\n4. Put it in its working folder, oldest in front, and update the provisional slip.\n5. Mark it as moved. Never discard anything.' })), button('Go on to description', go(code, 3)))]],
    3: () => { const missing = tree.filter((n) => !cat.some((r) => r.objectid === codeOf(n)));
      return [h('h3', { class: 'serif' }, '3. Describe'), note('A series inherits everything above it, so do not repeat it at each level.'),
        !cat.some((r) => r.objectid === code.toLowerCase()) ? h('p', { class: 'hint-box' }, 'Describe the collection itself first. ', link('Describe it now', nav('form', { under: code.toLowerCase() }))) : null,
        tree.length ? h('ul', { class: 'tree' }, tree.map((n) => { const r = cat.find((x) => x.objectid === codeOf(n)); return h('li', { style: { paddingLeft: n.depth * 24 + 'px' } }, h('strong', null, n.ref), h('span', { class: 'grow' }, n.title), r ? [pill(r.status, r.status === 'Approved' ? 'green' : 'grey'), link('Open', nav('form', { rid: r.objectid }))] : pill('No description yet')); })) : note('The plan has no series yet.'),
        bar(approved && missing.length > 0 && button(`Make ${plural(missing.length, 'draft description')} from the plan`, () => app.saveSoon(() => store.describeSeries(code), 'The drafts are in Description.'), true), button('Open Description', nav('desc')))]; },
    4: () => { const rate = list(plan?.ratings);
      return [h('h3', { class: 'serif' }, '4. Physical processing, final tasks and assessment'), checklist('finish', FINISH), h('strong', null, 'Assessment of the whole collection'), note('Rate each from 1 (poor) to 5 (excellent). Count audiovisual and digital items first.'),
        h('ul', { class: 'ticks' }, RATINGS.map(([t, d], i) => h('li', { class: 'rate' }, h('select', { 'aria-label': t, class: 'inline', onChange: (e) => { const v = e.target.value; save((p) => { const r = RATINGS.map((_, k) => list(p.ratings)[k] || '-'); r[i] = v || '-'; return { ratings: r.join('; ') }; }); } }, h('option', { value: '' }, 'Not rated'), ['1', '2', '3', '4', '5'].map((n) => h('option', { value: n, selected: rate[i] === n }, n))), h('span', null, h('strong', null, t), h('span', { class: 'note' }, d)))))]; },
  }[step]();
  return h('div', { class: 'stack wide' }, top, chips(STEPS.map((s, i) => ({ label: `${done[i] ? '✓ ' : ''}${i + 1}. ${s}`, on: step === i + 1, go: go(code, i + 1) }))),
    h('section', { class: 'panel', key: code + step }, body), bar(step > 1 && link('‹ ' + STEPS[step - 2], go(code, step - 1)), step < STEPS.length && link(STEPS[step] + ' ›', go(code, step + 1)), csvLink(store, 'plan', 'Plans (CSV)'), csvLink(store, 'survey', 'Box surveys (CSV)'), csvLink(store, 'place', 'Arrangement list (CSV)'), csvLink(store, 'file', 'Final files (CSV)')));
}
