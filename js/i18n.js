// The language of the open journal. The app is written in Hebrew; every other language is a table
// from the Hebrew text to its own (js/lang-*.js). A text that is not in the table stays as it is,
// so what the user wrote is never touched.
import { EN } from './lang-en.js';

export const LANGS = [
  { id: 'he', name: 'עברית', dir: 'rtl' },
  { id: 'en', name: 'English', dir: 'ltr' },
];
const TABLES = { en: EN };
let lang = 'he';

export const getLang = () => lang;
export const isRtl = () => (LANGS.find((l) => l.id === lang) || LANGS[0]).dir === 'rtl';
export const deviceLang = () => (/^(he|iw)\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'he' : 'en');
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
  let out = lang === 'he' || !table ? text : (hint && table[text + '|' + hint]) ?? table[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return out;
}
// A day and a month as a short date: 6.12 in Hebrew, 12/6 in English.
export const dayMonth = (d, m) => (lang === 'en' ? `${m}/${d}` : `${d}.${m}`);
