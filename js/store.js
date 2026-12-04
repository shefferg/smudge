// Everything is kept on the device, in IndexedDB. No account, no server.
const DB = 'smudge';
let dbp;
function open() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('pages', { keyPath: 'id' });
        d.createObjectStore('blobs');
        d.createObjectStore('meta');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function run(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
export const store = {
  async pages() {
    const [all, order] = await Promise.all([run('pages', 'readonly', (s) => s.getAll()), this.meta('order')]);
    const byId = new Map(all.filter((p) => p.id !== 'cover').map((p) => [p.id, p])); // the cover is kept apart from the pages
    const out = [];
    for (const id of order || []) if (byId.has(id)) { out.push(byId.get(id)); byId.delete(id); }
    return out.concat([...byId.values()].sort((a, b) => a.created - b.created));
  },
  page: (id) => run('pages', 'readonly', (s) => s.get(id)),
  async putPage(p, append) {
    await run('pages', 'readwrite', (s) => s.put(p));
    if (append) {
      const order = (await this.meta('order')) || [];
      if (!order.includes(p.id)) { order.push(p.id); await this.setMeta('order', order); }
    }
  },
  // Put a page at a given place in the notebook (0 is the first page). Also used to move one.
  async placePage(p, index) {
    await run('pages', 'readwrite', (s) => s.put(p));
    const ids = (await this.pages()).map((x) => x.id).filter((id) => id !== p.id);
    ids.splice(Math.max(0, Math.min(ids.length, index)), 0, p.id);
    await this.setMeta('order', ids);
  },
  async delPage(id) {
    await run('pages', 'readwrite', (s) => s.delete(id));
    const order = ((await this.meta('order')) || []).filter((x) => x !== id);
    await this.setMeta('order', order);
    await run('blobs', 'readwrite', (s) => s.delete(IDBKeyRange.bound(`${id}:`, `${id}:\uffff`))); // every layer of the page
  },
  blob: (key) => run('blobs', 'readonly', (s) => s.get(key)),
  putBlob: (key, blob) => run('blobs', 'readwrite', (s) => s.put(blob, key)),
  delBlob: (key) => run('blobs', 'readwrite', (s) => s.delete(key)),
  meta: (key) => run('meta', 'readonly', (s) => s.get(key)),
  setMeta: (key, val) => run('meta', 'readwrite', (s) => s.put(val, key)),
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
