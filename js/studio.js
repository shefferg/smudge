// The creation page: the layers are tabs on top of the page, and a tray holds the
// tools that belong to the layer in hand.
import { saveImage } from './native.js';
import { h, svg, sheet, closeSheet, ask, toast, confirmSheet } from './ui.js';
import { store } from './store.js';
import { Engine, TOOLS } from './engine.js';
import { toolPicture, panPicture } from './toolart.js';
import { PALETTES, INK, STENCILS, stencilThumb, STAMPS, stampThumb, getPapers, PAPER_FAMILIES, PUNCHES, punchPath, TEXT_STYLES, W, H, mk } from './assets.js';
import { renderPlanner, plannerTitle, avoidGlued, sizePlanner } from './planner.js';
import { STICKERS, stickerCanvas, stickerUrl } from './stickers.js';

// The kinds of layer. A page starts with one of each, in this order from the bottom up.
export const KINDS = [
  { name: 'רקע', sub: 'מורחים צבע על העמוד', tools: ['roller', 'flat', 'water', 'sponge', 'splatter', 'gesso', 'bgphoto', 'wipe'] },
  { name: 'טקסטורה', sub: 'שבלונות וחותמות מעל מה שמתחת', tools: ['sponge', 'roller', 'stamp', 'wipe'] },
  { name: 'קולאז׳', sub: 'מדבקות, נייר, וואשי ותמונות', tools: ['sticker', 'torn', 'cut', 'punch', 'washi', 'photo', 'wipe'] },
  { name: 'סימנים', sub: 'קווים ופרטים בעט', tools: ['liner', 'bold', 'marker', 'brushpen', 'pencil', 'pastel', 'wipe'] },
  { name: 'מילים', sub: 'מילה או משפט, בכתב שבוחרים', tools: ['text:hand', 'text:stamp', 'text:cut', 'text:sticker', 'text:type', 'wipe'] },
];
const HINTS = {
  sticker: 'בוחרים מדבקה, והיא מחכה על העמוד. מזיזים, מגדילים ומדביקים',
  torn: 'מציירים צורה באצבע, והנייר נקרע לפיה', cut: 'מציירים צורה באצבע, והמספריים גוזרים אותה', punch: 'נגיעה מניחה צורה מנוקבת מהנייר. מזיזים ומדביקים',
  washi: 'גוררים מקצה לקצה כדי להדביק פס', stamp: 'נגיעה מטביעה. כל הטבעה יוצאת קצת אחרת', photo: 'תמונה או ציור משלך, כמו הדפס שמדביקים', bgphoto: 'תמונה שממלאת את העמוד. אפשר להזיז, להגדיל ולסובב לפני שמדביקים',
};
const MAX_LAYERS = 8;

export async function openStudio(root, page, { onExit }) {
  let palette = (await store.meta('palette')) || 0;
  const planner = page.kind !== 'art', cover = page.id === 'cover';
  const canvas = h('canvas', { class: 'page-canvas', 'aria-label': 'העמוד' });
  const top = planner ? h('canvas', { class: 'page-canvas over', 'aria-label': 'העמוד' }) : null;
  const ghost = h('div', { class: 'ghost shown' });
  const layerRow = h('div', { class: 'layers', role: 'tablist', 'aria-label': 'שכבות' });
  const wrap = h('div', { class: 'page-wrap book-page' + (cover ? ' cover-page' : '') }, layerRow, canvas, planner ? ghost : null, top);
  const stage = h('div', { class: 'stage' }, wrap);
  const eng = new Engine(canvas, { paper: page.paper || 'plain', top, layers: page.stack && page.stack.layers, split: page.stack ? page.stack.split : 2 });
  await eng.load((id) => store.blob(`${page.id}:${id}`));
  if (planner) await renderPlanner(ghost, page, { readonly: true });

  const kindOf = () => KINDS[eng.kinds[eng.active]];
  const lastTool = new Map(); // layer id -> the tool last used on it
  const toolOf = (i) => lastTool.get(eng.ids[i]) || KINDS[eng.kinds[i]].tools[0];
  let textStyle = 'hand';
  eng.setLayer(Math.max(0, eng.kinds.indexOf(planner ? 3 : 0))); eng.setTool(toolOf(eng.active));
  eng.color = PALETTES[palette].colors[0];

  // ---- saving ----
  let timer, saving = Promise.resolve(), gone = false, stale = false; // stale: the order of the layers changed, so the page's picture has to be made again // once the page is deleted nothing may save it again
  const save = () => (saving = saving.then(async () => {
    if (gone) return;
    const n = await eng.save((id, blob) => store.putBlob(`${page.id}:${id}`, blob));
    if (n || stale) { stale = false; page.thumb = cover ? eng.artOnly(0.5).toDataURL('image/png') : eng.flat(0.5).toDataURL('image/jpeg', 0.85); page.thumbSig = JSON.stringify(eng.ids); page.touched = Date.now(); page.hasArt = true; await store.putPage(page); }
  }));
  // The journal's writing moves out of the way of whatever is glued on the page.
  let roomTimer;
  const makeRoom = () => { if (planner) avoidGlued(ghost, wrap, eng.gluedMask()); };
  eng.onchange = () => { clearTimeout(timer); timer = setTimeout(save, 700); paintBar(); clearTimeout(roomTimer); roomTimer = setTimeout(makeRoom, 120); };
  eng.onpiece = () => paintTray();
  if (page.stack && page.thumb && page.thumbSig !== JSON.stringify(eng.ids)) { stale = true; timer = setTimeout(save, 300); } // its picture shows an older order of the layers
  const saveStack = () => { if (gone) return null; page.stack = { layers: eng.stackDefs, split: eng.split }; stale = true; makeRoom(); clearTimeout(timer); timer = setTimeout(save, 400); return store.putPage(page); };

  // ---- top bar ----
  const undoBtn = h('button', { class: 'bar-btn', onclick: () => eng.undo() }, svg('M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', 20), 'ביטול');
  const redoBtn = h('button', { class: 'bar-btn', onclick: () => eng.redo() }, svg('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', 20), 'שחזור');
  const paintBar = () => { undoBtn.disabled = !eng.undoStack.length; redoBtn.disabled = !eng.redoStack.length; };
  const exit = async () => { clearTimeout(timer); if (eng.piece) eng.glue(); await save(); onExit(); };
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
            if (!(await confirmSheet(`למחוק את שכבת ${k.name}?`, 'כל מה שיש בשכבה הזאת יימחק. אי אפשר לשחזר.', 'למחוק'))) { layersSheet(); return; }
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
        h('p', { class: 'muted' }, full ? `אפשר עד ${MAX_LAYERS} שכבות בעמוד.` : 'למשל טקסטורה נוספת, כדי לצבוע או לשים שבלונה מעל מילה שכבר כתובה.'),
        h('div', { class: 'chips' }, ...KINDS.map((k, kind) => h('button', { class: 'chip', disabled: full, onclick: () => { if (eng.piece) eng.glue(); const i = eng.addLayer(kind); eng.setLayer(i); eng.setTool(toolOf(i)); saveStack(); paintLayers(); paintTray(); closeSheet(); toast(`שכבת ${k.name} חדשה, מעל הכול`); } }, '+ ', k.name))));
    }
    paint(); sheet('סדר השכבות', list);
  }
  const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', EYE_OFF = 'M3 3l18 18M10.6 5.2A9.5 9.5 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 3.9M6.3 6.3A17 17 0 002 12s4 7 10 7c1.6 0 3-.4 4.3-1';

  // ---- tray ----
  const tray = h('div', { class: 'tray' });
  function setTool(id, quiet) {
    lastTool.set(eng.ids[eng.active], id);
    if (id.startsWith('text:')) {
      textStyle = id.slice(5); eng.setTool('text'); paintTray();
      if (!quiet) ask('מה לכתוב?', { placeholder: 'מילה או משפט קצר', ok: 'להניח על העמוד' }).then((t) => { if (t) eng.placeText(t, textStyle); });
      return;
    }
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
  let custom = null; // a colour mixed by hand
  let stickerCat = 0, stickerId = null;
  const paperFam = { strip: 3, other: 0 }; // washi opens on the tapes, the rest on plain papers
  const punchIcon = (shape) => { const cv = mk(64, 64), c = cv.getContext('2d'); c.fillStyle = '#C9A77A'; c.fill(punchPath(shape, 48, 8), 'evenodd'); return cv; };
  const sample = (id) => {
    if (id.startsWith('text:')) return h('span', { class: 'tool-card' }, h('span', { class: 'tool-sample s-' + id.replace(':', '-') }, { hand: 'שלום', stamp: 'אבג', cut: 'היום', sticker: 'תודה', type: 'אבגד' }[id.slice(5)]));
    return h('span', { class: 'tool-card' }, h('img', { alt: '', draggable: 'false', src: toolPicture(id, eng.color) }));
  };
  const toolName = (id) => (id.startsWith('text:') ? TEXT_STYLES.find((s) => s.id === id.slice(5)).name : TOOLS[id].name);
  const sec = (label, ...extra) => h('div', { class: 'sec' }, h('span', {}, label), ...extra);
  function paintTray() {
    if (eng.piece) {
      const p = eng.piece;
      tray.replaceChildren(h('div', { class: 'tray-head' }, h('b', {}, 'להניח במקום'), h('span', {}, 'גוררים על העמוד כדי להזיז, ואז מדביקים')),
        h('div', { class: 'piece-row' },
          h('label', { class: 'slider' }, 'גודל', h('input', { type: 'range', min: 20, max: 300, value: Math.round(p.s * 100), oninput: (e) => { p.s = e.target.value / 100; eng.render(); } })),
          h('label', { class: 'slider' }, 'סיבוב', h('input', { type: 'range', class: 'even', min: -180, max: 180, value: Math.round(p.r * 57.3), oninput: (e) => { p.r = e.target.value / 57.3; eng.render(); } }))),
        // a picture from the gallery or the camera can be laid down partly see-through
        p.photo ? (() => { const pct = h('b', { class: 'pct' }, Math.round(p.a * 100) + '%'); return h('div', { class: 'piece-row' }, h('label', { class: 'slider' }, 'אטימות', h('input', { type: 'range', class: 'even', min: 5, max: 100, step: 5, value: Math.round(p.a * 100), 'aria-label': 'אטימות התמונה באחוזים', oninput: (e) => { p.a = e.target.value / 100; pct.textContent = e.target.value + '%'; eng.render(); } }), pct)); })() : null,
        h('div', { class: 'piece-row' }, h('button', { class: 'btn', onclick: () => eng.cancelPiece() }, 'ביטול'), h('button', { class: 'btn primary', onclick: () => eng.glue() }, 'להדביק')));
      return;
    }
    const L = kindOf(), cur = toolOf(eng.active), t = eng.tool, rows = [], shown = eng.vis[eng.active];
    rows.push(h('div', { class: 'tray-head' }, h('b', {}, L.name), h('span', {}, shown ? L.sub : 'השכבה מוסתרת כרגע'),
      h('button', { class: 'eye', 'aria-pressed': String(!shown), onclick: () => { eng.toggleVis(eng.active); makeRoom(); paintLayers(); paintTray(); } }, svg(shown ? EYE : EYE_OFF, 18), shown ? 'להסתיר' : 'להציג')));
    rows.push(h('div', { class: 'tools', role: 'toolbar', 'aria-label': 'כלים' }, ...L.tools.map((id) => h('button', { class: 'tool' + (id === cur ? ' on' : ''), 'aria-pressed': String(id === cur), onclick: () => setTool(id) }, sample(id), h('span', { class: 'tool-name' }, toolName(id))))));
    if (HINTS[eng.toolId]) rows.push(h('span', { class: 'hint' }, HINTS[eng.toolId]));
    // pickers
    if (eng.kinds[eng.active] === 1 && t.kind === 'brush') {
      rows.push(sec('דרך שבלונה'), h('div', { class: 'picker', 'aria-label': 'שבלונות' },
        h('button', { class: 'pick text' + (!eng.stencil ? ' on' : ''), onclick: () => { eng.setStencil(null); paintTray(); } }, 'בלי שבלונה'),
        ...STENCILS.map((s) => h('button', { class: 'pick' + (eng.stencil && eng.stencil.id === s.id ? ' on' : ''), 'aria-label': 'שבלונת ' + s.name, title: s.name, onclick: () => { eng.setStencil(s.id); paintTray(); } }, stencilThumb(s.id)))));
    }
    if (t.kind === 'stamp') {
      const turn = (el) => { el.style.transform = `rotate(${eng.stampAngle}rad)`; return el; };
      const picks = h('div', { class: 'picker', 'aria-label': 'חותמות' }, ...STAMPS.map((s) => h('button', { class: 'pick light' + (eng.stampId === s.id ? ' on' : ''), 'aria-label': 'חותמת ' + s.name, title: s.name, onclick: () => { eng.stampId = s.id; paintTray(); } }, turn(stampThumb(s)))));
      rows.push(sec('איזו חותמת'), picks, sec('סיבוב'), h('label', { class: 'slider' }, svg('M20 12a8 8 0 11-3-6.2M20 4v4h-4', 18), h('input', { type: 'range', class: 'even', min: -180, max: 180, step: 5, value: Math.round(eng.stampAngle * 57.2958), 'aria-label': 'סיבוב החותמת', oninput: (e) => { eng.stampAngle = e.target.value / 57.2958; picks.querySelectorAll('canvas, img').forEach(turn); } }),
        h('button', { class: 'mini-btn', onclick: () => { eng.stampAngle = 0; paintTray(); } }, 'ישר')));
    }
    if (t.kind === 'punch') rows.push(sec('איזו צורה'), h('div', { class: 'picker', 'aria-label': 'צורות' }, ...PUNCHES.map(([id, name]) => h('button', { class: 'pick light' + (eng.punchShape === id ? ' on' : ''), 'aria-label': name, title: name, onclick: () => { eng.punchShape = id; paintTray(); } }, punchIcon(id)))));
    if (['lasso', 'punch', 'strip'].includes(t.kind)) {
      const slot = t.kind === 'strip' ? 'strip' : 'other', fam = PAPER_FAMILIES[paperFam[slot]], all = getPapers();
      rows.push(sec(t.kind === 'strip' ? 'איזה טייפ או נייר' : 'מאיזה נייר'),
        h('div', { class: 'picker cats', role: 'tablist', 'aria-label': 'סוגי נייר' }, ...PAPER_FAMILIES.map(([name], i) => h('button', { class: 'pick text' + (i === paperFam[slot] ? ' on' : ''), role: 'tab', 'aria-selected': String(i === paperFam[slot]), onclick: () => { paperFam[slot] = i; paintTray(); } }, name))),
        h('div', { class: 'picker', 'aria-label': 'ניירות' }, ...fam[1].map((id) => all.find((p) => p.id === id)).filter(Boolean).map((p) => h('button', { class: 'pick paper' + (eng.paperId === p.id ? ' on' : ''), 'aria-label': p.name, title: p.name, style: { backgroundImage: `url(${p.url || (p.url = p.tile.toDataURL())})` }, onclick: () => { eng.paperId = p.id; paintTray(); } }))));
    }
    if (t.kind === 'sticker') {
      rows.push(sec('איזו מדבקה'), h('div', { class: 'picker cats', role: 'tablist', 'aria-label': 'סוגי מדבקות' }, ...STICKERS.map((cat, i) => h('button', { class: 'pick text' + (i === stickerCat ? ' on' : ''), role: 'tab', 'aria-selected': String(i === stickerCat), onclick: () => { stickerCat = i; paintTray(); } }, cat.name))),
        h('div', { class: 'picker', 'aria-label': 'מדבקות' }, ...STICKERS[stickerCat].items.map(([id, name, , w]) => h('button', { class: 'pick sticker' + (w ? ' wide' : '') + (stickerId === id ? ' on' : ''), 'aria-label': 'מדבקה: ' + name, title: name, onclick: () => { stickerId = id; eng.sticker = () => stickerCanvas(id); eng.placeSticker(stickerCanvas(id)); } }, h('img', { alt: '', draggable: 'false', loading: 'lazy', src: stickerUrl(id) })))));
    }
    if (t.kind === 'photo') rows.push(h('div', { class: 'piece-row start' }, h('button', { class: 'btn primary', onclick: () => pickPhoto(false) }, 'מהגלריה או מקובץ'), h('button', { class: 'btn', onclick: () => pickPhoto(true) }, 'לצלם עכשיו')));
    if (t.kind === 'text') rows.push(h('div', { class: 'piece-row' }, h('button', { class: 'btn primary', onclick: () => setTool(cur) }, 'לכתוב מילה')));
    // size, then colour
    if (t.size) rows.push(sec('גודל'), h('label', { class: 'slider' }, h('i', { class: 'sz small' }), h('input', { type: 'range', min: 0, max: 100, value: Math.round(eng.size01() * 100), 'aria-label': 'גודל הכלי', oninput: (e) => eng.setSize01(e.target.value / 100) }), h('i', { class: 'sz big' })));
    const usesColor = (t.kind === 'brush' && !t.fixed) || t.kind === 'stamp' || t.kind === 'text';
    if (usesColor) {
      const cols = [...PALETTES[palette].colors, INK, '#FFFDF9'], pick = (c) => { eng.color = c; paintTray(); };
      rows.push(sec('צבע'), h('div', { class: 'tin-row' },
        h('div', { class: 'tin' }, ...cols.map((c) => h('button', { class: 'pan' + (eng.color === c ? ' on' : ''), 'aria-label': 'צבע ' + c, 'aria-pressed': String(eng.color === c), style: { backgroundImage: `url(${panPicture(c)})` }, onclick: () => pick(c) })),
          h('label', { class: 'pan mix' + (custom && eng.color === custom ? ' on' : ''), style: custom ? { backgroundImage: `url(${panPicture(custom)})` } : {} }, custom ? null : h('span', {}, 'צבע משלי'),
            h('input', { type: 'color', value: custom || '#35B8B0', 'aria-label': 'צבע משלי', oninput: (e) => { eng.color = e.target.value; }, onchange: (e) => { custom = e.target.value; pick(custom); } }))),
        h('button', { class: 'palette-btn', onclick: () => { palette = (palette + 1) % PALETTES.length; store.setMeta('palette', palette); eng.color = PALETTES[palette].colors[0]; paintTray(); toast('פלטת ' + PALETTES[palette].name); } }, svg('M7 7h11l-3-3M17 17H6l3 3', 16), 'פלטה אחרת')));
    }
    if (eng.active + 1 < eng.ids.length) rows.push(h('button', { class: 'next-layer', onclick: () => goLayer(eng.active + 1) }, `הלאה, לשכבת ${KINDS[eng.kinds[eng.active + 1]].name}`, svg('M15 5l-7 7 7 7', 16)));
    tray.replaceChildren(...rows);
  }

  // ---- helpers sheet ----
  function helpers() {
    const toggle = (label, sub, get, set) => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(get()), onclick: () => { set(!get()); b.setAttribute('aria-checked', String(get())); } }, h('span', {}, h('b', {}, label), h('small', {}, sub)), h('span', { class: 'switch' })); return b; };
    sheet('עוזרים', h('div', { class: 'helpers' },
      toggle('מסגרת מסקינג טייפ', 'הצבע לא נכנס לשוליים. מסירים ונשארת מסגרת נקייה', () => eng.tape, (v) => eng.setTape(v)),
      toggle('סימטריה', 'כל קו מצטייר גם בצד השני של העמוד', () => eng.sym, (v) => { eng.sym = v; }),
      toggle('קו חלק', 'היד רועדת? הקו מתיישר תוך כדי ציור', () => eng.smooth, (v) => { eng.smooth = v; }),
      h('button', { class: 'btn', onclick: layersSheet }, 'סדר השכבות'),
      h('button', { class: 'btn', onclick: () => { closeSheet(); eng.clearLayer(); toast('השכבה נוקתה. אפשר לבטל'); } }, `לנקות את שכבת ${kindOf().name}`),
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
  root.replaceChildren(h('div', { class: 'studio' }, bar, stage, tray));
  ro.observe(stage); fit(); paintLayers(); paintTray(); paintBar();
  return { eng, flush: () => { clearTimeout(timer); return save(); }, destroy: async () => { ro.disconnect(); clearTimeout(timer); clearTimeout(roomTimer); await save(); } };
}
