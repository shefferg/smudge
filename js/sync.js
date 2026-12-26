// Keeps the journals the same on several devices, through a storage that belongs to the user.
// The storage is any object with: list() -> [{ name, id, rev }], read(file) -> Blob, write(name, blob, file?) -> rev, remove(file). `rev` changes whenever the content does.
// What is there, for a journal J and a page P:   j.J  the journal's own details · p.J.P  a page · d.J.P  a page that was deleted · x.J  a journal that was deleted
// Each device remembers what it last agreed on (meta 'sync'), so it can tell what changed here and what changed there.
// Nothing is ever deleted because it is missing, only because a deletion was written down. If a page changed in both places, both are kept.
import { store, uid, isCover } from './store.js';
import { encode, decode } from './backup.js';
import { flatten } from './engine.js';
import { forgetCalendar } from './calendar.js';

const SETTINGS = ['cover', 'key', 'holidays', 'events'];
const jkeyOf = (j) => Number(j.created).toString(36); // a journal is known everywhere by the moment it was opened
const sidOf = (p) => (isCover(p) ? 'cover' : p.sid || p.id);
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join()}}` : JSON.stringify(v ?? null));
const same = (a, b) => stable(a) === stable(b);
function digest(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(36) + (a >>> 0).toString(36); }

// A page as it travels, without what belongs only to this device, and a mark that changes when anything in it does.
async function pageBody(p) {
  const { id, j, sid, ...page } = p, layers = {};
  for (const [key, rec] of await store.blobsOf(id)) if (rec && (rec instanceof Blob || (rec.items && rec.items.length))) layers[key.slice(id.length + 1)] = rec instanceof Blob ? rec : { ...rec, flat: null };
  return { page, layers };
}
function markOf({ page, layers }) {
  const { thumb, thumbSig, touched, lesson, id, j, sid, ...rest } = page;
  return digest(stable([rest, Object.keys(layers).sort().map((k) => [k, layers[k] instanceof Blob ? layers[k].size : layers[k].items.map((o) => ({ ...o, blob: o.blob.size }))])]));
}

// Two changed copies of one thing, and what they both came from.
function mergeOrder(b, l, r) { const out = [...r]; l.forEach((s, i) => { if (!out.includes(s) && !(b || []).includes(s)) { const at = i ? out.indexOf(l[i - 1]) : -1; out.splice(at + 1, 0, s); } }); return out; }
function mergeList(b, l, r) {
  const by = (x) => new Map((x || []).map((e) => [e.id, e])), B = by(b), L = by(l), R = by(r), out = [];
  for (const [id, e] of R) { if (!L.has(id)) { if (!B.has(id) || !same(B.get(id), e)) out.push(e); } else out.push(same(L.get(id), B.get(id) ?? null) ? e : L.get(id)); }
  for (const [id, e] of L) if (!R.has(id) && (!B.has(id) || !same(B.get(id), e))) out.push(e);
  return out;
}
export function merge(b, l, r) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const lb = b ? same(l[k], b[k]) : false, rb = b ? same(r[k], b[k]) : false;
    out[k] = same(l[k], r[k]) || lb ? r[k] : rb ? l[k] : k === 'order' ? mergeOrder(b && b.order, l[k] || [], r[k] || []) : k === 'events' ? mergeList(b && b.events, l[k], r[k]) : k === 'index' ? { ...r[k], ...l[k] } : b ? l[k] : r[k] ?? l[k];
  }
  return out;
}

let running = null;
// mayTouch(pageId): false for a page that is open right now; it waits for the next time.
// Returns { up, down, both, gone }: pages sent, pages received, pages kept in two versions, pages or journals removed here.
export function sync(cloud, opts = {}) { return running || (running = (async () => { for (let i = 0; ; i++) try { return await work(cloud, opts); } catch (e) { if (i > 3 || e.message !== 'again') throw e; } })().finally(() => { running = null; })); }
async function work(cloud, { mayTouch = () => true, onStep = () => {} } = {}) {
  const S = (await store.meta('sync')) || {}; S.files = S.files || {}; S.journals = S.journals || {};
  const keep = async () => { const now = await store.meta('sync'); if (!now || now.cloud !== S.cloud) throw new Error('stopped'); await store.setMeta('sync', S); }; // disconnected in the middle
  const files = new Map(); for (const f of await cloud.list()) files.set(f.name, f);
  const put = async (name, blob) => { const f = await cloud.write(name, blob, files.get(name)); files.set(name, { ...f, name }); return f.rev; };
  const drop = async (name) => { const f = files.get(name); if (f) { await cloud.remove(f); files.delete(name); } };
  const note = () => new Blob(['1'], { type: 'text/plain' }), n = { up: 0, down: 0, both: 0, gone: 0 };
  const list = await store.journals(), local = new Map(list.map((j) => [jkeyOf(j), j]));
  const keys = [...new Set([...local.keys(), ...Object.keys(S.journals), ...[...files.keys()].filter((x) => /^[jx]\./.test(x)).map((x) => x.slice(2))])];
  const pagesOf = async (j) => new Map((await store.allPages()).filter((p) => (isCover(p) ? p.id === store.coverId(j.id) : (p.j || 'main') === j.id)).map((p) => [sidOf(p), p]));
  const forget = (J) => { delete S.journals[J]; for (const name of Object.keys(S.files)) if (name.startsWith(`p.${J}.`)) delete S.files[name]; };
  let step = 0;

  for (const J of keys) {
    let j = local.get(J); const known = S.journals[J];
    if (!j && known) { // the journal was deleted on this device
      await put('x.' + J, note()); for (const name of [...files.keys()]) if (name === 'j.' + J || name.startsWith(`p.${J}.`) || name.startsWith(`d.${J}.`)) await drop(name);
      forget(J); await keep(); continue;
    }
    if (files.has('x.' + J)) { // it was deleted on another one
      if (!j) continue;
      let fresh = !known; if (known) for (const [sid, p] of await pagesOf(j)) { const b = S.files[`p.${J}.${sid}`]; if (!b || b.mark !== markOf(await pageBody(p))) fresh = true; }
      if (!fresh) { if (![...(await pagesOf(j)).values()].every((p) => mayTouch(p.id))) continue; await store.delJournal(j.id); if (store.journal() === j.id) store.use('main'); forget(J); n.gone++; await keep(); continue; }
      await drop('x.' + J); forget(J); // something new was made in it here, or it was put back from a backup: it lives on
    }
    const jf = files.get('j.' + J); if (!j && !jf) continue; // still on its way from another device
    const was = S.journals[J]; let theirs = null;
    if (jf && (!was || was.rev !== jf.rev)) theirs = JSON.parse(await (await cloud.read(jf)).text());
    if (!j) { j = { id: 'j' + uid(), name: theirs.name, lang: theirs.lang, created: theirs.created, ...(theirs.lock && { lock: theirs.lock }) }; const now = await store.journals(); now.push(j); await store.saveJournals(now); await store.setJmeta('guide', { off: true }, j.id); }

    // ---- pages ----
    const mine = await pagesOf(j);
    if (!was && theirs && theirs.index) { // the first meeting of two copies of one journal: the same page may go by two names
      const free = new Map(Object.entries(theirs.index).filter(([sid]) => !mine.has(sid)).map(([sid, mark]) => [mark, sid]));
      for (const [sid, p] of [...mine]) { const other = sid !== 'cover' && !theirs.index[sid] && free.get(`${p.created}-${p.kind}`); if (other) { p.sid = other; await store.putPage(p); mine.delete(sid); mine.set(other, p); free.delete(`${p.created}-${p.kind}`); } }
    }
    const pre = `p.${J}.`, sids = [...new Set([...mine.keys(), ...[...files.keys(), ...Object.keys(S.files)].filter((x) => x.startsWith(pre)).map((x) => x.slice(pre.length))])];
    const arrive = async (sid, body, page) => { // write a page that came from the cloud, in place of `page` or as a new one
      const id = page ? page.id : sid === 'cover' ? store.coverId(j.id) : (await store.page(sid)) ? uid() : sid;
      const ready = {}; for (const [k, rec] of Object.entries(body.layers)) { if (rec instanceof Blob) (await createImageBitmap(rec)).close(); ready[k] = rec instanceof Blob ? rec : await flatten(rec); }
      if (page) { const now = await store.page(id); if (!mayTouch(id) || !now || markOf(await pageBody(now)) !== markOf(await pageBody(page))) return false; }
      for (const [k] of await store.blobsOf(id)) if (!(k.slice(id.length + 1) in ready)) await store.delBlob(k);
      for (const [k, rec] of Object.entries(ready)) await store.putBlob(`${id}:${k}`, rec);
      await store.putPage({ ...body.page, id, j: j.id, sid: sid === 'cover' || sid === id ? undefined : sid }); n.down++; return true;
    };
    const send = async (sid, body, mark) => { const name = pre + sid; S.files[name] = { rev: await put(name, encode(body)), mark }; n.up++; await keep(); };
    for (const sid of sids) {
      onStep(++step, n);
      const name = pre + sid, f = files.get(name), b = S.files[name], page = mine.get(sid), body = page && await pageBody(page), mark = page && markOf(body);
      if (files.has(`d.${J}.${sid}`)) { // deleted on another device
        if (!page) { delete S.files[name]; continue; }
        if (b && b.mark === mark) { if (!mayTouch(page.id)) continue; await store.dropPage(page.id, j.id); delete S.files[name]; n.gone++; await keep(); continue; }
        await drop(`d.${J}.${sid}`); await send(sid, body, mark); continue; // written on here since: it stays
      }
      if (!page && b && (!f || f.rev === b.rev)) { await put(`d.${J}.${sid}`, note()); await drop(name); delete S.files[name]; await keep(); continue; } // deleted here
      if (page && f && b && b.mark === mark && b.rev === f.rev) continue;
      if (page && (!f || (b && b.rev === f.rev))) { await send(sid, body, mark); continue; }
      if (page && !mayTouch(page.id)) continue;
      const came = await decode(await cloud.read(f)), theirMark = markOf(came);
      if (page && theirMark === mark) { S.files[name] = { rev: f.rev, mark }; await keep(); continue; } // the same after all
      if (page && !(b && b.mark === mark)) { // changed in both places: this device's version becomes a page of its own, right after
        const id = uid(), copy = { ...page, id, sid: undefined, j: j.id, created: Date.now(), twice: true }; if (sid === 'cover') { copy.kind = 'art'; copy.paper = 'plain'; }
        for (const [k, rec] of await store.blobsOf(page.id)) await store.putBlob(`${id}:${k.slice(page.id.length + 1)}`, rec);
        await store.putPage(copy); const order = (await store.jmeta('order', j.id)) || []; order.splice(sid === 'cover' ? 0 : order.indexOf(page.id) + 1, 0, id); await store.setJmeta('order', order, j.id); n.both++;
        if (await arrive(sid, came, page)) { S.files[name] = { rev: f.rev, mark: theirMark }; await keep(); }
        const extra = await pageBody(copy); await send(id, extra, markOf(extra)); continue;
      }
      if (await arrive(sid, came, page)) { S.files[name] = { rev: f.rev, mark: theirMark }; await keep(); }
    }

    // ---- the journal's own details: name, order of the pages, cover, events ----
    const now = await pagesOf(j), idOf = new Map([...now].map(([sid, p]) => [sid, p.id])), sidBy = new Map([...now].map(([sid, p]) => [p.id, sid]));
    const cur = (await store.journals()).find((x) => x.id === j.id); if (!cur) continue;
    const ours = { name: cur.name, lang: cur.lang, created: cur.created, lock: cur.lock || null, order: ((await store.jmeta('order', j.id)) || []).filter((id) => sidBy.has(id)).map((id) => sidBy.get(id)), index: Object.fromEntries([...now].map(([sid, p]) => [sid, `${p.created}-${p.kind}`])) };
    for (const [sid] of now) if (sid !== 'cover' && !ours.order.includes(sid) && !(theirs && (theirs.order || []).includes(sid))) ours.order.push(sid);
    for (const k of SETTINGS) { const v = await store.jmeta(k, j.id); if (v !== undefined) ours[k] = v; }
    const base = was && JSON.parse(was.json); let next = ours;
    if (theirs) {
      next = merge(base, { ...ours, order: ours.order.filter((s) => !(theirs.order || []).includes(s) || !base || base.order.includes(s)) }, theirs);
      const all = [...new Set([...next.order, ...ours.order])].filter((s) => now.has(s) && s !== 'cover'); next.order = all; next.index = ours.index;
      await store.setJmeta('order', all.map((s) => idOf.get(s)), j.id);
      for (const k of SETTINGS) if (next[k] !== undefined && !same(next[k], ours[k])) await store.setJmeta(k, next[k], j.id);
      if (next.name !== cur.name || !same(next.lock, cur.lock)) { const l2 = await store.journals(), it = l2.find((x) => x.id === j.id); it.name = next.name; if (next.lock) it.lock = next.lock; else delete it.lock; await store.saveJournals(l2); }
    }
    const json = stable(next); let rev = jf && jf.rev;
    if (!jf || stable(theirs || base) !== json) rev = await put('j.' + J, new Blob([json], { type: 'application/json' }));
    S.journals[J] = { rev, json }; await keep();
  }
  forgetCalendar(); S.last = Date.now(); await keep(); return n;
}
