// Opens a .csv or .xlsx file inside the browser and gives its sheets as plain text: [{ name, rows: [[cell, ...], ...] }].
// The file itself is never sent anywhere.
const MAX_FILE = 20e6, MAX_ROWS = 20000;
const oops = (text) => { throw new Error(text); };

export async function readFile(file) {
  if (file.size > MAX_FILE) oops('This file is larger than 20 MB. Save the inventory alone, without pictures, and try again.');
  const bytes = new Uint8Array(await file.arrayBuffer()), start = String.fromCharCode(...bytes.slice(0, 2));
  if (start === 'PK') return readXlsx(bytes);
  if (/\.(xls|ods|numbers|pdf|docx?)$/i.test(file.name) || bytes[0] === 0xD0) oops('Open this file in Excel or Google Sheets, save it as .xlsx or .csv, and pick that one.');
  return [{ name: file.name, rows: parseCsv(decode(bytes)) }];
}

function decode(bytes) {
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  // The mark between columns is whichever is most common in the first line, outside quotation marks.
  const first = text.replace(/"[^"]*"/g, '').split(/\r?\n/, 1)[0], mark = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === mark) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return tidy(rows);
}
function tidy(rows) {
  if (rows.length > MAX_ROWS) oops(`This sheet has more than ${MAX_ROWS} rows. Split it into smaller files.`);
  return rows.map((r) => Array.from(r, (c) => (c ?? '').trim()));
}

// ---- .xlsx is a zip file of XML pages
async function readXlsx(bytes) {
  const files = unzip(bytes), xml = async (name) => {
    const f = files.get(name.replace(/^\//, ''));
    return f ? new DOMParser().parseFromString(new TextDecoder().decode(await f()), 'application/xml') : null;
  };
  const all = (node, tag) => (node ? [...node.getElementsByTagNameNS('*', tag)] : []);
  const book = await xml('xl/workbook.xml');
  if (!book) oops('This is not an Excel workbook. Save it as .xlsx or .csv and try again.');
  const places = new Map(all(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const words = (node) => all(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const shared = all(await xml('xl/sharedStrings.xml'), 'si').map(words);
  const styles = await xml('xl/styles.xml'), formats = new Map(all(styles, 'numFmt').map((f) => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]));
  const isDate = all(all(styles, 'cellXfs')[0], 'xf').map((x) => { const id = x.getAttribute('numFmtId'), code = formats.get(id); return code ? /[dy]/i.test(code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '')) : (id >= 14 && id <= 17) || id === '22'; });
  const from1904 = /^(1|true)$/.test(all(book, 'workbookPr')[0]?.getAttribute('date1904') || '');
  const value = (c) => {
    const type = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent ?? '';
    if (type === 's') return shared[Number(v)] ?? '';
    if (type === 'inlineStr') return words(c);
    if (type === 'b') return v === '1' ? 'Yes' : 'No';
    if (type === 'e') return '';
    if (type === 'str' || type === 'd' || v === '' || isNaN(v)) return v;
    if (!isDate[Number(c.getAttribute('s') || 0)]) return String(Number(Number(v).toPrecision(15)));
    const days = Number(v) + (from1904 ? 1462 : 0);
    return new Date(Math.round((days - (days < 61 ? 25568 : 25569)) * 864e5)).toISOString().slice(0, 10);
  };
  const column = (ref) => [...ref.replace(/\d/g, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
  const out = [];
  for (const s of all(book, 'sheet')) {
    const id = [...s.attributes].find((a) => a.localName === 'id')?.value, at = places.get(id);
    if (!at || !/worksheet/.test(at)) continue;
    const rows = [];
    all(await xml(at.startsWith('/') ? at : 'xl/' + at), 'row').forEach((r) => {
      const n = Number(r.getAttribute('r')) - 1 || rows.length, row = [];
      if (n > MAX_ROWS * 2) return;
      while (rows.length < n) rows.push([]);
      all(r, 'c').forEach((c) => { const ref = c.getAttribute('r'); row[ref ? column(ref) : row.length] = value(c); });
      rows[n] = row;
    });
    while (rows.length && !rows.at(-1).some(Boolean)) rows.pop();
    if (rows.length) out.push({ name: s.getAttribute('name'), rows: tidy(rows) });
  }
  return out.length ? out : oops('There is nothing in this workbook.');
}

function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), files = new Map(), broken = 'This file could not be opened. It may be damaged or locked with a password.';
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) oops(broken);
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) oops(broken);
    const how = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), n = view.getUint16(at + 28, true), head = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + n));
    files.set(name, async () => {
      const from = head + 30 + view.getUint16(head + 26, true) + view.getUint16(head + 28, true), data = bytes.slice(from, from + size);
      if (how === 0) return data;
      if (how !== 8) oops(broken);
      return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    });
    at += 46 + n + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
