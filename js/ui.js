// Tiny DOM helpers and the shared bottom sheet.
import { tr } from './i18n.js';
const SPOKEN = new Set(['aria-label', 'title', 'placeholder', 'alt']);
// What the user wrote is shown as it is: raw('...') keeps a text out of the translation below.
export const raw = (text) => document.createTextNode(text ?? '');
// Every text that goes on screen passes here, so this is where it is put into the journal's language.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : SPOKEN.has(k) ? tr(v) : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(typeof kid === 'string' ? tr(kid) : String(kid)));
  }
  return el;
}
// h() makes HTML elements; SVG needs its own namespace.
export function svg(d, size = 22, extra = '') {
  const wrap = document.createElement('span');
  wrap.className = 'ico';
  wrap.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}><path d="${d}"/></svg>`;
  return wrap;
}
const overlay = () => document.getElementById('overlay');
export function closeSheet() { overlay().replaceChildren(); overlay().classList.remove('open'); }
export function sheet(title, body, { onClose } = {}) {
  const close = () => { closeSheet(); onClose && onClose(); };
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
    h('div', { class: 'sheet-grip' }),
    h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'icon-btn', 'aria-label': 'סגירה', onclick: close }, svg('M6 6l12 12M18 6L6 18'))),
    body);
  const back = h('div', { class: 'sheet-back', onclick: (e) => { if (e.target === back) close(); } }, box);
  overlay().replaceChildren(back);
  overlay().classList.add('open');
  return close;
}
export function ask(title, { value = '', placeholder = '', ok = 'אישור', multiline = false } = {}) {
  return new Promise((res) => {
    const input = h(multiline ? 'textarea' : 'input', { class: 'field', placeholder, rows: 3, enterkeyhint: 'done' });
    input.value = value;
    let done = false;
    const finish = (v) => { if (done) return; done = true; closeSheet(); res(v); };
    const form = h('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); finish(input.value.trim()); } },
      input, h('button', { class: 'btn primary', type: 'submit' }, ok));
    sheet(title, form, { onClose: () => finish(null) });
    setTimeout(() => input.focus(), 50);
  });
}
export function confirmSheet(title, text, okLabel = 'אישור') {
  return new Promise((res) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; closeSheet(); res(v); };
    sheet(title, h('div', { class: 'ask' }, h('p', { class: 'muted' }, text),
      h('button', { class: 'btn danger', onclick: () => finish(true) }, okLabel),
      h('button', { class: 'btn', onclick: () => finish(false) }, 'ביטול')), { onClose: () => finish(false) });
  });
}
let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = tr(msg); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
