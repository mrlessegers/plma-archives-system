// Stand-ins for the Google services Code.gs uses, so it can be tried without Google. They cannot prove how Google itself behaves.
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
const here = new URL('../sheet/', import.meta.url);
// Seen in the real sheet on 2026-12-26: a leading apostrophe is dropped, and +63 becomes =+63.
const asGoogle = (v) => (v[0] === "'" ? v.slice(1) : v[0] === '+' ? '=' + v : v);
export function fakeGoogle() {
  const layout = JSON.parse(fs.readFileSync(new URL('layout.json', here))), tabs = new Map(), props = new Map(), files = new Map(), alerts = [], answers = [], menus = {}, mine = new Map(), toasts = [];
  const g = { mail: [], failMail: false, tabs, props, files, alerts, answers, menus, mine, toasts, user: 'owner@example.org', tokens: {}, reads: 0, lockFree: true, writes: 0, clock: () => Date.now(), failWrite: false, asked: [], lc: () => null };
  const tab = (title, grid, max = 1000) => {
    const t = { title, grid, max, formulas: new Map(),
      getName: () => t.title, getLastRow: () => { let n = grid.length; while (n && grid[n - 1].every((v) => !v)) n--; return n; },
      getLastColumn: () => Math.max(...grid.map((r) => r.length), 1), getMaxRows: () => t.max, getMaxColumns: () => 26, insertColumnsAfter() {}, setFrozenRows() {}, insertRowsAfter: (_, n) => { t.max += n; }, deleteRows: (n, k) => { grid.splice(n - 1, k); t.max -= k; }, deleteRow: (n) => { grid.splice(n - 1, 1); t.max--; },
      getRange: (r, c, h, w) => { if (r + h - 1 > t.max) throw new Error('outside the grid'); const cells = (f) => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, k) => f(r - 1 + i, c - 1 + k)));
        const range = { getSheet: () => t, getRow: () => r, getColumn: () => c, getNumRows: () => h, getNumColumns: () => w, getDisplayValues: () => { g.reads++; return cells((i, k) => grid[i]?.[k] ?? ''); }, getFormulas: () => cells(() => ''), setNumberFormat: () => range, copyTo() {},
          setRichTextValues: (v) => { if (g.failWrite) throw new Error('secret detail'); if (v.length !== h || v.some((x) => x.length !== w)) throw new Error('shape'); g.writes++; v.forEach((x, i) => { while (grid.length < r + i) grid.push([]); x.forEach((y, k) => { const line = grid[r - 1 + i]; while (line.length < c + k) line.push(''); line[c - 1 + k] = asGoogle(y.text); }); }); return range; } };
        return range; } };
    tabs.set(title, t); return t;
  };
  tab('Read me', []); layout.forEach((l) => tab(l.tab, [l.columns.map((c) => 'Question ' + c), [...l.columns]]));
  const blob = (b, type, name) => ({ bytes: Buffer.from(b), type, name });
  const ui = { ButtonSet: { OK_CANCEL: 1 }, Button: { OK: 'OK' }, alert: (m) => alerts.push(m), prompt: (t, m) => { alerts.push(m); const a = answers.shift(); return { getSelectedButton: () => (a === undefined ? 'X' : 'OK'), getResponseText: () => a ?? '' }; },
    showModalDialog: (h) => alerts.push(h.html), createMenu: () => { const m = { addItem: (l, f) => { menus[l] = f; return m; }, addSeparator: () => m, addToUi() {} }; return m; } };
  let held = false;
  const store = (m) => ({ getProperty: (k) => m.get(k) ?? null, setProperty: (k, v) => m.set(k, String(v)), deleteProperty: (k) => m.delete(k), getProperties: () => Object.fromEntries(m) });
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(g.clock()); } static now() { return g.clock(); } }
  const ctx = vm.createContext({ console: { error() {}, warn() {}, log() {} }, Date: FakeDate,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => tabs.get(n) || null, insertSheet: (n) => tab(n, []), deleteSheet: (t) => tabs.delete(t.title), toast: (m) => toasts.push(m) }), getUi: () => ui, flush() {}, newRichTextValue: () => { let text; const b = { setText: (v) => { if (typeof v !== 'string') throw new Error('text only'); text = v; return b; }, build: () => ({ text }) }; return b; } },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (held) throw new Error('locked twice'); return g.lockFree && (held = true); }, releaseLock() { held = false; } }) },
    PropertiesService: { getScriptProperties: () => store(props), getUserProperties: () => store(mine) },
    Session: { getEffectiveUser: () => ({ getEmail: () => g.user }) },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (t) => { const o = { text: t, setMimeType: () => o, getContent: () => t }; return o; } },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'), base64Decode: (s) => Buffer.from(s, 'base64'), base64Encode: (b) => Buffer.from(b).toString('base64'), newBlob: blob,
      formatDate: (d) => new Date(d.getTime() + 288e5).toISOString().slice(0, 10) },
    Drive: { Files: { create: (m, b) => { const id = 'f' + (files.size + 1); files.set(id, { ...m, id, bytes: b?.bytes, trashed: false }); return { id }; }, get: (id) => { if (!files.has(id)) throw new Error('gone'); return files.get(id); }, update: (m, id) => Object.assign(files.get(id), m) } },
    ScriptApp: { getOAuthToken: () => 'token' },
    MailApp: { sendEmail: (to, subject, body, options) => { if (g.failMail) throw new Error('quota'); g.mail.push({ to, subject, body, ...options }); } },
    UrlFetchApp: { fetchAll: (all) => all.map((r) => { g.asked.push(r.url); const a = g.lc(new URL(r.url)); return { getResponseCode: () => (a ? 200 : 503), getContentText: () => JSON.stringify(a) }; }), fetch: (u) => { if (u.startsWith('https://oauth2.')) { const t = g.tokens[u.split('id_token=')[1]]; return { getResponseCode: () => (t ? 200 : 400), getContentText: () => JSON.stringify(t || { error: 'invalid_token' }) }; }
      const f = files.get(u.match(/files\/([^?]+)/)[1]); return { getResponseCode: () => (f && !f.trashed ? 200 : 404), getContent: () => [...f.bytes] }; } },
    HtmlService: { createHtmlOutputFromFile: (f) => { const o = { html: '[' + f + ']', append: (x) => { o.html += x; return o; }, setWidth: () => o, setHeight: () => o }; return o; } },
  });
  vm.runInContext(fs.readFileSync(new URL('build/Code.gs', here), 'utf8'), ctx);
  const fresh = () => vm.runInContext('opened = null', ctx); // Google starts every run afresh
  g.run = (code) => { fresh(); return vm.runInContext(code, ctx); };
  g.raw = (body) => (fresh(), JSON.parse(ctx.doPost({ postData: { contents: body } }).text));
  g.post = (req) => g.raw(JSON.stringify(req));
  g.get = (parameter = {}) => fresh() || ctx.doGet({ parameter }).text;
  g.ask = (parameter) => JSON.parse(g.get(parameter));
  g.form = (...calls) => { fresh(); const out = JSON.parse(ctx.formCall(JSON.stringify({ calls }))); return out.results || out; };
  g.edit = (title, r, c, values) => { const t = tabs.get(title); values.forEach((row, i) => row.forEach((v, k) => { while (t.grid.length < r + i) t.grid.push([]); const line = t.grid[r - 1 + i]; while (line.length < c + k) line.push(''); line[c - 1 + k] = v; })); fresh(); ctx.onEdit({ range: t.getRange(r, c, values.length, values[0].length) }); };
  return g;
}
