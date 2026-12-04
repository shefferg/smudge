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
  location.hash = (isArt(page) ? '#/s/' : '#/p/') + page.id;
}

// ---------- home: the notebook ----------
async function home() {
  const pages = await store.pages();
  const artCount = pages.filter(isArt).length;
  const thumb = (p) => h('a', { class: 'thumb', href: (isArt(p) ? '#/s/' : '#/p/') + p.id },
    h('span', { class: 'thumb-img' + (p.thumb ? '' : ' empty ' + (p.paper || '')), style: p.thumb ? { backgroundImage: `url(${p.thumb})` } : null }, p.thumb ? null : h('span', {}, titleOf(p))),
    h('span', { class: 'thumb-cap' }, h('i', { class: 'kind-dot ' + (isArt(p) ? 'art' : 'plan') }), titleOf(p)));
  const strip = h('div', { class: 'strip' }, ...pages.map(thumb));
  const empty = h('div', { class: 'empty-card' }, h('b', {}, 'המחברת עוד ריקה'), h('span', {}, 'כמו במחברת אמיתית, מתחילים מהעמוד הראשון. אין נכון ולא נכון.'));
  app.replaceChildren(h('main', { class: 'home' },
    h('header', { class: 'home-head' }, h('div', {}, h('span', { class: 'wordmark' }, 'Smudge'), h('span', { class: 'byline' }, 'מבית Page By Page')),
      h('button', { class: 'icon-btn', 'aria-label': 'על האפליקציה', onclick: about }, svg('M12 17v-6M12 7.5v.5M12 3a9 9 0 100 18 9 9 0 000-18z'))),
    h('div', { class: 'home-meta' }, h('b', {}, 'המחברת שלי'), h('span', {}, pages.length ? `${pages.length} עמודים, ${artCount} מהם יצירה` : '')),
    pages.length ? strip : empty,
    pages.length ? h('div', { class: 'ticks', 'aria-hidden': 'true' }, ...pages.map((p) => h('i', { class: isArt(p) ? 'art' : 'plan' }))) : null,
    pages.length ? h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'kind-dot plan' }), 'עמודי יומן'), h('span', {}, h('i', { class: 'kind-dot art' }), 'עמודי יצירה, בין לבין')) : null,
    h('section', { class: 'next' },
      h('h2', {}, 'העמוד הבא'),
      h('p', { class: 'muted' }, 'ממשיכים מהעמוד הריק הבא, במה שמתאים היום.'),
      h('div', { class: 'next-grid' }, ...KINDS.map((k) => h('button', { class: 'next-btn' + (k.main ? ' main' : '') + (k.dashed ? ' dashed' : ''), onclick: () => createPage(k.id) }, svg(k.d), k.name))))));
  if (pages.length) strip.scrollLeft = -strip.scrollWidth; // RTL: show the newest pages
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
  const wrap = h('div', { class: 'page-wrap flow' }, bg, body);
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
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden && current && current.flush) current.flush(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!location.hash || location.hash === '#/') home(); });
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
