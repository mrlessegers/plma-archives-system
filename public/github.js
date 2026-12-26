// Keeps the records in a private GitHub repository, for the online preview. The browser talks to GitHub directly, with
// the token the admin logs in with. The rules are the same ones the Cloudflare version uses (core.js); only this file
// and the login page know about GitHub.
// The place is a setting, written owner/repository#branch, and it must be private.
//   records/<kind>.json   every record of one kind, one per line
//   photos/<id>.jpg       the photos; records/photo.json says what each one belongs to
import { CHANGED, browserRepo, browserStore, keyOf, said } from './browser-store.js';

const has = (rows, id) => !!rows && Object.hasOwn(rows, id);
const pathOf = (kind) => `records/${kind}.json`;
export const asFile = (rows) => `{\n${Object.entries(rows).map(([id, row]) => `${JSON.stringify(id)}: ${JSON.stringify(row)}`).join(',\n')}\n}\n`;

// One repository. `state()` is everything in it at its newest commit; `save(make)` adds one commit, or nothing at all.
export function repository(place, token, { get = fetch, api = 'https://api.github.com', now = Date.now } = {}) {
  const [name, wanted] = place.split('#');
  let branch = wanted || 'main', here = null, checked = 0, asking = null;
  const replaced = new Set(), blobs = new Map();
  async function call(method, path, body, raw) {
    let res;
    try {
      res = await get(api + path, { method, cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { Authorization: `Bearer ${token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    } catch { throw said('No connection to GitHub. Nothing was saved. Check the internet and try again.'); }
    if (res.ok) return raw ? res : res.json();
    if (res.status === 401) throw said('GitHub no longer accepts this token. It may have expired. Sign out, then log in with a new one.', { status: 401 });
    if (res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.get('retry-after')))) throw said('GitHub asks us to slow down. Nothing was saved. Try again in a few minutes.', { status: 429 });
    if (res.status === 403) throw said('This token may not do that. It needs the permission "Contents: Read and write" for the records repository.', { status: 403 });
    throw said('GitHub did not answer properly. Try again.', { status: res.status });
  }
  const at = (path) => `/repos/${name}${path}`;

  async function newest() {
    const { object } = await call('GET', at(`/git/ref/heads/${branch}`));
    // Just after a save, GitHub can still name the commit before it for a moment.
    if (here && (object.sha === here.commit || replaced.has(object.sha))) return here;
    const tree = await call('GET', at(`/git/trees/${object.sha}?recursive=1`));
    if (tree.truncated) throw said('The records repository has grown too large for this preview.');
    const files = new Map(tree.tree.filter((f) => f.type === 'blob').map((f) => [f.path, f.sha])), kinds = {};
    await Promise.all([...files].map(async ([path, sha]) => {
      const kind = path.match(/^records\/([a-z]+)\.json$/)?.[1];
      if (!kind) return;
      if (!blobs.has(sha)) blobs.set(sha, await (await call('GET', at(`/git/blobs/${sha}`), null, true)).text());
      try { kinds[kind] = JSON.parse(blobs.get(sha)); } catch { throw said(`The file ${path} in the records repository cannot be read. Someone may have edited it by hand.`); }
    }));
    if (here) replaced.add(here.commit);
    return { commit: object.sha, kinds, files };
  }
  return {
    // Checks the token before anyone is let in. The records must be in a private repository.
    async open() {
      const user = await call('GET', '/user');
      const repo = await call('GET', at('')).catch((e) => { throw e.status === 404 ? said('This token cannot open the records repository. When you make the token, choose "Only select repositories" and pick it.') : e; });
      if (!repo.private) throw said('The records are in a public repository, so the archive will not open. They must be kept in a private one.');
      branch = wanted || repo.default_branch;
      await call('GET', at(`/git/ref/heads/${branch}`)).catch((e) => { throw e.status === 404 ? said(`The records repository has no branch called ${branch}.`) : e; });
      return user.login;
    },
    // One page asks for many lists at once; they share one look at GitHub.
    async state(fresh) {
      if (!fresh && here && now() - checked < 2000) return here;
      asking ||= newest().then((s) => { here = s; checked = now(); return s; }).finally(() => { asking = null; });
      return asking;
    },
    // `make` gets the newest records and answers { kinds, files, message }. If someone else saved first, it runs again on theirs.
    async save(make) {
      for (let tries = 0; tries < 5; tries++) {
        const from = await this.state(true), { kinds = {}, files = [], message } = make(from.kinds);
        const tree = Object.entries(kinds).map(([kind, rows]) => ({ path: pathOf(kind), mode: '100644', type: 'blob', content: asFile(rows) }));
        for (const f of files) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: f.sha });
        const made = await call('POST', at('/git/trees'), { base_tree: from.commit, tree });
        const commit = await call('POST', at('/git/commits'), { message, tree: made.sha, parents: [from.commit] });
        try { await call('PATCH', at(`/git/refs/heads/${branch}`), { sha: commit.sha, force: false }); } catch (e) { if (e.status === 422 || e.status === 409) continue; throw e; }
        const names = new Map(from.files);
        for (const f of files) if (f.sha) names.set(f.path, f.sha); else names.delete(f.path);
        replaced.add(from.commit);
        here = { commit: commit.sha, kinds: { ...from.kinds, ...kinds }, files: names }; checked = now();
        return;
      }
      throw said('Several people are saving at once. Nothing was saved. Try again.', { status: 409 });
    },
    addFile: async (base64) => (await call('POST', at('/git/blobs'), { content: base64, encoding: 'base64' })).sha,
    file: async (sha) => (await call('GET', at(`/git/blobs/${sha}`), null, true)).blob(),
  };
}

export function githubStore(gh, who) {
  const repo = browserRepo(async (kind) => Object.values((await gh.state()).kinds[kind] || {}), (ops) => gh.save((now) => {
    const kinds = {};
    for (const { op, kind, id, data, version } of ops) {
      const rows = (kinds[kind] ||= { ...now[kind] });
      if (op === 'insert') {
        if (has(rows, id)) throw said('taken', { taken: true, status: 409 });
        rows[id] = { [keyOf(kind)]: id, ...data, version: 1 };
      } else {
        if (!has(rows, id) || rows[id].version !== version) throw said(CHANGED, { status: 409 });
        rows[id] = { ...rows[id], ...data, version: version + 1 };
      }
    }
    return { kinds, message: `Save ${[...new Set(ops.filter((o) => !['log', 'history', 'event'].includes(o.kind)).map((o) => `${o.kind} ${o.id}`))].slice(0, 5).join(', ') || 'a log entry'}` };
  }));
  const path = (p) => `photos/${p.id}.jpg`;
  return browserStore(repo, {
    async get(p) {
      const sha = (await gh.state()).files.get(path(p));
      if (!sha) throw said('That photo is gone.');
      return new Blob([await gh.file(sha)], { type: 'image/jpeg' });
    },
    async add(p, base64) {
      const sha = await gh.addFile(base64), row = { ...p, added_by: who, added_at: new Date().toISOString(), version: 1 };
      await gh.save((now) => ({ kinds: { photo: { ...now.photo, [p.id]: row } }, files: [{ path: path(p), sha }], message: `Add a photo to ${p.parent}` }));
    },
    remove: (p) => gh.save((now) => { if (!has(now.photo, p.id)) throw said('That photo is gone.'); const { [p.id]: _, ...photo } = now.photo; return { kinds: { photo }, files: [{ path: path(p), sha: null }], message: `Remove a photo from ${p.parent}` }; }),
  }, who);
}
