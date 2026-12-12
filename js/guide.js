// Help bubbles for the first steps in a new journal: one short tip at a time, pointing at the thing it talks about.
// Each journal remembers which tips it has shown ('guide' in its own settings); { off: true } silences them all.
import { h } from './ui.js';
import { tr } from './i18n.js';
import { store } from './store.js';

let live = null; // the bubble on screen, with what it needs to go away
export function endGuide() { if (live) { live.stop(); live = null; } }
export async function resetGuide() { await store.setJmeta('guide', {}); }

const find = (sel) => { const el = typeof sel === 'function' ? sel() : document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? el : null; };

// steps: [[selector or function, text], ...]. Steps whose target is not on screen are left out.
export async function guide(name, steps) {
  const seen = (await store.jmeta('guide')) || {};
  if (seen.off || seen[name] || live) return;
  const list = steps.filter(([sel]) => find(sel)); if (!list.length) return;
  seen[name] = true; await store.setJmeta('guide', seen);
  let i = 0;
  const ring = h('div', { class: 'coach-ring' }), text = h('p', {}), count = h('small', {});
  const next = h('button', { class: 'btn primary coach-next', onclick: () => { i++; if (i >= list.length) endGuide(); else show(); } });
  const skip = h('button', { class: 'link-btn', onclick: async () => { endGuide(); await store.setJmeta('guide', { ...((await store.jmeta('guide')) || {}), off: true }); } }, 'לדלג על העזרה');
  const box = h('div', { class: 'coach', role: 'dialog', 'aria-live': 'polite' }, text, h('div', { class: 'coach-row' }, count, skip, next));
  const place = () => {
    const el = find(list[i][0]); if (!el) { ring.hidden = true; return; }
    ring.hidden = false;
    const r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, pad = 5;
    Object.assign(ring.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const w = Math.min(320, vw - 24); box.style.width = w + 'px';
    const bh = box.offsetHeight, below = r.bottom + bh + 22 < vh || r.top < bh + 22, mid = r.left + r.width / 2;
    const left = Math.max(12, Math.min(vw - w - 12, mid - w / 2));
    box.style.left = left + 'px';
    box.style.top = Math.max(8, Math.min(vh - bh - 8, below ? r.bottom + 14 : r.top - bh - 14)) + 'px';
    box.classList.toggle('up', !below);
    box.style.setProperty('--ax', Math.max(22, Math.min(w - 22, mid - left)) + 'px');
  };
  function show() {
    text.textContent = tr(list[i][1]);
    count.textContent = list.length > 1 ? tr('{a} מתוך {n}', { a: i + 1, n: list.length }) : '';
    next.textContent = tr(i === list.length - 1 ? 'הבנתי' : 'הבא');
    skip.hidden = i === list.length - 1 && list.length === 1;
    const el = find(list[i][0]); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    place();
  }
  const again = () => place();
  window.addEventListener('resize', again); window.addEventListener('scroll', again, true);
  const timer = setInterval(again, 400); // things move under it: a tray repaints, a page settles
  document.body.append(ring, box);
  live = { stop: () => { clearInterval(timer); window.removeEventListener('resize', again); window.removeEventListener('scroll', again, true); ring.remove(); box.remove(); } };
  show();
}
