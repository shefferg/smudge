// The creation page: layer chips on top, the page in the middle, a small tray of
// tools for the current layer at the bottom.
import { h, svg, sheet, closeSheet, ask, toast, confirmSheet } from './ui.js';
import { store } from './store.js';
import { Engine, TOOLS } from './engine.js';
import { toolPicture, panPicture } from './toolart.js';
import { PALETTES, INK, STENCILS, stencilThumb, STAMPS, stampThumb, getPapers, TEXT_STYLES, W, H } from './assets.js';
import { renderPlanner, plannerTitle } from './planner.js';

const LAYERS = [
  { name: 'רקע', sub: 'מורחים צבע על העמוד', tools: ['roller', 'flat', 'water', 'sponge', 'splatter', 'gesso', 'wipe'] },
  { name: 'טקסטורה', sub: 'שבלונות וחותמות מעל הצבע', tools: ['sponge', 'roller', 'stamp', 'wipe'] },
  { name: 'קולאז׳', sub: 'קורעים, גוזרים ומדביקים נייר', tools: ['torn', 'cut', 'punch', 'washi', 'photo', 'wipe'] },
  { name: 'סימנים', sub: 'קווים ופרטים בעט', tools: ['liner', 'bold', 'marker', 'brushpen', 'pencil', 'pastel', 'wipe'] },
  { name: 'מילים', sub: 'מילה או משפט, בכתב שבוחרים', tools: ['text:hand', 'text:stamp', 'text:cut', 'text:sticker', 'text:type', 'wipe'] },
];
const HINTS = {
  torn: 'מציירים צורה באצבע, והנייר נקרע לפיה', cut: 'מציירים צורה באצבע, והמספריים גוזרים אותה', punch: 'נגיעה מניחה עיגול. מזיזים ומדביקים',
  washi: 'גוררים מקצה לקצה כדי להדביק פס', stamp: 'נגיעה מטביעה. כל הטבעה יוצאת קצת אחרת', photo: 'בוחרים תמונה או ציור משלך',
};

export async function openStudio(root, page, { onExit }) {
  let palette = (await store.meta('palette')) || 0;
  const canvas = h('canvas', { class: 'page-canvas', 'aria-label': 'העמוד' });
  const ghost = h('div', { class: 'ghost' });
  const layerRow = h('div', { class: 'layers', role: 'tablist', 'aria-label': 'שכבות' });
  const wrap = h('div', { class: 'page-wrap book-page' }, layerRow, canvas, ghost);
  const stage = h('div', { class: 'stage' }, wrap);
  const eng = new Engine(canvas, { paper: page.paper || 'plain' });
  await eng.load((i) => store.blob(`${page.id}:L${i}`));
  if (page.kind !== 'art') await renderPlanner(ghost, page, { readonly: true });

  const lastTool = LAYERS.map((l) => l.tools[0]);
  let textStyle = 'hand';
  eng.setLayer(page.kind === 'art' ? 0 : 3); eng.setTool(lastTool[eng.active]);
  eng.color = PALETTES[palette].colors[0];

  // ---- saving ----
  let timer, saving = Promise.resolve();
  const save = () => (saving = saving.then(async () => {
    const n = await eng.save((i, blob) => store.putBlob(`${page.id}:L${i}`, blob));
    if (n) { page.thumb = eng.flat(0.5).toDataURL('image/jpeg', 0.85); page.touched = Date.now(); page.hasArt = true; await store.putPage(page); }
  }));
  eng.onchange = () => { clearTimeout(timer); timer = setTimeout(save, 700); paintBar(); };
  eng.onpiece = () => paintTray();

  // ---- top bar ----
  const undoBtn = h('button', { class: 'bar-btn', onclick: () => eng.undo() }, svg('M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', 20), 'ביטול');
  const redoBtn = h('button', { class: 'bar-btn', onclick: () => eng.redo() }, svg('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', 20), 'שחזור');
  const paintBar = () => { undoBtn.disabled = !eng.undoStack.length; redoBtn.disabled = !eng.redoStack.length; };
  const exit = async () => { clearTimeout(timer); if (eng.piece) eng.glue(); await save(); onExit(); };
  const bar = h('header', { class: 'bar' },
    h('button', { class: 'bar-back', onclick: exit }, svg('M9 5l7 7-7 7', 18), 'המחברת'),
    h('span', { class: 'bar-title' }, page.kind === 'art' ? (page.title || 'עמוד יצירה') : plannerTitle(page)),
    h('div', { class: 'bar-actions' }, undoBtn, redoBtn,
      h('button', { class: 'bar-btn', onclick: helpers }, svg('M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M16 5v4M10 10v4M18 15v4', 20), 'עוזרים')));

  // ---- layers ----
  function goLayer(i) { if (i === eng.active) return; if (eng.piece) eng.glue(); eng.setLayer(i); setTool(lastTool[i], true); paintLayers(); paintTray(); }
  const paintLayers = () => layerRow.replaceChildren(...LAYERS.map((l, i) => h('button', {
    class: 'layer' + (i === eng.active ? ' on' : '') + (eng.vis[i] ? '' : ' hidden'), role: 'tab', 'aria-selected': String(i === eng.active), title: l.sub, onclick: () => goLayer(i),
  }, h('span', { class: 'layer-n' }, String(i + 1)), l.name)));

  // ---- tray ----
  const tray = h('div', { class: 'tray' });
  function setTool(id, quiet) {
    if (id.startsWith('text:')) {
      textStyle = id.slice(5); lastTool[eng.active] = id; eng.setTool('text'); paintTray();
      if (!quiet) ask('מה לכתוב?', { placeholder: 'מילה או משפט קצר', ok: 'להניח על העמוד' }).then((t) => { if (t) eng.placeText(t, textStyle); });
      return;
    }
    lastTool[eng.active] = id; eng.setTool(id); paintTray();
    if (id === 'photo' && !quiet) pickPhoto();
  }
  function pickPhoto() {
    const input = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    input.addEventListener('change', async () => {
      const f = input.files[0]; if (!f) return;
      try { eng.placeImage(await createImageBitmap(f)); } catch (err) { toast('לא הצלחתי לפתוח את התמונה הזאת'); }
    });
    document.body.append(input); input.click(); setTimeout(() => input.remove(), 60000);
  }
  let custom = null; // a colour mixed by hand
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
        h('div', { class: 'piece-row' }, h('button', { class: 'btn', onclick: () => eng.cancelPiece() }, 'ביטול'), h('button', { class: 'btn primary', onclick: () => eng.glue() }, 'להדביק')));
      return;
    }
    const L = LAYERS[eng.active], cur = lastTool[eng.active], t = eng.tool, rows = [], shown = eng.vis[eng.active];
    rows.push(h('div', { class: 'tray-head' }, h('b', {}, L.name), h('span', {}, shown ? L.sub : 'השכבה מוסתרת כרגע'),
      h('button', { class: 'eye', 'aria-pressed': String(!shown), onclick: () => { eng.toggleVis(eng.active); paintLayers(); paintTray(); } },
        svg(shown ? 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z' : 'M3 3l18 18M10.6 5.2A9.5 9.5 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 3.9M6.3 6.3A17 17 0 002 12s4 7 10 7c1.6 0 3-.4 4.3-1', 18), shown ? 'להסתיר' : 'להציג')));
    rows.push(h('div', { class: 'tools', role: 'toolbar', 'aria-label': 'כלים' }, ...L.tools.map((id) => h('button', { class: 'tool' + (id === cur ? ' on' : ''), 'aria-pressed': String(id === cur), onclick: () => setTool(id) }, sample(id), h('span', { class: 'tool-name' }, toolName(id))))));
    if (HINTS[eng.toolId]) rows.push(h('span', { class: 'hint' }, HINTS[eng.toolId]));
    // pickers
    if (eng.active === 1 && t.kind === 'brush') {
      rows.push(sec('דרך שבלונה'), h('div', { class: 'picker', 'aria-label': 'שבלונות' },
        h('button', { class: 'pick text' + (!eng.stencil ? ' on' : ''), onclick: () => { eng.setStencil(null); paintTray(); } }, 'בלי שבלונה'),
        ...STENCILS.map((s) => h('button', { class: 'pick' + (eng.stencil && eng.stencil.id === s.id ? ' on' : ''), 'aria-label': 'שבלונת ' + s.name, title: s.name, onclick: () => { eng.setStencil(s.id); paintTray(); } }, stencilThumb(s.id)))));
    }
    if (t.kind === 'stamp') rows.push(sec('איזו חותמת'), h('div', { class: 'picker', 'aria-label': 'חותמות' }, ...STAMPS.map((s) => h('button', { class: 'pick light' + (eng.stampId === s.id ? ' on' : ''), 'aria-label': 'חותמת ' + s.name, title: s.name, onclick: () => { eng.stampId = s.id; paintTray(); } }, stampThumb(s)))));
    if (['lasso', 'punch', 'strip'].includes(t.kind)) rows.push(sec(t.kind === 'strip' ? 'איזה טייפ או נייר' : 'איזה נייר'), h('div', { class: 'picker', 'aria-label': 'ניירות' }, ...getPapers().map((p) => h('button', { class: 'pick paper' + (eng.paperId === p.id ? ' on' : ''), 'aria-label': p.name, title: p.name, style: { backgroundImage: `url(${p.url || (p.url = p.tile.toDataURL())})` }, onclick: () => { eng.paperId = p.id; paintTray(); } }))));
    if (t.kind === 'photo') rows.push(h('div', { class: 'piece-row' }, h('button', { class: 'btn primary', onclick: pickPhoto }, 'לבחור תמונה')));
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
    const nx = LAYERS[eng.active + 1];
    if (nx) rows.push(h('button', { class: 'next-layer', onclick: () => goLayer(eng.active + 1) }, `הלאה, לשכבת ${nx.name}`, svg('M15 5l-7 7 7 7', 16)));
    tray.replaceChildren(...rows);
  }

  // ---- helpers sheet ----
  function helpers() {
    const toggle = (label, sub, get, set) => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(get()), onclick: () => { set(!get()); b.setAttribute('aria-checked', String(get())); } }, h('span', {}, h('b', {}, label), h('small', {}, sub)), h('span', { class: 'switch' })); return b; };
    sheet('עוזרים', h('div', { class: 'helpers' },
      toggle('מסגרת מסקינג טייפ', 'הצבע לא נכנס לשוליים. מסירים ונשארת מסגרת נקייה', () => eng.tape, (v) => eng.setTape(v)),
      toggle('סימטריה', 'כל קו מצטייר גם בצד השני של העמוד', () => eng.sym, (v) => { eng.sym = v; }),
      toggle('קו חלק', 'היד רועדת? הקו מתיישר תוך כדי ציור', () => eng.smooth, (v) => { eng.smooth = v; }),
      h('button', { class: 'btn', onclick: () => { closeSheet(); eng.clearLayer(); toast('השכבה נוקתה. אפשר לבטל'); } }, `לנקות את שכבת ${LAYERS[eng.active].name}`),
      h('button', { class: 'btn', onclick: async () => { closeSheet(); const blob = await new Promise((r) => eng.flat(1).toBlob(r, 'image/png')); const a = h('a', { href: URL.createObjectURL(blob), download: 'smudge-page.png' }); document.body.append(a); a.click(); a.remove(); } }, 'לשמור את העמוד כתמונה'),
      h('button', { class: 'btn danger', onclick: async () => { closeSheet(); if (await confirmSheet('למחוק את העמוד?', 'העמוד וכל מה שיצרת בו יימחקו מהמחברת. אי אפשר לשחזר.', 'למחוק')) { clearTimeout(timer); await saving; await store.delPage(page.id); onExit(); } } }, 'למחוק את העמוד')));
  }

  // ---- layout ----
  function fit() {
    const r = stage.getBoundingClientRect(), k = Math.min((r.width - 28) / W, (r.height - 74) / H); // room for the tabs above the page
    if (k <= 0) return;
    wrap.style.width = Math.floor(W * k) + 'px'; wrap.style.height = Math.floor(H * k) + 'px'; ghost.style.fontSize = (W * k) / 36 + 'px';
  }
  const ro = new ResizeObserver(fit);
  root.replaceChildren(h('div', { class: 'studio' }, bar, stage, tray));
  ro.observe(stage); fit(); paintLayers(); paintTray(); paintBar();
  return { eng, flush: () => { clearTimeout(timer); return save(); }, destroy: async () => { ro.disconnect(); clearTimeout(timer); await save(); } };
}
