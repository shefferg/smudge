// The language of the open journal. The app is written in Hebrew; every other language is a table
// from the Hebrew text to its own (js/lang-*.js). A text that is not in the table stays as it is,
// so what the user wrote is never touched.
import { EN } from './lang-en.js';
import { ES } from './lang-es.js';
import { FR } from './lang-fr.js';
import { DE } from './lang-de.js';

export const LANGS = [
  { id: 'he', name: 'עברית', dir: 'rtl' },
  { id: 'en', name: 'English', dir: 'ltr' },
  { id: 'es', name: 'Español', dir: 'ltr' },
  { id: 'fr', name: 'Français', dir: 'ltr' },
  { id: 'de', name: 'Deutsch', dir: 'ltr' },
];
const TABLES = { en: EN, es: ES, fr: FR, de: DE };
let lang = 'he';

export const getLang = () => lang;
export const isRtl = () => (LANGS.find((l) => l.id === lang) || LANGS[0]).dir === 'rtl';
// The first of the device's languages that the app speaks; English when there is none.
export const deviceLang = () => { for (const l of navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']) { const id = l.slice(0, 2).toLowerCase().replace('iw', 'he'); if (LANGS.some((x) => x.id === id)) return id; } return 'en'; };
export function setLang(id) {
  lang = LANGS.some((l) => l.id === id) ? id : 'he';
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
}
// tr('עמוד {a} מתוך {n}', { a: 2, n: 9 }): the text in the journal's language, with the values put in.
// A Hebrew word that needs two different words elsewhere is told apart by a hint: tr('ביטול', null, 'undo').
export function tr(text, vars, hint) {
  if (typeof text !== 'string') return text;
  const table = TABLES[lang];
  let out = lang === 'he' || !table ? text : (hint && table[text + '|' + hint]) ?? table[text] ?? EN[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)(:l)?\}/g, (m, k, small) => (k in vars ? (small ? String(vars[k]).toLowerCase() : vars[k]) : m)); // {m:l}: in small letters, as months are inside a Spanish or French sentence
  return out;
}
// A day and a month as a short date: 6.12 in Hebrew and German, 12/6 in English, 6/12 in Spanish and French.
export const dayMonth = (d, m) => (lang === 'en' ? `${m}/${d}` : lang === 'es' || lang === 'fr' ? `${d}/${m}` : `${d}.${m}`);
