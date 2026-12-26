// Turns screens.html (the design of every page) into public/screens.js, which the browser runs.
// Template rules: {{ a.b }} shows a value, <sc-if value="{{ x }}"> shows its content when x is true,
// <sc-for list="{{ rows }}" as="r"> repeats it. onClick and onChange take a function from public/archive.js.
import fs from 'node:fs';

const VOID = new Set(['br', 'input', 'img', 'hr', 'meta', 'link']);
const root = new URL('../', import.meta.url);
const src = fs.readFileSync(new URL('screens.html', root), 'utf8').replace(/<!--[\s\S]*?-->/g, '');

function parse(html) {
  const top = { tag: null, kids: [] }, stack = [top];
  const re = /<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/y;
  while (re.lastIndex < html.length) {
    const at = re.lastIndex, m = re.exec(html), line = () => html.slice(0, at).split('\n').length;
    if (!m) throw new Error(`screens.html: cannot read line ${line()}: ${html.slice(at, at + 60)}`);
    const here = stack.at(-1);
    if (m[1]) { if (here.tag !== m[1]) throw new Error(`screens.html line ${line()}: </${m[1]}> closes <${here.tag}>`); stack.pop(); }
    else if (m[2]) {
      const attrs = {}; for (const a of m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] ?? '';
      const el = { tag: m[2], attrs, kids: [] }; here.kids.push(el);
      if (!VOID.has(m[2]) && !m[4]) stack.push(el);
    } else here.kids.push(m[5]);
  }
  if (stack.length > 1) throw new Error(`screens.html: <${stack.at(-1).tag}> is never closed`);
  return top.kids;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0' };
const decode = (s) => s.replace(/&(\w+);/g, (all, n) => { if (!(n in ENT)) throw new Error('Unknown entity ' + all); return ENT[n]; });
const str = (s) => JSON.stringify(decode(s));
const path = (p, scope) => { const [a, ...rest] = p.trim().split('.'); return (scope.includes(a) ? a : `v.${a}`) + rest.map((k) => '?.' + k).join(''); };
const only = (s, scope) => { const m = s.match(/^\s*\{\{([^}]*)\}\}\s*$/); return m && path(m[1], scope); };
const mixed = (s, scope) => s.split(/(\{\{[^}]*\}\})/).filter(Boolean).map((x) => (x.startsWith('{{') ? `(${path(x.slice(2, -2), scope)} ?? "")` : str(x)));

function kids(list, scope) {
  return list.flatMap((k) => {
    if (typeof k !== 'string') return [node(k, scope)];
    if (!k.trim()) return k.includes('\n') ? [] : ['" "'];
    return k.replace(/\s+/g, ' ').split(/(\{\{[^}]*\}\})/).filter(Boolean).map((x) => (x.startsWith('{{') ? path(x.slice(2, -2), scope) : str(x)));
  });
}
const group = (list, scope) => { const k = kids(list, scope); return k.length === 1 ? k[0] : `[${k}]`; };

function node({ tag, attrs, kids: inner }, scope) {
  if (tag === 'sc-if') return `(${only(attrs.value, scope)} ? ${group(inner, scope)} : null)`;
  if (tag === 'sc-for') return `(${only(attrs.list, scope)} || []).map((${attrs.as}) => ${group(inner, [...scope, attrs.as])})`;
  const props = [], text = tag === 'textarea' || (tag === 'input' && !['checkbox', 'radio'].includes(attrs.type));
  for (let [name, val] of Object.entries(attrs)) {
    const exact = only(val, scope);
    if (name === 'onChange' && text) name = 'onInput';
    if (name === 'value' && tag !== 'option' && !('onChange' in attrs)) name = 'defaultValue';
    props.push(`${JSON.stringify(name)}: ${exact || mixed(val, scope).join(' + ') || (name === 'value' || name === 'defaultValue' ? '""' : 'true')}`);
  }
  return `h(${[JSON.stringify(tag), props.length ? `{ ${props.join(', ')} }` : 'null', ...kids(inner, scope)].join(', ')})`;
}

const out = parse(src).filter((k) => typeof k !== 'string' || k.trim());
fs.writeFileSync(new URL('public/screens.js', root), `// Made from screens.html by "npm run build". Edit that file, not this one.\nimport { h } from './preact.js';\nexport const screens = (v) => ${group(out, [])};\n`);
