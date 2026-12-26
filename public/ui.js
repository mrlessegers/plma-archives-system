// Small shared pieces: the message at the top, the question box, dates, and making photos smaller.
const $ = (id) => document.getElementById(id);
const two = (n) => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const when = (iso) => new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
export const plural = (n, one) => `${n} ${one}${n === 1 ? '' : one.endsWith('x') ? 'es' : 's'}`;

let timer;
export function toast(text) { $('toast').textContent = text; clearTimeout(timer); timer = setTimeout(() => { $('toast').textContent = ''; }, 6000); }

// Resolves to { note } or, when cancelled, null.
export function ask({ title, label, ok, required }) {
  const d = $('ask'), note = $('ask-note');
  $('ask-title').textContent = title; $('ask-label').textContent = label || ''; $('ask-ok').textContent = ok; $('ask-error').textContent = '';
  note.value = ''; note.hidden = !label; d.returnValue = 'cancel';
  $('ask-ok').onclick = (e) => { if (required && !note.value.trim()) { e.preventDefault(); $('ask-error').textContent = 'Write a short note first.'; note.focus(); } };
  d.showModal();
  return new Promise((done) => d.addEventListener('close', () => done(d.returnValue === 'ok' ? { note: note.value } : null), { once: true }));
}

// Asked before anything is approved for people outside the archive.
export const mayGoPublic = (rec) => rec.access_level !== 'Public' || ask({ title: `Approve "${rec.title}" for the public pages? Anyone will be able to see it${rec.people ? ', with the names under People and organizations' : ''}.`, ok: 'Approve for the public' });

// Redrawing the picture makes it small and drops hidden details such as the GPS location.
export async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const [side, q] of [[1600, 0.8], [1200, 0.75], [900, 0.7]]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size < 1_000_000) return blob;
  }
  throw new Error('too large');
}
