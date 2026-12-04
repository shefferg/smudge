// Smudge: the notebook (home), journal pages, and the way into the creation page.
import { h, svg, sheet, closeSheet, toast, confirmSheet } from './ui.js';
import { store, uid } from './store.js';
import { openStudio } from './studio.js';
import { renderPlanner, newPlanner, plannerTitle, avoidGlued } from './planner.js';
import { maskOf } from './engine.js';
import { W, H, mk, pagePaper } from './assets.js';

const app = document.getElementById('app');
let current = null; // the open view, if it needs closing

const KINDS = [
  { id: 'day', name: 'יום', d: 'M5 6h14M5 12h14M5 18h9' },
  { id: 'week', name: 'שבוע', d: 'M4 5h16v14H4zM4 10h16M4 15h16M12 5v14' },
  { id: 'month', name: 'חודש', d: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4' },
  { id: 'list', name: 'אוסף או מעקב', d: 'M6 20V5h4v15M12 20V8h4v12M18 20l2-13' },
  { id: 'art', name: 'עמוד יצירה', d: 'M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z', main: true },
  { id: 'blank', name: 'דף ריק', d: 'M6 3h9l4 4v14H6zM15 3v4h4', dashed: true },
];
const isArt = (p) => p.kind === 'art';
const titleOf = (p) => (isArt(p) ? p.title || 'עמוד יצירה' : plannerTitle(p));

async function createPage(kind) {
  const page = { id: uid(), created: Date.now(), kind: kind === 'blank' ? 'art' : kind, paper: kind === 'art' ? 'plain' : 'dots' };
  if (kind === 'art') page.title = 'עמוד יצירה';
  else if (kind === 'blank') page.title = 'דף ריק';
  else page.data = newPlanner(kind);
  await store.putPage(page, true);
  pos = (await store.pages()).length; sessionStorage.setItem('smudge-pos', pos);
  location.hash = (isArt(page) ? '#/s/' : '#/p/') + page.id;
}

// ---------- what is on a page, in two parts: under the journal's writing, and over it ----------
async function parts(page) {
  const stack = page.stack || { layers: [0, 1, 2, 3, 4].map((k) => ({ id: 'L' + k, kind: k })), split: 2 };
  const under = mk(), over = mk(), glued = []; let any = false;
  for (let i = 0; i < stack.layers.length; i++) {
    const blob = await store.blob(`${page.id}:${stack.layers[i].id}`); if (!blob) continue;
    const bmp = await createImageBitmap(blob); any = true;
    (i < stack.split ? under : over).getContext('2d').drawImage(bmp, 0, 0);
    if (stack.layers[i].kind === 2 || stack.layers[i].kind === 4) glued.push(bmp);
  }
  return { under, over, any, mask: maskOf(glued) };
}

// ---------- the cover ----------
const COVERS = [['#26354F', 'כחול לילה'], ['#232326', 'שחור'], ['#5C6B3C', 'זית'], ['#B5727B', 'ורוד עתיק'], ['#2F6F68', 'טורקיז עמוק'], ['#B79367', 'קראפט'], ['#7A2E3A', 'בורדו'], ['#C99A2E', 'חרדל']];
const getCover = async () => ({ color: COVERS[0][0], name: 'היומן שלי', line: String(new Date().getFullYear()), label: true, band: true, ...((await store.meta('cover')) || {}) });
async function coverLeaf(onopen) {
  const cv = await getCover(), art = await store.page('cover');
  return h('button', { class: 'leaf cover', style: { backgroundColor: cv.color }, 'aria-label': 'כריכת המחברת. נגיעה פותחת אותה', onclick: onopen },
    art && art.thumb ? h('img', { class: 'cover-art', src: art.thumb, alt: '', draggable: 'false' }) : null,
    cv.band ? h('span', { class: 'elastic' }) : null,
    cv.label ? h('span', { class: 'cover-label' }, h('b', {}, 'Smudge'), cv.name ? h('i', {}, cv.name) : null, cv.line ? h('small', {}, cv.line) : null) : null);
}
// Colour, label and band are set here; painting and gluing on the cover happens on the creation page.
async function coverSheet(redraw) {
  const cv = await getCover();
  const keep = async () => { await store.setMeta('cover', cv); const art = await store.page('cover'); if (art && art.paper !== cv.color) { art.paper = cv.color; await store.putPage(art); } redraw(); };
  const swatches = h('div', { class: 'cover-swatches' });
  const paint = () => swatches.replaceChildren(...COVERS.map(([c, name]) => h('button', { class: 'cover-swatch' + (cv.color === c ? ' on' : ''), style: { backgroundColor: c }, 'aria-label': name, title: name, 'aria-pressed': String(cv.color === c), onclick: () => { cv.color = c; paint(); keep(); } })));
  paint();
  const toggle = (label, sub, key) => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(cv[key]), onclick: () => { cv[key] = !cv[key]; b.setAttribute('aria-checked', String(cv[key])); keep(); } }, h('span', {}, h('b', {}, label), h('small', {}, sub)), h('span', { class: 'switch' })); return b; };
  const field = (key, label) => h('label', { class: 'field-row' }, label, h('input', { class: 'field', value: cv[key], maxlength: 24, oninput: (e) => { cv[key] = e.target.value.trim(); keep(); } }));
  sheet('עיצוב הכריכה', h('div', { class: 'helpers' },
    h('b', {}, 'צבע הבד'), swatches,
    toggle('תווית עם שם', 'פתק נייר במרכז הכריכה', 'label'), field('name', 'השם שעל התווית'), field('line', 'שורה קטנה מתחתיו'),
    toggle('גומייה', 'הגומייה שסוגרת את המחברת', 'band'),
    h('button', { class: 'btn primary', onclick: async () => {
      if (!(await store.page('cover'))) await store.putPage({ id: 'cover', created: Date.now(), kind: 'art', paper: cv.color, title: 'הכריכה' });
      closeSheet(); location.hash = '#/s/cover';
    } }, 'לצייר ולהדביק על הכריכה'),
    h('p', { class: 'muted' }, 'על הכריכה יוצרים כמו על כל עמוד: צבע, שבלונות, נייר, וואשי, חותמות ומילים.')));
}

// ---------- home: the notebook itself, lying on the desk ----------
// Position in the book: 0 is the cover, 1..n are the pages, n + 1 is the next blank page.
let pos = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
async function pageFace(page, width) {
  if (isArt(page)) {
    return h('div', { class: 'face ' + (page.paper || 'plain') }, page.thumb ? h('img', { src: page.thumb, alt: titleOf(page), draggable: 'false' }) : h('span', { class: 'face-hint' }, 'עמוד ריק'));
  }
  const P = await parts(page), half = (src, paper) => { const cv = h('canvas', {}); cv.width = W / 2; cv.height = H / 2; const c = cv.getContext('2d'); if (paper) c.drawImage(pagePaper('dots'), 0, 0, cv.width, cv.height); c.drawImage(src, 0, 0, cv.width, cv.height); return cv; };
  const body = h('div', { class: 'ghost shown', style: { fontSize: width / 36 + 'px' } });
  await renderPlanner(body, page, { readonly: true });
  const face = h('div', { class: 'face' }, half(P.under, true), body, P.any ? h('span', { class: 'over' }, half(P.over)) : null);
  face.room = () => avoidGlued(body, face, P.mask);
  return face;
}
async function home() {
  const pages = await store.pages(), n = pages.length;
  if (pos == null) { const saved = sessionStorage.getItem('smudge-pos'); pos = saved == null ? (n ? n : 0) : +saved; }
  pos = clamp(pos, 0, n + 1);
  const slot = h('div', { class: 'leaf-slot' });
  const label = h('div', { class: 'book-pos', 'aria-live': 'polite' });
  const prev = h('button', { class: 'turn-btn', onclick: () => go(-1) }, svg('M9 5l7 7-7 7', 18), 'הקודם');
  const next = h('button', { class: 'turn-btn', onclick: () => go(1) }, 'הבא', svg('M15 5l-7 7 7 7', 18));
  const mid = h('div', { class: 'book-mid' }), links = h('div', { class: 'book-links' });
  const corner = h('button', { class: 'corner', 'aria-label': 'לעמוד הבא', title: 'לעמוד הבא', onclick: () => go(1) });
  const book = h('div', { class: 'book' }, h('span', { class: 'ribbon' }), slot, corner);
  let swiped = false;
  async function leafFor(i) {
    if (i === 0) return coverLeaf(() => { if (!swiped) go(1); });
    if (i === n + 1) return h('div', { class: 'leaf blank' },
      h('h2', {}, n ? 'העמוד הבא' : 'העמוד הראשון'),
      h('p', {}, n ? 'מה יהיה בו?' : 'אין נכון ולא נכון. מה יהיה בו?'),
      h('div', { class: 'next-grid' }, ...KINDS.map((k) => h('button', { class: 'next-btn' + (k.main ? ' main' : ''), onclick: () => { if (!swiped) createPage(k.id); } }, svg(k.d), k.name))));
    const p = pages[i - 1], face = await pageFace(p, slot.clientWidth || 340);
    const el = h('a', { class: 'leaf', draggable: 'false', href: (isArt(p) ? '#/s/' : '#/p/') + p.id, 'aria-label': titleOf(p) + '. נגיעה פותחת את העמוד', onclick: (e) => { if (swiped) e.preventDefault(); } }, face);
    el.room = face.room; return el;
  }
  async function show(dir) {
    sessionStorage.setItem('smudge-pos', pos);
    const el = await leafFor(pos), old = slot.firstElementChild;
    if (old && dir > 0) { slot.prepend(el); old.classList.add('turn-out'); old.addEventListener('animationend', () => old.remove(), { once: true }); }
    else if (old && dir < 0) { el.classList.add('turn-in'); slot.append(el); el.addEventListener('animationend', () => { old.remove(); el.classList.remove('turn-in'); }, { once: true }); }
    else { slot.replaceChildren(el); if (pos >= 1 && pos <= n && !sessionStorage.getItem('smudge-peek')) { sessionStorage.setItem('smudge-peek', '1'); el.classList.add('peek'); } }
    if (el.room) el.room();
    const page = pos >= 1 && pos <= n ? pages[pos - 1] : null;
    label.textContent = pos === 0 ? 'הכריכה' : page ? `עמוד ${pos} מתוך ${n} · ${titleOf(page)}` : n ? 'עמוד חדש, בסוף המחברת' : 'מחברת חדשה';
    prev.disabled = pos === 0; next.disabled = pos === n + 1; corner.hidden = pos === 0 || pos === n + 1;
    mid.replaceChildren(pos === 0 ? h('button', { class: 'btn primary', onclick: () => go(1) }, 'לפתוח את המחברת')
      : page ? h('a', { class: 'btn primary', href: (isArt(page) ? '#/s/' : '#/p/') + page.id }, isArt(page) ? 'ליצור בעמוד' : 'לכתוב בעמוד') : h('span', { class: 'muted' }, 'בוחרים על העמוד'));
    links.replaceChildren(...[
      n ? h('button', { class: 'link-btn', onclick: indexSheet }, svg('M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z', 16), 'כל העמודים') : null,
      pos === 0 ? h('button', { class: 'link-btn', onclick: () => coverSheet(() => { if (pos === 0) show(0); }) }, svg('M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z', 16), 'לעצב את הכריכה') : null].filter(Boolean));
    getCover().then((cv) => book.style.setProperty('--cover', cv.color));
  }
  function go(d) { const np = clamp(pos + d, 0, n + 1); if (np === pos) return; pos = np; show(d); }
  function jump(i) { closeSheet(); const d = i - pos; if (!d) return; pos = i; show(d > 0 ? 1 : -1); }
  async function indexSheet() {
    const cv = await getCover();
    sheet('כל העמודים', h('div', { class: 'index-grid' },
      h('button', { class: 'index-item' + (pos === 0 ? ' on' : ''), onclick: () => jump(0) }, h('span', { class: 'index-thumb', style: { backgroundColor: cv.color } }), h('small', {}, 'הכריכה')),
      ...pages.map((p, i) => h('button', { class: 'index-item' + (i + 1 === pos ? ' on' : ''), onclick: () => jump(i + 1) },
        p.thumb ? h('img', { class: 'index-thumb', src: p.thumb, alt: '' }) : h('span', { class: 'index-thumb' }), h('small', {}, `${i + 1} · ${titleOf(p)}`)))));
  }
  // In a Hebrew notebook the spine is on the right: the page is pulled to the right to turn it forward, and it follows the finger.
  let sx = null, sy = 0;
  const lifted = () => (slot.children.length === 1 ? slot.firstElementChild : null);
  slot.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; swiped = false; });
  slot.addEventListener('pointermove', (e) => {
    if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy, leaf = lifted();
    if (!leaf || pos === n + 1 || dx < 10 || Math.abs(dy) > Math.abs(dx)) return;
    swiped = true; leaf.style.transform = `rotateY(${Math.min(112, (dx / slot.clientWidth) * 150)}deg)`;
  });
  const drop = (e) => {
    if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy, leaf = lifted(); sx = null;
    const turn = e.type === 'pointerup' && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4;
    if (turn) { swiped = true; go(dx > 0 ? 1 : -1); } if (leaf && !(turn && dx > 0)) leaf.style.transform = '';
    setTimeout(() => { swiped = false; }, 350);
  };
  slot.addEventListener('pointerup', drop); slot.addEventListener('pointercancel', drop); slot.addEventListener('pointerleave', drop);
  const onKey = (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); };
  document.addEventListener('keydown', onKey);
  current = { destroy: async () => document.removeEventListener('keydown', onKey) };
  app.replaceChildren(h('main', { class: 'desk' },
    h('header', { class: 'home-head' }, h('div', {}, h('span', { class: 'wordmark' }, 'Smudge'), h('span', { class: 'byline' }, 'מבית Page By Page')),
      h('button', { class: 'icon-btn', 'aria-label': 'על האפליקציה', onclick: about }, svg('M12 17v-6M12 7.5v.5M12 3a9 9 0 100 18 9 9 0 000-18z'))),
    book,
    label, h('div', { class: 'book-nav' }, prev, mid, next), links));
  await show(0);
}
function about() {
  sheet('Smudge', h('div', { class: 'ask' },
    h('p', {}, 'יומן שהוא גם סטודיו: דפי יומן ועמודי יצירה באותה מחברת.'),
    h('p', { class: 'muted' }, 'גרסה ראשונה. הכול נשמר במכשיר הזה בלבד, בלי חשבון ובלי ענן. מחיקת נתוני הדפדפן תמחק גם את המחברת.'),
    h('a', { class: 'btn', href: 'https://adic125.wixsite.com/page-by-page', target: '_blank', rel: 'noopener' }, 'סדנאות Page By Page')));
}

// ---------- a journal page ----------
async function plannerThumb(page, P) {
  const s = 0.3, cv = mk(W * s, H * s), c = cv.getContext('2d');
  c.drawImage(pagePaper('dots'), 0, 0, cv.width, cv.height);
  c.drawImage(P.under, 0, 0, cv.width, cv.height);
  c.fillStyle = '#1E1D1C'; c.fillRect(cv.width * 0.3, 22, cv.width * 0.62, 34);
  c.fillStyle = '#FFFDF9'; c.font = '600 20px "Playpen Sans Hebrew", sans-serif'; c.textAlign = 'right'; c.direction = 'rtl'; c.textBaseline = 'middle';
  c.fillText(titleOf(page).slice(0, 16), cv.width * 0.9, 40);
  c.strokeStyle = '#1E1D1C'; c.lineWidth = 1.5; c.beginPath();
  if (page.kind === 'week') { c.moveTo(cv.width / 2, 80); c.lineTo(cv.width / 2, 330); for (const y of [165, 250]) { c.moveTo(20, y); c.lineTo(cv.width - 20, y); } }
  else if (page.kind === 'month') { for (let i = 0; i <= 5; i++) { c.moveTo(20, 90 + i * 52); c.lineTo(cv.width - 20, 90 + i * 52); } for (let i = 0; i <= 7; i++) { const x = 20 + i * (cv.width - 40) / 7; c.moveTo(x, 90); c.lineTo(x, 350); } }
  else { const n = Math.min(8, (page.data.items || []).length + 2); for (let i = 0; i < n; i++) { c.moveTo(40, 100 + i * 32); c.lineTo(cv.width - 30, 100 + i * 32); } }
  c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1;
  c.drawImage(P.over, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
}
async function pageView(id) {
  const page = await store.page(id); if (!page) { location.hash = '#/'; return; }
  if (isArt(page)) { location.replace('#/s/' + id); return; }
  const P = await parts(page);
  const bg = h('canvas', { class: 'page-canvas' }); bg.width = W; bg.height = H;
  const c = bg.getContext('2d'); c.drawImage(pagePaper('dots'), 0, 0); c.drawImage(P.under, 0, 0);
  const body = h('div', { class: 'ghost live' });
  // what is glued on the page lies over the writing, and the writing keeps clear of it
  const wrap = h('div', { class: 'page-wrap flow book-page' }, bg, body, P.any ? (() => { P.over.className = 'page-canvas over'; return P.over; })() : null);
  const stage = h('div', { class: 'stage scroll' }, wrap);
  const room = () => { if (wrap.isConnected) avoidGlued(body, wrap, P.mask); };
  let timer;
  const persist = async () => { page.thumb = await plannerThumb(page, P); page.touched = Date.now(); await store.putPage(page); };
  await renderPlanner(body, page, { onchange: () => { clearTimeout(timer); timer = setTimeout(persist, 500); }, onrender: room });
  const fit = () => { const w = Math.min(stage.clientWidth - 16, 620); wrap.style.width = w + 'px'; wrap.style.minHeight = Math.round(w * H / W) + 'px'; wrap.style.backgroundSize = `${w / 20}px ${w / 20}px`; wrap.style.backgroundPosition = `${w / 40}px ${w / 40}px`; body.style.fontSize = w / 36 + 'px'; room(); };
  const ro = new ResizeObserver(fit);
  app.replaceChildren(h('div', { class: 'studio' },
    h('header', { class: 'bar' },
      h('a', { class: 'bar-back', href: '#/' }, svg('M9 5l7 7-7 7', 18), 'המחברת'),
      h('span', { class: 'bar-title' }, titleOf(page)),
      h('div', { class: 'bar-actions' }, h('button', { class: 'bar-btn', onclick: async () => { if (await confirmSheet('למחוק את העמוד?', 'העמוד וכל מה שכתבת ויצרת בו יימחקו מהמחברת. אי אפשר לשחזר.', 'למחוק')) { clearTimeout(timer); await store.delPage(page.id); location.hash = '#/'; } } }, svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 20), 'מחיקה'))),
    stage,
    h('a', { class: 'fab', href: '#/s/' + id }, svg('M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z'), 'ליצור על העמוד')));
  ro.observe(stage); fit();
  if (!page.thumb) persist();
  current = { destroy: async () => { ro.disconnect(); clearTimeout(timer); await persist(); } };
}

// ---------- routing ----------
async function route() {
  if (current) { const c = current; current = null; try { await c.destroy(); } catch (err) { console.error(err); } }
  closeSheet();
  const m = location.hash.match(/^#\/(p|s)\/(.+)$/);
  try {
    if (!m) return await home();
    if (m[1] === 'p') return await pageView(m[2]);
    const page = await store.page(m[2]); if (!page) { location.hash = '#/'; return; }
    current = await openStudio(app, page, { onExit: () => { if (page.id === 'cover') { pos = 0; sessionStorage.setItem('smudge-pos', 0); } location.hash = isArt(page) ? '#/' : '#/p/' + page.id; } });
  } catch (err) {
    console.error(err); toast('משהו השתבש בטעינת העמוד');
    app.replaceChildren(h('main', { class: 'home' }, h('p', {}, 'לא הצלחתי לפתוח את העמוד.'), h('a', { class: 'btn', href: '#/' }, 'חזרה למחברת')));
  }
}
// A slightly uneven desk under the notebook.
(() => {
  const c = mk(240, 240), x = c.getContext('2d');
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,36,30'},${0.02 + Math.random() * 0.05})`; const r = 1 + Math.random() * 2.5; x.fillRect(Math.random() * 240, Math.random() * 240, r, r); }
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(40,36,30,${0.015 + Math.random() * 0.03})`; x.beginPath(); x.ellipse(Math.random() * 240, Math.random() * 240, 10 + Math.random() * 40, 6 + Math.random() * 22, Math.random() * 3, 0, 7); x.fill(); }
  document.documentElement.style.setProperty('--desk-tex', `url(${c.toDataURL()})`);
})();
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden && current && current.flush) current.flush(); });
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
