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
      r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; res(r.result); };
      r.onerror = () => { dbp = null; rej(r.error); };
    });
  }
  return dbp;
}
// The browser may drop the connection to the storage (an iPad does, after the app was away for a while): then it is opened again, once.
async function run(store, mode, fn) {
  const d = await open();
  try { return await once(d, store, mode, fn); }
  catch (err) { if (!err || !['InvalidStateError', 'UnknownError', 'AbortError'].includes(err.name)) throw err; try { d.close(); } catch (e) { /* closed already */ } dbp = null; return once(await open(), store, mode, fn); }
}
function once(d, store, mode, fn) {
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
    t.onerror = t.onabort = () => rej((req && req.error) || t.error || new Error('not stored'));
  });
}
// Several journals live side by side. The first one ('main') keeps the names everything had before there were several;
// the others mark their pages with their id (page.j) and keep their own settings under 'name@id'.
let jid = 'main';
const jkey = (k, j = jid) => (j === 'main' ? k : `${k}@${j}`);
export const isCover = (p) => !!p && /^cover(-|$)/.test(p.id);
export const store = {
  journal: () => jid,
  use(id) { jid = id || 'main'; },
  coverId: (j = jid) => (j === 'main' ? 'cover' : 'cover-' + j),
  jmeta(key, j) { return this.meta(jkey(key, j)); },
  setJmeta(key, val, j) { return this.setMeta(jkey(key, j), val); },
  // The journals on the shelf: [{ id, name, lang, created }]. A notebook from before there were several becomes the first.
  async journals() {
    let list = await this.meta('journals');
    if (!list) {
      const [all, cover] = await Promise.all([run('pages', 'readonly', (s) => s.getAll()), this.meta('cover')]);
      list = all.length || cover ? [{ id: 'main', name: (cover && cover.name) || 'היומן שלי', lang: 'he', created: Date.now() }] : [];
      await this.setMeta('journals', list);
      if (list.length && !(await this.meta('guide'))) await this.setMeta('guide', { off: true }); // whoever was here before the help bubbles does not need them
    }
    return list;
  },
  saveJournals(list) { return this.setMeta('journals', list); },
  async countPages(j) { return (await run('pages', 'readonly', (s) => s.getAll())).filter((p) => !isCover(p) && (p.j || 'main') === j).length; },
  // Remove a journal with every page, layer and setting of its own.
  async delJournal(j) {
    const all = await run('pages', 'readonly', (s) => s.getAll());
    for (const p of all) if ((p.j || 'main') === j || p.id === this.coverId(j)) {
      await run('pages', 'readwrite', (s) => s.delete(p.id));
      await run('blobs', 'readwrite', (s) => s.delete(IDBKeyRange.bound(`${p.id}:`, `${p.id}:\uffff`)));
    }
    for (const k of ['order', 'cover', 'key', 'holidays', 'guide', 'events']) await run('meta', 'readwrite', (s) => s.delete(jkey(k, j)));
    await this.saveJournals((await this.journals()).filter((x) => x.id !== j));
  },
  allPages() { return run('pages', 'readonly', (s) => s.getAll()); }, // every page of every journal, covers too
  async pages() {
    const [all, order] = await Promise.all([run('pages', 'readonly', (s) => s.getAll()), this.jmeta('order')]);
    const byId = new Map(all.filter((p) => !isCover(p) && (p.j || 'main') === jid).map((p) => [p.id, p])); // the cover is kept apart from the pages
    const out = [];
    for (const id of order || []) if (byId.has(id)) { out.push(byId.get(id)); byId.delete(id); }
    return out.concat([...byId.values()].sort((a, b) => a.created - b.created));
  },
  page: (id) => run('pages', 'readonly', (s) => s.get(id)),
  async putPage(p, append) {
    if (!p.j && jid !== 'main') p.j = jid;
    await run('pages', 'readwrite', (s) => s.put(p));
    if (append) {
      const order = (await this.jmeta('order')) || [];
      if (!order.includes(p.id)) { order.push(p.id); await this.setJmeta('order', order); }
    }
  },
  // Put a page at a given place in the notebook (0 is the first page). Also used to move one.
  async placePage(p, index) {
    if (!p.j && jid !== 'main') p.j = jid;
    await run('pages', 'readwrite', (s) => s.put(p));
    const ids = (await this.pages()).map((x) => x.id).filter((id) => id !== p.id);
    ids.splice(Math.max(0, Math.min(ids.length, index)), 0, p.id);
    await this.setJmeta('order', ids);
  },
  async dropPage(id, j) { // a page of any journal, not only the open one
    await run('pages', 'readwrite', (s) => s.delete(id)); await this.setJmeta('order', ((await this.jmeta('order', j)) || []).filter((x) => x !== id), j);
    await run('blobs', 'readwrite', (s) => s.delete(IDBKeyRange.bound(`${id}:`, `${id}:\uffff`)));
  },
  async delPage(id) {
    await run('pages', 'readwrite', (s) => s.delete(id));
    const order = ((await this.jmeta('order')) || []).filter((x) => x !== id);
    await this.setJmeta('order', order);
    await run('blobs', 'readwrite', (s) => s.delete(IDBKeyRange.bound(`${id}:`, `${id}:\uffff`))); // every layer of the page
  },
  // Every layer of a page: [[key, record], ...]
  async blobsOf(id) { const r = IDBKeyRange.bound(`${id}:`, `${id}:\uffff`), [keys, vals] = await Promise.all([run('blobs', 'readonly', (s) => s.getAllKeys(r)), run('blobs', 'readonly', (s) => s.getAll(r))]); return keys.map((k, i) => [k, vals[i]]); },
  metaKeys: () => run('meta', 'readonly', (s) => s.getAllKeys()),
  blob: (key) => run('blobs', 'readonly', (s) => s.get(key)),
  putBlob: (key, blob) => run('blobs', 'readwrite', (s) => s.put(blob, key)),
  delBlob: (key) => run('blobs', 'readwrite', (s) => s.delete(key)),
  meta: (key) => run('meta', 'readonly', (s) => s.get(key)),
  setMeta: (key, val) => run('meta', 'readwrite', (s) => s.put(val, key)),
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
