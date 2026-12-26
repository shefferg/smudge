// The full colour wheel: any colour at all, beside the ready-made palettes. The last ones picked are kept for next time.
import { h, sheet, closeSheet } from './ui.js';
import { store } from './store.js';

const hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
function toRgb(H, S, V) { const f = (n) => { const k = (n + H / 60) % 6; return 255 * (V - V * S * Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)]; }
function toHsv(c) { const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b); const H = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, M ? d / M : 0, M]; }
let disc = null;
function wheel(N) { // hue around, pale in the middle
  if (disc && disc.width === N) return disc;
  disc = document.createElement('canvas'); disc.width = disc.height = N; const c = disc.getContext('2d'), im = c.createImageData(N, N), R = N / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = x + 0.5 - R, dy = y + 0.5 - R, d = Math.hypot(dx, dy) / R, i = (y * N + x) * 4; if (d > 1.01) continue; const [r, g, b] = toRgb((Math.atan2(dy, dx) * 57.29578 + 360) % 360, Math.min(1, d), 1); im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255 * Math.min(1, Math.max(0, (1.01 - d) * R * 0.7)); }
  c.putImageData(im, 0, 0); return disc;
}
export const myColors = async () => (await store.meta('mycolors')) || [];
export async function wheelSheet(start, onpick, onclose) {
  const N = 480, mine = await myColors(); let [H, S, V] = toHsv(/^#[0-9a-f]{6}$/i.test(start || '') ? start : '#35B8B0'), done = false; if (V < 0.12) V = 0.12;
  const cv = h('canvas', { width: N, height: N }), knob = h('i', { class: 'wheel-knob' }), box = h('div', { class: 'wheel', role: 'application', 'aria-label': 'גלגל הצבעים', tabindex: 0 }, cv, knob);
  const bright = h('input', { type: 'range', class: 'even', min: 5, max: 100, 'aria-label': 'בהירות', oninput: (e) => { V = e.target.value / 100; paint(); } });
  const chip = h('span', { class: 'wheel-now' }), code = h('input', { class: 'field', dir: 'ltr', maxlength: 7, spellcheck: 'false', autocapitalize: 'characters', 'aria-label': 'קוד הצבע' });
  code.addEventListener('input', () => { const v = code.value.trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/i.test(v)) { [H, S, V] = toHsv(v); paint(true); } });
  const now = () => hex(...toRgb(H, S, V));
  function paint(typing) {
    const c = cv.getContext('2d'), a = H / 57.29578; c.clearRect(0, 0, N, N); c.drawImage(wheel(N), 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(0,0,0,${1 - V})`; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'source-over';
    knob.style.left = 50 + Math.cos(a) * S * 50 + '%'; knob.style.top = 50 + Math.sin(a) * S * 50 + '%'; knob.style.background = chip.style.background = now();
    bright.value = Math.round(V * 100); bright.style.setProperty('--full', hex(...toRgb(H, S, 1))); if (!typing) code.value = now();
  }
  const at = (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; H = (Math.atan2(y, x) * 57.29578 + 360) % 360; S = Math.min(1, Math.hypot(x, y)); paint(); };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); box.setPointerCapture(e.pointerId); at(e); }); box.addEventListener('pointermove', (e) => { if (box.hasPointerCapture(e.pointerId)) at(e); });
  box.addEventListener('keydown', (e) => { const k = { ArrowRight: [4, 0], ArrowLeft: [-4, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key]; if (!k) return; e.preventDefault(); H = (H + k[0] + 360) % 360; S = Math.max(0, Math.min(1, S + k[1])); paint(); });
  const take = async (c) => { done = true; closeSheet(); await store.setMeta('mycolors', [c, ...mine.filter((x) => x !== c)].slice(0, 9)); onpick(c); };
  paint();
  sheet('צבע משלי', h('div', { class: 'helpers wheel-sheet' }, box, h('label', { class: 'slider bright' }, 'בהירות', bright),
    h('div', { class: 'wheel-row' }, chip, code, h('button', { class: 'btn primary', onclick: () => take(now()) }, 'לבחור')),
    mine.length ? h('b', {}, 'צבעים אחרונים') : null, mine.length ? h('div', { class: 'wheel-mine' }, ...mine.map((c) => h('button', { style: { background: c }, 'aria-label': c, onclick: () => take(c) }))) : null),
    { onClose: () => { if (!done && onclose) onclose(); } });
}
