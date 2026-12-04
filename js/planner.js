// Journal pages: day, week, month and collection. They are plain HTML laid over
// the page art, so the text stays searchable and editable.
import { h, sheet, closeSheet, ask } from './ui.js';
import { store } from './store.js';

export const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAY_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const DEFAULT_KEY = [
  { id: 't', g: '•', name: 'משימה', task: true },
  { id: 'e', g: '○', name: 'אירוע' },
  { id: 'n', g: '–', name: 'הערה' },
  { id: 'h', g: '♡', name: 'רגע טוב' },
];
let keyCache;
export async function getKey() { if (!keyCache) keyCache = (await store.meta('key')) || DEFAULT_KEY; return keyCache; }
async function addSignifier(g, name) { const key = await getKey(); key.push({ id: 'c' + Date.now().toString(36), g, name }); await store.setMeta('key', key); return key; }

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const ltr = (t) => `\u2066${t}\u2069`; // keep number ranges left-to-right inside Hebrew text

export function newPlanner(kind, today = new Date()) {
  if (kind === 'day') return { date: iso(today), items: [] };
  if (kind === 'week') {
    const start = addDays(today, -today.getDay()); // the week starts on Sunday
    return { start: iso(start), days: Array.from({ length: 6 }, () => []), habits: [{ name: 'מים', on: [0, 0, 0, 0, 0, 0, 0] }, { name: 'יצירה', on: [0, 0, 0, 0, 0, 0, 0] }], carry: false };
  }
  if (kind === 'month') return { y: today.getFullYear(), m: today.getMonth(), cells: {} };
  return { title: 'אוסף חדש', items: [] };
}
export function plannerTitle(page) {
  const d = page.data;
  if (page.kind === 'day') { const x = fromIso(d.date); return `יום ${DAYS[x.getDay()]} · ${x.getDate()}.${x.getMonth() + 1}`; }
  if (page.kind === 'week') { const a = fromIso(d.start), b = addDays(a, 6); return `שבוע ${ltr(`${a.getDate()}.${a.getMonth() + 1}–${b.getDate()}.${b.getMonth() + 1}`)}`; }
  if (page.kind === 'month') return `${MONTHS[d.m]} ${d.y}`;
  return d.title;
}

export async function renderPlanner(root, page, { readonly = false, onchange = () => {} } = {}) {
  const key = await getKey(), d = page.data;
  const glyphOf = (it) => { const k = key.find((x) => x.id === it.k) || key[0]; return k.task ? ['•', '✓', '←'][it.s || 0] : k.g; };
  const redraw = () => renderPlanner(root, page, { readonly, onchange });
  const changed = () => { onchange(); redraw(); };

  const itemRow = (list, it) => h('div', { class: 'pl-item' + (it.s ? ' done' : '') },
    h('button', { class: 'pl-glyph k-' + it.k, 'aria-label': 'שינוי מצב', onclick: () => { const k = key.find((x) => x.id === it.k); if (k && k.task) { it.s = ((it.s || 0) + 1) % 3; changed(); } } }, glyphOf(it)),
    h('button', { class: 'pl-text', onclick: async () => { const v = await ask('עריכה', { value: it.t, ok: 'שמירה' }); if (v === null) return; if (!v) list.splice(list.indexOf(it), 1); else it.t = v; changed(); } }, it.t));
  const addButton = (list) => readonly ? null : h('button', { class: 'pl-add', 'aria-label': 'הוספת שורה', onclick: () => addItem(list) }, '+');
  function addItem(list) {
    let kind = key[0].id;
    const input = h('input', { class: 'field', placeholder: 'מה לכתוב?', enterkeyhint: 'done' });
    const chips = h('div', { class: 'chips' });
    const paint = () => chips.replaceChildren(
      ...key.map((k) => h('button', { type: 'button', class: 'chip' + (k.id === kind ? ' on' : ''), onclick: () => { kind = k.id; paint(); input.focus(); } }, h('b', {}, k.g), ' ', k.name)),
      h('button', { type: 'button', class: 'chip dashed', onclick: async () => {
        const g = await ask('סימן משלי: איזה תו?', { placeholder: 'למשל ★ או !' }); if (!g) { addItem(list); return; }
        const name = await ask('ומה הוא מסמן?', { placeholder: 'למשל: רעיון' }); if (name) await addSignifier(g.slice(0, 2), name);
        addItem(list);
      } }, '+ סימן משלי'));
    paint();
    sheet('שורה חדשה', h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); closeSheet(); if (t) { list.push({ k: kind, t, s: 0 }); changed(); } } }, chips, input, h('button', { class: 'btn primary', type: 'submit' }, 'הוספה')));
    setTimeout(() => input.focus(), 50);
  }
  const box = (title, num, list, extra = '') => h('div', { class: 'pl-box ' + extra },
    h('div', { class: 'pl-boxhead' }, num != null ? h('span', { class: 'pl-num' }, String(num)) : null, h('span', { class: 'pl-day' }, title), addButton(list)),
    ...list.map((it) => itemRow(list, it)));

  let body;
  if (page.kind === 'day') {
    const x = fromIso(d.date);
    body = [h('div', { class: 'pl-banner' }, h('span', { class: 'pl-tape' }, `יום ${DAYS[x.getDay()]}`), h('span', { class: 'pl-sub' }, `${x.getDate()} ב${MONTHS[x.getMonth()]}`)),
      box('היום', x.getDate(), d.items, 'tall')];
  } else if (page.kind === 'week') {
    const a = fromIso(d.start), todayIso = iso(new Date());
    const cells = d.days.map((list, i) => { const day = addDays(a, i); const isToday = i < 5 ? iso(day) === todayIso : (iso(day) === todayIso || iso(addDays(day, 1)) === todayIso);
      return box(i < 5 ? DAYS[i] : 'שישי ושבת', day.getDate(), list, (isToday ? 'today ' : '') + (i % 2 === 0 ? 'edge ' : '') + (i < 4 ? 'under' : '')); });
    const habits = h('div', { class: 'pl-habits' },
      h('span', {}), ...DAY_LETTERS.map((l) => h('span', { class: 'pl-hl' }, l)),
      ...d.habits.flatMap((hb) => [
        h('button', { class: 'pl-hname', onclick: async () => { if (readonly) return; const v = await ask('שם ההרגל', { value: hb.name, ok: 'שמירה' }); if (v === null) return; if (!v) d.habits.splice(d.habits.indexOf(hb), 1); else hb.name = v; changed(); } }, hb.name),
        ...hb.on.map((on, i) => h('button', { class: 'pl-hcell' + (on ? ' on' : ''), 'aria-label': `${hb.name}, יום ${DAYS[i]}`, 'aria-pressed': String(!!on), onclick: () => { if (readonly) return; hb.on[i] = on ? 0 : 1; changed(); } })),
      ]));
    body = [h('div', { class: 'pl-banner' }, h('span', { class: 'pl-tape' }, MONTHS[addDays(a, 3).getMonth()]), h('span', { class: 'pl-sub' }, ltr(`${a.getDate()}.${a.getMonth() + 1} – ${addDays(a, 6).getDate()}.${addDays(a, 6).getMonth() + 1}`))),
      h('div', { class: 'pl-grid' }, ...cells), habits,
      readonly ? null : h('button', { class: 'pl-link', onclick: async () => { const v = await ask('הרגל חדש', { placeholder: 'למשל: הליכה' }); if (v) { d.habits.push({ name: v, on: [0, 0, 0, 0, 0, 0, 0] }); changed(); } } }, '+ הרגל למעקב')];
  } else if (page.kind === 'month') {
    const first = new Date(d.y, d.m, 1), n = new Date(d.y, d.m + 1, 0).getDate(), now = new Date();
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(h('div', { class: 'pl-mcell off' }));
    for (let day = 1; day <= n; day++) {
      const isToday = now.getFullYear() === d.y && now.getMonth() === d.m && now.getDate() === day;
      cells.push(h('button', { class: 'pl-mcell' + (isToday ? ' today' : ''), onclick: async () => { if (readonly) return; const v = await ask(`${day} ב${MONTHS[d.m]}`, { value: d.cells[day] || '', placeholder: 'מה קורה ביום הזה?', ok: 'שמירה' }); if (v === null) return; if (v) d.cells[day] = v; else delete d.cells[day]; changed(); } },
        h('span', { class: 'pl-mnum' }, String(day)), d.cells[day] ? h('span', { class: 'pl-mtext' }, d.cells[day]) : null));
    }
    while (cells.length % 7) cells.push(h('div', { class: 'pl-mcell off' }));
    body = [h('div', { class: 'pl-banner' }, h('span', { class: 'pl-tape' }, MONTHS[d.m]), h('span', { class: 'pl-sub' }, String(d.y))),
      h('div', { class: 'pl-mhead' }, ...DAY_LETTERS.map((l) => h('span', {}, l))), h('div', { class: 'pl-month' }, ...cells)];
  } else {
    body = [h('div', { class: 'pl-banner' }, h('button', { class: 'pl-tape', onclick: async () => { if (readonly) return; const v = await ask('שם האוסף', { value: d.title, ok: 'שמירה' }); if (v) { d.title = v; changed(); } } }, d.title)),
      box('', null, d.items, 'tall')];
  }
  root.replaceChildren(...body.filter(Boolean));
  root.classList.add('planner'); root.classList.toggle('readonly', readonly);
}
