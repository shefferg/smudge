// Smudge: the notebook (home), journal pages, and the way into the creation page.
import { isApp, haptic, onBackButton, platform, saveFile } from './native.js';
import { isLocked, unlock, relock, lockSheet, LOCK } from './lock.js';
import { welcomeView, firstTime } from './welcome.js';
import { sync } from './sync.js';
import { clouds, cloudOf, takeAnswer } from './clouds.js';
import { makeBackup, readBackup, restoreBackup, twinOf, tidy } from './backup.js';
import { h, raw, svg, sheet, closeSheet, toast, NOT_SAVED, confirmSheet, ask } from './ui.js';
import { wheelSheet } from './wheel.js';
import { store, uid, isCover } from './store.js';
import { tr, setLang, getLang, isRtl, deviceLang, dayMonth, LANGS } from './i18n.js';
import { guide, endGuide, resetGuide } from './guide.js';
import { WORKSHOPS, workshop, stepPicture } from './workshops.js';
import { TOOLS, flatOf } from './engine.js';
import { openStudio, warmUp } from './studio.js';
import { renderPlanner, newPlanner, plannerTitle, avoidGlued, MONTHS as MONTHS_HE, LAYOUTS, presetBlocks, sizePlanner, pageRange, eventsSheet } from './planner.js';
import { maskOf } from './engine.js';
import { grainOver } from './textures.js';
import { W, H, mk, pagePaper } from './assets.js';

const app = document.getElementById('app');
let current = null; // the open view, if it needs closing

const KINDS = [
  { id: 'day', name: 'יום', sub: 'משימות ורגעים של יום אחד', d: 'M5 6h14M5 12h14M5 18h9' },
  { id: 'week', name: 'שבוע', sub: 'שבעה ימים ומעקב הרגלים', d: 'M4 5h16v14H4zM4 10h16M4 15h16M12 5v14' },
  { id: 'month', name: 'חודש', sub: 'לוח של חודש שלם', d: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4' },
  { id: 'year', name: 'תכנון שנתי', sub: 'תאריכים לחודשים הבאים', d: 'M3 5h8v6H3zM13 5h8v6h-8zM3 13h8v6H3zM13 13h8v6h-8z' },
  { id: 'art', name: 'עמוד יצירה', sub: 'צבע, קולאז׳ ומילים', d: 'M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z', main: true },
  { id: 'list', name: 'רשימה או מעקב', sub: 'ספרים, רעיונות, הרגלים', d: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01' },
];
const LISTS = ['ספרים לקרוא', 'סדרות וסרטים', 'רעיונות', 'מקומות לטייל', 'מתנות', 'דברים טובים שקרו', 'מידע חשוב', 'רמזים לסיסמאות'];
const isArt = (p) => p.kind === 'art';
const titleOf = (p) => (isArt(p) ? p.title || tr('עמוד יצירה') : plannerTitle(p));
const posKey = () => 'smudge-pos-' + store.journal(); // where each journal was left open

let insertAt = null; // where the next new page goes: null is the end of the notebook, a number is that place from the start
async function createPage(kind, opts) {
  if (kind === 'art' && !opts) return paperSheet();
  if (kind === 'year' && !opts) return yearSheet();
  if (kind === 'month' && !opts) return monthSheet();
  if (kind === 'week' && !opts) return weekSheet();
  if (kind === 'day' && !opts) return daySheet();
  if (kind === 'list' && !opts) return listSheet();
  let made = 0;
  const make = async (o) => {
    const page = { id: uid(), created: Date.now(), kind, paper: kind === 'art' ? o.paper || 'plain' : 'dots' };
    if (kind === 'art') page.title = tr('עמוד יצירה');
    else { page.data = newPlanner(kind, new Date(), o); const look = await store.meta('titlestyle'); if (look) page.data.ts = { ...look };
      if (kind === 'year') { const mk = await store.meta('yearmark'); if (mk) page.data.mark = { ...mk }; }
      if (kind === 'month') { const mk = await store.meta('monthmark'); if (mk) page.data.mark = { ...mk }; }
      if (kind === 'week' && (await store.meta('weekhabits')) === 'off') page.data.noHabits = true; // the habit tracker stays the way it was last left // the title design chosen last
      const lay = LAYOUTS[kind] && (await store.meta('layout-' + kind)), mine = lay === 'mine' && (await store.meta('mylayout-' + kind)); if (mine) page.data.blocks = JSON.parse(JSON.stringify(mine)); else if (lay && lay !== 'mine') page.data.layout = lay; } // a new page takes the layout chosen last time
    if (kind === 'month') { // dates written ahead in a yearly plan arrive on the month's own page
      for (const p of await store.pages()) if (p.kind === 'year') for (const mo of p.data.months) if (mo.y === page.data.y && mo.m === page.data.m) for (const it of mo.items) page.data.cells[it.d] = page.data.cells[it.d] ? `${page.data.cells[it.d]} · ${it.t}` : it.t;
    }
    if (insertAt == null) await store.putPage(page, true); else await store.placePage(page, insertAt + made);
    made++; return page;
  };
  const first = await make(opts || {}), count = (await store.pages()).length;
  if (opts && opts.twice) { const d = new Date(opts.y, opts.m + 6, 1); await make({ y: d.getFullYear(), m: d.getMonth() }); }
  pos = insertAt == null ? count : insertAt + 1; insertAt = null; sessionStorage.setItem(posKey(), pos);
  location.hash = (isArt(first) ? '#/s/' : '#/p/') + first.id;
}
// The month the notebook is in at the place where the new page will go: taken from the nearest dated page before it.
async function contextMonth() {
  const pages = await store.pages(), at = insertAt == null ? pages.length : insertAt;
  for (let i = at - 1; i >= 0; i--) {
    const p = pages[i], d = p.data; if (!d) continue;
    if (p.kind === 'month' || p.kind === 'habits') return new Date(d.y, d.m, 1);
    if (p.kind === 'week') { const [y, m, dd] = d.start.split('-').map(Number), x = new Date(y, m - 1, dd + 3); return new Date(x.getFullYear(), x.getMonth(), 1); }
    if (p.kind === 'day') { const [y, m] = d.date.split('-').map(Number); return new Date(y, m - 1, 1); }
  }
  const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), 1);
}
// Which day to open: a day of the month the notebook is in, and any other month by the arrows.
async function daySheet() {
  const now = new Date(), have = new Set((await store.pages()).filter((p) => p.kind === 'day').map((p) => p.data.date));
  const key = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let month = await contextMonth(), pick = 0;
  const grid = h('div', { class: 'daygrid' }), label = h('b', { class: 'month-name' });
  const choose = () => { // today if it is this month and free; otherwise the day after the last one that has a page
    const y = month.getFullYear(), m = month.getMonth(), n = new Date(y, m + 1, 0).getDate(), free = (d) => d >= 1 && d <= n && !have.has(key(y, m, d));
    let start = now.getFullYear() === y && now.getMonth() === m ? now.getDate() : 1;
    for (let d = n; d >= 1; d--) if (have.has(key(y, m, d))) { start = Math.max(start, d + 1); break; }
    pick = 0; for (let d = start; d <= n; d++) if (free(d)) { pick = d; break; } if (!pick) for (let d = 1; d <= n; d++) if (free(d)) { pick = d; break; }
  };
  const paint = () => {
    const y = month.getFullYear(), m = month.getMonth(), n = new Date(y, m + 1, 0).getDate();
    label.textContent = `${MONTHS_HE[m]} ${y}`;
    grid.replaceChildren(...['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((l) => h('span', {}, l)), ...Array.from({ length: month.getDay() }, () => h('span', {})),
      ...Array.from({ length: n }, (_, i) => { const d = i + 1, taken = have.has(key(y, m, d)); return h('button', { type: 'button', class: (d === pick ? 'on' : '') + (taken ? ' taken' : ''), disabled: taken, title: taken ? 'כבר במחברת' : null, 'aria-pressed': String(d === pick), onclick: () => { pick = d; paint(); } }, taken ? '✓' : String(d)); }));
  };
  const turn = (by) => { month = new Date(month.getFullYear(), month.getMonth() + by, 1); choose(); paint(); };
  choose(); paint();
  sheet('איזה יום?', h('div', { class: 'helpers' },
    h('div', { class: 'month-row' }, h('button', { class: 'icon-btn', 'aria-label': 'החודש הקודם', onclick: () => turn(-1) }, svg('M9 5l7 7-7 7', 20)), label, h('button', { class: 'icon-btn', 'aria-label': 'החודש הבא', onclick: () => turn(1) }, svg('M15 5l-7 7 7 7', 20))),
    grid, have.size ? h('p', { class: 'muted' }, 'ימים עם ✓ כבר נמצאים במחברת.') : null,
    h('button', { class: 'btn primary', onclick: () => { if (!pick) return; closeSheet(); createPage('day', { date: new Date(month.getFullYear(), month.getMonth(), pick, 12).getTime() }); } }, 'לפתוח את היום')));
}
// A tracker for a whole year: one thing, a square for every day, coloured from a short legend.
function ytrackSheet() {
  const now = new Date(), years = [now.getFullYear(), now.getFullYear() + 1]; let year = now.getMonth() >= 10 ? years[1] : years[0];
  const READY = [
    ['הרגל אחד', [{ name: 'כן', c: '#2B9690' }, { name: 'חלקית', c: '#F4B6C6' }]],
    ['איך היה היום', [{ name: 'מצוין', c: '#2B9690' }, { name: 'טוב', c: '#F3CB3C' }, { name: 'רגיל', c: '#F4B6C6' }, { name: 'ככה ככה', c: '#26356B' }]],
    ['זמן ליצירה', [{ name: 'ציור', c: '#D83A6E' }, { name: 'קולאז׳', c: '#E9B04A' }, { name: 'כתיבה', c: '#26356B' }, { name: 'קריאה', c: '#35B8B0' }]],
  ];
  const chips = h('div', { class: 'chips' }), input = h('input', { class: 'field', placeholder: 'או משהו אחר, למשל: ימים שקראתי בהם', maxlength: 30, enterkeyhint: 'done' });
  const paint = () => chips.replaceChildren(...years.map((y) => h('button', { type: 'button', class: 'chip' + (y === year ? ' on' : ''), 'aria-pressed': String(y === year), onclick: () => { year = y; paint(); } }, String(y))));
  const go = (title, legend) => { closeSheet(); createPage('ytrack', { y: year, title: tr(title), legend: legend && legend.map((l) => ({ ...l, name: tr(l.name) })) }); };
  paint();
  sheet('מעקב שנתי', h('form', { class: 'helpers', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) go(t); else input.focus(); } },
    h('p', { class: 'muted' }, 'עמוד אחד לכל השנה: עמודה לכל חודש, ריבוע לכל יום. בוחרים צבע מהמקרא ונוגעים בריבוע. את הצבעים ואת השמות שלהם אפשר לשנות בעמוד עצמו.'),
    h('b', {}, 'איזו שנה?'), chips, h('b', {}, 'אחרי מה עוקבים?'),
    ...READY.map(([title, legend], i) => h('button', { class: 'btn track-btn', type: 'button', onclick: async () => {
      if (i) return go(title, legend);
      const name = await ask('איזה הרגל?', { placeholder: 'למשל: קריאה לפני השינה', ok: 'לפתוח את המעקב' }); if (name) go(name, legend); // the page is named after the habit itself
    } }, h('b', {}, title), h('small', {}, ...legend.map((l) => h('span', {}, h('i', { style: { background: l.c } }), l.name))))),
    input, h('button', { class: 'btn primary', type: 'submit' }, 'לפתוח את המעקב')));
}
// A month of habit tracking, on a page of its own.
async function habitSheet() {
  const base = await contextMonth(), months = Array.from({ length: 12 }, (_, i) => new Date(base.getFullYear(), base.getMonth() + i, 1));
  let pick = 0; const chips = h('div', { class: 'chips' });
  const paint = () => chips.replaceChildren(...months.map((d, i) => h('button', { class: 'chip' + (i === pick ? ' on' : ''), 'aria-pressed': String(i === pick), onclick: () => { pick = i; paint(); } }, `${MONTHS_HE[d.getMonth()]} ${d.getFullYear()}`)));
  paint();
  sheet('מעקב הרגלים חודשי', h('div', { class: 'helpers' },
    h('p', { class: 'muted' }, 'עמוד שלם לחודש אחד: ההרגלים למעלה, הימים לאורך העמוד, ומסמנים ריבוע בכל יום שבו זה קרה.'),
    h('b', {}, 'לאיזה חודש?'), chips,
    h('button', { class: 'btn primary', onclick: () => { closeSheet(); createPage('habits', { y: months[pick].getFullYear(), m: months[pick].getMonth() }); } }, 'לפתוח את המעקב')));
}
// Which week to open: this week, or the next one that has no page yet.
async function weekSheet() {
  const now = new Date(), ctx = await contextMonth(), here = ctx.getFullYear() === now.getFullYear() && ctx.getMonth() === now.getMonth();
  // around today when the notebook is in the current month; otherwise the weeks of the month it is in
  const anchor = here ? now : ctx, sunday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay());
  const weeks = Array.from({ length: 9 }, (_, i) => new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + (i - (here ? 1 : 0)) * 7));
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const have = new Set((await store.pages()).filter((p) => p.kind === 'week').map((p) => p.data.start)), taken = (d) => have.has(key(d));
  const from = here ? 1 : 0; let pick = weeks.findIndex((d, i) => i >= from && !taken(d)); if (pick < 0) pick = from; const chips = h('div', { class: 'chips' });
  const name = (d, i) => { const e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6), r = `\u2066${dayMonth(d.getDate(), d.getMonth() + 1)}–${dayMonth(e.getDate(), e.getMonth() + 1)}\u2069`; return !here ? r : i === 1 ? tr('השבוע · {r}', { r }) : i === 0 ? tr('שבוע שעבר · {r}', { r }) : i === 2 ? tr('שבוע הבא · {r}', { r }) : r; };
  const paint = () => chips.replaceChildren(...weeks.map((d, i) => h('button', { class: 'chip' + (i === pick ? ' on' : ''), disabled: taken(d), 'aria-pressed': String(i === pick), title: taken(d) ? 'כבר במחברת' : null, onclick: () => { pick = i; paint(); } }, taken(d) ? '✓ ' : '', name(d, i))));
  paint();
  sheet('איזה שבוע?', h('div', { class: 'helpers' },
    have.size ? h('p', { class: 'muted' }, 'שבועות עם ✓ כבר נמצאים במחברת.') : null, chips,
    h('button', { class: 'btn primary', onclick: () => { closeSheet(); createPage('week', { date: weeks[pick].getTime() }); } }, 'לפתוח את השבוע')));
}
// Which month to open: the current one, or the next one if the current month already has its page.
async function monthSheet() {
  const now = new Date(), months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  const have = new Set((await store.pages()).filter((p) => p.kind === 'month').map((p) => `${p.data.y}-${p.data.m}`)), taken = (d) => have.has(`${d.getFullYear()}-${d.getMonth()}`);
  let pick = Math.max(0, months.findIndex((d) => !taken(d))); const chips = h('div', { class: 'chips' });
  const paint = () => chips.replaceChildren(...months.map((d, i) => h('button', { class: 'chip' + (i === pick ? ' on' : ''), disabled: taken(d), 'aria-pressed': String(i === pick), title: taken(d) ? 'כבר במחברת' : null, onclick: () => { pick = i; paint(); } }, taken(d) ? '✓ ' : '', `${MONTHS_HE[d.getMonth()]} ${d.getFullYear()}`)));
  paint();
  sheet('איזה חודש?', h('div', { class: 'helpers' },
    have.size ? h('p', { class: 'muted' }, 'חודשים עם ✓ כבר נמצאים במחברת.') : null, chips,
    h('button', { class: 'btn primary', onclick: () => { closeSheet(); createPage('month', { y: months[pick].getFullYear(), m: months[pick].getMonth() }); } }, 'לפתוח את החודש')));
}
// A creation page starts with its paper. The last one chosen is offered first.
const ART_PAPERS = [['plain', 'נייר חלק'], ['dots', 'נקודות'], ['kraft', 'קראפט'], ['black', 'שחור']];
async function paperSheet() {
  const last = (await store.meta('artpaper')) || 'plain';
  sheet('על איזה נייר?', h('div', { class: 'paper-opts' }, ...ART_PAPERS.map(([id, name]) => h('button', { class: `paper-opt ${id}` + (id === last ? ' on' : ''), onclick: () => { closeSheet(); store.setMeta('artpaper', id); createPage('art', { paper: id }); } }, h('span', { class: 'paper-swatch' }), name))));
}
// A yearly plan: six months to a page, starting from any month.
function yearSheet() {
  const now = new Date(), months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  let pick = 0; const chips = h('div', { class: 'chips' });
  const paint = () => chips.replaceChildren(...months.map((d, i) => h('button', { class: 'chip' + (i === pick ? ' on' : ''), 'aria-pressed': String(i === pick), onclick: () => { pick = i; paint(); } }, `${MONTHS_HE[d.getMonth()]} ${d.getFullYear()}`)));
  paint();
  const go = (twice) => { closeSheet(); createPage('year', { y: months[pick].getFullYear(), m: months[pick].getMonth(), twice }); };
  sheet('תכנון שנתי', h('div', { class: 'helpers' },
    h('p', { class: 'muted' }, 'לוח של החודשים הבאים, שישה בעמוד. רושמים בו תאריכים מראש: ימי הולדת, חופשות, אירועים. כשנפתח עמוד של אותו חודש, התאריכים כבר מחכים בו.'),
    h('b', {}, 'מאיזה חודש להתחיל?'), chips,
    h('button', { class: 'btn primary', onclick: () => go(false) }, 'חצי שנה, בעמוד אחד'),
    h('button', { class: 'btn', onclick: () => go(true) }, 'שנה שלמה, בשני עמודים')));
}
// A list: one subject, and a line for each thing in it.
function listSheet() {
  const input = h('input', { class: 'field', placeholder: 'או שם משלך, למשל: מתכונים לנסות', maxlength: 30, enterkeyhint: 'done' });
  const go = (title) => { closeSheet(); createPage('list', { title: tr(title) }); }; // a ready name is written in the journal's language
  sheet('רשימה', h('form', { class: 'helpers', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) go(t); else input.focus(); } },
    h('p', { class: 'muted' }, 'עמוד לנושא אחד שממשיך להתמלא לאורך השנה. מוסיפים שורה אחרי שורה. מי שרוצה יכול לשים סימן לפני שורה (משימה, הערה ועוד).'),
    h('b', {}, 'על מה הרשימה?'),
    h('div', { class: 'chips' }, ...LISTS.map((name) => h('button', { type: 'button', class: 'chip', onclick: () => go(name) }, name))),
    input, h('button', { class: 'btn primary', type: 'submit' }, 'לפתוח את הרשימה'),
    h('b', {}, 'או עמוד מעקב'),
    h('button', { class: 'btn', type: 'button', onclick: () => { closeSheet(); habitSheet(); } }, 'מעקב הרגלים חודשי'),
    h('button', { class: 'btn', type: 'button', onclick: () => { closeSheet(); ytrackSheet(); } }, 'מעקב שנתי: דבר אחד לאורך כל השנה')));
}

// ---------- what is on a page, in two parts: under the journal's writing, and over it ----------
async function parts(page) {
  const stack = page.stack || { layers: [0, 1, 2, 3, 4].map((k) => ({ id: 'L' + k, kind: k })), split: 2 };
  const under = mk(), over = mk(), glued = []; let any = false;
  for (let i = 0; i < stack.layers.length; i++) {
    const blob = flatOf(await store.blob(`${page.id}:${stack.layers[i].id}`)); if (!blob) continue;
    const bmp = await createImageBitmap(blob); any = true;
    (i < stack.split ? under : over).getContext('2d').drawImage(bmp, 0, 0);
    if (stack.layers[i].kind === 2 || stack.layers[i].kind === 4) glued.push(bmp);
  }
  return { under, over, any, mask: maskOf(glued) };
}

// ---------- the cover ----------
const COVERS = [['#26354F', 'כחול לילה'], ['#232326', 'שחור'], ['#5C6B3C', 'זית'], ['#B5727B', 'ורוד עתיק'], ['#2F6F68', 'טורקיז עמוק'], ['#B79367', 'קראפט'], ['#7A2E3A', 'בורדו'], ['#C99A2E', 'חרדל']];
const getCover = async (j) => ({ color: COVERS[0][0], name: tr('היומן שלי'), line: String(new Date().getFullYear()), label: true, band: true, ...((await store.jmeta('cover', j)) || {}) });
async function coverLeaf(onopen) {
  const cv = await getCover(), art = await store.page(store.coverId()); if (art) await freshThumb(art);
  return h('button', { class: 'leaf cover', style: { backgroundColor: cv.color }, 'aria-label': 'כריכת המחברת. נגיעה פותחת אותה', onclick: onopen },
    art && art.thumb ? h('img', { class: 'cover-art', src: art.thumb, alt: '', draggable: 'false' }) : null,
    cv.band ? h('span', { class: 'elastic' }) : null,
    cv.label ? h('span', { class: 'cover-label' }, h('b', {}, 'Smudge'), cv.name ? h('i', {}, cv.name) : null, cv.line ? h('small', {}, cv.line) : null) : null);
}
// Colour, label and band are set here; painting and gluing on the cover happens on the creation page.
async function coverSheet(redraw) {
  const cv = await getCover();
  const keep = async () => { await store.setJmeta('cover', cv); const art = await store.page(store.coverId()); if (art && art.paper !== cv.color) { art.paper = cv.color; await store.putPage(art); } redraw(); };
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
      if (!(await store.page(store.coverId()))) await store.putPage({ id: store.coverId(), j: store.journal(), created: Date.now(), kind: 'art', paper: cv.color, title: tr('הכריכה') });
      closeSheet(); location.hash = '#/s/' + store.coverId();
    } }, 'לצייר ולהדביק על הכריכה'),
    h('p', { class: 'muted' }, 'על הכריכה יוצרים כמו על כל עמוד: צבע, שבלונות, נייר, וואשי, חותמות ומילים.')));
}

// ---------- home: the notebook itself, lying on the desk ----------
// Position in the book: 0 is the cover, 1..n are the pages, n + 1 is the next blank page.
let pos = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The picture of a creation page is kept with the page. If the order of its layers changed after the picture
// was made, the picture is made again here, from the layers as they are stacked now.
async function freshThumb(page) {
  if (!page.stack || !page.thumb) return;
  const sig = JSON.stringify(page.stack.layers.map((l) => l.id)); if (page.thumbSig === sig) return;
  const P = await parts(page), cv = mk(W / 2, H / 2), c = cv.getContext('2d'), cover = isCover(page);
  if (!cover) c.drawImage(pagePaper(page.paper || 'plain'), 0, 0, cv.width, cv.height);
  c.drawImage(P.under, 0, 0, cv.width, cv.height); c.drawImage(P.over, 0, 0, cv.width, cv.height);
  if (!cover) grainOver(c, 0.5);
  page.thumb = cover ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85); page.thumbSig = sig; await store.putPage(page);
}
async function pageFace(page, width) {
  if (isArt(page)) {
    await freshThumb(page);
    return h('div', { class: 'face ' + (page.paper || 'plain') }, page.thumb ? h('img', { src: page.thumb, alt: titleOf(page), draggable: 'false' }) : h('span', { class: 'face-hint' }, 'עמוד ריק'));
  }
  const P = await parts(page), half = (src, paper) => { const cv = h('canvas', {}); cv.width = W / 2; cv.height = H / 2; const c = cv.getContext('2d'); if (paper) c.drawImage(pagePaper('dots'), 0, 0, cv.width, cv.height); c.drawImage(src, 0, 0, cv.width, cv.height); return cv; };
  const body = h('div', { class: 'ghost shown' }); sizePlanner(body, width);
  await renderPlanner(body, page, { readonly: true });
  const face = h('div', { class: 'face' }, half(P.under, true), body, P.any ? h('span', { class: 'over' }, half(P.over)) : null);
  face.room = () => avoidGlued(body, face, P.mask);
  return face;
}
// The choices of a new page always fit on it, also on a phone whose system text is set large.
function fitNext(leaf) {
  const grid = leaf.querySelector('.next-grid'); if (!grid) return;
  const over = () => grid.lastElementChild.offsetTop + grid.lastElementChild.offsetHeight > leaf.clientHeight * 0.965;
  for (const bare of [false, true]) { leaf.classList.toggle('bare', bare); for (let k = 1; k >= (bare ? 0.5 : 0.78); k -= 0.04) { leaf.style.setProperty('--k', k.toFixed(2)); if (!over()) return; } }
}
async function home() {
  warmUp();
  const pages = await store.pages(), n = pages.length;
  if (pos == null) { const saved = sessionStorage.getItem(posKey()); pos = saved == null ? (n ? n : 0) : +saved; }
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
      h('div', { class: 'next-grid' }, ...KINDS.map((k) => h('button', { class: 'next-btn' + (k.main ? ' main' : ''), onclick: () => { if (!swiped) { insertAt = null; createPage(k.id); } } }, svg(k.d), h('b', {}, k.name), h('small', {}, k.sub)))));
    const p = pages[i - 1], face = await pageFace(p, slot.clientWidth || 340);
    const el = h('a', { class: 'leaf', draggable: 'false', href: (isArt(p) ? '#/s/' : '#/p/') + p.id, 'aria-label': tr('{t}. נגיעה פותחת את העמוד', { t: titleOf(p) }), onclick: (e) => { if (swiped) e.preventDefault(); } }, face);
    el.room = face.room; return el;
  }
  let cur = null, seq = 0; // the leaf on show, and a counter so that a newer turn always wins over one still loading
  // depth exists only while a page is in the air (see .book.turning)
  const lift = () => book.classList.add('turning');
  const settle = () => { if (!slot.querySelector('.turn-in, .turn-out') && !(cur && cur.style.transform)) { book.classList.remove('turning'); if (cur) cur.style.transition = ''; } };
  async function show(dir) {
    const my = ++seq; sessionStorage.setItem(posKey(), pos);
    const el = await leafFor(pos); if (my !== seq) return;
    for (const k of [...slot.children]) if (k !== cur) k.remove(); // whatever was still turning is done
    const old = cur; cur = el; if (old && dir) haptic();
    if (old) { old.classList.remove('turn-in'); old.style.transition = ''; }
    if (old && dir) lift();
    if (old && dir > 0) { slot.prepend(el); old.classList.add('turn-out'); old.addEventListener('animationend', () => { old.remove(); settle(); }, { once: true }); }
    else if (old && dir < 0) { old.style.transform = ''; el.classList.add('turn-in'); slot.append(el); el.addEventListener('animationend', () => { old.remove(); el.classList.remove('turn-in'); settle(); }, { once: true }); }
    else { slot.replaceChildren(el); settle(); }
    if (el.room) el.room(); else { fitNext(el); document.fonts.ready.then(() => fitNext(el)); }
    const page = pos >= 1 && pos <= n ? pages[pos - 1] : null;
    label.textContent = pos === 0 ? tr('הכריכה') : page ? tr('עמוד {a} מתוך {n} · {t}', { a: pos, n, t: titleOf(page) }) : tr(n ? 'עמוד חדש, בסוף המחברת' : 'מחברת חדשה');
    prev.disabled = pos === 0; next.disabled = pos === n + 1; corner.hidden = pos === 0 || pos === n + 1;
    mid.replaceChildren(pos === 0 ? h('button', { class: 'btn primary', onclick: () => go(1) }, 'לפתוח את המחברת')
      : page ? h('a', { class: 'btn primary', href: (isArt(page) ? '#/s/' : '#/p/') + page.id }, isArt(page) ? 'ליצור בעמוד' : 'לכתוב בעמוד') : h('span', { class: 'muted' }, 'בוחרים על העמוד'));
    links.replaceChildren(...[
      n ? h('button', { class: 'link-btn lk-index', onclick: indexSheet }, svg('M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z', 16), 'כל העמודים') : null,
      pos === 0 ? h('button', { class: 'link-btn lk-cover', onclick: () => coverSheet(() => { if (pos === 0) show(0); }) }, svg('M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z', 16), 'לעצב את הכריכה') : null,
      pos <= n && n ? h('button', { class: 'link-btn', onclick: addHere }, svg('M12 5v14M5 12h14', 16), pos === 0 ? 'להוסיף עמוד בהתחלה' : 'להוסיף עמוד אחריו') : null,
      page ? h('button', { class: 'link-btn', onclick: moveSheet }, svg('M8 7l-4 4 4 4M4 11h16M16 13l4 4-4 4', 16), 'להזיז או למחוק') : null].filter(Boolean));
    getCover().then((cv) => book.style.setProperty('--cover', cv.color));
    if (wantEvents) { wantEvents = false; eventsSheet(null, () => show(0)); return; } // came here from a search result that is an event
    endGuide();
    if (pos === 0) guide('cover', [['.leaf.cover', 'זאת הכריכה של היומן. נגיעה בה פותחת אותו.'], ['.lk-cover', 'כאן מעצבים את הכריכה: צבע, שם, וגם ציור והדבקות משלך.']]);
    else if (!page) guide('book', [['.leaf.blank .next-grid', 'כאן בוחרים מה יהיה בעמוד החדש: עמוד יצירה חופשי, או עמוד תכנון ליום, לשבוע, לחודש ועוד.'], ['.book-nav', 'מדפדפים עם הכפתורים האלה, או גוררים את הדף כמו במחברת.']]);
    else if (n > 1) guide('index', [['.lk-index', 'כל העמודים במבט אחד, וקפיצה לכל אחד מהם.']]);
  }
  // A new page right here: after the page on show, or first in the notebook when the cover is closed.
  function addHere() {
    const at = pos;
    sheet(at === 0 ? 'עמוד חדש בהתחלה' : tr('עמוד חדש אחרי עמוד {n}', { n: at }), h('div', { class: 'next-grid in-sheet' }, ...KINDS.map((k) => h('button', { class: 'next-btn' + (k.main ? ' main' : ''), onclick: () => { closeSheet(); insertAt = at; createPage(k.id); } }, svg(k.d), h('b', {}, k.name), h('small', {}, k.sub)))));
  }
  function moveSheet() {
    const page = pages[pos - 1], to = async (index) => { closeSheet(); await store.placePage(page, index); pos = clamp(index, 0, n - 1) + 1; sessionStorage.setItem(posKey(), pos); document.removeEventListener('keydown', onKey); await home(); toast(tr('העמוד עכשיו במקום {n}', { n: pos })); };
    const again = async () => { document.removeEventListener('keydown', onKey); await home(); };
    sheet('העמוד הזה', h('div', { class: 'helpers' },
      h('p', { class: 'muted' }, tr('{t} נמצא עכשיו במקום {a} מתוך {n}.', { t: titleOf(page), a: pos, n })),
      h('button', { class: 'btn', disabled: pos === 1, onclick: () => to(0) }, 'לתחילת המחברת'),
      h('button', { class: 'btn', disabled: pos === 1, onclick: () => to(pos - 2) }, 'מקום אחד לכיוון ההתחלה'),
      h('button', { class: 'btn', disabled: pos === n, onclick: () => to(pos) }, 'מקום אחד לכיוון הסוף'),
      h('button', { class: 'btn', disabled: pos === n, onclick: () => to(n - 1) }, 'לסוף המחברת'),
      h('button', { class: 'btn danger', onclick: async () => { closeSheet(); if (!(await confirmSheet('למחוק את העמוד?', tr('{t} וכל מה שיש בו יימחקו מהמחברת. אי אפשר לשחזר.', { t: titleOf(page) }), 'למחוק'))) return; await store.delPage(page.id); pos = Math.max(0, pos - 1); sessionStorage.setItem(posKey(), pos); await again(); toast('העמוד נמחק'); } }, 'למחוק את העמוד')));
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
  // In a left-to-right language it is the other way round.
  const fwd = isRtl() ? 1 : -1;
  let sx = null, sy = 0, dx = 0, dy = 0, t0 = 0;
  const lifted = () => (cur && slot.children.length === 1 ? cur : null);
  slot.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; dx = dy = 0; t0 = e.timeStamp; swiped = false; });
  slot.addEventListener('pointermove', (e) => {
    if (sx == null) return; dx = e.clientX - sx; dy = e.clientY - sy; const leaf = lifted();
    if (Math.abs(dx) > 10) swiped = true;
    if (!leaf || pos === n + 1 || dx * fwd < 6 || Math.abs(dy) > Math.abs(dx) * 1.5) return;
    lift(); leaf.style.transition = ''; leaf.style.transform = `rotateY(${fwd * Math.min(112, ((dx * fwd) / slot.clientWidth) * 150)}deg)`;
  });
  const drop = (e) => {
    if (sx == null) return; sx = null; const leaf = lifted();
    // the last place the finger was seen decides, so a turn still happens when the browser cuts the gesture short
    const far = Math.abs(dx) > Math.max(26, slot.clientWidth * 0.1), flick = Math.abs(dx) > 14 && e.timeStamp - t0 < 260;
    const d = (far || flick) && Math.abs(dx) > Math.abs(dy) ? (dx * fwd > 0 ? 1 : -1) : 0, np = clamp(pos + d, 0, n + 1);
    if (d && np !== pos) { swiped = true; go(d); }
    else if (leaf && leaf.style.transform) { leaf.style.transition = 'transform .18s ease-out'; leaf.style.transform = ''; setTimeout(settle, 240); }
    setTimeout(() => { swiped = false; }, 350);
  };
  slot.addEventListener('pointerup', drop); slot.addEventListener('pointercancel', drop);
  const onKey = (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; if (e.key === 'ArrowLeft') go(fwd); if (e.key === 'ArrowRight') go(-fwd); };
  document.addEventListener('keydown', onKey);
  current = { destroy: async () => document.removeEventListener('keydown', onKey) };
  app.replaceChildren(h('main', { class: 'desk' },
    h('header', { class: 'home-head' }, h('div', {}, h('span', { class: 'wordmark' }, 'Smudge'), h('span', { class: 'byline' }, 'מבית Page By Page')),
      h('span', { class: 'head-actions' }, h('a', { class: 'bar-btn', href: '#/shelf' }, svg('M5 4h4v16H5zM10 4h4v16h-4zM15.5 6.5l3.6-1 3 13.6-3.6 1z', 20), 'היומנים'), h('button', { class: 'bar-btn', onclick: () => eventsSheet(null, () => show(0)) }, svg('M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M7 15h10', 20), 'אירועים וחגים'),
        h('button', { class: 'icon-btn bb-search', 'aria-label': 'חיפוש', title: 'חיפוש', onclick: () => searchSheet(store.journal()) }, svg(GLASS)),
        h('button', { class: 'icon-btn', 'aria-label': 'על האפליקציה', onclick: about }, svg('M12 17v-6M12 7.5v.5M12 3a9 9 0 100 18 9 9 0 000-18z')))),
    book,
    label, h('div', { class: 'book-nav' }, prev, mid, next), links));
  await show(0);
}
const aboutLines = () => [h('p', {}, 'יומן שהוא גם סטודיו: דפי יומן ועמודי יצירה באותה מחברת.'),
  h('p', { class: 'muted' }, isApp ? 'גרסה ראשונה. הכול נשמר במכשיר הזה בלבד, בלי חשבון ובלי ענן. מחיקת האפליקציה תמחק גם את המחברת.' : 'גרסה ראשונה. הכול נשמר במכשיר הזה בלבד, בלי חשבון ובלי ענן. מחיקת נתוני הדפדפן תמחק גם את המחברת.')];
const supportLink = () => h('a', { class: 'btn', href: 'https://shefferg.github.io/smudge/support.html' + (document.documentElement.lang === 'he' ? '' : '#en'), target: '_blank', rel: 'noopener' }, 'עזרה ותמיכה');
const aboutLink = () => h('a', { class: 'btn', href: 'https://adic125.wixsite.com/page-by-page', target: '_blank', rel: 'noopener' }, 'סדנאות Page By Page');
// The Android app, to install by hand. Not shown inside the app itself. The file is replaced when a new app is built.
const APK = { file: 'download/Smudge.apk', version: 50, mb: 12 };
const apkBlock = () => (isApp ? null : h('div', { class: 'apk' },
  h('a', { class: 'btn primary', href: APK.file, download: 'Smudge.apk' }, svg('M12 4v11M7 11l5 5 5-5M5 20h14', 18), 'להוריד לאנדרואיד'),
  h('small', { class: 'muted' }, tr('גרסת ניסיון {v}, {mb}MB. אחרי ההורדה פותחים את הקובץ ומאשרים התקנה ממקור לא ידוע.', { v: APK.version, mb: APK.mb })),
  h('small', { class: 'muted' }, 'האפליקציה נפתחת עם מדף ריק: היומנים שבאתר נשארים באתר.')));
function about() {
  sheet('Smudge', h('div', { class: 'ask' }, ...aboutLines(),
    h('button', { class: 'btn', onclick: async () => { await resetGuide(); closeSheet(); toast('בועיות העזרה יופיעו שוב'); route(); } }, 'להראות שוב את בועיות העזרה'), apkBlock(), supportLink(), aboutLink()));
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
  else if (page.kind === 'year') { for (let i = 0; i <= 3; i++) { c.moveTo(20, 80 + i * 108); c.lineTo(cv.width - 20, 80 + i * 108); } c.moveTo(cv.width / 2, 80); c.lineTo(cv.width / 2, 404); }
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
  let timer, gone = false; // once the page is deleted nothing may save it again
  const persist = async () => { if (gone) return; try { page.thumb = await plannerThumb(page, P); page.touched = Date.now(); await store.putPage(page); } catch (err) { console.error('not saved', err); toast(NOT_SAVED); clearTimeout(timer); timer = setTimeout(persist, 6000); } };
  let editing = null; // while the page is being arranged: { sel: the chosen block }
  const barTitle = h('span', { class: 'bar-title' }, titleOf(page));
  const draw = () => renderPlanner(body, page, { onchange: () => { clearTimeout(timer); timer = setTimeout(persist, 500); barTitle.textContent = titleOf(page); }, onrender: room, edit: editing });
  await draw();
  // dates written ahead in a yearly plan can be pulled into the month's own page at any time
  const pull = h('button', { class: 'pull-btn', hidden: true });
  const waiting = async () => { const out = []; if (page.kind !== 'month') return out;
    for (const p of await store.pages()) if (p.kind === 'year') for (const mo of p.data.months) if (mo.y === page.data.y && mo.m === page.data.m) for (const it of mo.items) if (!(page.data.cells[it.d] || '').includes(it.t)) out.push(it);
    return out; };
  const checkPull = async () => { const w = await waiting(); pull.hidden = !w.length; pull.textContent = w.length === 1 ? tr('יש תאריך אחד בתכנון השנתי. למשוך לחודש') : tr('יש {n} תאריכים בתכנון השנתי. למשוך לחודש', { n: w.length }); };
  pull.addEventListener('click', async () => { for (const it of await waiting()) page.data.cells[it.d] = page.data.cells[it.d] ? `${page.data.cells[it.d]} · ${it.t}` : it.t; await persist(); await draw(); checkPull(); toast('התאריכים נוספו לחודש'); });
  checkPull();
  const clone = (x) => JSON.parse(JSON.stringify(x));
  async function layoutSheet() {
    const opts = h('div', { class: 'layout-opts' }), d = page.data, mine = await store.meta('mylayout-' + page.kind);
    const cur = () => (d.blocks ? 'custom' : d.layout || LAYOUTS[page.kind][0][0]);
    const paint = () => opts.replaceChildren(...[
      ...LAYOUTS[page.kind].map(([lid, name, path]) => h('button', { class: 'layout-opt' + (lid === cur() ? ' on' : ''), 'aria-pressed': String(lid === cur()), onclick: async () => { d.layout = lid; delete d.blocks; store.setMeta('layout-' + page.kind, lid); paint(); await draw(); persist(); } }, svg(path, 54), h('span', {}, name))),
      mine ? h('button', { class: 'layout-opt', onclick: async () => { d.blocks = clone(mine); store.setMeta('layout-' + page.kind, 'mine'); closeSheet(); await draw(); persist(); } }, svg('M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.300l6-.7z', 54), h('span', {}, 'הפריסה שלי')) : null].filter(Boolean));
    paint();
    const habits = page.kind !== 'week' || d.blocks ? null : (() => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(!d.noHabits), onclick: async () => { d.noHabits = !d.noHabits; store.setMeta('weekhabits', d.noHabits ? 'off' : 'on'); b.setAttribute('aria-checked', String(!d.noHabits)); await draw(); persist(); } }, h('span', {}, h('b', {}, 'מעקב הרגלים'), h('small', {}, 'הטבלה השחורה בתחתית השבוע')), h('span', { class: 'switch' })); return b; })();
    const marks = page.kind !== 'year' ? null : h('div', { class: 'helpers' });
    if (marks) {
      const setM = async (patch) => { d.mark = { ...(d.mark || {}), ...patch }; store.setMeta('yearmark', d.mark); paintM(); await draw(); persist(); };
      const paintM = () => { const mk = d.mark || {};
        marks.replaceChildren(h('b', {}, 'המספרים של תאריכים שיש בהם משהו'), h('small', { class: 'muted' }, 'חל על המספר בלוח הקטן ועל המספר שכתוב ליד התאריך.'),
          h('div', { class: 'ev-colors wrap' }, h('button', { class: 'ev-color plain' + (!mk.c ? ' on' : ''), 'aria-pressed': String(!mk.c), onclick: () => setM({ c: '' }) }, 'כמו עכשיו'),
            ...['#1E1D1C', '#D83A6E', '#2B9690', '#26356B', '#E9B04A', '#9C8CC8', '#E8532E'].map((c) => h('button', { class: 'ev-color' + (mk.c === c ? ' on' : ''), style: { background: c }, 'aria-label': 'צבע', 'aria-pressed': String(mk.c === c), onclick: () => setM({ c }) }))),
          h('div', { class: 'chips' }, ...[['', 'עובי רגיל'], ['700', 'מודגש'], ['800', 'עבה']].map(([w, nm]) => h('button', { class: 'chip' + ((mk.w || '') === w ? ' on' : ''), 'aria-pressed': String((mk.w || '') === w), onclick: () => setM({ w }) }, nm)))); };
      paintM();
    }
    const nums = page.kind !== 'month' ? null : h('div', { class: 'helpers' });
    if (nums) {
      const COLS = ['#D83A6E', '#2B9690', '#26356B', '#E9B04A', '#9C8CC8', '#E8532E'];
      const setN = async (patch) => { d.mark = { ...(d.mark || {}), ...patch }; store.setMeta('monthmark', d.mark); paintN(); await draw(); persist(); };
      const paintN = () => { const k = d.mark || {};
        nums.replaceChildren(h('b', {}, 'צבע המספרים בחודש'),
          h('div', { class: 'ev-colors wrap' }, h('button', { class: 'ev-color plain' + (!k.c ? ' on' : ''), 'aria-pressed': String(!k.c), onclick: () => setN({ c: '' }) }, 'שחור'),
            ...COLS.map((c) => h('button', { class: 'ev-color' + (k.c === c ? ' on' : ''), style: { background: c }, 'aria-label': 'צבע', 'aria-pressed': String(k.c === c), onclick: () => setN({ c }) })),
            h('button', { class: 'ev-color any' + (k.c && !COLS.includes(k.c) ? ' on' : ''), 'aria-label': 'גלגל הצבעים', title: 'גלגל הצבעים', onclick: () => wheelSheet(k.c || COLS[0], async (c) => { await setN({ c }); layoutSheet(); }, layoutSheet) }, h('i', { class: 'mix-wheel' }))),
          k.c ? h('div', { class: 'chips' }, ...[[false, 'כל המספרים'], [true, 'רק ימים שיש בהם משהו']].map(([only, nm]) => h('button', { class: 'chip' + (!!k.only === only ? ' on' : ''), 'aria-pressed': String(!!k.only === only), onclick: () => setN({ only }) }, nm))) : ''); };
      paintN();
    }
    sheet('איך העמוד בנוי', h('div', { class: 'helpers' },
      h('p', { class: 'muted' }, d.blocks ? 'העמוד הזה סודר ביד. בחירה באחת הפריסות המוכנות תחליף את הסידור. מה שכתוב נשאר.' : 'בוחרים פריסה מוכנה, או מסדרים לבד. מה שכתוב בעמוד נשאר.'),
      opts, habits, marks, nums,
      h('button', { class: 'btn primary', onclick: () => { closeSheet(); arrange(true); } }, 'לסדר את העמוד בעצמי')));
  }
  // Arranging by hand: every part of the page can be moved and stretched from dot to dot, removed, or joined by new parts.
  const editBar = h('div', { class: 'edit-bar', hidden: true });
  async function arrange(on) {
    editing = on ? { sel: -1 } : null; editBar.hidden = !on; fab.hidden = on; wrap.classList.toggle('arranging', on);
    await draw(); if (!on) persist();
  }
  function addPart() {
    const d = page.data;
    // the first empty stretch of the page that can hold the new part
    const spot = (sizes) => { for (const [w, hh] of sizes) for (let y = 2; y <= 27 - hh; y++) for (const x of [0, 10]) if (x + w <= 19 && !d.blocks.some((b) => x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + hh)) return { x, y, w, h: hh }; return { x: 0, y: 3, w: sizes[0][0], h: sizes[0][1] }; };
    const put = async (b) => { closeSheet(); d.blocks.push(b); editing.sel = d.blocks.length - 1; await draw(); persist(); };
    sheet('חלק חדש בעמוד', h('div', { class: 'helpers' },
      h('button', { class: 'btn', onclick: async () => { closeSheet(); const t = await ask('שם הרשימה', { placeholder: 'למשל: לקנות, רעיונות, תודות', ok: 'להוסיף לעמוד' }); if (t) put({ t: 'box', ...spot([[9, 6], [9, 4], [9, 3], [9, 2]]), list: 'x:' + uid(), title: t, frame: 'box' }); } }, 'רשימה משלי'),
      h('button', { class: 'btn', onclick: () => put({ t: 'free', ...spot([[9, 6], [9, 4], [9, 3], [9, 2]]), frame: 'box' }) }, 'מסגרת ריקה, מקום ליצירה'),
      page.kind === 'list' || d.blocks.some((b) => b.t === 'habits') ? null : h('button', { class: 'btn', onclick: () => put({ t: 'habits', ...spot([[19, 3], [9, 3]]) }) }, 'מעקב הרגלים שבועי'),
      page.kind !== 'day' || d.blocks.some((b) => b.t === 'hours') ? null : h('button', { class: 'btn', onclick: () => put({ t: 'hours', ...spot([[9, 16]]) }) }, 'היום לפי שעות'),
      h('p', { class: 'muted' }, 'החלק נכנס למקום פנוי בעמוד, ואז גוררים אותו ומותחים מהפינה.')));
  }
  editBar.append(
    h('span', { class: 'edit-hint' }, 'גוררים חלק כדי להזיז. העיגול בפינה מותח אותו.'),
    h('button', { class: 'btn', onclick: addPart }, '+ חלק'),
    h('button', { class: 'btn', onclick: async () => { delete page.data.blocks; editing.sel = -1; await draw(); persist(); toast('חזרה לפריסה המוכנה'); } }, 'איפוס'),
    h('button', { class: 'btn', onclick: async () => { await store.setMeta('mylayout-' + page.kind, clone(page.data.blocks)); await store.setMeta('layout-' + page.kind, 'mine'); toast('נשמר. עמודים חדשים מהסוג הזה ייפתחו כך'); } }, 'לשמור כפריסה שלי'),
    h('button', { class: 'btn primary', onclick: () => arrange(false) }, 'סיום'));
  const fab = h('a', { class: 'fab', href: '#/s/' + id }, svg('M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z'), 'ליצור על העמוד');
  const fit = () => { const w = Math.floor(Math.min(stage.clientWidth - 16, Math.max(620, Math.min(820, (innerHeight - 170) / 1.4)))); wrap.style.width = w + 'px'; wrap.style.height = Math.round(w * H / W) + 'px'; wrap.style.backgroundSize = `${w / 20}px ${w / 20}px`; wrap.style.backgroundPosition = `${w / 40}px ${w / 40}px`; sizePlanner(body, w); room(); };
  const ro = new ResizeObserver(fit);
  app.replaceChildren(h('div', { class: 'studio' },
    h('header', { class: 'bar' },
      h('a', { class: 'bar-back', href: '#/' }, svg('M9 5l7 7-7 7', 18), 'המחברת'),
      barTitle,
      h('div', { class: 'bar-actions' }, pageRange(page) ? h('button', { class: 'bar-btn', onclick: () => eventsSheet(pageRange(page), draw) }, svg('M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M7 15h10', 20), 'אירועים') : null, LAYOUTS[page.kind] ? h('button', { class: 'bar-btn bb-layout', onclick: layoutSheet }, svg('M4 4h16v16H4zM4 10h16M12 10v10', 20), 'פריסה') : null, h('button', { class: 'bar-btn', onclick: async () => { if (await confirmSheet('למחוק את העמוד?', 'העמוד וכל מה שכתבת ויצרת בו יימחקו מהמחברת. אי אפשר לשחזר.', 'למחוק')) { gone = true; clearTimeout(timer); await store.delPage(page.id); location.hash = '#/'; } } }, svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 20), 'מחיקה'))),
    pull, stage, fab, editBar));
  ro.observe(stage); fit();
  if (!page.thumb) persist();
  current = { destroy: async () => { ro.disconnect(); clearTimeout(timer); await persist(); } };
  guide('page', [['.pl-addline, .pl-add, .pl-item', 'נגיעה בשורה או ב-+ פותחת מקום לכתוב.'], ['.bb-layout', 'כאן משנים את מבנה העמוד: פריסה מוכנה, או סידור משלך.'], ['.fab', 'רוצה לצייר או להדביק על העמוד הזה? מכאן.']]);
}

// ---------- search: everything written in the journals ----------
const GLASS = 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20';
let wantEvents = false;
// Every piece of writing on a page: [{ text, where, head }]. head: the page's own title. where: the day or date it stands under.
function textsOf(page) {
  const out = [], seen = new Set(), d = page.data || {};
  const add = (text, where, head) => { if (typeof text !== 'string') return; const t = text.trim(); if (!t || /^#[0-9a-f]{3,8}$/i.test(t) || seen.has(t + '|' + (where || ''))) return; seen.add(t + '|' + (where || '')); out.push({ text: t, where, head }); };
  const walk = (v, where) => {
    if (Array.isArray(v)) return v.forEach((x) => walk(x, where));
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'ts' || k === 'mark') continue; // the look of things, not writing
      if (typeof x === 'string') { if (k === 't' || k === 'title' || k === 'name' || k === 'text') add(x, where); } else walk(x, where);
    }
  };
  add(titleOf(page), null, true);
  for (const w of page.words || []) add(w);
  if (isArt(page)) return out;
  const rest = { ...d };
  if (page.kind === 'week' && Array.isArray(d.days)) { d.days.forEach((list, i) => walk(list, i === 5 ? tr('שישי ושבת') : tr('יום {d}', { d: tr(['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'][i]) }))); delete rest.days; }
  if (page.kind === 'month' && d.cells) { for (const [day, v] of Object.entries(d.cells)) { const at = tr('{d} ב{m}', { d: day, m: MONTHS_HE[d.m] }); if (typeof v === 'string') add(v, at); else walk(v, at); } delete rest.cells; }
  if (page.kind === 'year' && Array.isArray(d.months)) { for (const mo of d.months) for (const it of mo.items || []) { if (typeof it.d === 'number') add(it.t, tr('{d} ב{m}', { d: it.d, m: MONTHS_HE[mo.m] })); else walk(it, `${MONTHS_HE[mo.m]} ${mo.y}`); } delete rest.months; }
  if (d.hours) { for (const [hr, v] of Object.entries(d.hours)) { if (typeof v === 'string') add(v, `${hr}:00`); else walk(v, `${hr}:00`); } delete rest.hours; }
  walk(rest);
  return out;
}
const plain = (s) => s.toLowerCase().replace(/[\u0591-\u05C7]/g, ''); // without case and without vowel points
// journal: the id of the journal the search starts in, or null for all of them.
async function searchSheet(journal) {
  const list = (await store.journals()).filter((j) => !isLocked(j)), pages = await store.allPages(), index = [];
  for (const j of list) {
    const order = (await store.jmeta('order', j.id)) || [];
    const mine = pages.filter((p) => !isCover(p) && (p.j || 'main') === j.id).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    mine.forEach((page, n) => { for (const t of textsOf(page)) index.push({ j, page, n: n + 1, ...t, key: plain(t.text) }); });
    for (const ev of (await store.jmeta('events', j.id)) || []) if (ev.t) index.push({ j, ev, text: ev.t, key: plain(ev.t) });
  }
  let scope = journal && list.some((j) => j.id === journal) ? journal : 'all', timer = 0;
  const input = h('input', { class: 'field', type: 'search', enterkeyhint: 'search', autocomplete: 'off', placeholder: 'למשל: תשלום, יום הולדת, ספרים', 'aria-label': 'מה לחפש' });
  const chips = h('div', { class: 'chips' }), found = h('div', { class: 'found', 'aria-live': 'polite' });
  const paintChips = () => chips.replaceChildren(...(journal && list.length > 1 ? [[journal, 'היומן הזה'], ['all', 'כל היומנים']] : []).map(([id, name]) => h('button', { type: 'button', class: 'chip' + (scope === id ? ' on' : ''), 'aria-pressed': String(scope === id), onclick: () => { scope = id; paintChips(); look(); } }, name)));
  const marked = (text, words) => { // the text with the first found word lit
    const low = text.toLowerCase(), w = words.find((x) => low.includes(x)); if (!w) return [raw(text)];
    const at = low.indexOf(w), from = Math.max(0, at - 40);
    return [raw((from ? '…' : '') + text.slice(from, at)), h('mark', {}, raw(text.slice(at, at + w.length))), raw(text.slice(at + w.length, at + w.length + 70) + (text.length > at + w.length + 70 ? '…' : ''))];
  };
  const go = async (hit) => {
    closeSheet(); await enter(hit.j);
    if (hit.ev) { wantEvents = true; return goBook(); }
    if (isArt(hit.page)) { pos = hit.n; sessionStorage.setItem(posKey(), pos); return goBook(); }
    location.hash = '#/p/' + hit.page.id;
  };
  function look() {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    if (!words.length || words.join('').length < 2) { found.replaceChildren(h('p', { class: 'muted' }, 'מחפש בכל מה שכתוב: כותרות של עמודים, שורות ברשימות, ימים, תאריכים ואירועים.')); return; }
    const hits = index.filter((e) => (scope === 'all' || e.j.id === scope) && words.every((w) => e.key.includes(w)));
    if (!hits.length) { found.replaceChildren(h('p', { class: 'muted' }, tr('לא נמצא "{q}".', { q: input.value.trim() }))); return; }
    const groups = new Map(); // one row for each page, and one for the events of each journal
    for (const e of hits) { const k = e.ev ? 'ev:' + e.j.id : e.page.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    const rows = [], many = scope === 'all' && list.length > 1; let last = null;
    for (const g of [...groups.values()].slice(0, 60)) {
      const e = g[0];
      if (many && e.j.id !== last) { last = e.j.id; rows.push(h('h3', { class: 'found-j', dir: 'auto' }, raw(e.j.name))); }
      const lines = g.filter((x) => !x.head);
      rows.push(h('button', { class: 'found-row', onclick: () => go(e) },
        e.ev ? h('span', { class: 'found-ev' }, svg('M4 6h16v14H4zM4 10h16M9 3v4M15 3v4', 22)) : e.page.thumb ? h('img', { src: e.page.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'found-ev' }),
        h('span', { class: 'found-text' },
          h('b', {}, ...(e.ev ? [tr('אירועים')] : g.some((x) => x.head) ? marked(titleOf(e.page), words) : [titleOf(e.page)]), e.ev ? null : h('small', {}, tr('עמוד {n}', { n: e.n }))),
          ...(e.ev ? g : lines).slice(0, 4).map((x) => h('span', { class: 'found-line' }, x.ev && x.ev.from ? h('i', {}, ltrDate(x.ev.from) + ' ') : x.where ? h('i', {}, x.where + ' · ') : null, ...marked(x.text, words))),
          (e.ev ? g : lines).length > 4 ? h('small', {}, tr('ועוד {n}', { n: (e.ev ? g : lines).length - 4 })) : null)));
    }
    found.replaceChildren(h('small', { class: 'muted' }, hits.length === 1 ? 'נמצא מקום אחד' : tr('נמצאו {n} מקומות', { n: hits.length })), ...rows);
  }
  const ltrDate = (iso) => { const [, m, dd] = iso.split('-').map(Number); return '\u2066' + dayMonth(dd, m) + '\u2069'; };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(look, 140); });
  paintChips(); look();
  sheet('חיפוש', h('form', { class: 'helpers search', onsubmit: (e) => { e.preventDefault(); look(); input.blur(); } }, input, chips, found));
  setTimeout(() => input.focus(), 60);
}

// ---------- the shelf: every journal on this device, and the way to open a new one ----------
const journalOf = (page) => (isCover(page) ? (page.id === 'cover' ? 'main' : page.id.slice(6)) : page.j || 'main');
async function enter(j) { // make a journal the open one: its pages, its language, its direction
  store.use(j.id); setLang(j.lang);
  if ((await store.meta('journal')) !== j.id) { await store.setMeta('journal', j.id); pos = null; }
}
async function shelf() {
  const list = await store.journals(), last = await store.meta('journal'), was = list.find((j) => j.id === last) || list[0];
  setLang(was ? was.lang : deviceLang());
  const cards = await Promise.all(list.map(async (j) => {
    const cv = await getCover(j.id), art = await store.page(store.coverId(j.id)), n = await store.countPages(j.id);
    const lang = (LANGS.find((l) => l.id === j.lang) || LANGS[0]).name;
    return h('div', { class: 'shelf-item' },
      h('button', { class: 'shelf-book', style: { backgroundColor: cv.color }, 'aria-label': tr('היומן {n}. נגיעה פותחת אותו', { n: j.name }), onclick: async () => { if (!(await unlock(j, () => dropJournal(j)))) return; await enter(j); goBook(); } },
        art && art.thumb ? h('img', { class: 'cover-art', src: art.thumb, alt: '', draggable: 'false' }) : null,
        cv.band ? h('span', { class: 'elastic' }) : null,
        cv.label ? h('span', { class: 'cover-label' }, h('b', {}, 'Smudge'), cv.name ? h('i', {}, cv.name) : null, cv.line ? h('small', {}, cv.line) : null) : null,
        j.lock ? h('span', { class: 'shelf-lock', title: 'נעול בסיסמה' }, svg(LOCK, 18)) : null),
      h('div', { class: 'shelf-meta' },
        h('span', {}, h('b', { dir: 'auto' }, raw(j.name)), h('small', {}, `${lang} · ${n === 0 ? tr('ריק') : n === 1 ? tr('עמוד אחד') : tr('{n} עמודים', { n })}`)),
        h('button', { class: 'icon-btn shelf-more', title: 'אפשרויות', 'aria-label': tr('אפשרויות ליומן {n}', { n: j.name }), onclick: async () => { if (await unlock(j, () => dropJournal(j))) journalSheet(j, list); } }, svg('M5 12h.01M12 12h.01M19 12h.01', 22, 'stroke-width="3"'))));
  }));
  // Three tabs, each of them one screen: what does not fit is on the next leaf, so nothing here scrolls.
  const tab = SHELF_TABS.find((t) => t.hash === location.hash) || SHELF_TABS[0];
  const area = h('div', { class: 'leafed' }), nav = h('div', { class: 'leafed-nav' });
  const body = tab.id === 'about' ? [h('div', { class: 'about-tab' }, h('span', { class: 'wordmark' }, 'Smudge'), ...aboutLines(), h('a', { class: 'btn', href: '#/welcome' }, 'הרעיון שמאחורי Smudge'), apkBlock(), supportLink(), aboutLink())]
    : [tab.id === 'journals' && !list.length ? h('p', { class: 'shelf-empty' }, 'עוד אין כאן יומן. פותחים אחד, ומתחילים.') : null, area, nav];
  app.replaceChildren(h('main', { class: 'desk shelf' },
    h('header', { class: 'home-head' }, h('div', {}, h('span', { class: 'wordmark' }, 'Smudge'), h('span', { class: 'byline' }, 'מבית Page By Page')),
      h('span', { class: 'head-actions' }, h('button', { class: 'bar-btn', onclick: backupSheet }, svg('M4 14v5h16v-5M12 15V4M8 8l4-4 4 4', 20), 'גיבוי'), list.length ? h('button', { class: 'bar-btn', onclick: () => searchSheet(null) }, svg(GLASS, 20), 'חיפוש') : null)),
    // On a phone these are the tab bar at the bottom of the screen; switching tabs is not a step to go back to.
    h('nav', { class: 'shelf-tabs' }, ...SHELF_TABS.map((t) => h('a', { class: 'shelf-tab' + (t === tab ? ' on' : ''), href: t.hash, 'aria-current': t === tab ? 'page' : null,
      onclick: (e) => { e.preventDefault(); if (t === tab) return; haptic(); location.replace(t.hash); } }, svg(t.icon, 26), h('span', { class: 'tab-name' }, t.name)))),
    h('section', { class: 'shelf-panel' }, ...body)));
  if (tab.id === 'journals') {
    const fresh = h('button', { class: 'shelf-new', onclick: () => newJournalSheet(list) }, svg('M12 5v14M5 12h14', 30), h('b', {}, 'יומן חדש'));
    leafed(tab, area, nav, cards, () => 54, fresh);
  } else if (tab.id === 'workshops') {
    leafed(tab, area, nav, WORKSHOPS.map((w) => h('a', { class: 'ws-card', href: '#/w/' + w.id },
      h('span', { class: 'ws-face' }, h('img', { src: stepPicture(w, undefined, getLang()), alt: '', draggable: 'false' }), w.film ? h('i', { class: 'ws-play' }, svg('M8 5l11 7-11 7z', 16)) : null),
      h('span', { class: 'ws-text' }, h('b', {}, w.title), h('small', { class: 'ws-len' }, tr('{m} דקות · {n} צעדים', { m: w.minutes, n: w.steps.length }))))), () => 74, null, 84);
  }
}
const SHELF_TABS = [
  { id: 'journals', hash: '#/shelf', name: 'היומנים שלי', at: 0, icon: 'M5 4h4v16H5zM10 4h4v16h-4zM15.5 6.5l3.6-1 3 13.6-3.6 1z' },
  { id: 'workshops', hash: '#/workshops', name: 'סדנאות', at: 0, icon: 'M19 4c-4 4-7 7-9 10M10 14c-4-1-7 2-6 6 4 0 7-2 6-6z' },
  { id: 'about', hash: '#/about', name: 'אודות', at: 0, icon: 'M12 17v-6M12 7.5v.5M12 3a9 9 0 100 18 9 9 0 000-18z' }];
// Cards laid out to fill the area without going over it. `under`: the height of the writing under a card.
// `last`: a card that closes every leaf. tab.at remembers the first card shown, so a resize or a return keeps the place.
function leafed(tab, area, nav, cards, under, last, least = 118) { // least: smaller than this and a card cannot be read
  const extra = last ? 1 : 0;
  const lay = () => {
    const w = area.clientWidth, hh = area.clientHeight; if (!w || !hh) return;
    const gap = w < 480 ? 16 : 22, need = cards.length + extra, low = hh < 260, side = low ? 118 : 0, below = low ? 0 : under(); let best = null; // low: a phone on its side, where the writing goes beside the card
    area.classList.toggle('low', low);
    for (let cols = 1; cols <= 7; cols++) for (let rows = 1; rows <= 4; rows++) {
      const size = Math.floor(Math.min(210, (w - gap * (cols - 1)) / cols - side, ((hh - 8 - gap * (rows - 1)) / rows - below) / 1.4)), holds = Math.min(need, cols * rows);
      if (size < 40 || cols * rows < 1 + extra) continue;
      const ok = size >= (low ? 84 : least);
      if (!best || (ok && !best.ok) || (ok === best.ok && (ok ? holds > best.holds || (holds === best.holds && size > best.size) : size > best.size))) best = { cols, size, holds, ok, room: cols * rows };
    }
    if (!best) return;
    const per = Math.max(1, best.room - extra), leaves = Math.max(1, Math.ceil(cards.length / per)), leaf = Math.min(leaves - 1, Math.floor(tab.at / per));
    area.style.gridTemplateColumns = `repeat(${best.cols}, ${best.size + side}px)`; area.style.setProperty('--card', best.size + 'px'); area.style.gap = gap + 'px';
    area.replaceChildren(...cards.slice(leaf * per, (leaf + 1) * per), ...(last ? [last] : []));
    const go = (d) => { const to = leaf + d; if (to < 0 || to >= leaves) return; haptic(); tab.at = to * per; lay(); };
    area.turn = go;
    nav.hidden = leaves < 2;
    nav.replaceChildren(
      h('button', { class: 'turn-btn', disabled: leaf === 0, onclick: () => go(-1) }, svg('M9 5l7 7-7 7', 18), 'הקודם'),
      h('span', { 'aria-live': 'polite' }, tr('{a} מתוך {n}', { a: leaf + 1, n: leaves })),
      h('button', { class: 'turn-btn', disabled: leaf === leaves - 1, onclick: () => go(1) }, 'הבא', svg('M15 5l-7 7 7 7', 18)));
  };
  let x0 = null, y0 = 0;
  area.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  area.addEventListener('touchend', (e) => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) area.turn?.((dx > 0) === isRtl() ? 1 : -1); });
  nav.hidden = cards.length < 2; nav.style.minHeight = '44px';
  new ResizeObserver(lay).observe(area); lay();
}
// ---------- a workshop: read it through, then do it on a page of a journal ----------
async function workshopView(id) {
  const w = workshop(id); if (!w) { location.hash = '#/workshops'; return; }
  const list = await store.journals(), last = await store.meta('journal'), was = list.find((j) => j.id === last) || list[0];
  setLang(was ? was.lang : deviceLang());
  const lang = getLang(), names = [...new Set(w.steps.filter((st) => st.set && st.set.tool).map((st) => tr(TOOLS[st.set.tool.split(':')[0]].name)))];
  const media = (st, n) => (st.video
    ? h('video', { class: 'ws-pic tall', src: st.video.src, poster: st.video.poster || null, controls: true, muted: true, loop: true, playsinline: true, preload: 'none' })
    : h('img', { class: 'ws-pic', src: stepPicture(w, n, lang), alt: '', loading: n ? 'lazy' : 'eager' }));
  // a step of a workshop that sets up the journal itself opens the matching kind of page
  const open = async (what) => {
    const all = await store.journals();
    if (what === 'journal' || !all.length) return newJournalSheet(all);
    const go = async (j) => { closeSheet(); if (!(await unlock(j))) return; await enter(j); pos = (await store.pages()).length + 1; sessionStorage.setItem(posKey(), pos); ({ year: yearSheet, list: listSheet, art: paperSheet })[what](); };
    if (all.length === 1) return go(all[0]);
    sheet('באיזה יומן?', h('div', { class: 'helpers' }, ...all.map((j) => h('button', { class: 'btn', dir: 'auto', onclick: () => go(j) }, j.name))));
  };
  const doable = w.steps.some((st) => st.set);
  const start = async () => {
    const all = await store.journals();
    if (!all.length) { toast('קודם פותחים יומן. הסדנה תחכה כאן.'); newJournalSheet(all); return; }
    const go = async (j) => {
      closeSheet(); if (!(await unlock(j))) return; await enter(j);
      let page = { id: uid(), created: Date.now(), kind: 'art', paper: w.paper, title: tr(w.title), lesson: { id: w.id, step: 0 } };
      if (w.page === 'month') { // a month page of its own: this month, or the first one after it that the journal does not have yet
        const now = new Date(), have = (await store.pages()).filter((p) => p.kind === 'month').map((p) => p.data.y * 12 + p.data.m); let k = now.getFullYear() * 12 + now.getMonth(); while (have.includes(k)) k++;
        page = { id: page.id, created: page.created, kind: 'month', paper: 'dots', data: newPlanner('month', now, { y: Math.floor(k / 12), m: k % 12 }), lesson: page.lesson };
        const look = await store.meta('titlestyle'); if (look) page.data.ts = { ...look };
      }
      await store.putPage(page, true); pos = (await store.pages()).length; sessionStorage.setItem(posKey(), pos);
      location.hash = '#/s/' + page.id;
    };
    if (all.length === 1) return go(all[0]);
    sheet('באיזה יומן?', h('div', { class: 'helpers' }, h('p', { class: 'muted' }, 'הסדנה תיפתח על עמוד חדש בסוף היומן.'), ...all.map((j) => h('button', { class: 'btn', dir: 'auto', onclick: () => go(j) }, j.name))));
  };
  const startBtn = () => h('button', { class: 'btn primary ws-start', onclick: start }, svg('M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3', 18), 'לעשות את זה ביומן שלי');
  app.replaceChildren(h('main', { class: 'ws-view' },
    h('header', { class: 'bar' }, h('a', { class: 'bar-back', href: '#/workshops' }, svg('M9 5l7 7-7 7', 18), 'סדנאות'), h('span', { class: 'bar-title' }, w.title), h('div', { class: 'bar-actions' })),
    h('div', { class: 'ws-scroll' },
      h('section', { class: 'ws-hero' },
        w.film ? h('video', { class: 'ws-pic tall', src: `workshops/media/${w.id}.mp4`, poster: stepPicture(w), controls: true, muted: true, playsinline: true, preload: 'none' }) : h('img', { class: 'ws-pic', src: stepPicture(w, undefined, lang), alt: '' }),
        h('div', {}, h('h1', {}, w.title), h('p', { class: 'ws-sub' }, w.sub), w.film ? h('p', { class: 'ws-by' }, 'מתוך סרטון של Page By Page') : null, h('p', {}, w.intro),
          h('p', { class: 'ws-len' }, tr('{m} דקות · {n} צעדים', { m: w.minutes, n: w.steps.length })),
          names.length ? h('p', { class: 'ws-len' }, tr('מה צריך: {t}', { t: names.join(', ') })) : null, doable ? startBtn() : null)),
      h('ol', { class: 'ws-steps' + (w.film ? ' film' : '') }, ...w.steps.map((st, n) => h('li', {}, media(st, n), h('div', {}, h('span', { class: 'ws-n' }, String(n + 1)), h('b', {}, st.title), h('p', {}, st.text),
        st.open ? h('button', { class: 'btn', onclick: () => open(st.open) }, st.go) : null)))),
      doable ? h('div', { class: 'ws-end' }, startBtn()) : null)));
}
// A new journal: its name, its language (which also sets the way it turns), the colour of its cover.
function newJournalSheet(list, state) {
  const now = new Date(), y = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear(), back = state ? state.back : getLang();
  const st = state || { lang: getLang(), color: COVERS[list.length % COVERS.length][0], help: true, name: null, back };
  setLang(st.lang); // the sheet itself speaks the language being chosen
  const name = h('input', { class: 'field', maxlength: 24, dir: 'auto', value: st.name ?? tr('יומן {y}', { y }), oninput: (e) => { st.name = e.target.value; } });
  const swatches = h('div', { class: 'cover-swatches' });
  const paint = () => swatches.replaceChildren(...COVERS.map(([c, nm]) => h('button', { type: 'button', class: 'cover-swatch' + (st.color === c ? ' on' : ''), style: { backgroundColor: c }, 'aria-label': nm, title: nm, 'aria-pressed': String(st.color === c), onclick: () => { st.color = c; paint(); } })));
  paint();
  const help = h('button', { type: 'button', class: 'switch-row', role: 'switch', 'aria-checked': String(st.help), onclick: () => { st.help = !st.help; help.setAttribute('aria-checked', String(st.help)); } }, h('span', {}, h('b', {}, 'בועיות עזרה'), h('small', {}, 'הסברים קצרים בצעדים הראשונים ביומן')), h('span', { class: 'switch' }));
  const make = async (e) => {
    e.preventDefault();
    const j = { id: 'j' + uid(), name: name.value.trim() || tr('יומן {y}', { y }), lang: st.lang, created: Date.now() };
    await store.saveJournals([...list, j]);
    await store.setJmeta('cover', { color: st.color, name: j.name, line: String(y), label: true, band: true }, j.id);
    await store.setJmeta('guide', st.help ? {} : { off: true }, j.id);
    closeSheet(); await enter(j); pos = 0; sessionStorage.setItem(posKey(), 0); goBook();
  };
  sheet('יומן חדש', h('form', { class: 'helpers', onsubmit: make },
    h('label', { class: 'field-row' }, 'שם היומן', name),
    h('b', {}, 'השפה של היומן'),
    h('div', { class: 'chips' }, ...LANGS.map((l) => h('button', { type: 'button', class: 'chip' + (st.lang === l.id ? ' on' : ''), lang: l.id, 'aria-pressed': String(st.lang === l.id), onclick: () => { if (st.lang !== l.id) newJournalSheet(list, { ...st, lang: l.id }); } }, l.name))),
    h('small', { class: 'muted' }, 'השפה קובעת גם את כיוון הדפדוף: מימין לשמאל או משמאל לימין.'),
    h('b', {}, 'צבע הכריכה'), swatches,
    help,
    h('button', { class: 'btn primary', type: 'submit' }, 'לפתוח את היומן'),
    list.length ? h('p', { class: 'muted' }, 'היומן הקודם נשאר על המדף, עם כל מה שיש בו.') : null), { onClose: () => { setLang(back); } });
}
async function dropJournal(j) {
  if (!(await confirmSheet('למחוק את היומן?', tr((await store.meta('sync')) ? '{n} וכל העמודים שבו יימחקו מהמכשיר ומכל המכשירים המסונכרנים. אי אפשר לשחזר.' : '{n} וכל העמודים שבו יימחקו מהמכשיר. אי אפשר לשחזר.', { n: j.name }), 'למחוק'))) return;
  await store.delJournal(j.id); sessionStorage.removeItem('smudge-pos-' + j.id);
  if (store.journal() === j.id) store.use('main');
  shelf(); toast('היומן נמחק');
}
function journalSheet(j, list) {
  sheet(j.name, h('div', { class: 'helpers' },
    h('button', { class: 'btn', onclick: () => backupNow([j]) }, 'לשמור גיבוי לקובץ'),
    h('button', { class: 'btn', onclick: async () => { const v = await ask('שם חדש ליומן', { value: j.name, ok: 'שמירה' }); if (!v) return; j.name = v; await store.saveJournals(list); const cv = await store.jmeta('cover', j.id); if (cv) { cv.name = v; await store.setJmeta('cover', cv, j.id); } shelf(); } }, 'לשנות את השם'),
    h('button', { class: 'btn', onclick: () => lockSheet(j, async () => { await store.saveJournals(list); shelf(); }) }, j.lock ? 'הסיסמה של היומן' : 'לנעול בסיסמה'),
    h('button', { class: 'btn danger', onclick: () => { closeSheet(); dropJournal(j); } }, 'למחוק את היומן')));
}

// ---------- a backup in a file ----------
const megas = (n) => `\u2066${n < 1e6 ? '<1' : Math.round(n / 1e6)}MB\u2069`;
const dayText = (t) => { const d = new Date(t); return `\u2066${dayMonth(d.getDate(), d.getMonth() + 1)}${getLang() === 'he' || getLang() === 'de' ? '.' : '/'}${d.getFullYear()}\u2069`; };
// A bar that fills while something long is done.
function progress(title, note) { const bar = h('i', {}); sheet(title, h('div', { class: 'helpers' }, h('div', { class: 'progress', role: 'progressbar', 'aria-label': title }, bar), h('p', { class: 'muted' }, note))); return (k) => { bar.style.width = Math.round(k * 100) + '%'; }; }
const FILE_ERRORS = { 'not-ours': 'זה לא קובץ גיבוי של Smudge.', newer: 'הקובץ נשמר בגרסה חדשה יותר של Smudge. צריך לעדכן ואז לנסות שוב.', broken: 'הקובץ לא שלם. כדאי להעתיק אותו שוב ולנסות.' };
async function backupSheet() {
  const list = await store.journals(), last = await store.meta('backedup');
  const pick = h('input', { type: 'file', hidden: true, onchange: () => { if (pick.files[0]) openBackup(pick.files[0]); } });
  sheet('גיבוי', h('div', { class: 'helpers' },
    h('p', { class: 'muted' }, (await store.meta('sync')) ? 'קובץ גיבוי הוא עותק נוסף, שאפשר לחזור אליו.' : 'היומנים נשמרים רק במכשיר הזה. קובץ גיבוי שומר עליהם גם אם המכשיר הולך לאיבוד, ומעביר אותם למכשיר אחר.'),
    list.length ? h('button', { class: 'btn primary', onclick: () => backupNow(list) }, list.length === 1 ? 'לשמור גיבוי לקובץ' : 'לשמור גיבוי של כל היומנים') : null,
    list.length ? h('p', { class: 'muted' }, last ? tr('הגיבוי האחרון מהמכשיר הזה: {d}', { d: dayText(last) }) : 'עוד לא נשמר גיבוי מהמכשיר הזה.') : null,
    list.length > 1 ? h('p', { class: 'muted' }, 'גיבוי של יומן אחד: בשלוש הנקודות שליד היומן.') : null,
    h('button', { class: 'btn', onclick: () => pick.click() }, 'לפתוח קובץ גיבוי'), pick, ...(await cloudBlock())));
}

// ---------- the same journals on several devices ----------
const CLOUD_ERRORS = { auth: 'צריך להתחבר שוב כדי להמשיך בסנכרון.', offline: 'אין רשת. הסנכרון ימשיך כשתחזור.', full: 'האחסון מלא. צריך לפנות בו מקום.', cloud: 'הסנכרון לא הצליח. ננסה שוב בהמשך.' };
let cloudTrouble = null, lastTry = 0, syncing = false;
async function cloudBlock() {
  const can = clouds(), S = await store.meta('sync'), cloud = S && cloudOf(S.cloud); if (!can.length) return [];
  const head = h('h3', { class: 'sheet-sub' }, 'סנכרון בין מכשירים');
  if (!cloud) return [head, h('p', { class: 'muted' }, 'היומנים נשמרים גם באחסון שלך, ומופיעים בכל מכשיר שמחובר אליו. אנחנו לא רואים אותם.'),
    ...can.map((c) => h('button', { class: 'btn', onclick: () => connectCloud(c) }, tr('לחבר את {c}', { c: c.name })))];
  const state = cloudTrouble ? CLOUD_ERRORS[cloudTrouble] || CLOUD_ERRORS.cloud : S.last ? tr('מסונכרן עם {c}. בפעם האחרונה: {d}', { c: cloud.name, d: `${dayText(S.last)} ${new Date(S.last).toTimeString().slice(0, 5)}` }) : tr('מחובר ל-{c}', { c: cloud.name });
  return [head, h('p', { class: 'muted' + (cloudTrouble ? ' trouble' : '') }, state),
    h('button', { class: 'btn', onclick: async () => { if (cloudTrouble === 'auth') return connectCloud(cloud); closeSheet(); await syncNow(true); } }, cloudTrouble === 'auth' ? 'להתחבר שוב' : 'לסנכרן עכשיו'),
    h('button', { class: 'link-btn', onclick: () => disconnectSheet(cloud) }, 'לנתק את הסנכרון')];
}
async function connectCloud(c) {
  try { await c.connect(); } catch (err) { if (err.message !== 'cancelled') { console.error(err); toast('החיבור לא הצליח'); } return; }
  await connected(c);
}
async function connected(c) { const S = await store.meta('sync'); if (!S || S.cloud !== c.id) await store.setMeta('sync', { cloud: c.id }); cloudTrouble = null; closeSheet(); await syncNow(true); }
function disconnectSheet(c) {
  const bye = async (erase) => { closeSheet(); await store.setMeta('sync', undefined); cloudTrouble = null; if (erase) { try { for (const f of await c.list()) await c.remove(f); } catch (err) { console.error(err); toast('הסנכרון נותק, אבל לא הכול נמחק מהאחסון'); return; } } await c.disconnect(); toast('הסנכרון נותק. היומנים נשארו במכשיר'); };
  sheet('לנתק את הסנכרון?', h('div', { class: 'helpers' }, h('p', { class: 'muted' }, 'היומנים נשארים במכשיר הזה. אפשר להשאיר את העותק שבאחסון בשביל המכשירים האחרים, או למחוק אותו.'),
    h('button', { class: 'btn', onclick: () => bye(false) }, 'לנתק ולהשאיר את העותק'), h('button', { class: 'btn danger', onclick: () => bye(true) }, 'לנתק ולמחוק את העותק')));
}
const openPage = () => (location.hash.match(/^#\/[ps]\/(.+)$/) || [])[1] || null; // the page being worked on: a sync never changes it under the hand
async function syncNow(loud = false) {
  const S = await store.meta('sync'), cloud = S && cloudOf(S.cloud); if (!cloud || syncing) return;
  syncing = true; lastTry = Date.now(); document.documentElement.classList.add('syncing'); if (loud) toast('מסנכרנים…');
  try {
    const n = await sync(cloud, { mayTouch: (id) => openPage() !== id }); cloudTrouble = null;
    if (loud || n.both) toast(n.both ? 'יש עמודים שהשתנו בשני מכשירים. שתי הגרסאות נשמרו, זו אחרי זו' : 'הכול מסונכרן');
    if ((n.down || n.both || n.gone) && quietNow()) route();
  } catch (err) { if (err.message !== 'stopped') { cloudTrouble = err.message; console.warn('sync', err.message, err.info || ''); if (loud || (err.message === 'full')) toast(CLOUD_ERRORS[err.message] || CLOUD_ERRORS.cloud); } }
  finally { syncing = false; document.documentElement.classList.remove('syncing'); document.documentElement.classList.toggle('sync-trouble', cloudTrouble === 'auth' || cloudTrouble === 'full'); }
}
const quietNow = () => (!location.hash || location.hash === '#/' || SHELF_TABS.some((t) => t.hash === location.hash)) && !document.getElementById('overlay').classList.contains('open');
// By itself: when the app opens or comes back to the front, and on the way back from a page. Not more than once in half a minute.
const syncSoon = () => setTimeout(() => { if (quietNow() && !document.hidden && navigator.onLine !== false && Date.now() - lastTry > 30000) syncNow(); }, 2500);
window.addEventListener('hashchange', syncSoon); window.addEventListener('online', syncSoon); document.addEventListener('visibilitychange', syncSoon);

async function backupNow(all) {
  const journals = []; for (const j of all) if (await unlock(j)) journals.push(j); // one that stays locked is left out
  if (!journals.length) return;
  const step = progress('מכינים את הגיבוי', 'אפשר להמשיך כשהפס מתמלא.');
  let file; try { file = await makeBackup(journals, step); } catch (err) { console.error(err); closeSheet(); toast('הגיבוי לא הצליח'); return; }
  const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const what = journals.length === 1 ? journals[0].name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) : '', name = ['Smudge', date, what].filter(Boolean).join('-') + '.smudge';
  const save = async (where) => {
    const st = isApp ? progress('שומרים את הקובץ', 'ביומן גדול זה לוקח קצת זמן.') : () => {};
    let r; try { r = await saveFile(file, name, where, st); } catch (err) { console.error(err); closeSheet(); toast('הקובץ לא נשמר. אולי אין מספיק מקום במכשיר'); return; }
    closeSheet(); if (!r) return; await store.setMeta('backedup', Date.now());
    toast(r === 'downloads' ? 'הגיבוי נשמר בתיקיית ההורדות במכשיר' : 'הגיבוי נשמר');
  };
  sheet('הגיבוי מוכן', h('div', { class: 'helpers' },
    h('p', { dir: 'ltr', class: 'file-name' }, raw(name)), h('p', { class: 'muted' }, tr('{s}. כדאי לשמור אותו מחוץ למכשיר, למשל ב-Google Drive.', { s: megas(file.size) })),
    h('button', { class: 'btn primary', onclick: () => save('share') }, isApp ? 'לשלוח או לשמור במקום אחר' : 'לשמור את הקובץ'),
    platform === 'android' ? h('button', { class: 'btn', onclick: () => save('downloads') }, 'לשמור במכשיר') : null,
    h('p', { class: 'muted' }, 'מי שהקובץ אצלו יכול לפתוח את היומן, כולל כל מה שכתוב בו.')));
}
async function openBackup(file) {
  let data; try { data = await readBackup(file); } catch (err) { sheet('הקובץ לא נפתח', h('div', { class: 'helpers' }, h('p', {}, FILE_ERRORS[err.message] || FILE_ERRORS.broken), h('button', { class: 'btn', onclick: backupSheet }, 'חזרה'))); return; }
  const list = await store.journals(), twins = data.journals.map((e) => twinOf(e.journal, list)), n = twins.filter(Boolean).length;
  const go = async (replace) => {
    const step = progress('פותחים את הגיבוי', 'לא לסגור את האפליקציה עד שהפס מתמלא.');
    try { await restoreBackup(data, { replace, copyName: (x) => tr('{n} (עותק)', { n: x }) }, step); }
    catch (err) { console.error(err); closeSheet(); toast(err.name === 'QuotaExceededError' ? 'אין מספיק מקום במכשיר. שום דבר לא השתנה' : 'הגיבוי לא נפתח. היומנים שהיו כאן לא השתנו'); return; }
    closeSheet(); toast('היומנים מהגיבוי על המדף'); if (SHELF_TABS[0].hash === location.hash || !location.hash) shelf(); else location.hash = SHELF_TABS[0].hash;
  };
  sheet('מה יש בגיבוי', h('div', { class: 'helpers' },
    h('p', { class: 'muted' }, tr('נשמר ב-{d}', { d: dayText(data.made) })),
    h('ul', { class: 'backup-list' }, ...data.journals.map((e, i) => { const c = e.pages.filter((p) => p.page.id !== e.cover).length; return h('li', {}, h('b', { dir: 'auto' }, raw(e.journal.name)), h('small', {}, c === 0 ? 'ריק' : c === 1 ? 'עמוד אחד' : tr('{n} עמודים', { n: c })), twins[i] ? h('small', { class: 'here' }, 'כבר על המדף') : null); })),
    h('button', { class: 'btn primary', onclick: () => go(false) }, n ? 'להוסיף לצד מה שיש' : 'להוסיף למדף'),
    n ? h('button', { class: 'btn danger', onclick: async () => { closeSheet(); if (await confirmSheet('להחליף את היומנים שעל המדף?', tr('הגרסה שבמכשיר תימחק ובמקומה תיכנס הגרסה מהגיבוי: {n}. אי אפשר לשחזר.', { n: twins.filter(Boolean).map((t) => t.name).join(', ') }), 'להחליף')) go(true); } }, 'להחליף בגרסה מהגיבוי') : null));
}

// ---------- routing ----------
// With no address the app opens on the shelf. '#/' is the journal that was opened last.
const goBook = () => { if (location.hash === '#/') route(); else location.hash = '#/'; };
// A locked journal shows only the shelf until its password is given.
async function pass(j) { if (!isLocked(j)) return true; const at = location.hash; await shelf(); const ok = await unlock(j); return ok && location.hash === at; }
let away = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); return; } if (away && Date.now() - away > 300000 && relock() && /^#\/($|p\/|s\/)/.test(location.hash)) route(); });
async function route() {
  if (current) { const c = current; current = null; try { await c.destroy(); } catch (err) { console.error(err); } }
  closeSheet();
  endGuide();
  const m = location.hash.match(/^#\/(p|s)\/(.+)$/), ws = location.hash.match(/^#\/w\/(.+)$/);
  try {
    if (ws) return await workshopView(ws[1]);
    if (location.hash === '#/welcome' || (!location.hash && firstTime())) { const all = await store.journals(), last = await store.meta('journal'), was = all.find((x) => x.id === last) || all[0]; setLang(was ? was.lang : deviceLang()); return welcomeView(app, () => { if (location.hash === '#/welcome') location.replace('#/shelf'); else route().then(() => { if (!all.length) newJournalSheet(all); }); }); }
    const list = await store.journals();
    if (!m) { // the app opens on the shelf; '#/' is the open journal
      const open = await store.meta('journal'), j = list.find((x) => x.id === open);
      if (location.hash !== '#/' || !j || !(await pass(j))) return await shelf();
      await enter(j); return await home();
    }
    const page = await store.page(m[2]); if (!page) { location.hash = '#/'; return; }
    const j = list.find((x) => x.id === journalOf(page)); if (j) { if (!(await pass(j))) { if (location.hash === m[0]) location.replace('#/shelf'); return; } await enter(j); }
    if (m[1] === 'p') return await pageView(m[2]);
    current = await openStudio(app, page, { onExit: () => { if (isCover(page)) { pos = 0; sessionStorage.setItem(posKey(), 0); } location.hash = isArt(page) ? '#/' : '#/p/' + page.id; } });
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
// The screen never zooms on its own: not on repeated taps, and not by pinching.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
window.addEventListener('hashchange', route);
// Android's back button: a sheet closes first; on the shelf a tab other than the first goes back to it, and the first puts the app away.
onBackButton(() => {
  if (document.getElementById('overlay').classList.contains('open')) { closeSheet(); return true; }
  const tab = SHELF_TABS.find((t) => t.hash === location.hash);
  if (tab && tab.id !== 'journals') { location.replace('#/shelf'); return true; }
  if (!location.hash || (tab && tab.id === 'journals')) return 'leave';
  if (location.hash === '#/' || location.hash === '#/welcome') { location.replace('#/shelf'); return true; }
  return false;
});
document.addEventListener('visibilitychange', () => { if (document.hidden && current && current.flush) current.flush(); });
const answer = takeAnswer(); // back from connecting to Google
route().then(() => { if (answer) connected(cloudOf('google')); else if (answer === false) toast('החיבור לא הצליח'); else syncSoon(); });
setTimeout(() => tidy().catch(console.error), 4000);
// A private window (in Safari) opens a journal but refuses to keep pictures. Better to say it before anything is drawn.
(async () => {
  try { await store.putBlob('~try', new Blob(['x'])); await store.delBlob('~try'); }
  catch (err) { sheet('כאן ציורים לא נשמרים', h('div', { class: 'helpers' }, h('p', {}, 'נראה שזה חלון גלישה פרטי, או שאין מקום פנוי במכשיר. כדי שהיומן יישמר, צריך לפתוח את Smudge בחלון רגיל.'), h('button', { class: 'btn primary', onclick: closeSheet }, 'הבנתי'))); }
})();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !isApp) { // an app has its files with it and updates through the store
  // A new version that has taken over is loaded at the first quiet moment: on the shelf or in the closed journal, with nothing being written.
  let had = !!navigator.serviceWorker.controller, waiting = false;
  const quiet = quietNow;
  const swap = () => { if (waiting && quiet()) { waiting = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { had = true; return; } waiting = true; if (quiet()) swap(); else toast('יש גרסה חדשה. היא תיטען בחזרה למחברת'); });
  window.addEventListener('hashchange', () => setTimeout(swap, 60));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); }); // a phone keeps the app open for days
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
