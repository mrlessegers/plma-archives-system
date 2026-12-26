// What of the news, announcements and public programs goes to the public pages: only what an admin has published.
import { cleanHtml } from './richtext.js';

export const POST_COLUMNS = ['id', 'type', 'title', 'date', 'summary', 'body'];
export const PROGRAM_COLUMNS = ['id', 'type', 'title', 'date_start', 'date_end', 'time', 'venue', 'organizers', 'details', 'documentation'];
export const RICH = ['body', 'details', 'documentation'];
// `photos` are the rows of the Photos tab. Every photo added to a published entry is public with it.
export function publicEntries(rows, columns, photos) {
  const added = [...photos].sort((a, b) => (a.added_at < b.added_at ? -1 : 1));
  return rows.filter((r) => r.status === 'Published').map((r) => {
    const out = {};
    columns.forEach((c) => { out[c] = RICH.includes(c) ? cleanHtml(r[c]) : String(r[c] ?? ''); });
    out.photos = added.filter((p) => p.parent === r.id).map((p) => p.id);
    return out;
  });
}
