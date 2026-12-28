// A journal as one file: to keep somewhere safe, or to open on another device.
// The file: 'SMUDGE1\n', ten digits with the length of the header, a newline, the header (JSON), and then every picture one after another.
// In the header a picture is { $b: n }, the n-th in header.blobs ([size, type]). Pictures are never all in memory at once: they are read from the file as they are needed.
import { store, uid, isCover } from './store.js';
import { flatten } from './engine.js';

const MAGIC = 'SMUDGE', FORMAT = 1, HEAD = 19;
const OWN = ['order', 'cover', 'key', 'holidays', 'guide', 'events']; // what belongs to one journal
const SHARED = /^(layout-|mylayout-|titlestyle$|yearmark$|monthmark$|weekhabits$|palette$|artpaper$|rulersnap$|stickeredge$)/; // choices that go with all of them

const pull = (v, take) => (v instanceof Blob ? { $b: take(v) } : Array.isArray(v) ? v.map((x) => pull(x, take)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pull(x, take)])) : v);
async function push(v, give) {
  if (Array.isArray(v)) return Promise.all(v.map((x) => push(x, give)));
  if (!v || typeof v !== 'object') return v;
  if ('$b' in v) return give(v.$b);
  return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await push(x, give)])));
}

// One file with these journals. onStep(0..1) is told how far it got.
export async function makeBackup(journals, onStep = () => {}) {
  const parts = [], blobs = [], take = (b) => { parts.push(b); blobs.push([b.size, b.type]); return blobs.length - 1; };
  const all = await store.allPages(), out = [], shared = {};
  for (const k of await store.metaKeys()) if (SHARED.test(k)) shared[k] = await store.meta(k);
  let done = 0; const mine = (j) => all.filter((p) => (isCover(p) ? p.id === store.coverId(j.id) : (p.j || 'main') === j.id)), total = journals.reduce((n, j) => n + mine(j).length, 0) || 1;
  for (const j of journals) {
    const meta = {}; for (const k of OWN) { const v = await store.jmeta(k, j.id); if (v !== undefined) meta[k] = v; }
    const pages = [];
    for (const p of mine(j)) {
      const layers = {};
      for (const [key, rec] of await store.blobsOf(p.id)) { // the flat picture of a layer is left out: it is made again from its things
        layers[key.slice(p.id.length + 1)] = pull(rec && rec.v === 2 ? { ...rec, flat: null } : rec, take);
      }
      pages.push({ page: pull(p, take), layers }); onStep(++done / total);
    }
    out.push({ journal: j, cover: store.coverId(j.id), meta, pages });
  }
  return container({ app: 'smudge', format: FORMAT, made: Date.now(), shared, journals: out, blobs }, parts);
}
function container(header, parts) {
  const head = new TextEncoder().encode(JSON.stringify(header));
  return new Blob([`${MAGIC}${FORMAT}\n${String(head.length).padStart(10, '0')}\n`, head, ...parts], { type: 'application/octet-stream' });
}
// Any one thing with pictures in it, as a file and back. Used for the pages that are synced between devices.
export function encode(body) { const parts = [], blobs = [], out = pull(body, (b) => { parts.push(b); blobs.push([b.size, b.type]); return blobs.length - 1; }); return container({ app: 'smudge', format: FORMAT, body: out, blobs }, parts); }
export async function decode(file) { const head = await readContainer(file); return push(head.body, head.picture); }

// Look inside a file without changing anything. Throws 'not-ours', 'newer' or 'broken'.
export async function readBackup(file) { const head = await readContainer(file); if (!Array.isArray(head.journals)) throw new Error('broken'); return head; }
async function readContainer(file) {
  const first = await file.slice(0, HEAD).text(), m = first.match(/^SMUDGE(\d+)\n/);
  if (!m) throw new Error('not-ours');
  if (+m[1] > FORMAT) throw new Error('newer');
  const len = parseInt(first.slice(8, 18), 10); let head;
  try { head = JSON.parse(await file.slice(HEAD, HEAD + len).text()); } catch (err) { throw new Error('broken'); }
  if (!head || !Array.isArray(head.blobs)) throw new Error('broken');
  let at = HEAD + len; const place = head.blobs.map(([size, type]) => { const p = [at, at + size, type]; at += size; return p; });
  if (file.size !== at) throw new Error('broken'); // cut short, or changed on the way
  return { ...head, // a copy of its own, not a window onto the file: older Android browsers cannot store a part of a file from outside the app
    picture: async (n) => { const p = place[n]; if (!p) throw new Error('broken'); return new Blob([await file.slice(p[0], p[1]).arrayBuffer()], { type: p[2] }); } };
}

// A journal that came from the same one, on whatever device: the moment it was opened goes with it everywhere.
export const twinOf = (journal, list) => list.find((x) => x.created === journal.created) || null;

// Put the journals of a file on the shelf. All of them are written in full under new ids before any appears, so a failure in the middle leaves everything as it was.
// replace: a journal that came from the same one is taken away, but only once the new ones are whole.
export async function restoreBackup(data, { replace = false, copyName = (n) => n } = {}, onStep = () => {}) {
  const total = data.journals.reduce((n, e) => n + e.pages.length, 0) || 1; let done = 0;
  const news = data.journals.map((entry) => ({ entry, id: 'j' + uid() }));
  await store.setMeta('restoring', { ids: news.map((x) => x.id), at: Date.now() }); // if the app is closed in the middle, tidy() removes what was written
  try {
    for (const { entry, id } of news) {
      const ids = new Map([[entry.cover, 'cover-' + id]]), to = (old) => { if (!ids.has(old)) ids.set(old, uid() + ids.size.toString(36)); return ids.get(old); };
      for (const { page, layers } of entry.pages) {
        const p = await push(page, data.picture), pid = to(page.id);
        for (const [layer, rec] of Object.entries(layers)) {
          let r = await push(rec, data.picture); if (r && r.v === 2) r = await flatten(r); else if (r instanceof Blob) (await createImageBitmap(r)).close(); // a picture that cannot be read stops here
          await store.putBlob(`${pid}:${layer}`, r);
        }
        await store.putPage({ ...p, id: pid, j: id, sid: isCover(page) ? undefined : page.sid || page.id }); // sid: the page's name in the cloud, the same on every device onStep(++done / total);
      }
      for (const k of OWN) if (entry.meta[k] !== undefined) await store.setJmeta(k, k === 'order' ? entry.meta.order.filter((x) => ids.has(x)).map(to) : entry.meta[k], id);
    }
  } catch (err) { await tidy(0); throw err; }
  const list = await store.journals(), gone = [];
  for (const { entry, id } of news) {
    const twin = twinOf(entry.journal, list), j = { ...entry.journal, id };
    if (twin && !replace) { j.name = copyName(j.name); j.created = Date.now() + list.length; }
    if (twin && replace) { gone.push([twin, id]); list.splice(list.indexOf(twin), 1, j); } else list.push(j);
  }
  await store.saveJournals(list); await store.setMeta('restoring', null); // from here on they are on the shelf
  for (const [twin, id] of gone) {
    if ((await store.meta('journal')) === twin.id) await store.setMeta('journal', id);
    if (store.journal() === twin.id) store.use(id);
    await store.delJournal(twin.id);
  }
  for (const [k, v] of Object.entries(data.shared || {})) if (SHARED.test(k) && (await store.meta(k)) === undefined) await store.setMeta(k, v);
}
// Remove journals that were only partly restored. When the app opens, only ones that have been lying there a while: another window may be in the middle of it.
export async function tidy(age = 600000) {
  const left = await store.meta('restoring'); if (!left || Date.now() - left.at < age) return;
  const here = new Set((await store.journals()).map((j) => j.id)); for (const id of left.ids) if (!here.has(id)) await store.delJournal(id);
  await store.setMeta('restoring', null);
}
