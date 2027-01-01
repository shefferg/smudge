// Journal pages: day, week, month, half-year plan and list. Day, week and month each come in a few layouts. They are plain HTML laid over
// the page art, so the text stays searchable and editable.
import { h, raw, sheet, closeSheet, ask, svg, toast } from './ui.js';
import { tr, dayMonth, isRtl } from './i18n.js';
import { wheelSheet } from './wheel.js';
import { store } from './store.js';
import { PALETTES, INK, getPapers, PAPER_FAMILIES } from './assets.js';
import { panPicture } from './toolart.js';
import { holidaySets, setHolidaySets, holidaysOn, HOLIDAY_SETS, getEvents, saveEvents, eventsOn, isoOf, EVENT_COLORS } from './calendar.js';

// Read through these lists and the names come out in the journal's language.
const spoken = (list) => new Proxy(list, { get: (t, k) => (typeof k === 'string' && /^\d+$/.test(k) ? tr(t[k]) : Reflect.get(t, k)) });
export const DAYS = spoken(['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']);
export const DAY_LETTERS = spoken(['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']);
export const MONTHS = spoken(['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']);
const DEFAULT_KEY = [
  { id: 't', g: '•', name: 'משימה', task: true },
  { id: 'e', g: '○', name: 'אירוע' },
  { id: 'n', g: '–', name: 'הערה' },
  { id: 'h', g: '♡', name: 'רגע טוב' },
];
let keyCache;
export async function getKey() { const j = store.journal(); if (!keyCache || keyCache.j !== j) { keyCache = (await store.jmeta('key')) || DEFAULT_KEY.map((k) => ({ ...k })); keyCache.j = j; } return keyCache; }
async function addSignifier(g, name) { const key = await getKey(); key.push({ id: 'c' + Date.now().toString(36), g, name }); await store.setJmeta('key', [...key]); return key; }

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const ltr = (t) => `\u2066${t}\u2069`; // keep number ranges left-to-right inside Hebrew text

export function newPlanner(kind, today = new Date(), opts = {}) {
  if (opts.date) today = new Date(opts.date); // a week or a day other than the current one
  if (kind === 'day') return { date: iso(today), items: [] };
  if (kind === 'week') {
    const start = addDays(today, -today.getDay()); // the week starts on Sunday
    return { start: iso(start), days: Array.from({ length: 6 }, () => []), habits: [{ name: tr('קריאה'), on: [0, 0, 0, 0, 0, 0, 0] }, { name: tr('יצירה'), on: [0, 0, 0, 0, 0, 0, 0] }], carry: false };
  }
  if (kind === 'month') return { y: opts.y ?? today.getFullYear(), m: opts.m ?? today.getMonth(), cells: {} };
  if (kind === 'year') { // six months on a page, from the month that was picked
    const y = opts.y ?? today.getFullYear(), m = opts.m ?? today.getMonth();
    return { months: Array.from({ length: 6 }, (_, i) => { const d = new Date(y, m + i, 1); return { y: d.getFullYear(), m: d.getMonth(), items: [] }; }) };
  }
  if (kind === 'ytrack') return { y: opts.y ?? today.getFullYear(), title: opts.title || tr('מעקב שנתי'), legend: opts.legend || [{ name: tr('כן'), c: '#2B9690' }], pen: 0, cells: {} };
  if (kind === 'habits') return { y: opts.y ?? today.getFullYear(), m: opts.m ?? today.getMonth(), habits: ['קריאה', 'יצירה', 'זמן בחוץ'].map((name) => ({ name: tr(name), on: {} })) };
  return { title: opts.title || tr('רשימה חדשה'), def: opts.def || 'p', items: [] }; // a list starts with plain lines
}
// The words on the page's title strip: the page's own title if it was given one, otherwise what the kind of page calls for.
export function tapeTitle(page) {
  const d = page.data;
  if (page.kind === 'list') return d.title;
  if (d.title) return d.title;
  if (page.kind === 'day') return tr('יום {d}', { d: DAYS[fromIso(d.date).getDay()] });
  if (page.kind === 'week') return MONTHS[addDays(fromIso(d.start), 3).getMonth()];
  if (page.kind === 'month') return MONTHS[d.m];
  if (page.kind === 'habits') return tr('מעקב הרגלים');
  return tr('תכנון שנתי');
}
export function plannerTitle(page) {
  const d = page.data, own = page.kind !== 'list' && d.title ? d.title + ' · ' : '';
  if (page.kind === 'day') { const x = fromIso(d.date); return `${own || tr('יום {d}', { d: DAYS[x.getDay()] }) + ' · '}${dayMonth(x.getDate(), x.getMonth() + 1)}`; }
  if (page.kind === 'week') { const a = fromIso(d.start), b = addDays(a, 6); return `${own || tr('שבוע ')}${ltr(`${dayMonth(a.getDate(), a.getMonth() + 1)}–${dayMonth(b.getDate(), b.getMonth() + 1)}`)}`; }
  if (page.kind === 'month') return `${own}${MONTHS[d.m]} ${d.y}`;
  if (page.kind === 'habits') return `${own || tr('מעקב הרגלים · ')}${MONTHS[d.m]} ${d.y}`;
  if (page.kind === 'ytrack') return `${d.title} · ${d.y}`;
  if (page.kind === 'year') { const a = d.months[0], b = d.months[d.months.length - 1]; return `${own || tr('תכנון שנתי · ')}${MONTHS[a.m]}–${MONTHS[b.m]} ${b.y}`; }
  return d.title;
}

// The colours of a yearly tracker, far enough apart to tell one small square from another.
const TRACK_COLORS = ['#D83A6E', '#F3CB3C', '#2B9690', '#26356B', '#F4B6C6', '#E8532E', '#9C8CC8', '#7A5A42', '#A9B86A'];
const apart = (a, b) => { const [p, q] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))), r = (p[0] + q[0]) / 2; return Math.sqrt((2 + r / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - r) / 256) * (p[2] - q[2]) ** 2); };
const farColor = (used) => TRACK_COLORS.map((c) => [c, Math.min(999, ...used.map((u) => apart(c, u)))]).sort((a, b) => b[1] - a[1])[0][0]; // the one least like those in use
// Everything written in the journal's yearly plans: date -> [{ y, m, d, t, pages }]. Something written in two plans comes once.
async function yearDates() {
  const map = new Map();
  for (const p of await store.pages()) if (p.kind === 'year') for (const mo of p.data.months) for (const it of mo.items) {
    const k = isoOf(mo.y, mo.m, it.d), list = map.get(k) || map.set(k, []).get(k), was = list.find((o) => o.t === it.t);
    if (!was) list.push({ y: mo.y, m: mo.m, d: it.d, t: it.t, pages: [p.id] }); else if (!was.pages.includes(p.id)) was.pages.push(p.id);
  }
  return map;
}
// `edit` (an object holding the selected block) turns the page into its own arranging board.
export async function renderPlanner(root, page, { readonly = false, onchange = () => {}, onrender = () => {}, edit = null } = {}) {
  if (edit) readonly = true;
  const key = await getKey(), d = page.data, hsets = await holidaySets(), evs = await getEvents();
  // what the calendar itself knows about a date: its holidays, and events that run over it
  const uniq = (els) => { const seen = new Set(); return els.filter((e) => !seen.has(e.textContent) && seen.add(e.textContent)); };
  const tagsOf = (...dates) => uniq(dates.flatMap((x) => [
    ...holidaysOn(x.getFullYear(), x.getMonth(), x.getDate(), hsets).map((n) => h('em', { class: 'pl-hol' }, n)),
    ...eventsOn(isoOf(x.getFullYear(), x.getMonth(), x.getDate()), evs).filter((e) => !e.rep).map((e) => h('em', { class: 'pl-evtag', style: { background: e.c } }, e.t))]));
  // the turns of repeating events on these dates, each a line of its own: the hour, and what it is
  const occOf = (...dates) => dates.flatMap((x) => eventsOn(isoOf(x.getFullYear(), x.getMonth(), x.getDate()), evs).filter((e) => e.rep));
  const occRows = (...dates) => occOf(...dates).map((o) => h('div', { class: 'pl-item pl-occ' }, h('span', { class: 'pl-otime' }, o.time || '↻'),
    readonly ? h('span', { class: 'pl-text' }, raw(o.t)) : h('button', { class: 'pl-text', onclick: () => occSheet(o) }, o.t)));
  // dates written in a yearly plan show by themselves on the week and the day they belong to
  const ahead = page.kind === 'week' || page.kind === 'day' ? await yearDates() : null;
  const planRows = (...dates) => !ahead ? [] : dates.flatMap((x) => ahead.get(isoOf(x.getFullYear(), x.getMonth(), x.getDate())) || []).map((o) => h('div', { class: 'pl-item pl-occ pl-ahead' }, h('span', { class: 'pl-otime' }, '◆'),
    readonly ? h('span', { class: 'pl-text' }, raw(o.t)) : h('button', { class: 'pl-text', onclick: () => aheadSheet(o) }, raw(o.t))));
  // Such a line is still kept in the yearly plan, so a change here is made there.
  function aheadSheet(o) {
    const input = h('input', { class: 'field', enterkeyhint: 'done', 'aria-label': 'מה קורה ביום הזה?' }); input.value = o.t;
    const keep = async (t) => { closeSheet(); for (const id of o.pages) { const p = await store.page(id); if (!p) continue;
      for (const mo of p.data.months) if (mo.y === o.y && mo.m === o.m) { const it = mo.items.find((k) => k.d === o.d && k.t === o.t); if (it) { if (t) it.t = t; else mo.items.splice(mo.items.indexOf(it), 1); } }
      p.touched = Date.now(); await store.putPage(p); } redraw(); };
    sheet(tr('{d} ב{m}', { d: o.d, m: MONTHS[o.m] }), h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) keep(t); else input.focus(); } },
      h('p', { class: 'muted' }, 'השורה הזאת כתובה בתכנון השנתי. שינוי כאן משנה גם שם.'), input,
      h('button', { class: 'btn primary', type: 'submit' }, 'שמירה'),
      h('button', { class: 'btn danger', type: 'button', onclick: () => keep('') }, 'למחוק מהתכנון השנתי')));
  }
  // One line of a tracker's legend: its name and its colour
  function keySheet(lg, i, name, c) {
    const input = h('input', { class: 'field', enterkeyhint: 'done', 'aria-label': 'מה הצבע הזה מסמן?' }); input.value = name;
    const all = TRACK_COLORS.includes(c) ? TRACK_COLORS : [c, ...TRACK_COLORS];
    const dots = h('div', { class: 'ev-colors wrap' }), paint = () => dots.replaceChildren(
      ...all.map((k) => h('button', { type: 'button', class: 'ev-color' + (k === c ? ' on' : ''), style: { background: k }, 'aria-label': 'צבע', 'aria-pressed': String(k === c), onclick: () => { c = k; paint(); } })),
      h('button', { type: 'button', class: 'ev-color any', 'aria-label': 'גלגל הצבעים', title: 'גלגל הצבעים', onclick: () => { const was = input.value; wheelSheet(c, (k) => keySheet(lg, i, was, k), () => keySheet(lg, i, was, c)); } }, h('i', { class: 'mix-wheel' })));
    paint();
    sheet('מה הצבע הזה מסמן?', h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); if (c !== lg.c) lg.own = true; lg.name = input.value.trim() || lg.name; lg.c = c; closeSheet(); changed(); } },
      input, dots, h('button', { class: 'btn primary', type: 'submit' }, 'שמירה'),
      d.legend.length > 1 ? h('button', { class: 'btn danger', type: 'button', onclick: () => { closeSheet(); d.legend.splice(i, 1); for (const k of Object.keys(d.cells)) { if (d.cells[k] === i) delete d.cells[k]; else if (d.cells[k] > i) d.cells[k]--; } d.pen = 0; changed(); } }, 'למחוק את הצבע') : null));
  }
  const glyphOf = (it) => { if (it.k === 'p') return ''; const k = key.find((x) => x.id === it.k) || key[0]; return k.task ? ['•', '✓', '←'][it.s || 0] : k.g; };
  const redraw = () => renderPlanner(root, page, { readonly: edit ? false : readonly, onchange, onrender, edit });
  const changed = () => { onchange(); redraw(); };

  // A line may carry a sign (task, event, note...) or none at all.
  const PLAIN = { id: 'p', g: '', name: 'בלי סימן' };
  const itemRow = (list, it) => h('div', { class: 'pl-item' + (it.s ? ' done' : '') + (it.k === 'p' ? ' plain' : '') },
    it.k === 'p' ? null : h('button', { class: 'pl-glyph k-' + it.k, 'aria-label': 'שינוי מצב', onclick: () => { if (readonly) return; const k = key.find((x) => x.id === it.k); if (k && k.task) { it.s = ((it.s || 0) + 1) % 3; changed(); } } }, glyphOf(it)),
    h('button', { class: 'pl-text', onclick: () => { if (!readonly) lineSheet(list, it); } }, raw(it.t)));
  const addButton = (list) => readonly ? null : h('button', { class: 'pl-add', 'aria-label': 'הוספת שורה', onclick: () => lineSheet(list) }, '+');
  // Adding a line, or changing one: the words, and the sign before them if one is wanted.
  function lineSheet(list, it) {
    let kind = it ? it.k : (d.def === 'p' || key.some((k) => k.id === d.def) ? d.def : key[0].id);
    const input = h('input', { class: 'field', placeholder: 'מה לכתוב?', enterkeyhint: 'done' }); input.value = it ? it.t : '';
    const chips = h('div', { class: 'chips' });
    const paint = () => chips.replaceChildren(
      ...[PLAIN, ...key].map((k) => h('button', { type: 'button', class: 'chip' + (k.id === kind ? ' on' : ''), 'aria-pressed': String(k.id === kind), onclick: () => { kind = k.id; paint(); input.focus(); } }, k.g ? h('b', {}, k.g) : null, k.g ? ' ' : '', k.name)),
      h('button', { type: 'button', class: 'chip dashed', onclick: async () => {
        const g = await ask('סימן משלי: איזה תו?', { placeholder: 'למשל ★ או !' }); if (!g) { lineSheet(list, it); return; }
        const name = await ask('ומה הוא מסמן?', { placeholder: 'למשל: רעיון' }); if (name) await addSignifier(g.slice(0, 2), name);
        lineSheet(list, it);
      } }, '+ סימן משלי'));
    paint();
    const done = (e) => {
      e.preventDefault(); const t = input.value.trim(); closeSheet();
      if (it) { if (!t) list.splice(list.indexOf(it), 1); else { if (it.k !== kind) it.s = 0; it.t = t; it.k = kind; } changed(); }
      else if (t) { list.push({ k: kind, t, s: 0 }); changed(); }
    };
    // pasting several lines into the one-line box opens the whole list instead
    if (!it) input.addEventListener('paste', (e) => { const t = (e.clipboardData && e.clipboardData.getData('text')) || ''; if (/\n/.test(t.trim())) { e.preventDefault(); manySheet(list, t, kind); } });
    sheet(it ? 'עריכת שורה' : 'שורה חדשה', h('form', { class: 'ask', onsubmit: done }, input,
      h('small', { class: 'muted' }, 'סימן לפני השורה, אם רוצים:'), chips,
      h('button', { class: 'btn primary', type: 'submit' }, it ? 'שמירה' : 'הוספה'),
      it ? null : h('button', { class: 'btn', type: 'button', onclick: () => manySheet(list, input.value, kind) }, 'להדביק רשימה שלמה'),
      it ? h('button', { class: 'btn danger', type: 'button', onclick: () => { closeSheet(); list.splice(list.indexOf(it), 1); changed(); } }, 'למחוק את השורה') : null));
    setTimeout(() => input.focus(), 50);
  }
  // A whole list at once, typed or pasted: every line becomes a row. Bullets and numbers that came with the text are dropped.
  const BULLET = /^\s*(?:[-–—•*·▪◦●○■□☐☑✓✔>]+|\[[ xX✓]?\]|\(?\d{1,3}[.)])\s+/;
  const linesOf = (text) => text.split(/\r?\n/).map((l) => l.replace(BULLET, '').trim()).filter(Boolean);
  function manySheet(list, text = '', kind0) {
    let kind = kind0 || (d.def === 'p' || key.some((k) => k.id === d.def) ? d.def : key[0].id);
    const area = h('textarea', { class: 'field tall', rows: 8, placeholder: 'מדביקים או כותבים כאן.\nכל שורה תהיה שורה ברשימה.', 'aria-label': 'הרשימה, שורה אחרי שורה' }); area.value = text;
    const go = h('button', { class: 'btn primary', type: 'submit' }), chips = h('div', { class: 'chips' });
    const count = () => { const n = linesOf(area.value).length; go.textContent = n > 1 ? tr('להוסיף {n} שורות', { n }) : tr(n ? 'להוסיף שורה אחת' : 'להוסיף'); go.disabled = !n; };
    const paint = () => chips.replaceChildren(...[PLAIN, ...key].map((k) => h('button', { type: 'button', class: 'chip' + (k.id === kind ? ' on' : ''), 'aria-pressed': String(k.id === kind), onclick: () => { kind = k.id; paint(); } }, k.g ? h('b', {}, k.g) : null, k.g ? ' ' : '', k.name)));
    area.addEventListener('input', count); paint(); count();
    const fromBoard = async () => {
      try { const t = await navigator.clipboard.readText(); if (!t.trim()) { toast('הלוח ריק'); return; } area.value = (area.value.trim() ? area.value.replace(/\s+$/, '') + '\n' : '') + t; count(); }
      catch (err) { toast('לחיצה ארוכה בתוך התיבה, ואז "הדבקה"'); area.focus(); }
    };
    sheet('רשימה שלמה', h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); const rows = linesOf(area.value); if (!rows.length) return; closeSheet(); for (const t of rows) list.push({ k: kind, t, s: 0 }); changed(); toast(rows.length > 1 ? tr('נוספו {n} שורות', { n: rows.length }) : 'נוספה שורה אחת'); } },
      area,
      navigator.clipboard && navigator.clipboard.readText ? h('button', { class: 'btn', type: 'button', onclick: fromBoard }, 'להדביק מה שהעתקתי') : null,
      h('small', { class: 'muted' }, 'סימן לפני כל שורה, אם רוצים:'), chips, go));
    setTimeout(() => area.focus(), 50);
  }
  const box = (title, num, list, extra = '', tags = [], lead = []) => h('div', { class: 'pl-box ' + extra },
    h('div', { class: 'pl-boxhead' }, num != null ? h('span', { class: 'pl-num' }, String(num)) : null, h('span', { class: 'pl-day' }, title), tags.length ? h('span', { class: 'pl-tags' }, ...tags) : null, h('span', { class: 'pl-gap' }), addButton(list)),
    ...lead, ...list.map((it) => itemRow(list, it)),
    extra.includes('tall') && !list.length ? h('p', { class: 'pl-empty' }, readonly ? 'עוד אין כאן כלום' : 'עוד אין כאן כלום. כל שורה היא דבר אחד. נגיעה בשורה עורכת אותה.') : null,
    extra.includes('tall') && !readonly ? h('button', { class: 'pl-addline', onclick: () => lineSheet(list) }, '+ שורה חדשה') : null);

  // one date in a month that has not been opened yet
  function addDate(mo) {
    let day = 0;
    const first = new Date(mo.y, mo.m, 1).getDay(), n = new Date(mo.y, mo.m + 1, 0).getDate();
    const input = h('input', { class: 'field', placeholder: 'מה קורה ביום הזה?', enterkeyhint: 'done' }), grid = h('div', { class: 'daygrid' });
    const paint = () => grid.replaceChildren(...DAY_LETTERS.map((l) => h('span', {}, l)), ...Array.from({ length: first }, () => h('span', {})),
      ...Array.from({ length: n }, (_, i) => h('button', { type: 'button', class: i + 1 === day ? 'on' : '', 'aria-pressed': String(i + 1 === day), onclick: () => { day = i + 1; paint(); input.focus(); } }, String(i + 1))));
    paint();
    sheet(`${MONTHS[mo.m]} ${mo.y}`, h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (!day || !t) { input.placeholder = tr(day ? 'ומה קורה בו?' : 'קודם בוחרים יום למעלה'); return; } closeSheet(); mo.items.push({ d: day, t }); mo.items.sort((a, b) => a.d - b.d); changed(); } },
      h('p', { class: 'muted' }, 'בוחרים יום וכותבים מה קורה בו.'), grid, input, h('button', { class: 'btn primary', type: 'submit' }, 'הוספה')));
  }
  const monthBox = (mo, v) => {
    const first = new Date(mo.y, mo.m, 1).getDay(), n = new Date(mo.y, mo.m + 1, 0).getDate(), now = new Date(), mark = d.mark && (d.mark.c || d.mark.w) ? { c: d.mark.c || '', w: d.mark.w || '' } : null;
    // the small calendar marks holidays (and only them); dates and events are written out beside it
    const mini = h(readonly ? 'div' : 'button', { class: 'pl-mini', 'aria-label': readonly ? null : tr('הוספת תאריך ב{m}', { m: MONTHS[mo.m] }), onclick: readonly ? null : () => addDate(mo) },
      ...DAY_LETTERS.map((l) => h('b', {}, l)), ...Array.from({ length: first }, () => h('i', {})),
      ...Array.from({ length: n }, (_, i) => { const hol = holidaysOn(mo.y, mo.m, i + 1, hsets)[0];
        const busy = mark && (mo.items.some((it) => it.d === i + 1) || eventsOn(isoOf(mo.y, mo.m, i + 1), evs).some((e) => !e.rep));
        return h('i', { class: (hol ? 'hol' : '') + (now.getFullYear() === mo.y && now.getMonth() === mo.m && now.getDate() === i + 1 ? ' now' : ''), title: hol || null, style: busy ? { color: mark.c, fontWeight: mark.w } : {} }, String(i + 1)); }));
    const rows = [], mIso = [isoOf(mo.y, mo.m, 1), isoOf(mo.y, mo.m, n)], dm = (x) => { const [, mm, dd] = x.split('-').map(Number); return `${dd}.${mm}`; }, dayOf = (x) => Number(x.split('-')[2]);
    for (const e of evs) if (!e.rep && e.from <= mIso[1] && e.to >= mIso[0]) { const inside = e.from >= mIso[0] && e.to <= mIso[1];
      rows.push({ d: e.from >= mIso[0] ? dayOf(e.from) : 1, label: !inside ? `${dm(e.from)}–${dm(e.to)}` : e.from === e.to ? String(dayOf(e.from)) : `${dayOf(e.from)}–${dayOf(e.to)}`, t: e.t, open: () => eventsSheet(pageRange(page), redraw) }); }
    for (const it of mo.items) rows.push({ d: it.d, label: String(it.d), t: it.t, open: async () => { const v = await ask(tr('{d} ב{m}', { d: it.d, m: MONTHS[mo.m] }), { value: it.t, ok: 'שמירה' }); if (v === null) return; if (!v) mo.items.splice(mo.items.indexOf(it), 1); else it.t = v; changed(); } });
    rows.sort((a, z) => a.d - z.d);
    // a month in a row of its own: tidy columns, filled from top to bottom, and a date is written once for all that happens on it
    const cols = rows.length > 10 ? 3 : 2, deep = Math.max(4, Math.ceil(rows.length / cols));
    if (v === 'rows') rows.forEach((r, i) => { r.same = i % deep > 0 && rows[i - 1].label === r.label; });
    return h('div', { class: 'pl-ybox' },
      h('div', { class: 'pl-boxhead' }, h('span', { class: 'pl-yname' }, MONTHS[mo.m]), h('span', { class: 'pl-day' }, String(mo.y)), readonly ? null : h('button', { class: 'pl-add', 'aria-label': tr('הוספת תאריך ב{m}', { m: MONTHS[mo.m] }), onclick: () => addDate(mo) }, '+')),
      h('div', { class: 'pl-ybody' }, mini, h('div', { class: 'pl-yitems', style: v === 'rows' ? { gridTemplateColumns: `repeat(${cols}, minmax(0, auto))`, gridTemplateRows: `repeat(${deep}, max-content)` } : {} }, ...rows.map((r) => h('div', { class: 'pl-item pl-date' + (r.hol ? ' hol' : '') + (r.same ? ' same' : '') }, h('span', { class: 'pl-dnum', style: mark ? { color: mark.c, fontSize: mark.w === '800' ? '1.6em' : mark.w === '700' ? '1.45em' : '' } : {} }, ltr(r.label)),
        r.open && !readonly ? h('button', { class: 'pl-text', onclick: r.open }, raw(r.t)) : h('span', { class: 'pl-text' }, raw(r.t)))))));
  };

  // One turn of a repeating event: change just this time, or go on to the whole series.
  function occSheet(o) {
    const e = o.src, x = fromIso(o.occ), keep = async () => { await saveEvents(); closeSheet(); await onchange(); redraw(); };
    const time = h('input', { class: 'field', type: 'time', 'aria-label': 'שעה' }), name = h('input', { class: 'field', maxlength: 40 }); time.value = o.time || ''; name.value = o.t;
    sheet(o.t, h('div', { class: 'helpers' },
      h('p', { class: 'muted' }, tr('יום {w}, {d} ב{m}.', { w: DAYS[x.getDay()], d: x.getDate(), m: MONTHS[x.getMonth()] }) + (o.changed ? tr(' הפעם הזאת שונה משאר הסדרה.') : '')),
      h('b', {}, 'רק הפעם הזאת'),
      h('div', { class: 'ev-dates' }, h('label', {}, 'שעה', time), h('label', {}, 'שם', name)),
      h('button', { class: 'btn primary', onclick: () => { const dif = {}, t = name.value.trim(); if (time.value !== (e.rep.time || '')) dif.time = time.value; if (t && t !== e.t) dif.t = t; e.ex = e.ex || {}; if (Object.keys(dif).length) e.ex[o.occ] = dif; else delete e.ex[o.occ]; keep(); } }, 'לשמור רק לפעם הזאת'),
      h('button', { class: 'btn', onclick: () => { e.ex = e.ex || {}; e.ex[o.occ] = { skip: true }; keep(); } }, 'הפעם זה לא מתקיים'),
      o.changed ? h('button', { class: 'btn', onclick: () => { delete e.ex[o.occ]; keep(); } }, 'להחזיר את הפעם הזאת לרגיל') : null,
      h('b', {}, 'כל הסדרה'),
      h('button', { class: 'btn', onclick: () => { closeSheet(); eventsSheet(pageRange(page), async () => { await onchange(); redraw(); }, e); } }, 'לשנות את כל הפעמים')));
  }

  // The look of the title: its style, colour and side of the page. The words can be changed in the same place.
  async function titleSheet() {
    let palette = (await store.meta('palette')) || 0, fam = -1; // -1 is plain colour, otherwise a family of papers
    const input = h('input', { class: 'field', placeholder: 'ריק מחזיר את הכותרת הרגילה', maxlength: 30, enterkeyhint: 'done' }); input.value = tapeTitle(page);
    input.addEventListener('change', () => { const v = input.value.trim(); if (v) d.title = v; else if (page.kind !== 'list') delete d.title; changed(); input.value = tapeTitle(page); paint(); });
    const body = h('div', { class: 'helpers title-drawer' });
    const set = (patch) => { d.ts = { ...titleStyle(d), ...patch }; store.setMeta('titlestyle', d.ts); changed(); paint(); };
    const st0 = titleStyle(d); if (st0.paper) fam = PAPER_FAMILIES.findIndex(([, ids]) => ids.includes(st0.paper));
    const sample = (st, text) => dress(h('span', { class: 'pl-banner' }, tapeEl(text, st, 'span')), { ...st, a: 'center', size: 1, tilt: 0 });
    const sec = (label, ...extra) => h('div', { class: 'drawer-sec' }, h('b', {}, label), ...extra);
    const slider = (label, min, max, step, value, on) => h('label', { class: 'slider' }, label, h('input', { type: 'range', class: 'even', min, max, step, value, 'aria-label': label, oninput: (e) => on(Number(e.target.value)) }));
    const tin = (current, pick, lead) => { const cols = [...PALETTES[palette].colors, INK, '#FFFDF9'];
      return h('div', { class: 'tin-row' }, h('div', { class: 'tin' }, lead || null, ...cols.map((c) => h('button', { class: 'pan' + (current === c ? ' on' : ''), 'aria-label': tr('צבע {c}', { c }), 'aria-pressed': String(current === c), style: { backgroundImage: `url(${panPicture(c)})` }, onclick: () => pick(c) })), h('button', { class: 'pan mix' + (current && !cols.includes(current) ? ' on' : ''), 'aria-label': 'גלגל הצבעים', title: 'גלגל הצבעים', onclick: () => wheelSheet(current, (c) => { pick(c); titleSheet(); }, titleSheet) }, h('i', { class: 'mix-wheel' }))),
        h('button', { class: 'palette-btn', onclick: () => { palette = (palette + 1) % PALETTES.length; store.setMeta('palette', palette); paint(); } }, svg('M7 7h11l-3-3M17 17H6l3 3', 16), 'פלטה אחרת')); };
    function paint() {
      const st = titleStyle(d), solid = MATERIAL_SHAPES.includes(st.shape), all = getPapers();
      body.replaceChildren(
        h('div', { class: 'ts-preview' }, (() => { const el = dress(h('div', { class: 'pl-banner' }, tapeEl(tapeTitle(page), st, 'span')), st); return el; })()),
        sec('צורה'), h('div', { class: 'picker' }, ...TITLE_SHAPES.map(([id, name]) => h('button', { class: 'pick ts-pick' + (st.shape === id ? ' on' : ''), 'aria-label': name, title: name, 'aria-pressed': String(st.shape === id), onclick: () => set({ shape: id }) }, sample({ ...st, shape: id }, 'אבג')))),
        ...(solid ? [sec('חומר'),
          h('div', { class: 'picker cats', role: 'tablist' }, h('button', { class: 'pick text' + (fam < 0 ? ' on' : ''), role: 'tab', 'aria-selected': String(fam < 0), onclick: () => { fam = -1; set({ paper: null }); } }, 'צבע'),
            ...PAPER_FAMILIES.map(([name], i) => h('button', { class: 'pick text' + (fam === i ? ' on' : ''), role: 'tab', 'aria-selected': String(fam === i), onclick: () => { fam = i; paint(); } }, name))),
          fam < 0 ? tin(st.paper ? null : st.c, (c) => set({ c, paper: null }))
            : h('div', { class: 'picker', 'aria-label': 'ניירות' }, ...PAPER_FAMILIES[fam][1].map((id) => all.find((p) => p.id === id)).filter(Boolean).map((p) => h('button', { class: 'pick paper' + (st.paper === p.id ? ' on' : ''), 'aria-label': p.name, title: p.name, style: { backgroundImage: `url(${p.url || (p.url = p.tile.toDataURL())})` }, onclick: () => set({ paper: p.id }) })))]
          : st.shape === 'none' ? [] : [sec(st.shape === 'marker' ? 'צבע המרקר' : 'צבע הקו'), tin(st.c, (c) => set({ c }))]),
        sec('כתב'), h('div', { class: 'picker' }, ...TITLE_FONTS.map(([id, name]) => h('button', { class: 'pick ts-pick wide' + (st.font === id ? ' on' : ''), 'aria-label': name, title: name, 'aria-pressed': String(st.font === id), onclick: () => set({ font: id }) }, sample({ ...st, shape: 'none', paper: null, ink: '#1E1D1C', font: id }, 'אבג')))),
        sec('צבע הכתב'), tin(st.ink, (c) => set({ ink: c }), h('button', { class: 'pan auto' + (st.ink ? '' : ' on'), 'aria-pressed': String(!st.ink), onclick: () => set({ ink: null }) }, 'לבד')),
        sec('גודל'), slider('', 70, 150, 5, Math.round(st.size * 100), (v) => { d.ts = { ...titleStyle(d), size: v / 100 }; live(); }),
        sec('הטיה'), slider('', -8, 8, 0.5, st.tilt, (v) => { d.ts = { ...titleStyle(d), tilt: v }; live(); }),
        sec('מיקום'), h('div', { class: 'chips' }, ...[['start', isRtl() ? 'בצד ימין' : 'בצד שמאל'], ['center', 'באמצע'], ['end', isRtl() ? 'בצד שמאל' : 'בצד ימין']].map(([a, name]) => h('button', { class: 'chip' + (st.a === a ? ' on' : ''), 'aria-pressed': String(st.a === a), onclick: () => set({ a }) }, name))),
        h('label', { class: 'field-row' }, 'הכיתוב', input),
        h('p', { class: 'muted' }, 'אותם חומרים כמו בעמוד היצירה. עמודים חדשים ייפתחו עם העיצוב שנבחר כאן.'));
    }
    // sliders: the page and the preview follow the finger, and the choice is kept when it lifts
    let t; const live = () => { const pv = body.querySelector('.ts-preview'); if (pv) pv.replaceChildren(dress(h('div', { class: 'pl-banner' }, tapeEl(tapeTitle(page), titleStyle(d), 'span')), titleStyle(d))); clearTimeout(t); t = setTimeout(() => { store.setMeta('titlestyle', d.ts); changed(); }, 250); };
    paint(); sheet('עיצוב הכותרת', body);
  }

  // ---- the parts a page can be built from. Each sits in a block on the dot grid. ----
  const today = new Date(), todayIso = iso(today);
  const cellEdit = async (day) => { if (readonly) return; const v = await ask(tr('{d} ב{m}', { d: day, m: MONTHS[d.m] }), { value: d.cells[day] || '', placeholder: 'מה קורה ביום הזה?', ok: 'שמירה' }); if (v === null) return; if (v) d.cells[day] = v; else delete d.cells[day]; changed(); };
  // the colour of a month's numbers: all of them, or only the days that have something in them. Today keeps its own look
  const numTint = () => { const k = d.mark || {}; return (day) => (!k.c || (today.getFullYear() === d.y && today.getMonth() === d.m && today.getDate() === day) || (k.only && !d.cells[day] && !eventsOn(isoOf(d.y, d.m, day), evs).length) ? '' : k.c); };
  const listOf = (b) => { if (b.list && b.list.startsWith('x:')) { d.extra = d.extra || {}; return (d.extra[b.list] = d.extra[b.list] || []); } const k = b.list || 'items'; return (d[k] = d[k] || []); };
  const dateNum = () => (page.kind === 'day' ? fromIso(d.date).getDate() : null);
  const parts = {
    title() { // the strip at the top. Touching it changes the page's title; an empty title brings the usual one back
      const text = tapeTitle(page);
      const tape = tapeEl(text, titleStyle(d), readonly ? 'span' : 'button'); if (!readonly) tape.addEventListener('click', titleSheet);
      const pen = readonly ? null : h('button', { class: 'pl-pen', 'aria-label': 'עיצוב הכותרת', title: 'עיצוב הכותרת', onclick: titleSheet }, svg('M4 20l4-1L19 8l-3-3L5 16l-1 4z', 14));
      let sub = null, tags = [];
      if (page.kind === 'day') { const x = fromIso(d.date); sub = (d.title ? tr('יום {w}, ', { w: DAYS[x.getDay()] }) : '') + tr('{d} ב{m}', { d: x.getDate(), m: MONTHS[x.getMonth()] }); tags = tagsOf(x); }
      else if (page.kind === 'week') { const a = fromIso(d.start); sub = ltr(`${dayMonth(a.getDate(), a.getMonth() + 1)} – ${dayMonth(addDays(a, 6).getDate(), addDays(a, 6).getMonth() + 1)}`); }
      else if (page.kind === 'ytrack') sub = String(d.y);
      else if (page.kind === 'month' || page.kind === 'habits') sub = d.title || page.kind === 'habits' ? `${MONTHS[d.m]} ${d.y}` : String(d.y);
      else if (page.kind === 'year') { const a = d.months[0], z = d.months[d.months.length - 1]; sub = tr('{a} עד {b}', { a: `${MONTHS[a.m]} ${a.y}`, b: `${MONTHS[z.m]} ${z.y}` }); }
      return dress(h('div', { class: 'pl-banner' }, tape, pen, sub ? h('span', { class: 'pl-sub' }, sub) : null, tags.length ? h('span', { class: 'pl-tags' }, ...tags) : null), titleStyle(d));
    },
    ygrid() { // one thing followed through a whole year: a column a month, a square a day, coloured from the legend
      // older pages could be given two turquoises that look the same: the second becomes a colour of its own
      const twin = d.legend.find((l) => l.c === '#35B8B0' && !l.own); if (twin && d.legend.some((l) => l.c === '#2B9690')) twin.c = farColor(d.legend.filter((l) => l !== twin).map((l) => l.c));
      const pen = Math.min(d.pen || 0, d.legend.length - 1), isYear = today.getFullYear() === d.y;
      const cells = [h('span', { class: 'yg-corner' }), ...MONTHS.map((nm) => h('b', { class: 'yg-m', title: nm }, nm[0]))];
      for (let day = 1; day <= 31; day++) {
        cells.push(h('span', { class: 'yg-d' }, String(day)));
        for (let m = 0; m < 12; m++) {
          if (day > new Date(d.y, m + 1, 0).getDate()) { cells.push(h('span', { class: 'yg-c none' })); continue; }
          const k = `${m}-${day}`, v = d.cells[k], lg = v != null ? d.legend[v] : null;
          const el = h(readonly ? 'span' : 'button', { class: 'yg-c' + (lg ? ' on' : '') + (isYear && today.getMonth() === m && today.getDate() === day ? ' now' : ''), 'aria-label': readonly ? null : tr(lg ? '{d} ב{m}: {n}' : '{d} ב{m}', { d: day, m: MONTHS[m], n: lg && tr(lg.name) }),
            onclick: readonly ? null : () => { if (d.cells[k] === pen) delete d.cells[k]; else d.cells[k] = pen; changed(); } });
          if (lg) el.style.setProperty('--c', lg.c); cells.push(el);
        }
      }
      const legend = h('div', { class: 'yg-legend' }, readonly ? null : h('small', {}, 'בוחרים צבע, ואז נוגעים בריבועים'),
        ...d.legend.map((lg, i) => { const row = h('div', { class: 'yg-key' + (i === pen && !readonly ? ' on' : '') },
          h(readonly ? 'span' : 'button', { class: 'yg-dot', 'aria-label': readonly ? null : tr('לצבוע ב: {n}', { n: tr(lg.name) }), 'aria-pressed': readonly ? null : String(i === pen), onclick: readonly ? null : () => { d.pen = i; changed(); } }),
          h(readonly ? 'span' : 'button', { class: 'yg-name', onclick: readonly ? null : () => keySheet(lg, i, lg.name, lg.c) }, lg.name));
          row.style.setProperty('--c', lg.c); return row; }),
        readonly || d.legend.length >= 7 ? null : h('button', { class: 'yg-add', onclick: async () => { const v = await ask('צבע חדש: מה הוא מסמן?', { placeholder: 'למשל: יום בטבע', ok: 'הוספה' }); if (!v) return; d.legend.push({ name: v, c: farColor(d.legend.map((l) => l.c)) }); d.pen = d.legend.length - 1; changed(); } }, '+ צבע'));
      return h('div', { class: 'pl-ygrid' }, h('div', { class: 'yg' }, ...cells), legend);
    },
    htrack() { // a month of habits: the days run down two columns, one square a day for each habit
      const n = new Date(d.y, d.m + 1, 0).getDate(), first = new Date(d.y, d.m, 1).getDay(), isNow = today.getFullYear() === d.y && today.getMonth() === d.m;
      const rename = async (hb) => { if (readonly) return; const v = await ask('שם ההרגל', { value: hb.name, placeholder: 'ריק מוחק את ההרגל', ok: 'שמירה' }); if (v === null) return; if (!v) d.habits.splice(d.habits.indexOf(hb), 1); else hb.name = v; changed(); };
      const vars = (el, o) => { for (const k in o) el.style.setProperty(k, o[k]); return el; }; // custom properties have to be set this way
      const half = (from, to, lead) => vars(h('div', { class: 'pl-ht' + (d.habits.length > 4 ? ' many' : '') },
        lead, ...d.habits.map((hb) => h('button', { class: 'pl-ht-name', onclick: () => rename(hb) }, h('span', {}, hb.name))),
        ...Array.from({ length: to - from + 1 }, (_, i) => from + i).flatMap((day) => { const wd = (first + day - 1) % 7; return [
          h('span', { class: 'pl-ht-day' + (wd === 6 ? ' sat' : '') + (isNow && today.getDate() === day ? ' today' : '') }, h('b', {}, String(day)), h('i', {}, DAY_LETTERS[wd])),
          ...d.habits.map((hb, k) => vars(h('button', { class: 'pl-ht-cell' + (hb.on[day] ? ' on' : '') + (wd === 6 ? ' sat' : ''), 'aria-label': tr('{h}, {d} ב{m}', { h: tr(hb.name), d: day, m: MONTHS[d.m] }), 'aria-pressed': String(!!hb.on[day]), onclick: () => { if (readonly) return; if (hb.on[day]) delete hb.on[day]; else hb.on[day] = 1; changed(); } }), { '--c': EVENT_COLORS[k % EVENT_COLORS.length] }))]; })), { '--n': Math.max(1, d.habits.length) });
      const add = readonly || d.habits.length >= 7 ? h('span', {}) : h('button', { class: 'pl-ht-add', onclick: async () => { const v = await ask('הרגל חדש', { placeholder: 'למשל: קריאה', ok: 'הוספה' }); if (v) { d.habits.push({ name: v, on: {} }); changed(); } } }, '+ הרגל');
      return h('div', { class: 'pl-htrack' }, half(1, 16, add), half(17, n, h('span', {})));
    },
    day(b) { // one day of the week
      const a = fromIso(d.start), day = addDays(a, b.i), isToday = b.i < 5 ? iso(day) === todayIso : (iso(day) === todayIso || iso(addDays(day, 1)) === todayIso);
      const both = b.i < 5 ? [day] : [day, addDays(day, 1)];
      return box(b.i < 5 ? DAYS[b.i] : 'שישי ושבת', day.getDate(), d.days[b.i], isToday ? 'today' : '', tagsOf(...both), [...planRows(...both), ...occRows(...both)]);
    },
    // on a day page the day's repeating events head its main list, unless the page shows them by the hour
    box: (b) => box(b.title || '', b.num ? dateNum() : null, listOf(b), b.open ? 'tall' : '', [], page.kind === 'day' && b.num ? [...planRows(fromIso(d.date)), ...(blocks.some((k) => k.t === 'hours') ? [] : occRows(fromIso(d.date)))] : []),
    habits() {
      d.habits = d.habits || [{ name: 'מים', on: [0, 0, 0, 0, 0, 0, 0] }];
      return h('div', { class: 'pl-habits' },
        readonly ? h('span', {}) : h('button', { class: 'pl-hadd', 'aria-label': 'הרגל חדש למעקב', onclick: async () => { const v = await ask('הרגל חדש', { placeholder: 'למשל: הליכה' }); if (v) { d.habits.push({ name: v, on: [0, 0, 0, 0, 0, 0, 0] }); changed(); } } }, '+ הרגל'),
        ...DAY_LETTERS.map((l) => h('span', { class: 'pl-hl' }, l)),
        ...d.habits.flatMap((hb) => [
          h('button', { class: 'pl-hname', onclick: async () => { if (readonly) return; const v = await ask('שם ההרגל', { value: hb.name, ok: 'שמירה' }); if (v === null) return; if (!v) d.habits.splice(d.habits.indexOf(hb), 1); else hb.name = v; changed(); } }, hb.name),
          ...hb.on.map((on, i) => h('button', { class: 'pl-hcell' + (on ? ' on' : ''), 'aria-label': tr('{h}, יום {d}', { h: tr(hb.name), d: DAYS[i] }), 'aria-pressed': String(!!on), onclick: () => { if (readonly) return; hb.on[i] = on ? 0 : 1; changed(); } })),
        ]));
    },
    hours() {
      d.hours = d.hours || {};
      return h('div', { class: 'pl-hours' }, ...Array.from({ length: 16 }, (_, i) => i + 7).map((hr) => h('button', { class: 'pl-hour', onclick: async () => {
        if (readonly) return; const v = await ask(`${hr}:00`, { value: d.hours[hr] || '', placeholder: 'מה קורה בשעה הזאת?', ok: 'שמירה' }); if (v === null) return;
        if (v) d.hours[hr] = v; else delete d.hours[hr]; changed();
      } }, h('b', {}, String(hr).padStart(2, '0')), ...occOf(fromIso(d.date)).filter((o) => parseInt(o.time, 10) === hr).map((o) => h('em', { class: 'pl-otext' }, `${o.time} ${o.t}`)), h('span', {}, d.hours[hr] || ''))));
    },
    month() {
      const first = new Date(d.y, d.m, 1), n = new Date(d.y, d.m + 1, 0).getDate(), cells = [], tint = numTint();
      for (let i = 0; i < first.getDay(); i++) cells.push(h('div', { class: 'pl-mcell off' }));
      for (let day = 1; day <= n; day++) cells.push(h('button', { class: 'pl-mcell' + (today.getFullYear() === d.y && today.getMonth() === d.m && today.getDate() === day ? ' today' : ''), onclick: () => cellEdit(day) },
        h('span', { class: 'pl-mnum', style: { color: tint(day) } }, String(day)), ...holidaysOn(d.y, d.m, day, hsets).slice(0, 1).map((nm) => h('span', { class: 'pl-hol' }, nm)), d.cells[day] ? h('span', { class: 'pl-mtext' }, d.cells[day]) : null,
        ...eventsOn(isoOf(d.y, d.m, day), evs).filter((e) => e.rep).slice(0, 2).map((o) => h('span', { class: 'pl-rec' }, `${o.time ? o.time + ' ' : ''}${o.t}`)),
        ...eventsOn(isoOf(d.y, d.m, day), evs).filter((e) => !e.rep).slice(0, 2).map((e, k) => { const iso2 = isoOf(d.y, d.m, day); return h('i', { class: 'pl-ev' + (e.from === iso2 ? ' start' : '') + (e.to === iso2 ? ' end' : ''), style: { background: e.c, bottom: `${0.15 + k * 1.1}em` } }, e.from === iso2 || day === 1 || cells.length % 7 === 0 ? h('b', {}, e.t) : null); })));
      while (cells.length % 7) cells.push(h('div', { class: 'pl-mcell off' }));
      return h('div', { class: 'pl-mwrap' }, h('div', { class: 'pl-mhead' }, ...DAY_LETTERS.map((l) => h('span', {}, l))), h('div', { class: 'pl-month' }, ...cells));
    },
    mlist() { // the month as a running list of its days
      const first = new Date(d.y, d.m, 1), n = new Date(d.y, d.m + 1, 0).getDate(), tint = numTint();
      return h('div', { class: 'pl-mlist' }, ...Array.from({ length: n }, (_, i) => { const wd = (first.getDay() + i) % 7, isToday = today.getFullYear() === d.y && today.getMonth() === d.m && today.getDate() === i + 1;
        return h('button', { class: 'pl-mrow' + (wd === 6 ? ' sat' : '') + (isToday ? ' today' : ''), onclick: () => cellEdit(i + 1) }, h('b', { style: { color: tint(i + 1) } }, String(i + 1)), h('i', {}, DAY_LETTERS[wd]), h('span', {}, d.cells[i + 1] || ''), ...tagsOf(new Date(d.y, d.m, i + 1)), ...occOf(new Date(d.y, d.m, i + 1)).map((o) => h('em', { class: 'pl-otext' }, `${o.time ? o.time + ' ' : ''}${o.t}`))); }));
    },
    ymonth: (b) => { const el = monthBox(d.months[b.i], b.v); el.classList.add(b.v || 'cal'); return el; },
    free: () => h('div', { class: 'pl-free' }, edit ? 'מקום פנוי ליצירה' : ''),
  };
  if (edit && !d.blocks) d.blocks = presetBlocks(page.kind, d); // from here on the page keeps its own arrangement
  const blocks = d.blocks || presetBlocks(page.kind, d);
  // Arranging the page: a block follows the finger from dot to dot, and its corner handle stretches it.
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function grab(e, b, el, mode) {
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId);
    const c = root.getBoundingClientRect().width / 20, sx = e.clientX, sy = e.clientY, o = { ...b };
    const move = (ev) => {
      const dx = Math.round((sx - ev.clientX) / c), dy = Math.round((ev.clientY - sy) / c); // in Hebrew the page is measured from the right
      if (mode === 'move') { b.x = clamp(o.x + dx, 0, 19 - b.w); b.y = clamp(o.y + dy, 0, 27 - b.h); } else { b.w = clamp(o.w + dx, 2, 19 - b.x); b.h = clamp(o.h + dy, 1, 27 - b.y); }
      Object.assign(el.style, place(b));
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); edit.sel = blocks.indexOf(b); onchange(); redraw(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  const FRAMES = ['box', 'top', 'none'];
  root.replaceChildren(...blocks.map((b, i) => {
    const el = h('div', { class: `pl-block t-${b.t} f-${b.frame || 'none'}` + (edit && edit.sel === i ? ' sel' : ''), style: place(b) }, parts[b.t] ? parts[b.t](b) : null);
    if (edit) {
      el.addEventListener('pointerdown', (e) => grab(e, b, el, 'move'));
      const size = h('span', { class: 'bk-size', 'aria-hidden': 'true' }); size.addEventListener('pointerdown', (e) => grab(e, b, el, 'size'));
      const stop = (fn) => (e) => { e.stopPropagation(); fn(); onchange(); redraw(); };
      const del = h('button', { class: 'bk-del', 'aria-label': 'להסיר את החלק מהעמוד', onclick: stop(() => { blocks.splice(i, 1); edit.sel = -1; }) }, '×');
      const frame = h('button', { class: 'bk-frame', 'aria-label': 'להחליף מסגרת: מלאה, קו עליון או בלי', onclick: stop(() => { b.frame = FRAMES[(FRAMES.indexOf(b.frame || 'none') + 1) % 3]; }) }, 'מסגרת');
      for (const k of [del, frame]) k.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.append(del, frame, size);
    }
    return el;
  }));
  root.classList.add('planner', 'grid'); root.classList.toggle('readonly', readonly); root.classList.toggle('editing', !!edit);
  keepFit(root);
  onrender();
}

// ---- how a title can look: made of the same materials as the creation page ----
export const TITLE_SHAPES = [['tape', 'סרט קרוע'], ['strip', 'פס טייפ ישר'], ['ribbon', 'סרט מקופל'], ['label', 'תווית'], ['marker', 'מרקר'], ['under', 'קו גלי'], ['none', 'בלי רקע']];
export const TITLE_FONTS = [['hand', 'כתב יד'], ['stamp', 'אותיות חותמת'], ['type', 'מכונת כתיבה'], ['sticker', 'מדבקה'], ['cut', 'אותיות גזורות']];
const MATERIAL_SHAPES = ['tape', 'strip', 'ribbon', 'label']; // the shapes that are a piece of paper or tape
// shape, material (a paper from the drawer, or a plain colour), lettering, ink, size, tilt and side
export function titleStyle(d) {
  const t = d.ts || {}, base = { shape: 'tape', paper: null, c: '#1E1D1C', font: 'hand', ink: null, size: 1, tilt: -1.4, a: 'start' };
  if (t.s && !t.shape) { // the first, simpler set of styles
    const was = { tape: { shape: 'tape' }, washi: { shape: 'strip' }, marker: { shape: 'marker' }, stamp: { shape: 'none', font: 'stamp', ink: t.c }, under: { shape: 'under' }, box: { shape: 'label', c: '#FFFDF9' }, ribbon: { shape: 'ribbon' } }[t.s] || {};
    return { ...base, c: t.c || base.c, a: t.a || 'start', ...was };
  }
  return { ...base, ...t };
}
const lumOf = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
const paperCss = new Map(); // paper id -> how light it is; its picture is added to the page's styles once
function usePaper(id) {
  if (paperCss.has(id)) return paperCss.get(id);
  const p = getPapers().find((x) => x.id === id); if (!p) return 255;
  const one = document.createElement('canvas'); one.width = one.height = 1; const c = one.getContext('2d', { willReadFrequently: true }); c.drawImage(p.tile, 0, 0, 1, 1);
  const px = c.getImageData(0, 0, 1, 1).data, lum = px[3] < 40 ? 255 : px[0] * 0.3 + px[1] * 0.59 + px[2] * 0.11;
  const style = document.createElement('style'); style.textContent = `.pm-${id} .pl-tape{background-image:url(${p.url || (p.url = p.tile.toDataURL())})}`; document.head.append(style);
  paperCss.set(id, lum); return lum;
}
// The title strip itself. Cut-out lettering gives every letter its own scrap of paper.
function tapeEl(text, st, tag) {
  return h('span', { class: 'pl-cut' }, h(tag, { class: 'pl-tape' }, ...(st.font === 'cut' ? [...text].map((ch, i) => (ch === ' ' ? h('span', { class: 'cutgap' }) : h('span', { class: 'cutl c' + (i % 4) }, ch))) : [text])));
}
// Puts a title's design on its banner: classes for shape, lettering and side, and the colours as variables.
function dress(el, st) {
  const solid = MATERIAL_SHAPES.includes(st.shape); let lum = lumOf(st.c);
  el.classList.add('sh-' + st.shape, 'ft-' + st.font, 'al-' + st.a);
  if (solid && st.paper) { lum = usePaper(st.paper); el.classList.add('pm-' + st.paper); if (lum > 215) el.classList.add('pm-light'); }
  const ink = st.ink || (solid ? (lum > 150 || st.font === 'sticker' /* its letters have a white edge of their own */ ? '#1E1D1C' : '#FFFDF9') : st.shape === 'none' ? st.c : '#1E1D1C');
  // thin papers let through what is under them: that is white, not the plain colour chosen before (lace keeps its holes)
  el.style.setProperty('--tc', solid && st.paper ? (st.paper === 'w-lace' ? 'transparent' : '#FFFDF9') : st.c); el.style.setProperty('--tt', ink); el.style.setProperty('--ts', st.size); el.style.setProperty('--tr', st.tilt + 'deg');
  return el;
}

// ---- the dot grid: 19 squares across and 27 down, between the dots of the page ----
const place = (b) => ({ insetInlineStart: `${2.5 + 5 * b.x}%`, top: `${(25 + 50 * b.y) / 14}%`, width: `${5 * b.w}%`, height: `${(50 * b.h) / 14}%` });
// Type size and the size of one square, for a page shown `width` pixels wide.
// The rows of a month in the yearly plan always fit its box: when there are many, their writing gets smaller, and only theirs.
function fitMonths(root) {
  for (const box of root.querySelectorAll('.pl-ybox')) {
    const list = box.querySelector('.pl-yitems'); if (!list) continue;
    list.classList.remove('tight'); list.style.fontSize = '';
    const end = box.getBoundingClientRect(); if (!end.height || !list.lastElementChild) continue;
    const over = () => { let b = 0; for (const el of list.children) b = Math.max(b, el.getBoundingClientRect().bottom); return b > end.bottom + 1; };
    if (!over()) continue;
    list.classList.add('tight'); for (let k = 1; over() && k > 0.28; k *= 0.94) list.style.fontSize = k + 'em';
  }
}
// The same for a day in the monthly calendar: a long holiday or a few lines shrink until the whole of them fits, and the number does not.
function fitDays(root) {
  for (const cell of root.querySelectorAll('.pl-mcell')) {
    const texts = cell.querySelectorAll('.pl-hol, .pl-mtext, .pl-rec'); if (!texts.length) continue;
    texts.forEach((t) => { t.style.fontSize = ''; });
    const r = cell.getBoundingClientRect(); if (!r.height) continue;
    const over = () => texts[texts.length - 1].getBoundingClientRect().bottom > r.bottom - 1 || [...texts].some((t) => t.scrollWidth > t.clientWidth + 1);
    if (!over()) continue;
    const from = [...texts].map((t) => parseFloat(getComputedStyle(t).fontSize));
    for (let k = 0.94; k > 0.4; k *= 0.94) { texts.forEach((t, i) => { t.style.fontSize = from[i] * k + 'px'; }); if (!over()) break; }
  }
}
const fitting = new WeakSet();
function keepFit(root) { const fit = () => { fitMonths(root); fitDays(root); }; if (fitting.has(root)) fit(); else { fitting.add(root); new ResizeObserver(fit).observe(root); } }
export function sizePlanner(el, width) { el.style.fontSize = width / 36 + 'px'; el.style.setProperty('--cell', width / 20 + 'px'); }
const B = (t, x, y, w, h, o = {}) => ({ t, x, y, w, h, ...o });
// The ready-made arrangements. A page that was arranged by hand keeps its own list of blocks instead.
export function presetBlocks(kind, d) {
  const lay = d.layout, T = B('title', 0, 0, 19, 2), six = [0, 1, 2, 3, 4, 5];
  if (kind === 'day') {
    if (lay === 'sections') return [T, B('box', 0, 3, 19, 7, { list: 'top', title: 'הכי חשוב היום', num: true, frame: 'top' }), B('box', 0, 11, 19, 7, { list: 'items', title: 'משימות', frame: 'top' }), B('box', 0, 19, 19, 7, { list: 'notes', title: 'רגעים והערות', frame: 'top' })];
    if (lay === 'hours') return [T, B('hours', 0, 3, 9, 16), B('box', 10, 3, 9, 24, { list: 'items', title: 'משימות', num: true, frame: 'box' })];
    return [T, B('box', 0, 3, 19, 24, { list: 'items', title: 'היום', num: true, open: true, frame: 'top' })];
  }
  if (kind === 'week') {
    const habits = d.noHabits ? [] : [B('habits', 0, 24, 19, 3)];
    if (lay === 'rows') return [T, ...six.map((i) => B('day', 0, 3 + i * 3, 19, 3, { i, frame: 'box' })), ...habits.map((b) => ({ ...b, y: 23 }))];
    if (lay === 'side') return [T, ...six.map((i) => B('day', 0, 3 + i * 3, 9, 3, { i, frame: 'box' })), B('box', 10, 3, 9, 18, { list: 'notes', title: 'הערות ורעיונות', frame: 'box' }), ...habits.map((b) => ({ ...b, y: 23 }))];
    return [T, ...six.map((i) => B('day', (i % 2) * 10, 3 + Math.floor(i / 2) * 7, 9, 6, { i, frame: 'box' })), ...habits];
  }
  if (kind === 'month') return lay === 'list' ? [T, B('mlist', 0, 3, 19, 16)] : [T, B('month', 1, 3, 17.5, 19)];
  if (kind === 'year') {
    if (lay === 'rows') return [T, ...six.map((i) => B('ymonth', 0, 3 + i * 4, 19, 4, { i, v: 'rows', frame: 'top' }))];
    return [T, ...six.map((i) => B('ymonth', (i % 2) * 10, 3 + Math.floor(i / 2) * 8, 9, 7, { i, v: lay === 'lines' ? 'lines' : 'cal', frame: 'top' }))];
  }
  if (kind === 'habits') return [T, B('htrack', 0, 3, 19, 18)];
  if (kind === 'ytrack') return [T, B('ygrid', 0, 3, 19, 24)];
  return [T, B('box', 0, 3, 19, 24, { list: 'items', title: '', open: true, frame: 'none' })];
}

// The journal's writing makes room for whatever is glued on the page: each line moves aside,
// or further down, the way a hand writes around a sticker. `frame` is the page element, `mask`
// comes from the engine (null when nothing is glued).
export function avoidGlued(root, frame, mask) {
  const items = root.querySelectorAll('.pl-item');
  for (const el of items) { el.style.marginLeft = ''; el.style.marginRight = ''; el.style.marginTop = ''; }
  if (!mask || !items.length) return;
  const f = frame.getBoundingClientRect(), k = mask.w / f.width, rtl = isRtl();
  for (const el of items) {
    const box = (el.closest('.pl-ybox.rows') ? el : el.parentElement).getBoundingClientRect(), x0 = Math.max(0, Math.floor((box.left - f.left) * k)), x1 = Math.min(mask.w, Math.ceil((box.right - f.left) * k));
    let down = 0;
    for (let turn = 0; turn < 14; turn++) {
      const r = el.getBoundingClientRect(), y0 = Math.max(0, Math.floor((r.top - f.top) * k)), y1 = Math.min(mask.h, Math.ceil((r.bottom - f.top) * k));
      let best = [x0, x0], start = -1, hit = false;
      for (let x = x0; x <= x1; x++) {
        let taken = x === x1; if (!taken) for (let y = y0; y < y1; y++) if (mask.a[y * mask.w + x]) { taken = true; hit = true; break; }
        if (!taken && start < 0) start = x;
        if (taken && start >= 0) { if (rtl ? x - start >= best[1] - best[0] : x - start > best[1] - best[0]) best = [start, x]; start = -1; } // on a tie, the later run: the side nearer the start of a Hebrew line
      }
      if (!hit) break;
      if ((best[1] - best[0]) / k >= Math.max(box.width * 0.4, 70)) {
        const left = best[0] > x0 ? (best[0] - x0) / k + 4 : 0, right = best[1] < x1 ? (x1 - best[1]) / k + 4 : 0;
        if (Math.abs(left - (parseFloat(el.style.marginLeft) || 0)) < 1 && Math.abs(right - (parseFloat(el.style.marginRight) || 0)) < 1) break;
        el.style.marginLeft = left + 'px'; el.style.marginRight = right + 'px';
      } else { // no room beside it: go below
        down += Math.max(8, r.height * 0.5); el.style.marginLeft = ''; el.style.marginRight = ''; el.style.marginTop = down + 'px';
        if (r.top + down > f.top + mask.h / k) break;
      }
    }
  }
}

// The layouts each kind of page can take: [id, name, a small diagram]. The words on the page stay when the layout changes.
export const LAYOUTS = {
  day: [['list', 'רשימה אחת', 'M4 3h16v18H4zM7 8h10M7 12h10M7 16h7'], ['sections', 'שלושה חלקים', 'M4 3h16v18H4zM4 9h16M4 15h16'], ['hours', 'לפי שעות', 'M4 3h16v18H4zM12 3v18M14 7h2M14 11h2M14 15h2M14 19h2M6 8h4M6 12h4']],
  week: [['grid', 'שישה ריבועים', 'M4 3h16v18H4zM12 3v18M4 9h16M4 15h16'], ['rows', 'שורה לכל יום', 'M4 3h16v18H4zM4 6h16M4 9h16M4 12h16M4 15h16M4 18h16'], ['side', 'ימים בצד, מקום פנוי לידם', 'M4 3h16v18H4zM12 3v18M12 6h8M12 9h8M12 12h8M12 15h8M12 18h8']],
  year: [['cal', 'לוח קטן ותאריכים לידו', 'M4 3h16v18H4zM12 3v18M4 9h16M4 15h16M14 5h2v2h-2zM6 5h2v2H6zM14 11h2v2h-2zM6 11h2v2H6zM14 17h2v2h-2zM6 17h2v2H6z'], ['lines', 'רק תאריכים, יותר מקום לכתוב', 'M4 3h16v18H4zM12 3v18M4 9h16M4 15h16M14 6h4M6 6h4M14 12h4M6 12h4M14 18h4M6 18h4'], ['rows', 'חודש בכל שורה', 'M4 3h16v18H4zM4 6h16M4 9h16M4 12h16M4 15h16M4 18h16M16 3v18']],
  month: [['cal', 'לוח חודשי', 'M4 4h16v16H4zM4 8h16M4 12h16M4 16h16M8 4v16M12 4v16M16 4v16'], ['list', 'רשימת ימים', 'M4 3h16v18H4zM12 3v18M6 7h4M6 10h4M6 13h4M6 16h4M14 7h4M14 10h4M14 13h4M14 16h4']],
};

// The dates a journal page covers, as yyyy-mm-dd.
export function pageRange(page) {
  const d = page.data, I = (x) => isoOf(x.getFullYear(), x.getMonth(), x.getDate());
  if (page.kind === 'day') return [d.date, d.date];
  if (page.kind === 'week') return [d.start, I(addDays(fromIso(d.start), 6))];
  if (page.kind === 'month') return [isoOf(d.y, d.m, 1), I(new Date(d.y, d.m + 1, 0))];
  if (page.kind === 'year') { const z = d.months[d.months.length - 1]; return [isoOf(d.months[0].y, d.months[0].m, 1), I(new Date(z.y, z.m + 1, 0))]; }
  return null;
}
// Events and holidays. An event either runs over several days or repeats on fixed weekdays. Both belong to the
// whole notebook and show on every page whose dates they touch. `first` opens the sheet on one event's details.
export async function eventsSheet(range, onchange, first = null) {
  const evs = await getEvents(), body = h('div', { class: 'helpers' });
  const dm = (x) => { const [, mm, dd] = x.split('-').map(Number); return dayMonth(dd, mm); };
  const today = new Date(), start = range ? range[0] : isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  let editing = first, color = EVENT_COLORS[0], mode = first && first.rep ? 'rep' : 'span', days = first && first.rep ? [...first.rep.wd] : [fromIso(start).getDay()], every = first && first.rep ? first.rep.every || 1 : 1;
  const when = (e) => (e.rep ? tr(e.rep.every === 2 ? 'כל שבועיים ביום {d}' : 'כל יום {d}', { d: e.rep.wd.map((w) => DAYS[w]).join(', ') }) + (e.rep.time ? ' · ' + e.rep.time : '') : `⁦${dm(e.from)}–${dm(e.to)}⁩`);
  async function paint() {
    const on = await holidaySets(), shown = evs.filter((e) => !range || (e.rep ? e.from <= range[1] && (!e.until || e.until >= range[0]) : e.from <= range[1] && e.to >= range[0]));
    const name = h('input', { class: 'field', placeholder: mode === 'rep' ? 'למשל: חוג ציור' : 'למשל: חופשה בצפון', maxlength: 40, enterkeyhint: 'done' }), from = h('input', { class: 'field', type: 'date' }), to = h('input', { class: 'field', type: 'date' }), time = h('input', { class: 'field', type: 'time' });
    name.value = editing ? editing.t : ''; from.value = editing ? editing.from : start; to.value = editing ? (editing.rep ? editing.until || '' : editing.to) : mode === 'rep' ? '' : start; time.value = editing && editing.rep ? editing.rep.time || '' : ''; if (editing) color = editing.c;
    const swatches = h('div', { class: 'ev-colors' }, ...EVENT_COLORS.map((c) => h('button', { type: 'button', class: 'ev-color' + (c === color ? ' on' : ''), style: { background: c }, 'aria-label': 'צבע', 'aria-pressed': String(c === color), onclick: () => { color = c; [...swatches.children].forEach((b, k) => { b.classList.toggle('on', EVENT_COLORS[k] === c); b.setAttribute('aria-pressed', String(EVENT_COLORS[k] === c)); }); } })));
    const dayChips = h('div', { class: 'chips' }, ...DAYS.map((nm, w) => h('button', { type: 'button', class: 'chip' + (days.includes(w) ? ' on' : ''), 'aria-pressed': String(days.includes(w)), onclick: (ev) => { days = days.includes(w) ? days.filter((q) => q !== w) : [...days, w].sort(); ev.currentTarget.classList.toggle('on', days.includes(w)); ev.currentTarget.setAttribute('aria-pressed', String(days.includes(w))); } }, nm)));
    const save = async (ev) => {
      ev.preventDefault(); const t = name.value.trim(); if (!t || !from.value || (mode === 'span' && !to.value) || (mode === 'rep' && !days.length)) { name.focus(); return; }
      let rec;
      if (mode === 'rep') rec = { t, c: color, from: from.value, until: to.value && to.value >= from.value ? to.value : null, rep: { wd: [...days], time: time.value, every } };
      else { const a = from.value <= to.value ? from.value : to.value, z = from.value <= to.value ? to.value : from.value; rec = { t, c: color, from: a, to: z }; }
      if (editing) { for (const k of ['to', 'until', 'rep']) delete editing[k]; Object.assign(editing, rec); } else evs.push({ id: Date.now().toString(36), ...rec });
      editing = null; await saveEvents(); await onchange(); paint();
    };
    const off = editing && editing.rep && editing.ex ? Object.entries(editing.ex).sort() : [];
    body.replaceChildren(
      h('b', {}, range ? 'אירועים בתאריכים של העמוד' : 'כל האירועים'),
      shown.length ? h('div', { class: 'ev-list' }, ...shown.map((e) => h('div', { class: 'ev-row' + (e === editing ? ' on' : '') }, h('i', { style: { background: e.rep ? 'none' : e.c } }, e.rep ? '↻' : ''),
        h('button', { class: 'ev-name', onclick: () => { editing = e; mode = e.rep ? 'rep' : 'span'; if (e.rep) { days = [...e.rep.wd]; every = e.rep.every || 1; } paint(); } }, h('b', {}, e.t), h('small', {}, when(e))),
        h('button', { class: 'icon-btn', 'aria-label': 'למחוק את האירוע', onclick: async () => { evs.splice(evs.indexOf(e), 1); if (editing === e) editing = null; await saveEvents(); await onchange(); paint(); } }, '×')))) : h('p', { class: 'muted' }, 'עוד אין. אירוע מופיע בכל עמוד שהתאריכים שלו נוגעים בו.'),
      h('form', { class: 'ev-form', onsubmit: save }, h('b', {}, editing ? 'עריכת האירוע' : 'אירוע חדש'),
        editing ? null : h('div', { class: 'chips' }, ...[['span', 'נמשך כמה ימים'], ['rep', 'חוזר בימים קבועים']].map(([m, nm]) => h('button', { type: 'button', class: 'chip' + (mode === m ? ' on' : ''), 'aria-pressed': String(mode === m), onclick: () => { mode = m; paint(); } }, nm))),
        name,
        ...(mode === 'rep' ? [h('label', { class: 'field-row' }, 'באילו ימים', dayChips),
          h('div', { class: 'chips' }, ...[[1, 'כל שבוע'], [2, 'כל שבועיים']].map(([n, nm]) => h('button', { type: 'button', class: 'chip' + (every === n ? ' on' : ''), 'aria-pressed': String(every === n), onclick: (ev) => { every = n; [...ev.currentTarget.parentElement.children].forEach((b, k) => b.classList.toggle('on', k === n - 1)); } }, nm))),
          h('div', { class: 'ev-dates' }, h('label', {}, 'שעה (לא חובה)', time), h('label', {}, 'החל מתאריך', from)),
          h('label', { class: 'field-row' }, 'עד תאריך (ריק: בלי סוף)', to)]
          : [h('div', { class: 'ev-dates' }, h('label', {}, 'מתאריך', from), h('label', {}, 'עד תאריך', to))]),
        mode === 'rep' ? null : swatches, // a repeating event is written plainly, without a colour
        h('button', { class: 'btn primary', type: 'submit' }, editing ? (editing.rep ? 'לשמור לכל הפעמים' : 'שמירה') : 'להוסיף'),
        editing ? h('button', { class: 'btn', type: 'button', onclick: () => { editing = null; paint(); } }, 'ביטול העריכה') : null,
        off.length ? h('div', { class: 'ev-off' }, h('small', {}, 'פעמים ששונות מהסדרה. נגיעה מחזירה לרגיל:'), h('div', { class: 'chips' }, ...off.map(([iso2, x]) => h('button', { type: 'button', class: 'chip', onclick: async () => { delete editing.ex[iso2]; await saveEvents(); await onchange(); paint(); } }, `${dm(iso2)} · ${x.skip ? tr('לא מתקיים') : [x.time, x.t].filter(Boolean).join(' ')}`)))) : null),
      h('b', {}, 'חגים שמופיעים בלוחות'),
      ...HOLIDAY_SETS.map(([id, label, note]) => { const b = h('button', { class: 'switch-row', role: 'switch', 'aria-checked': String(on.includes(id)), onclick: async () => { const now = (await holidaySets()).filter((x) => x !== id); if (b.getAttribute('aria-checked') !== 'true') now.push(id); await setHolidaySets(now); b.setAttribute('aria-checked', String(now.includes(id))); await onchange(); } }, h('span', {}, h('b', {}, label), note ? h('small', {}, note) : null), h('span', { class: 'switch' })); return b; }));
  }
  await paint(); sheet('אירועים וחגים', body);
}
