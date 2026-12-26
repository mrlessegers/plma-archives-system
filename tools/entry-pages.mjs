// Writes what CollectionBuilder needs for the news, announcements and public programs: the two lists as data, and a
// small page for each entry. The formatted text was already cleaned (public/richtext.js).
import fs from 'node:fs';
import path from 'node:path';
import { photoIds, plainText } from '../public/richtext.js';

const picture = (id) => `/media/${id}.jpg`; // the layouts add the folder; inside formatted text it is written out
// Text that names a photo by its ID gets the address of its picture. A photo that was removed leaves no broken picture.
const withPictures = (html, photos) => String(html || '').replace(/<img data-photo="([\w-]+)"([^>]*)>/g, (_, id, rest) => (photos.includes(id) ? `<img src="/collections${picture(id)}"${rest} loading="lazy">` : ''));
const start = (text) => (text.length > 180 ? text.slice(0, 180).replace(/\s+\S*$/, '') + '…' : text);
const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }) : d);
const gallery = (e, texts) => { const used = new Set(texts.flatMap(photoIds)); return e.photos.filter((id) => !used.has(id)).map(picture); };

export function entryData(posts, programs) {
  return {
    posts: [...posts].sort((a, b) => (a.date + a.id < b.date + b.id ? 1 : -1)).map((p) => ({
      id: p.id, slug: p.id.toLowerCase(), type: p.type, title: p.title, date: p.date, year: p.date.slice(0, 4), when: day(p.date),
      summary: p.summary || start(plainText(p.body)), cover: p.photos[0] ? picture(p.photos[0]) : '', body: withPictures(p.body, p.photos), gallery: gallery(p, [p.body]),
    })),
    programs: [...programs].sort((a, b) => (a.date_start + a.id < b.date_start + b.id ? 1 : -1)).map((p) => ({
      id: p.id, slug: p.id.toLowerCase(), type: p.type, title: p.title, year: p.date_start.slice(0, 4), end: p.date_end || p.date_start,
      when: day(p.date_start) + (p.date_end && p.date_end !== p.date_start ? ' to ' + day(p.date_end) : ''), time: p.time, venue: p.venue, organizers: p.organizers,
      summary: start(plainText(p.details)), cover: p.photos[0] ? picture(p.photos[0]) : '', details: withPictures(p.details, p.photos), documentation: withPictures(p.documentation, p.photos), gallery: gallery(p, [p.details, p.documentation]),
    })),
  };
}

export function writeEntries(cb, posts, programs) {
  const data = entryData(posts, programs), pages = path.join(cb, 'pages/entries');
  fs.writeFileSync(path.join(cb, '_data/plma-posts.json'), JSON.stringify(data.posts));
  fs.writeFileSync(path.join(cb, '_data/plma-programs.json'), JSON.stringify(data.programs));
  fs.rmSync(pages, { recursive: true, force: true });
  fs.mkdirSync(pages, { recursive: true });
  for (const [layout, list] of [['plma-post', data.posts], ['plma-program', data.programs]]) for (const e of list) {
    fs.writeFileSync(path.join(pages, e.slug + '.md'), `---\nlayout: ${layout}\ntitle: ${JSON.stringify(e.title)}\nentry: ${e.id}\npermalink: /${e.slug}.html\n---\n`);
  }
}
