// Smudge: the notebook (home), journal pages, and the way into the creation page.
import { h, svg, sheet, closeSheet, toast, confirmSheet } from './ui.js';
import { store, uid } from './store.js';
import { openStudio } from './studio.js';
import { renderPlanner, newPlanner, plannerTitle } from './planner.js';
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

// ---------- home: the notebook itself, lying on the desk ----------
// Position in the book: 0 is the cover, 1..n are the pages, n + 1 is the next blank page.
let pos = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
async function pageFace(page, width) {
  if (isArt(page)) {
    return h('div', { class: 'face ' + (page.paper || 'plain') }, page.thumb ? h('img', { src: page.thumb, alt: titleOf(page), draggable: 'false' }) : h('span', { class: 'face-hint' }, 'עמוד ריק. נגיעה כדי להתחיל'));
  }
  const cv = h('canvas', {}); cv.width = W / 2; cv.height = H / 2;
  const c = cv.getContext('2d'); c.drawImage(pagePaper('dots'), 0, 0, cv.width, cv.height);
  const art = await composeArt(page); if (art) c.drawImage(art, 0, 0, cv.width, cv.height);
  const body = h('div', { class: 'ghost shown', style: { fontSize: width / 36 + 'px' } });
  await renderPlanner(body, page, { readonly: true });
  return h('div', { class: 'face' }, cv, body);
}
async function home() {
  const pages = await store.pages(), n = pages.length;
  if (pos == null) { const saved = sessionStorage.getItem('smudge-pos'); pos = saved == null ? (n ? n : 0) : +saved; }
  pos = clamp(pos, 0, n + 1);
  const slot = h('div', { class: 'leaf-slot' });
  const label = h('div', { class: 'book-pos', 'aria-live': 'polite' });
  const prev = h('button', { class: 'turn-btn', 'aria-label': 'העמוד הקודם', onclick: () => go(-1) }, svg('M9 5l7 7-7 7', 22));
  const next = h('button', { class: 'turn-btn', 'aria-label': 'העמוד הבא', onclick: () => go(1) }, svg('M15 5l-7 7 7 7', 22));
  const ticks = h('div', { class: 'ticks' });
  let swiped = false;
  async function leafFor(i) {
    if (i === 0) return h('button', { class: 'leaf cover', 'aria-label': 'כריכת המחברת. נגיעה פותחת אותה', onclick: () => { if (!swiped) go(1); } },
      h('span', { class: 'elastic' }), h('span', { class: 'cover-label' }, h('b', {}, 'Smudge'), h('i', {}, 'היומן שלי'), h('small', {}, String(new Date().getFullYear()))));
    if (i === n + 1) return h('div', { class: 'leaf blank' },
      h('h2', {}, n ? 'העמוד הבא' : 'העמוד הראשון'),
      h('p', {}, n ? 'מה יהיה בו?' : 'אין נכון ולא נכון. מה יהיה בו?'),
      h('div', { class: 'next-grid' }, ...KINDS.map((k) => h('button', { class: 'next-btn' + (k.main ? ' main' : ''), onclick: () => { if (!swiped) createPage(k.id); } }, svg(k.d), k.name))));
    const p = pages[i - 1];
    return h('a', { class: 'leaf', href: (isArt(p) ? '#/s/' : '#/p/') + p.id, 'aria-label': titleOf(p) + '. נגיעה פותחת את העמוד', onclick: (e) => { if (swiped) e.preventDefault(); } }, await pageFace(p, slot.clientWidth || 340));
  }
  async function show(dir) {
    sessionStorage.setItem('smudge-pos', pos);
    const el = await leafFor(pos), old = slot.firstElementChild;
    if (old && dir > 0) { slot.prepend(el); old.classList.add('turn-out'); old.addEventListener('animationend', () => old.remove(), { once: true }); }
    else if (old && dir < 0) { el.classList.add('turn-in'); slot.append(el); el.addEventListener('animationend', () => { old.remove(); el.classList.remove('turn-in'); }, { once: true }); }
    else slot.replaceChildren(el);
    label.textContent = pos === 0 ? 'נגיעה בכריכה פותחת את המחברת' : pos === n + 1 ? (n ? `אחרי ${n} עמודים: עמוד חדש` : 'מחברת חדשה') : `עמוד ${pos} מתוך ${n} · ${titleOf(pages[pos - 1])}`;
    prev.disabled = pos === 0; next.disabled = pos === n + 1;
    ticks.replaceChildren(...pages.map((p, i) => h('button', { class: (isArt(p) ? 'art' : 'plan') + (i + 1 === pos ? ' here' : ''), 'aria-label': `מעבר לעמוד ${i + 1}`, onclick: () => { const d = i + 1 - pos; if (d) { pos = i + 1; show(d); } } })));
  }
  function go(d) { const np = clamp(pos + d, 0, n + 1); if (np === pos) return; pos = np; show(d); }
  // In a Hebrew notebook the spine is on the right: pulling the page to the right turns it forward.
  let sx = null, sy = 0;
  slot.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; swiped = false; });
  slot.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; go(dx > 0 ? 1 : -1); setTimeout(() => { swiped = false; }, 350); } });
  const onKey = (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); };
  document.addEventListener('keydown', onKey);
  current = { destroy: async () => document.removeEventListener('keydown', onKey) };
  app.replaceChildren(h('main', { class: 'desk' },
    h('header', { class: 'home-head' }, h('div', {}, h('span', { class: 'wordmark' }, 'Smudge'), h('span', { class: 'byline' }, 'מבית Page By Page')),
      h('button', { class: 'icon-btn', 'aria-label': 'על האפליקציה', onclick: about }, svg('M12 17v-6M12 7.5v.5M12 3a9 9 0 100 18 9 9 0 000-18z'))),
    h('div', { class: 'book' }, h('span', { class: 'ribbon' }), slot),
    h('div', { class: 'book-nav' }, prev, label, next),
    n ? ticks : null,
    n ? h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'kind-dot plan' }), 'עמודי יומן'), h('span', {}, h('i', { class: 'kind-dot art' }), 'עמודי יצירה, בין לבין')) : null));
  await show(0);
}
function about() {
  sheet('Smudge', h('div', { class: 'ask' },
    h('p', {}, 'יומן שהוא גם סטודיו: דפי יומן ועמודי יצירה באותה מחברת.'),
    h('p', { class: 'muted' }, 'גרסה ראשונה. הכול נשמר במכשיר הזה בלבד, בלי חשבון ובלי ענן. מחיקת נתוני הדפדפן תמחק גם את המחברת.'),
    h('a', { class: 'btn', href: 'https://adic125.wixsite.com/page-by-page', target: '_blank', rel: 'noopener' }, 'סדנאות Page By Page')));
}

// ---------- a journal page ----------
async function composeArt(page) {
  const cv = mk(), c = cv.getContext('2d'); let any = false;
  for (let i = 0; i < 5; i++) { const blob = await store.blob(`${page.id}:L${i}`); if (blob) { c.drawImage(await createImageBitmap(blob), 0, 0); any = true; } }
  return any ? cv : null;
}
async function plannerThumb(page, art) {
  const s = 0.3, cv = mk(W * s, H * s), c = cv.getContext('2d');
  c.drawImage(pagePaper('dots'), 0, 0, cv.width, cv.height);
  if (art) c.drawImage(art, 0, 0, cv.width, cv.height);
  c.fillStyle = '#1E1D1C'; c.fillRect(cv.width * 0.3, 22, cv.width * 0.62, 34);
  c.fillStyle = '#FFFDF9'; c.font = '600 20px "Playpen Sans Hebrew", sans-serif'; c.textAlign = 'right'; c.direction = 'rtl'; c.textBaseline = 'middle';
  c.fillText(titleOf(page).slice(0, 16), cv.width * 0.9, 40);
  c.strokeStyle = '#1E1D1C'; c.lineWidth = 1.5; c.beginPath();
  if (page.kind === 'week') { c.moveTo(cv.width / 2, 80); c.lineTo(cv.width / 2, 330); for (const y of [165, 250]) { c.moveTo(20, y); c.lineTo(cv.width - 20, y); } }
  else if (page.kind === 'month') { for (let i = 0; i <= 5; i++) { c.moveTo(20, 90 + i * 52); c.lineTo(cv.width - 20, 90 + i * 52); } for (let i = 0; i <= 7; i++) { const x = 20 + i * (cv.width - 40) / 7; c.moveTo(x, 90); c.lineTo(x, 350); } }
  else { const n = Math.min(8, (page.data.items || []).length + 2); for (let i = 0; i < n; i++) { c.moveTo(40, 100 + i * 32); c.lineTo(cv.width - 30, 100 + i * 32); } }
  c.globalAlpha = 0.5; c.stroke();
  return cv.toDataURL('image/jpeg', 0.82);
}
async function pageView(id) {
  const page = await store.page(id); if (!page) { location.hash = '#/'; return; }
  if (isArt(page)) { location.replace('#/s/' + id); return; }
  const art = await composeArt(page);
  const bg = h('canvas', { class: 'page-canvas' }); bg.width = W; bg.height = H;
  const c = bg.getContext('2d'); c.drawImage(pagePaper('dots'), 0, 0); if (art) c.drawImage(art, 0, 0);
  const body = h('div', { class: 'ghost live' });
  const wrap = h('div', { class: 'page-wrap flow book-page' }, bg, body);
  const stage = h('div', { class: 'stage scroll' }, wrap);
  let timer;
  const persist = async () => { page.thumb = await plannerThumb(page, art); page.touched = Date.now(); await store.putPage(page); };
  await renderPlanner(body, page, { onchange: () => { clearTimeout(timer); timer = setTimeout(persist, 500); } });
  const fit = () => { const w = Math.min(stage.clientWidth - 16, 620); wrap.style.width = w + 'px'; wrap.style.minHeight = Math.round(w * H / W) + 'px'; wrap.style.backgroundSize = `${w / 20}px ${w / 20}px`; wrap.style.backgroundPosition = `${w / 40}px ${w / 40}px`; body.style.fontSize = w / 36 + 'px'; };
  const ro = new ResizeObserver(fit);
  app.replaceChildren(h('div', { class: 'studio' },
    h('header', { class: 'bar' },
      h('a', { class: 'bar-back', href: '#/' }, svg('M9 5l7 7-7 7', 18), 'המחברת'),
      h('span', { class: 'bar-title' }, titleOf(page)),
      h('div', { class: 'bar-actions' }, h('button', { class: 'icon-btn', 'aria-label': 'מחיקת העמוד', onclick: async () => { if (await confirmSheet('למחוק את העמוד?', 'העמוד וכל מה שכתבת ויצרת בו יימחקו מהמחברת. אי אפשר לשחזר.', 'למחוק')) { clearTimeout(timer); await store.delPage(page.id); location.hash = '#/'; } } }, svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13')))),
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
    current = await openStudio(app, page, { onExit: () => { location.hash = isArt(page) ? '#/' : '#/p/' + page.id; } });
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
