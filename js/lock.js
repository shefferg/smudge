// A password for one journal. It keeps out whoever picks up the device: the journal does not open, and is not searched or backed up, without it.
// It is not encryption, and it cannot be recovered; only its fingerprint is kept, with the journal's own record ({ s, h, n, hint }).
import { h, svg, sheet, closeSheet, toast, confirmSheet } from './ui.js';
import { tr } from './i18n.js';

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function print(password, salt, n) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, key, 256));
}
const open = new Set(), mark = (j) => j.id + '|' + j.lock.h; // the ones opened since the app was started
export const isLocked = (j) => !!(j && j.lock && !open.has(mark(j)));
export function relock() { const any = open.size > 0; open.clear(); return any; }
export const LOCK = 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 017 0V11';

function field(label, extra = {}) {
  const input = h('input', { class: 'field', type: 'password', dir: 'auto', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 64, 'aria-label': label, placeholder: label, ...extra });
  const eye = h('button', { type: 'button', class: 'mini-btn', onclick: () => { const on = input.type === 'password'; input.type = on ? 'text' : 'password'; eye.textContent = tr(on ? 'להסתיר' : 'להציג'); } }, 'להציג');
  return { input, row: h('div', { class: 'pass-row' }, input, eye) };
}
// Asks for the password if it is needed. Resolves to true when the journal is open.
export function unlock(j, onremove) {
  if (!isLocked(j)) return Promise.resolve(true);
  return new Promise((res) => {
    let done = false, tries = 0; const finish = (v) => { if (!done) { done = true; res(v); } };
    const { input, row } = field('הסיסמה של היומן'), wrong = h('p', { class: 'muted trouble', role: 'alert' });
    const go = async (e) => {
      e.preventDefault(); if (!input.value) return; const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      const ok = (await print(input.value, un64(j.lock.s), j.lock.n)) === j.lock.h; btn.disabled = false;
      if (ok) { open.add(mark(j)); finish(true); closeSheet(); return; }
      tries++; wrong.textContent = tr('זו לא הסיסמה.') + (j.lock.hint ? ' ' + tr('הרמז שלך: {h}', { h: j.lock.hint }) : ''); input.select();
      if (tries > 4) { btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 5000); }
    };
    const forgot = () => { finish(false); closeSheet(); setTimeout(() => sheet('שכחתי את הסיסמה', h('div', { class: 'helpers' },
      j.lock.hint ? h('p', {}, tr('הרמז שלך: {h}', { h: j.lock.hint })) : null,
      h('p', { class: 'muted' }, 'הסיסמה שמורה רק אצלך, ולכן אי אפשר לשחזר אותה. אפשר להשאיר את היומן נעול ולנסות שוב, או למחוק אותו.'),
      h('button', { class: 'btn', onclick: closeSheet }, 'לנסות שוב אחר כך'),
      onremove ? h('button', { class: 'btn danger', onclick: () => { closeSheet(); onremove(); } }, 'למחוק את היומן') : null)), 60); };
    sheet(tr('{n} נעול', { n: j.name }), h('form', { class: 'helpers', onsubmit: go }, row, wrong,
      h('button', { class: 'btn primary', type: 'submit' }, 'לפתוח'), h('button', { class: 'link-btn', type: 'button', onclick: forgot }, 'שכחתי את הסיסמה')), { onClose: () => finish(false) });
    setTimeout(() => input.focus(), 80);
  });
}
// Set, change or remove. `save` stores the journal's record.
export function lockSheet(j, save) {
  const a = field(j.lock ? 'סיסמה חדשה' : 'סיסמה', { autocomplete: 'new-password' }), b = field('אותה סיסמה שוב', { autocomplete: 'new-password' }), hint = h('input', { class: 'field', maxlength: 60, placeholder: 'רמז, אם רוצים', 'aria-label': 'רמז' }), wrong = h('p', { class: 'muted trouble', role: 'alert' });
  if (j.lock && j.lock.hint) hint.value = j.lock.hint;
  const go = async (e) => {
    e.preventDefault(); const v = a.input.value, bad = v.length < 4 ? 'לפחות 4 תווים.' : v !== b.input.value ? 'שתי הסיסמאות לא זהות.' : hint.value && hint.value.toLowerCase().includes(v.toLowerCase()) ? 'הרמז מגלה את הסיסמה.' : '';
    if (bad) { wrong.textContent = tr(bad); return; }
    const salt = crypto.getRandomValues(new Uint8Array(16)), n = 210000; j.lock = { s: b64(salt), h: await print(v, salt, n), n, hint: hint.value.trim() }; open.add(mark(j)); await save(); closeSheet(); toast('היומן נעול בסיסמה');
  };
  sheet(j.lock ? 'הסיסמה של היומן' : 'לנעול בסיסמה', h('form', { class: 'helpers', onsubmit: go },
    h('p', { class: 'muted' }, 'היומן ייפתח רק עם הסיסמה. הוא ננעל שוב כשסוגרים את האפליקציה, או אחרי חמש דקות שלא משתמשים בה.'),
    a.row, b.row, hint, wrong,
    h('p', { class: 'muted' }, 'חשוב לזכור אותה: אין דרך לשחזר סיסמה שנשכחה.'),
    h('button', { class: 'btn primary', type: 'submit' }, j.lock ? 'להחליף סיסמה' : 'לנעול'),
    j.lock ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { closeSheet(); if (!(await confirmSheet('להסיר את הסיסמה?', 'היומן ייפתח בלי לשאול.', 'להסיר'))) return; delete j.lock; await save(); toast('הסיסמה הוסרה'); } }, 'להסיר את הסיסמה') : null));
}
