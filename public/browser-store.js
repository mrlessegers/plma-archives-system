// What the two versions that save straight from the browser share: the GitHub one (github.js) and the Google Sheet one
// (sheet.js). `rowsOf(kind)` answers every record of one kind; `commit(ops)` saves all of the steps or none.
import { makeCore, toCsv } from './core.js';

export const KEYS = { accession: 'accession_no', bulk: 'accession_no', box: 'container_id', catalog: 'objectid', log: 'id', history: 'id' };
export const keyOf = (kind) => KEYS[kind] || 'id';
const parentOf = (kind) => (!KEYS[kind] ? 'parent' : kind === 'history' ? 'objectid' : 'accession_no');
export const said = (message, more) => Object.assign(new Error(message), more);
export const CHANGED = 'Someone else saved this record at the same moment. Reload and try again.';

// The same few actions the database versions offer to core.js.
export function browserRepo(rowsOf, commit) {
  const list = async (kind, no) => structuredClone((await rowsOf(kind)).filter((r) => !no || r[parentOf(kind)] === no));
  return {
    list, commit,
    get: async (kind, id) => (await list(kind)).find((r) => r[keyOf(kind)] === id) || null,
    photoCount: async (id) => (await list('photo', id)).length,
    boxNumbers: async (code) => (await list('box')).filter((b) => b.collection_code === code).map((b) => Number(b.box_no)),
  };
}

// `photos` keeps the pictures: add({ id, parent, name }, base64), get(photo) and remove(photo).
export function browserStore(repo, photos, who) {
  const core = makeCore(repo, who);
  return {
    ...core,
    me: async () => who,
    photos: (parent) => repo.list('photo', parent),
    photoUrl: async (p) => URL.createObjectURL(await photos.get(p)),
    async addPhoto(parent, name, blob) {
      const owner = await core.photoParent(parent), photo = { id: crypto.randomUUID(), parent, name: name.slice(0, 120) };
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      await photos.add(photo, url.slice(url.indexOf(',') + 1));
      await core.logPhoto(owner, 'Photo added', `${parent}: ${photo.name}`);
      return photo;
    },
    async removePhoto(p) {
      const owner = await core.photoParent(p.parent);
      await photos.remove(p);
      await core.logPhoto(owner, 'Photo removed', `${p.parent}: ${p.name}`);
    },
    async exportCsv(kind, file) {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([toCsv(await core.exportRows(kind))], { type: 'text/csv' }));
      a.href = url; a.download = 'plma-' + file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
