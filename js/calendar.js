// Holidays and events that run over several days. Holidays are worked out on the device
// for any year: the Hebrew and Hijri dates come from the browser's own calendars.
import { getLang } from './i18n.js';
import { store } from './store.js';

export const HOLIDAY_SETS = [['il', 'ישראל והלוח העברי', ''], ['us', 'ארצות הברית', ''], ['christian', 'חגים נוצריים', ''], ['muslim', 'חגים מוסלמיים', 'לפי לוח אום אל־קורא. ייתכן הפרש של יום מהמועד בפועל']];
const DAY = 86400000, at = (y, m, d) => new Date(y, m, d, 12); // noon, clear of clock changes
const heb = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' });
const hij = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' });
const part = (fmt, date) => { const o = {}; for (const p of fmt.formatToParts(date)) o[p.type] = p.value; return o; };
// Hebrew month as a short key; Adar of a plain year and Adar II of a leap year are both "adar".
function hebOf(date) {
  const p = part(heb, date), name = p.month.toLowerCase(), day = parseInt(p.day, 10);
  const key = name.startsWith('adar') ? (/\bi$/.test(name) ? 'adar1' : 'adar') : name.startsWith('che') ? 'hes' : name.slice(0, 3);
  return { m: key, d: day };
}
const HEB = { 'tis-1': 'ראש השנה', 'tis-2': 'ראש השנה, יום שני', 'tis-9': 'ערב יום כיפור', 'tis-10': 'יום כיפור', 'tis-14': 'ערב סוכות', 'tis-15': 'סוכות', 'tis-16': 'חול המועד סוכות', 'tis-17': 'חול המועד סוכות', 'tis-18': 'חול המועד סוכות', 'tis-19': 'חול המועד סוכות', 'tis-20': 'חול המועד סוכות', 'tis-21': 'הושענא רבה', 'tis-22': 'שמחת תורה',
  'she-15': 'ט״ו בשבט', 'adar-14': 'פורים', 'adar-15': 'שושן פורים', 'nis-14': 'ערב פסח', 'nis-15': 'פסח', 'nis-16': 'חול המועד פסח', 'nis-17': 'חול המועד פסח', 'nis-18': 'חול המועד פסח', 'nis-19': 'חול המועד פסח', 'nis-20': 'חול המועד פסח', 'nis-21': 'שביעי של פסח',
  'iya-18': 'ל״ג בעומר', 'iya-28': 'יום ירושלים', 'siv-5': 'ערב שבועות', 'siv-6': 'שבועות', 'av-15': 'ט״ו באב', 'elu-29': 'ערב ראש השנה' };
const HIJ = { '1-1': 'ראש השנה ההיג׳רי', '3-12': 'מולד הנביא', '9-1': 'תחילת הרמדאן', '10-1': 'עיד אל־פיטר', '10-2': 'עיד אל־פיטר', '10-3': 'עיד אל־פיטר', '12-10': 'עיד אל־אדחא', '12-11': 'עיד אל־אדחא', '12-12': 'עיד אל־אדחא', '12-13': 'עיד אל־אדחא' };
const nth = (y, m, wd, n) => { const first = new Date(y, m, 1).getDay(); return 1 + ((wd - first + 7) % 7) + (n - 1) * 7; }; // the n-th given weekday of a month
const last = (y, m, wd) => { const n = new Date(y, m + 1, 0).getDate(), l = new Date(y, m, n).getDay(); return n - ((l - wd + 7) % 7); };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return at(y, mo - 1, da); }

const years = new Map();
// Every holiday of a civil year: "month-day" -> [[set, name], ...]
function yearMap(y) {
  if (years.has(y)) return years.get(y);
  const map = new Map(), add = (date, set, name) => { const k = `${date.getMonth()}-${date.getDate()}`; if (date.getFullYear() !== y) return; if (!map.has(k)) map.set(k, []); if (!map.get(k).some((x) => x[1] === name)) map.get(k).push([set, name]); };
  const moved = {}; // Hebrew days whose observance shifts with the weekday
  for (let t = at(y, 0, 1); t.getFullYear() === y; t = new Date(t.getTime() + DAY)) {
    const hd = hebOf(t), k = `${hd.m}-${hd.d}`, wd = t.getDay(), shift = (n) => new Date(t.getTime() + n * DAY);
    if (HEB[k]) add(t, 'il', HEB[k]);
    if (k === 'kis-25') for (let i = 0; i < 8; i++) add(shift(i), 'il', 'חנוכה');
    if (hd.m === 'tev' && hd.d <= 3 && t.getMonth() === 0) { const len = hebOf(shift(-hd.d)).d; if (len - 25 + hd.d < 8) add(t, 'il', 'חנוכה'); } // Hanukkah that began in the year before
    if (k === 'nis-27') moved.shoah = shift(wd === 5 ? -1 : wd === 0 ? 1 : 0);
    if (k === 'iya-5') moved.atz = shift(wd === 5 ? -1 : wd === 6 ? -2 : wd === 1 ? 1 : 0);
    if (k === 'av-9') moved.av = shift(wd === 6 ? 1 : 0);
    const hj = part(hij, t), hk = `${parseInt(hj.month, 10)}-${parseInt(hj.day, 10)}`; if (HIJ[hk]) add(t, 'muslim', HIJ[hk]);
  }
  if (moved.shoah) add(moved.shoah, 'il', 'יום השואה');
  if (moved.atz) { add(new Date(moved.atz.getTime() - DAY), 'il', 'יום הזיכרון'); add(moved.atz, 'il', 'יום העצמאות'); }
  if (moved.av) add(moved.av, 'il', 'תשעה באב');
  const us = [[0, 1, 'ראש השנה האזרחית'], [0, nth(y, 0, 1, 3), 'יום מרטין לותר קינג'], [1, 14, 'ולנטיינס'], [1, nth(y, 1, 1, 3), 'יום הנשיאים'], [4, nth(y, 4, 0, 2), 'יום האם'], [4, last(y, 4, 1), 'יום הזיכרון האמריקאי'], [5, 19, 'ג׳ונטינת׳'], [5, nth(y, 5, 0, 3), 'יום האב'], [6, 4, 'יום העצמאות האמריקאי'], [8, nth(y, 8, 1, 1), 'יום העבודה האמריקאי'], [9, nth(y, 9, 1, 2), 'יום קולומבוס'], [9, 31, 'האלווין'], [10, 11, 'יום הווטרנים'], [10, nth(y, 10, 4, 4), 'חג ההודיה'], [11, 25, 'חג המולד'], [11, 31, 'ערב השנה האזרחית']];
  for (const [m, d, name] of us) add(at(y, m, d), 'us', name);
  const e = easter(y);
  for (const [date, name] of [[at(y, 0, 1), 'ראש השנה האזרחית'], [new Date(e.getTime() - 2 * DAY), 'יום שישי הטוב'], [e, 'פסחא'], [at(y, 11, 24), 'ערב חג המולד'], [at(y, 11, 25), 'חג המולד']]) add(date, 'christian', name);
  years.set(y, map); return map;
}
let sets;
export async function holidaySets() { const j = store.journal(); if (!sets || sets.j !== j) { sets = (await store.jmeta('holidays')) || ({ he: ['il'], en: ['us'] }[getLang()] || ['christian']); sets.j = j; } return sets; }
export async function setHolidaySets(list) { sets = [...list]; sets.j = store.journal(); await store.setJmeta('holidays', [...list]); }
// The holidays of one day, for the sets that are switched on.
export function holidaysOn(y, m, d, on) { const names = []; for (const [set, name] of yearMap(y).get(`${m}-${d}`) || []) if (on.includes(set) && !names.includes(name)) names.push(name); return names; }

// ---- events that run over several days: { id, t, from, to, c } with dates as yyyy-mm-dd ----
export const EVENT_COLORS = ['#F3CB3C', '#A9DDD2', '#F4B6C6', '#C9B8E6', '#F1C7A1'];
export const isoOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
let events;
export function forgetCalendar() { events = null; sets = null; } // what is in memory, after the stored ones were changed by a sync
// Each journal has its own events.
export async function getEvents() { const j = store.journal(); if (!events || events.j !== j) { events = (await store.jmeta('events')) || []; events.j = j; } return events; }
export async function saveEvents() { events.sort((a, b) => (a.from < b.from ? -1 : 1)); await store.setJmeta('events', [...events]); }
// A repeating event: { id, t, c, from, until?, rep: { wd: [weekdays], time?, every: 1 | 2 }, ex?: { 'yyyy-mm-dd': { skip } | { time?, t? } } }.
// `ex` holds the single times that differ from the series: one that moved, was renamed, or does not take place.
const sundayOf = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay(), 12);
// Everything that happens on one date: events that run over it, and the turn of each repeating event that falls on it.
// A repeating event comes back as a copy carrying that day's own details, `occ` (the date) and `src` (the series).
export function eventsOn(iso, list) {
  const out = []; let date;
  for (const e of list) {
    if (!e.rep) { if (e.from <= iso && iso <= e.to) out.push(e); continue; }
    if (iso < e.from || (e.until && iso > e.until)) continue;
    if (!date) { const [y, m, d] = iso.split('-').map(Number); date = new Date(y, m - 1, d, 12); }
    if (!e.rep.wd.includes(date.getDay())) continue;
    if (e.rep.every === 2) { const [y, m, d] = e.from.split('-').map(Number), weeks = Math.round((sundayOf(date) - sundayOf(new Date(y, m - 1, d, 12))) / (7 * DAY)); if (weeks % 2) continue; }
    const x = (e.ex || {})[iso]; if (x && x.skip) continue;
    out.push({ ...e, t: (x && x.t) || e.t, time: x && x.time !== undefined ? x.time : e.rep.time || '', occ: iso, changed: !!x, src: e });
  }
  return out.sort((a, b) => (a.time || '') < (b.time || '') ? -1 : (a.time || '') > (b.time || '') ? 1 : 0);
}
