// The text of news, announcements and public programs is HTML that an admin writes. Only the tags below are ever kept,
// and they are written again from scratch, so nothing else gets to a public page. Used by the forms, the script in the
// Sheet and the website's build, so it may not touch a page.
const TAGS = ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li', 'blockquote', 'figure', 'figcaption', 'img', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'];
const AS = { b: 'strong', i: 'em', h1: 'h2', h5: 'h4', h6: 'h4', div: 'p' };
const EMPTY = ['br', 'img', 'hr'];
const BLOCK = ['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'blockquote', 'figure', 'hr', 'table'];
// What is inside these is dropped along with them.
const DROP = 'script|style|iframe|object|embed|svg|math|template|noscript|head|title|textarea|select';
const TOKEN = new RegExp(`<!--[\\s\\S]*?(?:-->|$)|<(${DROP})\\b[\\s\\S]*?(?:<\\/\\1\\s*>|$)|<\\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'"<>])*>|<|[^<]+`, 'gi');
const escape = (v) => v.replace(/&(?!(#\d+|#x[\da-f]+|[a-z]+\d*);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attribute = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i')); return m ? m[1] ?? m[2] ?? m[3] : ''; };

export function cleanHtml(input) {
  const out = [], open = [];
  const close = (name) => { const at = open.lastIndexOf(name); if (at < 0) return; while (open.length > at) out.push(`</${open.pop()}>`); };
  for (const [token, dropped] of String(input ?? '').matchAll(TOKEN)) {
    if (dropped || token.startsWith('<!--')) continue;
    if (token === '<' || token[0] !== '<') { out.push(escape(token)); continue; }
    const [, slash, raw] = token.match(/^<(\/?)([^\s/>]+)/), lower = raw.toLowerCase(), name = AS[lower] || lower;
    if (!TAGS.includes(name)) continue;
    if (slash) { if (!EMPTY.includes(name)) close(name); continue; }
    if (BLOCK.includes(name)) close('p');
    if (name === 'li') { const list = Math.max(open.lastIndexOf('ul'), open.lastIndexOf('ol')); if (list < 0) { out.push('<ul>'); open.push('ul'); } else if (open.lastIndexOf('li') > list) close('li'); }
    let more = '';
    if (name === 'a') {
      const href = attribute(token, 'href').trim();
      if (!/^(https?:\/\/|mailto:)/i.test(href)) continue;
      close('a');
      more = ` href="${escape(href)}" rel="noopener noreferrer"`;
    }
    if (name === 'img') {
      const photo = attribute(token, 'data-photo');
      if (!/^[\w-]{1,100}$/.test(photo)) continue; // only photos that were added here
      more = ` data-photo="${photo}" alt="${escape(attribute(token, 'alt'))}"`;
    }
    out.push(`<${name}${more}>`);
    if (!EMPTY.includes(name)) open.push(name);
  }
  while (open.length) out.push(`</${open.pop()}>`);
  const html = out.join('').replace(/<(p|h[234]|strong|em|u)>(\s|&nbsp;)*<\/\1>/g, '').trim();
  // Nothing to read and nothing to see counts as no answer.
  return /<(img|hr|table)\b/.test(html) || plainText(html) ? html : '';
}
export const plainText = (html) => String(html ?? '').replace(/<\/?(strong|em|u|a)\b[^>]*>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const photoIds = (html) => [...String(html ?? '').matchAll(/<img data-photo="([\w-]+)"/g)].map((m) => m[1]);
