// The creation page: the layers are tabs on top of the page, and a tray holds the
// tools that belong to the layer in hand.
import { saveImage } from './native.js';
import { tr } from './i18n.js';
import { h, svg, sheet, closeSheet, ask, toast, NOT_SAVED, confirmSheet } from './ui.js';
import { wheelSheet, myColors } from './wheel.js';
import { store, isCover } from './store.js';
import { guide } from './guide.js';
import { workshop, stepPicture } from './workshops.js';
import { getLang } from './i18n.js';
import { Engine, TOOLS } from './engine.js';
import { toolPicture, panPicture, USES_COLOR } from './toolart.js';
import { PALETTES, INK, STENCILS, stencilThumb, STAMPS, stampThumb, getPapers, PAPER_FAMILIES, PUNCHES, punchPath, TEXT_STYLES, W, H, mk } from './assets.js';
import { renderPlanner, plannerTitle, avoidGlued, sizePlanner } from './planner.js';
import { STICKERS, stickerCanvas, stickerUrl } from './stickers.js';

// The kinds of layer. A page starts with one of each, in this order from the bottom up.
export const KINDS = [
  { name: 'רקע', sub: 'מורחים צבע על העמוד', tools: ['pick', 'roller', 'flat', 'water', 'sponge', 'splatter', 'gesso', 'bgphoto', 'wipe'] },
  { name: 'טקסטורה', sub: 'שבלונות וחותמות מעל מה שמתחת', tools: ['pick', 'sponge', 'roller', 'stamp', 'wipe'] },
  { name: 'קולאז׳', sub: 'מדבקות, נייר, וואשי ותמונות', tools: ['pick', 'sticker', 'stamp', 'torn', 'cut', 'punch', 'washi', 'photo', 'wipe'] },
  { name: 'סימנים', sub: 'קווים ופרטים בעט', tools: ['pick', 'liner', 'bold', 'marker', 'brushpen', 'pencil', 'pastel', 'wipe'] },
  { name: 'מילים', sub: 'מילה או משפט, בכתב שבוחרים', tools: ['pick', 'text:hand', 'text:stamp', 'text:cut', 'text:sticker', 'text:type', 'wipe'] },
];
const HINTS = {
  pick: 'נוגעים בכל פרט בעמוד, מכל שכבה, כדי לתקן, להגדיל, להזיז או למחוק. נגיעה שנייה באותו מקום בוחרת את מה שמתחתיו',
  sticker: 'בוחרים מדבקה, והיא מחכה על העמוד. מזיזים, מגדילים ומדביקים',
  torn: 'מציירים צורה באצבע, והנייר נקרע לפיה', cut: 'מציירים צורה באצבע, והמספריים גוזרים אותה', punch: 'נגיעה מניחה צורה מנוקבת מהנייר. מזיזים ומדביקים',
  washi: 'גוררים מקצה לקצה כדי להדביק פס', stamp: 'נגיעה מטביעה. כל הטבעה יוצאת קצת אחרת', photo: 'תמונה או ציור משלך, כמו הדפס שמדביקים', bgphoto: 'תמונה שממלאת את העמוד. אפשר להזיז, להגדיל ולסובב לפני שמדביקים',
};
const MAX_LAYERS = 8;

const icons = new Map();
const punchIcon = (shape) => { if (!icons.has(shape)) { const cv = mk(88, 88), c = cv.getContext('2d'); c.fillStyle = '#C9A77A'; c.fill(punchPath(shape, 68, 10), 'evenodd'); icons.set(shape, cv.toDataURL()); } return icons.get(shape); };
// A small picture that is drawn by code. The first time it is made after the tray is already on the screen, a few in each frame, so nothing waits for it.
const made = new Map(), queue = []; let making = false;
function makeSome() {
  const t = performance.now();
  while (queue.length && performance.now() - t < 8) { const { key, fn, img } = queue.shift(); if (!img.isConnected) continue; if (!made.has(key)) { if (made.size > 400) made.clear(); made.set(key, fn()); } img.src = made.get(key); }
  if (queue.length) requestAnimationFrame(makeSome); else making = false;
}
const pic = (key, fn) => {
  const img = h('img', { alt: '', draggable: 'false' });
  if (made.has(key)) img.src = made.get(key); else { queue.push({ key, fn, img }); if (!making) { making = true; requestAnimationFrame(() => requestAnimationFrame(makeSome)); } }
  return img;
};

export async function openStudio(root, page, { onExit }) {
  let palette = (await store.meta('palette')) || 0;
  let bare = (await store.meta('stickeredge')) === 'bare'; // stickers without their white edge
  const planner = page.kind !== 'art', cover = isCover(page);
  const canvas = h('canvas', { class: 'page-canvas', 'aria-label': 'העמוד' });
  const top = planner ? h('canvas', { class: 'page-canvas over', 'aria-label': 'העמוד' }) : null;
  const ghost = h('div', { class: 'ghost shown' });
  const layerRow = h('div', { class: 'layers', role: 'tablist', 'aria-label': 'שכבות' });
  const wrap = h('div', { class: 'page-wrap book-page' + (cover ? ' cover-page' : '') }, layerRow, canvas, planner ? ghost : null, top);
  const stage = h('div', { class: 'stage' }, wrap);
  const eng = new Engine(canvas, { paper: page.paper || 'plain', top, layers: page.stack && page.stack.layers, split: page.stack ? page.stack.split : 2 });
  await eng.load((id) => store.blob(`${page.id}:${id}`));
  eng.dotted = page.paper === 'dots'; eng.snap = (await store.meta('rulersnap')) !== 'off';
  if (planner) await renderPlanner(ghost, page, { readonly: true });

  const kindOf = () => KINDS[eng.kinds[eng.active]];
  const lastTool = new Map(); // layer id -> the tool last used on it
  const toolOf = (i) => lastTool.get(eng.ids[i]) || KINDS[eng.kinds[i]].tools[1]; // the first is for picking things up
  let textStyle = 'hand';
  eng.setLayer(Math.max(0, eng.kinds.indexOf(planner ? 3 : 0))); eng.setTool(toolOf(eng.active));
  eng.color = PALETTES[palette].colors[0];

  // ---- saving ----
  const oldWords = (page.words || []).filter((w) => !eng.words().includes(w)); // words that set into the picture on older pages
  const sliders = {};
  let timer, saving = Promise.resolve(), gone = false, stale = false; // stale: the order of the layers changed, so the page's picture has to be made again // once the page is deleted nothing may save it again
  const saveNow = async () => {
    if (gone) return;
    const n = await eng.save(async (id, rec) => { await store.putBlob(`${page.id}:${id}`, rec); stale = true; });
    if (n) page.words = [...oldWords, ...eng.words()].slice(-80); // kept for the search
    if (n || stale) { stale = false; page.thumb = cover ? eng.artOnly(0.5).toDataURL('image/png') : eng.flat(0.5).toDataURL('image/jpeg', 0.85); page.thumbSig = JSON.stringify(eng.ids); page.touched = Date.now(); page.hasArt = true; await store.putPage(page); }
  };
  // Never fails: says so on the screen and tries again in a while. Resolves to false when something is still not stored.
  const save = () => (saving = saving.then(saveNow).then(() => true, (err) => { console.error('not saved', err); stale = true; if (!gone) { toast(NOT_SAVED); clearTimeout(timer); timer = setTimeout(save, 6000); } return false; }));
  // The journal's writing moves out of the way of whatever is glued on the page.
  let roomTimer;
  const makeRoom = () => { if (planner) avoidGlued(ghost, wrap, eng.gluedMask()); };
  eng.onchange = () => { clearTimeout(timer); timer = setTimeout(save, 700); paintBar(); clearTimeout(roomTimer); roomTimer = setTimeout(makeRoom, 120); };
  eng.onpiece = () => paintTray();
  eng.onadjust = (o) => { if (sliders.s) { sliders.s.value = Math.round(o.s * 100); sliders.r.value = Math.round(o.r * 57.3); } }; // the handle on the page and the sliders tell the same story
  if (page.stack && page.thumb && page.thumbSig !== JSON.stringify(eng.ids)) { stale = true; timer = setTimeout(save, 300); } // its picture shows an older order of the layers
  const saveStack = () => { if (gone) return null; page.stack = { layers: eng.stackDefs, split: eng.split }; stale = true; makeRoom(); clearTimeout(timer); timer = setTimeout(save, 400); return store.putPage(page); };

  // ---- top bar ----
  const undoBtn = h('button', { class: 'bar-btn bb-undo', onclick: () => eng.undo() }, svg('M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', 20), tr('ביטול', null, 'undo'));
  const redoBtn = h('button', { class: 'bar-btn bb-redo', onclick: () => eng.redo() }, svg('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', 20), 'שחזור');
  const paintBar = () => { undoBtn.disabled = !eng.undoStack.length; redoBtn.disabled = !eng.redoStack.length; };
  const exit = async () => { clearTimeout(timer); if (eng.piece) eng.glue(); if (!(await save()) && !(await confirmSheet('הציור לא נשמר', 'אם יוצאים עכשיו, השינויים האחרונים יאבדו. אולי אין מקום פנוי במכשיר, או שזה חלון גלישה פרטי.', 'לצאת בלי לשמור'))) return; clearTimeout(timer); gone = true; onExit(); };
  const removePage = async () => {
    if (!(await confirmSheet(cover ? 'לנקות את הכריכה?' : 'למחוק את העמוד?', cover ? 'כל מה שיצרת על הכריכה יימחק. הצבע והתווית נשארים.' : 'העמוד וכל מה שיצרת בו יימחקו מהמחברת. אי אפשר לשחזר.', cover ? 'לנקות' : 'למחוק'))) return;
    clearTimeout(timer); await saving; gone = true; await store.delPage(page.id); onExit();
  };
  const bar = h('header', { class: 'bar' },
    h('button', { class: 'bar-back', onclick: exit }, svg('M9 5l7 7-7 7', 18), 'המחברת'),
    h('span', { class: 'bar-title' }, cover ? 'הכריכה' : planner ? plannerTitle(page) : (page.title || 'עמוד יצירה')),
    h('div', { class: 'bar-actions' }, undoBtn, redoBtn,
      h('button', { class: 'bar-btn', onclick: helpers }, svg('M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M16 5v4M10 10v4M18 15v4', 20), 'עוזרים'),
      planner || cover ? null : h('button', { class: 'bar-btn', onclick: removePage }, svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 20), 'מחיקה')));

  // ---- layers: the tabs follow the stack, from the bottom (first) to the top (last) ----
  function goLayer(i) { if (i === eng.active) return; if (eng.piece) eng.glue(); eng.setLayer(i); setTool(toolOf(i), true); paintLayers(); paintTray(); }
  function paintLayers() {
    const tabs = [];
    eng.ids.forEach((id, i) => {
      if (planner && i === eng.split) tabs.push(h('button', { class: 'layer text-mark', title: 'כאן נמצא הכתב של היומן. נגיעה פותחת את סדר השכבות', 'aria-label': 'הכתב של היומן, סדר השכבות', onclick: layersSheet }, svg('M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3', 15)));
      const k = KINDS[eng.kinds[i]];
      tabs.push(h('button', { class: `layer k${eng.kinds[i]}` + (i === eng.active ? ' on' : '') + (eng.vis[i] ? '' : ' hidden'), role: 'tab', 'aria-selected': String(i === eng.active), title: k.sub, onclick: () => goLayer(i) }, h('span', { class: 'layer-n' }, String(i + 1)), k.name));
    });
    if (planner && eng.split === eng.ids.length) tabs.push(h('button', { class: 'layer text-mark', 'aria-label': 'הכתב של היומן, סדר השכבות', onclick: layersSheet }, svg('M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3', 15)));
    tabs.push(h('button', { class: 'layer order', onclick: layersSheet }, svg('M12 4l8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 16l8 4 8-4', 16), 'סדר'));
    layerRow.replaceChildren(...tabs);
  }
  // The whole stack, the journal's writing included, with the top first. This is where the order is set.
  function layersSheet() {
    const list = h('div', { class: 'stack-list' });
    const unified = () => { const u = []; for (let i = 0; i <= eng.ids.length; i++) { if (planner && i === eng.split) u.push('text'); if (i < eng.ids.length) u.push(i); } return u; };
    function move(p, d) {
      const u = unified(), q = p + d; if (q < 0 || q >= u.length) return;
      const a = u[p], b = u[q];
      if (a === 'text') eng.split += d; else if (b === 'text') eng.split -= d; else eng.swapLayers(a, b);
      eng.render(); saveStack(); paintLayers(); paintTray(); paint();
    }
    function paint() {
      const u = unified(), rows = [];
      for (let p = u.length - 1; p >= 0; p--) {
        const e = u[p], arrows = [
          h('button', { class: 'icon-btn', 'aria-label': 'להעלות', disabled: p === u.length - 1, onclick: () => move(p, 1) }, svg('M6 14l6-6 6 6', 20)),
          h('button', { class: 'icon-btn', 'aria-label': 'להוריד', disabled: p === 0, onclick: () => move(p, -1) }, svg('M6 10l6 6 6-6', 20))];
        if (e === 'text') { rows.push(h('div', { class: 'stack-row text' }, h('span', { class: 'stack-name' }, h('b', {}, 'הכתב של היומן'), h('small', {}, 'מה שמעליו מכסה אותו. מה שמתחתיו נשאר רקע')), ...arrows)); continue; }
        const k = KINDS[eng.kinds[e]], twin = eng.kinds.filter((x) => x === eng.kinds[e]).length > 1;
        rows.push(h('div', { class: 'stack-row' + (e === eng.active ? ' on' : '') },
          h('button', { class: 'stack-name', onclick: () => { goLayer(e); paint(); } }, h('i', { class: `stack-dot k${eng.kinds[e]}` }), h('b', {}, k.name), h('small', {}, e === eng.active ? 'עובדים עליה עכשיו' : k.sub)),
          twin ? h('button', { class: 'icon-btn', 'aria-label': 'למחוק את השכבה', onclick: async () => {
            if (!(await confirmSheet(tr('למחוק את שכבת {n}?', { n: tr(k.name) }), 'כל מה שיש בשכבה הזאת יימחק. אי אפשר לשחזר.', 'למחוק'))) { layersSheet(); return; }
            const id = eng.removeLayer(e); await store.delBlob(`${page.id}:${id}`); eng.setTool(toolOf(eng.active)); saveStack(); paintLayers(); paintTray(); paintBar(); layersSheet();
          } }, svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 19)) : null,
          h('button', { class: 'icon-btn', 'aria-label': eng.vis[e] ? 'להסתיר' : 'להציג', 'aria-pressed': String(!eng.vis[e]), onclick: () => { eng.toggleVis(e); makeRoom(); paintLayers(); paintTray(); paint(); } }, svg(eng.vis[e] ? EYE : EYE_OFF, 20)),
          ...arrows));
      }
      const full = eng.ids.length >= MAX_LAYERS;
      list.replaceChildren(
        h('p', { class: 'muted' }, 'מה שלמעלה מכסה את מה שמתחת. החצים מזיזים שכבה למעלה או למטה.'),
        ...rows,
        h('h3', {}, 'שכבה חדשה מעל הכול'),
        h('p', { class: 'muted' }, full ? tr('אפשר עד {n} שכבות בעמוד.', { n: MAX_LAYERS }) : 'למשל טקסטורה נוספת, כדי לצבוע או לשים שבלונה מעל מילה שכבר כתובה.'),
        h('div', { class: 'chips' }, ...KINDS.map((k, kind) => h('button', { class: 'chip', disabled: full, onclick: () => { if (eng.piece) eng.glue(); const i = eng.addLayer(kind); eng.setLayer(i); eng.setTool(toolOf(i)); saveStack(); paintLayers(); paintTray(); closeSheet(); toast(tr('שכבת {n} חדשה, מעל הכול', { n: tr(k.name) })); } }, '+ ', k.name))));
    }
    paint(); sheet('סדר השכבות', list);
  }
  const RULER = 'M3 16L16 3l5 5L8 21zM7 13l2 2M10 10l2 2M13 7l2 2';
  const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', EYE_OFF = 'M3 3l18 18M10.6 5.2A9.5 9.5 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 3.9M6.3 6.3A17 17 0 002 12s4 7 10 7c1.6 0 3-.4 4.3-1';

  // ---- tray ----
  const tray = h('div', { class: 'tray' });
  const paperOf = { strip: 'w-dots', other: 'kraft' }; // washi and paper each remember their own last choice
  const told = new Set(), tip = h('div', { class: 'tip', role: 'status' }); let tipTimer;
  const say = (id) => { clearTimeout(tipTimer); tip.classList.remove('show'); if (!HINTS[id] || told.has(id)) return; told.add(id); tip.textContent = tr(HINTS[id]); tip.classList.add('show'); tipTimer = setTimeout(() => tip.classList.remove('show'), 6000); };
  function setTool(id, quiet) {
    if (!quiet) say(id);
    lastTool.set(eng.ids[eng.active], id);
    if (id.startsWith('text:')) {
      textStyle = id.slice(5); eng.setTool('text'); paintTray();
      if (!quiet) ask('מה לכתוב?', { placeholder: 'מילה או משפט קצר', ok: 'להניח על העמוד' }).then((t) => { if (t) eng.placeText(t, textStyle); });
      return;
    }
    if (id === 'washi') eng.paperId = paperOf.strip; else if (['torn', 'cut', 'punch'].includes(id)) eng.paperId = paperOf.other;
    eng.setTool(id); paintTray();
  }
  function pickPhoto(camera) {
    const input = h('input', { type: 'file', accept: 'image/*', capture: camera ? 'environment' : null, style: { display: 'none' } });
    input.addEventListener('change', async () => {
      const f = input.files[0]; if (!f) return;
      try { eng.placeImage(await createImageBitmap(f, { imageOrientation: 'from-image' }), !!eng.tool.cover); } catch (err) { toast('לא הצלחתי לפתוח את התמונה הזאת'); }
    });
    document.body.append(input); input.click(); setTimeout(() => input.remove(), 60000);
  }
  // ---- trimming a picture before it is glued ----
  function cropSheet() {
    const p = eng.piece; if (!p || !p.photo) return;
    const src = p.cv, SW = src.width, SH = src.height, PAD = 12, k = Math.min((Math.min(innerWidth, 620) - 56 - PAD * 2) / SW, (innerHeight * 0.44) / SH), dpr = Math.min(2, window.devicePixelRatio || 1); // PAD: room round the picture, so the corners can be seen and caught at its very edge
    const vw = Math.round(SW * k), vh = Math.round(SH * k), MIN = Math.min(SW, SH, 44 / k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const view = h('canvas', { class: 'crop-view', width: Math.round((vw + PAD * 2) * dpr), height: Math.round((vh + PAD * 2) * dpr), style: { width: vw + PAD * 2 + 'px', height: vh + PAD * 2 + 'px' }, role: 'img', 'aria-label': 'התמונה, עם מסגרת החיתוך' }), c = view.getContext('2d');
    const whole = () => ({ x: 0, y: 0, w: SW, h: SH });
    let r = p.crop ? { x: p.crop.x, y: p.crop.y, w: p.crop.w, h: p.crop.h } : whole(), shape = (p.crop && p.crop.shape) || null, ratio = null, mode = 'free', grab = null;
    const cut = () => { const o = new Path2D(); o.addPath(punchPath(shape, 100), new DOMMatrix().translate(r.x, r.y).scale(r.w / 100, r.h / 100)); return o; };
    const draw = () => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, view.width, view.height); c.setTransform(dpr * k, 0, 0, dpr * k, PAD * dpr, PAD * dpr); c.drawImage(src, 0, 0);
      const hole = new Path2D(); hole.rect(0, 0, SW, SH); if (shape) hole.addPath(cut()); else hole.rect(r.x, r.y, r.w, r.h);
      c.fillStyle = 'rgba(20,18,16,.62)'; c.fill(hole, 'evenodd');
      c.strokeStyle = '#FFFDF9'; c.lineWidth = 1.5 / k; c.setLineDash(shape ? [6 / k, 5 / k] : []); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]);
      if (shape) c.stroke(cut());
      const L = Math.min(20 / k, r.w / 3, r.h / 3); c.lineWidth = 5 / k; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); // the corners to pull
      for (const [x, y, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) { c.moveTo(x, y + L * sy); c.lineTo(x, y); c.lineTo(x + L * sx, y); }
      c.strokeStyle = 'rgba(20,18,16,.75)'; c.lineWidth = 8 / k; c.stroke(); c.strokeStyle = '#FFFDF9'; c.lineWidth = 4.5 / k; c.stroke(); // dark under white: seen on any picture
    };
    // keep the chosen proportions: the side or corner opposite the one being pulled stays put
    const keep = (q, hx, vy) => {
      const ax = hx < 0 ? 1 : hx > 0 ? 0 : 0.5, ay = vy < 0 ? 1 : vy > 0 ? 0 : 0.5, px = q.x + ax * q.w, py = q.y + ay * q.h;
      const room = (a, at, size) => (a === 0 ? size - at : a === 1 ? at : 2 * Math.min(at, size - at));
      let w = hx && vy ? Math.max(q.w, q.h * ratio) : hx ? q.w : q.h * ratio;
      w = Math.min(w, room(ax, px, SW), room(ay, py, SH) * ratio); const hh = w / ratio;
      return { x: px - ax * w, y: py - ay * hh, w, h: hh };
    };
    const at = (e) => { const b = view.getBoundingClientRect(), z = b.width / (vw + PAD * 2); return { x: (e.clientX - b.left - PAD * z) / (k * z), y: (e.clientY - b.top - PAD * z) / (k * z) }; };
    view.addEventListener('pointerdown', (e) => {
      e.preventDefault(); view.setPointerCapture(e.pointerId);
      const q = at(e), m = 26 / k, inX = q.x > r.x - m && q.x < r.x + r.w + m, inY = q.y > r.y - m && q.y < r.y + r.h + m;
      const dl = Math.abs(q.x - r.x), dr = Math.abs(q.x - r.x - r.w), dt = Math.abs(q.y - r.y), db = Math.abs(q.y - r.y - r.h);
      const hx = inY && Math.min(dl, dr) < m ? (dl < dr ? -1 : 1) : 0, vy = inX && Math.min(dt, db) < m ? (dt < db ? -1 : 1) : 0;
      if (hx || vy) grab = { hx, vy, q, r: { ...r } };
      else if (q.x > r.x && q.x < r.x + r.w && q.y > r.y && q.y < r.y + r.h) grab = { move: true, q, r: { ...r } };
    });
    view.addEventListener('pointermove', (e) => {
      if (!grab) return; e.preventDefault();
      const q = at(e), dx = q.x - grab.q.x, dy = q.y - grab.q.y, o = grab.r;
      if (grab.move) r = { ...o, x: clamp(o.x + dx, 0, SW - o.w), y: clamp(o.y + dy, 0, SH - o.h) };
      else {
        let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
        if (grab.hx < 0) x0 = clamp(x0 + dx, 0, x1 - MIN); if (grab.hx > 0) x1 = clamp(x1 + dx, x0 + MIN, SW);
        if (grab.vy < 0) y0 = clamp(y0 + dy, 0, y1 - MIN); if (grab.vy > 0) y1 = clamp(y1 + dy, y0 + MIN, SH);
        r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; if (ratio) r = keep(r, grab.hx, grab.vy);
      }
      draw();
    });
    const drop = () => { grab = null; }; view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
    const MODES = [['free', 'חופשי', null], ['sq', 'ריבוע', 1], ['tall', 'לאורך 3:4', 3 / 4], ['wide', 'לרוחב 4:3', 4 / 3]];
    const chips = h('div', { class: 'chips' }), shapes = h('div', { class: 'picker shapes', role: 'group', 'aria-label': 'צורות חיתוך' });
    const setMode = (id) => {
      mode = id; ratio = MODES.find((m) => m[0] === id)[2];
      if (ratio) { const w = r.w / r.h > ratio ? r.h * ratio : r.w, hh = w / ratio; r = { x: r.x + (r.w - w) / 2, y: r.y + (r.h - hh) / 2, w, h: hh }; }
      paint(); draw();
    };
    const buttons = [[null, 'מלבן'], ...PUNCHES].map(([id, name]) => h('button', { type: 'button', class: 'pick light', 'data-shape': id || 'none', 'aria-label': name, title: name, onclick: () => { shape = id; if (id && mode === 'free') setMode('sq'); else { paint(); draw(); } } }, h('img', { alt: '', draggable: 'false', src: punchIcon(id || 'square') })));
    shapes.replaceChildren(...buttons);
    const paint = () => {
      chips.replaceChildren(...MODES.map(([id, name]) => h('button', { type: 'button', class: 'chip' + (mode === id ? ' on' : ''), 'aria-pressed': String(mode === id), onclick: () => setMode(id) }, name)));
      buttons.forEach((b) => b.classList.toggle('on', b.dataset.shape === (shape || 'none')));
    };
    paint(); draw();
    sheet('לחתוך את התמונה', h('div', { class: 'helpers' },
      h('p', { class: 'muted' }, 'מושכים את הפינות או את הצדדים. גרירה בתוך המסגרת מזיזה אותה.'),
      view, h('b', {}, 'צורה'), shapes, h('b', {}, 'יחס'), chips,
      h('div', { class: 'piece-row' },
        h('button', { class: 'btn', onclick: () => { r = whole(); mode = 'free'; ratio = null; shape = null; paint(); draw(); } }, 'כל התמונה'),
        h('button', { class: 'btn primary', onclick: () => { const all = !shape && r.w > SW - 1 && r.h > SH - 1; closeSheet(); eng.cropPiece(all ? null : r, shape); paintTray(); } }, 'לחתוך'))));
  }
  let custom = (await myColors())[0] || null; // the last colour from the wheel
  let stickerCat = 0, stickerId = null;
  const paperFam = { strip: 3, other: 0 }; // washi opens on the tapes, the rest on plain papers
  const HAND = 'M9 11V5.5a1.5 1.5 0 013 0V10m0-1.5a1.5 1.5 0 013 0V11m0-1a1.5 1.5 0 013 0v4.5c0 3.6-2.2 6-5.6 6-2.6 0-4-1-5.3-3.2L4.6 13.4c-.9-1.6 1.2-2.8 2.3-1.4L9 14.5V11M4 7V4h3M20 7V4h-3';
  const sample = (id) => {
    if (id === 'pick') return h('span', { class: 'tool-card pick-card' }, svg(HAND, 34));
    if (id.startsWith('text:')) return h('span', { class: 'tool-card' }, h('span', { class: 'tool-sample s-' + id.replace(':', '-') }, { hand: 'שלום', stamp: 'אבג', cut: 'היום', sticker: 'תודה', type: 'אבגד' }[id.slice(5)]));
    return h('span', { class: 'tool-card' }, pic('tool ' + id + (USES_COLOR.has(id) ? eng.color : ''), () => toolPicture(id, eng.color)));
  };
  const toolName = (id) => (id.startsWith('text:') ? TEXT_STYLES.find((s) => s.id === id.slice(5)).name : TOOLS[id].name);
  const sec = (label, ...extra) => h('div', { class: 'sec' }, h('span', {}, label), ...extra);
  // Every list stays where it was scrolled to, also when the tray is drawn again or gives way to a thing in hand.
  const scrolls = new Map(), rowKey = (el) => [el.getAttribute('aria-label'), el.classList.contains('tools') ? eng.ids[eng.active] : el.classList.contains('cats') ? '' : el.dataset.set || ''].join('|');
  const rowsOf = () => tray.querySelectorAll('.picker, .tools, .tin');
  let trayKey = null; const groupOf = new Map(); // tool -> the tab that was left open for it
  const fill = (key, ...kids) => {
    if (trayKey) scrolls.set(trayKey, tray.scrollTop);
    tray.replaceChildren(...kids.flat().filter(Boolean));
    for (const el of rowsOf()) { const k = el._key = rowKey(el), at = scrolls.get(k); if (at) el.scrollLeft = at; else { const on = el.querySelector('.on'); if (on && el.scrollWidth > el.clientWidth) { const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) el.scrollLeft += (a.left + a.right - b.left - b.right) / 2; } } }
    tray.classList.toggle('piece', key === 'piece'); if (key === 'piece') tip.classList.remove('show'); trayKey = key; tray.scrollTop = scrolls.get(key) || 0;
  };
  tray.addEventListener('scroll', (e) => { if (e.target._key) scrolls.set(e.target._key, e.target.scrollLeft); }, true);
  const NAMES = { stroke: 'קו או משיחת צבע', stamp: 'חותמת', paper: 'נייר', tape: 'וואשי', punch: 'צורה מנייר', sticker: 'מדבקה', photo: 'תמונה', word: 'מילה' };
  function paintPiece() {
    const p = eng.piece, row = (...k) => h('div', { class: 'piece-row' }, ...k);
    const range = (attrs, set) => h('input', { type: 'range', ...attrs, oninput: (e) => { set(+e.target.value); eng.render(); } });
    sliders.s = range({ min: 10, max: 300, value: Math.round(p.s * 100) }, (v) => { p.s = v / 100; }); sliders.r = range({ class: 'even', min: -180, max: 180, value: Math.round(p.r * 57.3) }, (v) => { p.r = v / 57.3; });
    const pct = h('b', { class: 'pct' }, Math.round(p.a * 100) + '%');
    const act = (d, name, fn, cls = '') => h('button', { class: 'act ' + cls, onclick: fn }, svg(d, 20), h('span', {}, name));
    const order = (up) => () => { const o = eng.reorder(up); toast(!o ? (up ? 'זה כבר מעל הכול' : 'זה כבר מתחת לכול') : o.kind === 'base' ? (up ? 'עלה שלב אחד' : 'ירד שלב אחד') : tr(up ? 'עכשיו מעל: {n}' : 'עכשיו מתחת: {n}', { n: tr(NAMES[o.kind]) })); };
    const top = () => { let n = 0; while (n < 400 && eng.reorder(true)) n++; toast(n ? 'עכשיו מעל הכול' : 'זה כבר מעל הכול'); };
    fill('piece', h('div', { class: 'tray-head' }, h('b', {}, p.fresh ? 'להניח במקום' : NAMES[p.kind]), h('span', {}, p.fresh ? 'גוררים על העמוד כדי להזיז, ואז מדביקים' : 'גוררים כדי להזיז. העיגול הוורוד מגדיל ומסובב')),
      h('div', { class: 'acts' },
        p.fresh ? null : act('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 'למחוק', () => { eng.removePiece(); toast('נמחק. אפשר לבטל'); }, 'del'),
        act('M5 4h14M12 20V8M7 13l5-5 5 5', 'מעל הכול', top, 'top'),
        act('M12 19V6M7 11l5-5 5 5', 'שלב למעלה', order(true), 'up'),
        act('M12 5v13M7 13l5 5 5-5', 'שלב למטה', order(false), 'down'),
        act('M8 8h12v12H8zM16 8V4H4v12h4', 'לשכפל', () => eng.twinPiece()),
        p.photo ? act('M6 2v16h16M2 6h16v16', p.crop ? 'לחתוך אחרת' : 'לחתוך את התמונה', cropSheet, 'crop') : null,
        p.kind === 'word' ? act('M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3', 'לשנות את המילה', async () => { const t = await ask('מה לכתוב?', { value: p.word, ok: 'לשמור' }); if (t && eng.piece === p) eng.rewrite(t); }) : null),
      row(h('label', { class: 'slider' }, 'גודל', sliders.s), h('label', { class: 'slider' }, 'סיבוב', sliders.r)),
      row(h('label', { class: 'slider' }, 'אטימות', range({ class: 'even', min: 5, max: 100, step: 5, value: Math.round(p.a * 100), 'aria-label': 'אטימות באחוזים' }, (v) => { p.a = v / 100; pct.textContent = v + '%'; })), pct),
      h('div', { class: 'piece-row piece-end' }, h('button', { class: 'btn', onclick: () => eng.cancelPiece() }, 'ביטול'), h('button', { class: 'btn primary', onclick: () => eng.glue() }, p.fresh ? 'להדביק' : 'סיום')));
  }
  function paintTray() {
    if (eng.piece) { paintPiece(); return; }
    sliders.s = null;
    const L = kindOf(), cur = toolOf(eng.active), t = eng.tool, rows = [], shown = eng.vis[eng.active];
    rows.push(h('div', { class: 'tray-head' }, h('b', {}, L.name), h('span', {}, shown ? L.sub : 'השכבה מוסתרת כרגע'),
      h('button', { class: 'eye', 'aria-pressed': String(!shown), onclick: () => { eng.toggleVis(eng.active); makeRoom(); paintLayers(); paintTray(); } }, svg(shown ? EYE : EYE_OFF, 18), shown ? 'להסתיר' : 'להציג')));
    rows.push(h('div', { class: 'tools', role: 'toolbar', 'aria-label': 'כלים' }, ...L.tools.map((id) => h('button', { class: 'tool' + (id === cur ? ' on' : ''), 'aria-pressed': String(id === cur), onclick: () => setTool(id) }, sample(id), h('span', { class: 'tool-name' }, toolName(id))))));
    if (HINTS[eng.toolId]) rows.push(h('span', { class: 'hint' }, HINTS[eng.toolId]));
    // What goes with the tool, in groups. On a phone the tray keeps one height, so the page does too, and groups that do not fit together are small tabs.
    const groups = [], grp = (name, ...els) => groups.push([name, els]);
    // pickers
    if (eng.kinds[eng.active] === 1 && t.kind === 'brush') {
      grp('שבלונה', sec('דרך שבלונה'), h('div', { class: 'picker', 'aria-label': 'שבלונות' },
        h('button', { class: 'pick text' + (!eng.stencil ? ' on' : ''), onclick: () => { eng.setStencil(null); paintTray(); } }, 'בלי שבלונה'),
        ...STENCILS.map((s) => h('button', { class: 'pick' + (eng.stencil && eng.stencil.id === s.id ? ' on' : ''), 'aria-label': tr('שבלונת {n}', { n: tr(s.name) }), title: s.name, onclick: () => { eng.setStencil(s.id); paintTray(); } }, pic('stencil ' + s.id, () => stencilThumb(s.id))))));
    }
    if (t.kind === 'stamp') {
      const turn = (el) => { el.style.transform = `rotate(${eng.stampAngle}rad)`; return el; };
      const picks = h('div', { class: 'picker', 'aria-label': 'חותמות' }, ...STAMPS.map((s) => h('button', { class: 'pick light' + (eng.stampId === s.id ? ' on' : ''), 'aria-label': tr('חותמת {n}', { n: tr(s.name) }), title: s.name, onclick: () => { eng.stampId = s.id; paintTray(); } }, turn(pic('stamp ' + s.id, () => stampThumb(s))))));
      grp('חותמת', sec('איזו חותמת'), picks, sec('סיבוב'), h('label', { class: 'slider' }, svg('M20 12a8 8 0 11-3-6.2M20 4v4h-4', 18), h('input', { type: 'range', class: 'even', min: -180, max: 180, step: 5, value: Math.round(eng.stampAngle * 57.2958), 'aria-label': 'סיבוב החותמת', oninput: (e) => { eng.stampAngle = e.target.value / 57.2958; picks.querySelectorAll('canvas, img').forEach(turn); } }),
        h('button', { class: 'mini-btn', onclick: () => { eng.stampAngle = 0; paintTray(); } }, 'ישר')));
    }
    if (t.kind === 'punch') grp('צורה', sec('איזו צורה'), h('div', { class: 'picker', 'aria-label': 'צורות' }, ...PUNCHES.map(([id, name]) => h('button', { class: 'pick light' + (eng.punchShape === id ? ' on' : ''), 'aria-label': name, title: name, onclick: () => { eng.punchShape = id; paintTray(); } }, pic('punch ' + id, () => punchIcon(id))))));
    if (['lasso', 'punch', 'strip'].includes(t.kind)) {
      const slot = t.kind === 'strip' ? 'strip' : 'other', fam = PAPER_FAMILIES[paperFam[slot]], all = getPapers();
      grp(t.kind === 'strip' ? 'טייפ' : 'נייר', sec(t.kind === 'strip' ? 'איזה טייפ או נייר' : 'מאיזה נייר'),
        h('div', { class: 'picker cats', role: 'tablist', 'aria-label': 'סוגי נייר' }, ...PAPER_FAMILIES.map(([name], i) => h('button', { class: 'pick text' + (i === paperFam[slot] ? ' on' : ''), role: 'tab', 'aria-selected': String(i === paperFam[slot]), onclick: () => { paperFam[slot] = i; paintTray(); } }, name))),
        h('div', { class: 'picker', 'aria-label': 'ניירות', 'data-set': slot + paperFam[slot] }, ...fam[1].map((id) => all.find((p) => p.id === id)).filter(Boolean).map((p) => h('button', { class: 'pick paper' + (eng.paperId === p.id ? ' on' : ''), 'aria-label': p.name, title: p.name, onclick: () => { eng.paperId = paperOf[slot] = p.id; paintTray(); } }, pic('paper ' + p.id, () => p.url || (p.url = p.tile.toDataURL()))))));
    }
    if (t.kind === 'sticker') {
      grp('מדבקה', sec('איזו מדבקה'), h('div', { class: 'picker cats', role: 'tablist', 'aria-label': 'סוגי מדבקות' }, ...STICKERS.map((cat, i) => h('button', { class: 'pick text' + (i === stickerCat ? ' on' : ''), role: 'tab', 'aria-selected': String(i === stickerCat), onclick: () => { stickerCat = i; paintTray(); } }, cat.name))),
        h('div', { class: 'picker', 'aria-label': 'מדבקות', 'data-set': stickerCat }, ...STICKERS[stickerCat].items.map(([id, name, , w]) => h('button', { class: 'pick sticker' + (w ? ' wide' : '') + (stickerId === id ? ' on' : ''), 'aria-label': tr('מדבקה: {n}', { n: tr(name) }), title: name, onclick: () => { stickerId = id; eng.sticker = () => stickerCanvas(id, bare); eng.placeSticker(stickerCanvas(id, bare)); } }, pic('sticker ' + id + bare + getLang(), () => stickerUrl(id, bare))))));
      grp('שוליים', h('div', { class: 'chips edge', role: 'group', 'aria-label': 'שוליים של המדבקה' }, ...[[false, 'עם שוליים לבנים'], [true, 'בלי שוליים']].map(([v, name]) => h('button', { class: 'chip small' + (bare === v ? ' on' : ''), 'aria-pressed': String(bare === v), onclick: () => { bare = v; store.setMeta('stickeredge', v ? 'bare' : 'edge'); if (stickerId) eng.sticker = () => stickerCanvas(stickerId, bare); paintTray(); } }, name))));
    }
    if (t.kind === 'photo') rows.push(h('div', { class: 'piece-row start' }, h('button', { class: 'btn primary', onclick: () => pickPhoto(false) }, 'מהגלריה או מקובץ'), h('button', { class: 'btn', onclick: () => pickPhoto(true) }, 'לצלם עכשיו')));
    if (t.kind === 'text') rows.push(h('div', { class: 'piece-row' }, h('button', { class: 'btn primary', onclick: () => setTool(cur) }, 'לכתוב מילה')));
    // size, then colour
    const look = [];
    if (t.size) {
      const size = h('label', { class: 'slider' }, h('i', { class: 'sz small' }), h('input', { type: 'range', min: 0, max: 100, value: Math.round(eng.size01() * 100), 'aria-label': 'גודל הכלי', oninput: (e) => eng.setSize01(e.target.value / 100) }), h('i', { class: 'sz big' }));
      look.push(sec('גודל'), t.kind !== 'brush' ? size : h('div', { class: 'piece-row' }, size,
        h('button', { class: 'mini-btn rule' + (eng.ruler ? ' on' : ''), 'aria-pressed': String(eng.ruler), title: 'קו ישר עם סרגל', onclick: () => { eng.ruler = !eng.ruler; paintTray(); if (eng.ruler) toast(eng.dotted && eng.snap ? 'גוררים מנקודה לנקודה, והקו יוצא ישר ונצמד לנקודות' : 'גוררים מנקודה לנקודה, והקו יוצא ישר'); } }, svg(RULER, 17), 'סרגל')));
    }
    const usesColor = (t.kind === 'brush' && !t.fixed) || t.kind === 'stamp' || t.kind === 'text';
    if (usesColor) {
      const cols = [...PALETTES[palette].colors, INK, '#FFFDF9'], pick = (c) => { eng.color = c; paintTray(); };
      look.push(sec('צבע'), h('div', { class: 'tin-row' },
        h('div', { class: 'tin' }, ...cols.map((c) => h('button', { class: 'pan' + (eng.color === c ? ' on' : ''), 'aria-label': tr('צבע {c}', { c }), 'aria-pressed': String(eng.color === c), style: { backgroundImage: `url(${panPicture(c)})` }, onclick: () => pick(c) })),
          h('button', { class: 'pan mix' + (custom && eng.color === custom ? ' on' : ''), 'aria-label': 'גלגל הצבעים', title: 'גלגל הצבעים', onclick: () => wheelSheet(eng.color, (c) => { custom = c; pick(c); }) }, h('i', { class: 'mix-wheel' }), h('span', {}, 'גלגל הצבעים'), custom ? h('i', { class: 'mix-now', style: { background: custom } }) : null)),
        h('button', { class: 'palette-btn', onclick: () => { palette = (palette + 1) % PALETTES.length; store.setMeta('palette', palette); eng.color = PALETTES[palette].colors[0]; paintTray(); toast(tr('פלטת {n}', { n: tr(PALETTES[palette].name) })); } }, svg('M7 7h11l-3-3M17 17H6l3 3', 16), 'פלטה אחרת')));
    }
    if (look.length) grp(t.size && usesColor ? 'גודל וצבע' : t.size ? 'גודל' : 'צבע', ...look);
    if (groups.length) {
      const at = Math.max(0, groups.findIndex(([name]) => name === groupOf.get(eng.toolId)));
      if (groups.length > 1) rows[0].querySelector('span').after(h('div', { class: 'tray-tabs', role: 'tablist' }, ...groups.map(([name], i) => h('button', { class: i === at ? 'on' : '', role: 'tab', 'aria-selected': String(i === at), onclick: () => { groupOf.set(eng.toolId, name); paintTray(); } }, name))));
      groups.forEach(([, els], i) => rows.push(h('div', { class: 'grp' + (i === at ? ' on' : '') }, ...els)));
    }
    if (eng.active + 1 < eng.ids.length) rows.push(h('button', { class: 'next-layer', onclick: () => goLayer(eng.active + 1) }, tr('הלאה, לשכבת {n}', { n: tr(KINDS[eng.kinds[eng.active + 1]].name) }), svg('M15 5l-7 7 7 7', 16)));
    fill(eng.ids[eng.active] + eng.toolId, rows);
  }

  // ---- helpers sheet ----
  function helpers() {
    const toggle = (label, sub, get, set) => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(get()), onclick: () => { set(!get()); b.setAttribute('aria-checked', String(get())); } }, h('span', {}, h('b', {}, label), h('small', {}, sub)), h('span', { class: 'switch' })); return b; };
    sheet('עוזרים', h('div', { class: 'helpers' },
      toggle('מסגרת מסקינג טייפ', 'הצבע לא נכנס לשוליים. מסירים ונשארת מסגרת נקייה', () => eng.tape, (v) => eng.setTape(v)),
      toggle('סימטריה', 'כל קו מצטייר גם בצד השני של העמוד', () => eng.sym, (v) => { eng.sym = v; }),
      toggle('קו חלק', 'היד רועדת? הקו מתיישר תוך כדי ציור', () => eng.smooth, (v) => { eng.smooth = v; }),
      toggle('סרגל', 'כל קו יוצא ישר, מהנקודה שבה נוגעים עד הנקודה שבה מרימים', () => eng.ruler, (v) => { eng.ruler = v; paintTray(); }),
      eng.dotted ? toggle('הסרגל נצמד לנקודות', 'קצות הקו נתפסים בנקודות של הדף, כדי לצייר טבלאות ומסגרות מדויקות', () => eng.snap, (v) => { eng.snap = v; store.setMeta('rulersnap', v ? 'on' : 'off'); }) : null,
      h('button', { class: 'btn', onclick: layersSheet }, 'סדר השכבות'),
      h('button', { class: 'btn', onclick: () => { closeSheet(); eng.clearLayer(); toast('השכבה נוקתה. אפשר לבטל'); } }, tr('לנקות את שכבת {n}', { n: tr(kindOf().name) })),
      h('button', { class: 'btn', onclick: async () => { closeSheet(); const blob = await new Promise((r) => eng.flat(1).toBlob(r, 'image/png')); try { await saveImage(blob, 'smudge-page.png'); } catch (err) { toast('לא הצלחתי לשמור את התמונה'); } } }, 'לשמור את העמוד כתמונה'),
      h('button', { class: 'btn danger', onclick: () => { closeSheet(); removePage(); } }, cover ? 'לנקות את הכריכה' : 'למחוק את העמוד')));
  }

  // ---- layout ----
  function fit() {
    const r = stage.getBoundingClientRect(), k = Math.min((r.width - 28) / W, (r.height - 74) / H); // room for the tabs above the page
    if (k <= 0) return;
    wrap.style.width = Math.floor(W * k) + 'px'; wrap.style.height = Math.floor(H * k) + 'px'; sizePlanner(ghost, Math.floor(W * k));
    makeRoom();
  }
  const ro = new ResizeObserver(fit);
  // ---- a workshop followed on this page: one step at a time, with the right layer and tool made ready ----
  const lesson = page.lesson && !page.lesson.done ? workshop(page.lesson.id) : null, strip = h('div', { class: 'lesson', hidden: !lesson });
  function readyStep() {
    const s = lesson.steps[page.lesson.step].set || {}, i = eng.kinds.indexOf(s.kind);
    if (eng.piece) eng.glue();
    if (i >= 0) eng.setLayer(i);
    if (s.tool) setTool(s.tool, true);
    if ('stencil' in s) eng.setStencil(s.stencil);
    if (s.color) eng.color = s.color;
    if (s.stamp) eng.stampId = s.stamp;
    if (s.paper) eng.paperId = paperOf[s.tool === 'washi' ? 'strip' : 'other'] = s.paper;
    if ('ruler' in s) eng.ruler = s.ruler;
    if ('tape' in s) eng.setTape(s.tape);
    paintLayers(); paintTray();
  }
  function paintLesson() {
    if (!lesson || page.lesson.done) { strip.hidden = true; return; }
    const n = page.lesson.step, st = lesson.steps[n], last = n === lesson.steps.length - 1;
    const move = (d) => { page.lesson.step = n + d; store.putPage(page); readyStep(); paintLesson(); };
    const close = (msg) => { page.lesson.done = true; store.putPage(page); strip.hidden = true; toast(msg); };
    const big = () => sheet(st.title, h('div', { class: 'helpers' },
      st.video ? h('video', { class: 'ws-pic tall', src: st.video.src, poster: st.video.poster || null, controls: true, muted: true, loop: true, autoplay: true, playsinline: true }) : h('img', { class: 'ws-pic', src: stepPicture(lesson, n, getLang()), alt: '' }),
      h('p', {}, st.text)));
    strip.replaceChildren(
      h('button', { class: 'lesson-pic', 'aria-label': 'להגדיל את התמונה של הצעד', onclick: big }, h('img', { src: stepPicture(lesson, n, getLang()), alt: '', draggable: 'false' }), st.video ? svg('M8 5l11 7-11 7z', 18) : null),
      h('div', { class: 'lesson-text' }, h('small', {}, tr('סדנה · צעד {a} מתוך {n}', { a: n + 1, n: lesson.steps.length })), h('b', {}, st.title), h('p', {}, st.text)),
      h('div', { class: 'lesson-nav' },
        h('button', { class: 'btn primary lesson-next', onclick: () => (last ? close('כל הכבוד! העמוד נשאר ביומן שלך.') : move(1)) }, last ? 'סיימתי' : 'הצעד הבא'),
        n ? h('button', { class: 'mini-btn', onclick: () => move(-1) }, 'הקודם') : h('button', { class: 'mini-btn', onclick: () => close('הסדנה נסגרה. העמוד נשאר ביומן.') }, 'לסגור את הסדנה')));
  }
  if (lesson) { readyStep(); paintLesson(); }
  root.replaceChildren(h('div', { class: 'studio' }, bar, strip, stage, tray, tip));
  ro.observe(stage); fit(); paintLayers(); paintTray(); paintBar();
  if (!lesson) guide('studio', [['.layers', 'כל לשונית היא שכבה: רקע, טקסטורה, קולאז׳, סימנים ומילים. עובדים על שכבה אחת בכל פעם.'], ['.tools', 'בוחרים כלי, ומציירים באצבע ישר על העמוד.'], ['.pick-card', 'משהו לא יצא טוב? בוחרים כאן, נוגעים בפרט בעמוד, ואז מגדילים, מזיזים, מעלים מעל אחרים או מוחקים.'], ['.tin-row', 'כאן בוחרים צבע. הכפתור שלידו מחליף פלטה.'], ['.bb-undo', 'טעות? ביטול מחזיר צעד אחד אחורה.'], ['.bar-back', 'העמוד נשמר לבד. מכאן חוזרים ליומן.']]);
  return { eng, flush: () => { clearTimeout(timer); return save(); }, destroy: async () => { ro.disconnect(); clearTimeout(timer); clearTimeout(roomTimer); await save(); } };
}

// The paints, textures and tool pictures take a moment to make. They are made ahead, one at a time, while the book lies open and nothing else happens.
let warmed = false;
export function warmUp() {
  if (warmed) return; warmed = true;
  const idle = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 4000 }) : (fn) => setTimeout(fn, 250);
  setTimeout(async () => {
    const color = PALETTES[(await store.meta('palette')) || 0].colors[0], ids = [0, 3].flatMap((k) => KINDS[k].tools).filter((id) => id !== 'pick');
    const step = () => { const id = ids.shift(); if (!id) return; if (!document.querySelector('.studio')) toolPicture(id, color); idle(step); };
    idle(step);
  }, 1200);
}
