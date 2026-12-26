// Pictures for the tool tray: each tool lies on a paper test card next to the mark
// it really makes (drawn by the tool itself), and each colour is a pan of paint.
import { mk, INK, shade, STAMPS, stampCanvas } from './assets.js';
import { strokeOn, eraseSeg, paperPattern, drawPaper, drawTape } from './engine.js';
import { stickerCanvas } from './stickers.js';

const K = 2, LW = 180, LH = 84; // drawn at twice the logical size
// Seeded randomness, so a tool looks the same every time it is drawn.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- shading ----
const across = (c, r, stops) => { const g = c.createLinearGradient(0, -r, 0, r); stops.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
const gloss = (col) => [[0, shade(col, -0.3)], [0.16, shade(col, 0.02)], [0.27, shade(col, 0.5)], [0.4, shade(col, 0.06)], [0.78, shade(col, -0.2)], [1, shade(col, -0.48)]];
const matte = (col) => [[0, shade(col, -0.14)], [0.3, shade(col, 0.14)], [0.6, col], [1, shade(col, -0.3)]];
const STEEL = [[0, '#6E747A'], [0.18, '#D5D9DC'], [0.3, '#FFFFFF'], [0.48, '#B3B8BD'], [0.82, '#7B8187'], [1, '#555B61']];
const BRASS = [[0, '#8A6A2C'], [0.2, '#E7CC86'], [0.32, '#FFF4CF'], [0.5, '#CDA954'], [0.85, '#94722F'], [1, '#6B5120']];
// A length of a round, possibly tapering, body: from x0 (half-width r0) to x1 (half-width r1).
function seg(c, x0, x1, r0, r1, stops) {
  c.beginPath(); c.moveTo(x0, -r0); c.lineTo(x1, -r1); c.lineTo(x1, r1); c.lineTo(x0, r0); c.closePath();
  c.fillStyle = typeof stops === 'string' ? stops : across(c, Math.max(r0, r1), stops); c.fill();
}
const ring = (c, x, r, col = 'rgba(20,20,20,.45)', w = 0.7) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, -r); c.lineTo(x, r); c.stroke(); };
const print = (c, text, x, col, size = 6.5) => { c.fillStyle = col; c.font = `700 ${size}px Assistant, Arial, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.direction = 'ltr'; c.fillText(text, x, 0.4); };
function grain(c, x0, x1, r, R) { c.save(); c.globalAlpha = 0.16; c.strokeStyle = '#4A2E12'; c.lineWidth = 0.45; for (let i = 0; i < 7; i++) { const y = (R() * 2 - 1) * r * 0.85; c.beginPath(); c.moveTo(x0 + R() * 14, y); c.lineTo(x1, y + (R() - 0.5) * 1.6); c.stroke(); } c.restore(); }

// ---- brush heads ----
function flatHair(c, len, r, hair, paint, R) {
  c.lineCap = 'butt';
  for (let y = -r; y <= r; y += 0.5) { c.strokeStyle = shade(hair, (R() - 0.5) * 0.36); c.lineWidth = 0.75; c.beginPath(); c.moveTo(len + 1, y); c.lineTo(R() * 1.8, y * 1.04 + (R() - 0.5)); c.stroke(); }
  for (let y = -r; y <= r; y += 0.5) { const reach = len * (0.45 + R() * 0.3); const g = c.createLinearGradient(0, 0, reach, 0); g.addColorStop(0, shade(paint, (R() - 0.5) * 0.2)); g.addColorStop(0.7, paint); g.addColorStop(1, 'rgba(0,0,0,0)'); c.strokeStyle = g.addColorStop ? g : paint; c.lineWidth = 0.8; c.beginPath(); c.moveTo(reach, y); c.lineTo(R() * 1.6, y * 1.04); c.stroke(); }
  const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g; c.fillRect(0, -r - 0.6, len + 1, r * 2 + 1.2);
}
function roundHair(c, len, r, hair, paint, R) {
  const p = new Path2D(); p.moveTo(len, -r * 0.82); p.bezierCurveTo(len * 0.7, -r * 1.12, len * 0.3, -r * 0.7, 0, 0); p.bezierCurveTo(len * 0.3, r * 0.7, len * 0.7, r * 1.12, len, r * 0.82); p.closePath();
  c.save(); c.clip(p); c.fillStyle = hair; c.fillRect(-1, -r * 1.2, len + 2, r * 2.4);
  for (let i = 0; i < 46; i++) { const y = (R() * 2 - 1) * r; c.strokeStyle = shade(hair, (R() - 0.5) * 0.5); c.lineWidth = 0.5; c.beginPath(); c.moveTo(len, y); c.quadraticCurveTo(len * 0.5, y * 1.05, 0, y * 0.05); c.stroke(); }
  const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, paint); g.addColorStop(0.5, paint); g.addColorStop(0.86, 'rgba(0,0,0,0)'); c.globalAlpha = 0.86; c.fillStyle = g; c.fillRect(-1, -r * 1.2, len + 2, r * 2.4); c.globalAlpha = 1;
  const s = c.createLinearGradient(0, -r, 0, r); s.addColorStop(0, 'rgba(0,0,0,.12)'); s.addColorStop(0.3, 'rgba(255,255,255,.3)'); s.addColorStop(0.55, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.36)'); c.fillStyle = s; c.fillRect(-1, -r * 1.2, len + 2, r * 2.4);
  c.restore();
}

// ---- the tools. Each is drawn with its working end at (0, 0), the handle running to the right. ----
const OBJ = {
  roller(c, col, R) {
    const g = c.createLinearGradient(-3, 0, 19, 0); [[0, shade(col, -0.4)], [0.2, shade(col, -0.05)], [0.4, shade(col, 0.34)], [0.56, col], [1, shade(col, -0.42)]].forEach(([p, v]) => g.addColorStop(p, v));
    c.strokeStyle = '#8D949A'; c.lineWidth = 3; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(8, -24); c.lineTo(8, -28); c.lineTo(38, -28); c.quadraticCurveTo(50, -28, 55, -12); c.lineTo(60, 0); c.lineTo(55, 12); c.quadraticCurveTo(50, 28, 38, 28); c.lineTo(8, 28); c.lineTo(8, 24); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(9, -29); c.lineTo(38, -29); c.quadraticCurveTo(51, -29, 56, -13); c.stroke();
    c.fillStyle = '#2B2B2D'; c.fillRect(-3, -23.5, 22, 47);
    c.fillStyle = g; c.beginPath(); c.roundRect(-3, -22, 22, 44, 1.5); c.fill();
    c.globalAlpha = 0.22; for (let i = 0; i < 16; i++) { c.fillStyle = R() < 0.5 ? '#fff' : '#000'; c.fillRect(-3, -22 + R() * 44, 22, 0.5 + R()); } c.globalAlpha = 1;
    seg(c, 60, 66, 4.6, 5.2, STEEL); seg(c, 66, 140, 7.6, 8.8, gloss('#B9813F')); grain(c, 66, 140, 8, R); ring(c, 66, 5.4);
  },
  flat(c, col, R) {
    flatHair(c, 30, 13, '#E9DCC0', col, R);
    seg(c, 30, 56, 13.4, 9.5, STEEL); ring(c, 37, 12.6, 'rgba(40,44,48,.5)'); ring(c, 39, 12.3, 'rgba(255,255,255,.7)', 0.5); ring(c, 50, 10.5, 'rgba(40,44,48,.5)'); ring(c, 52, 10.2, 'rgba(255,255,255,.7)', 0.5);
    seg(c, 56, 140, 9.2, 6.4, gloss('#C99A52')); grain(c, 56, 140, 7, R);
  },
  water(c, col, R) {
    roundHair(c, 34, 7.6, '#5A3A22', col, R);
    seg(c, 34, 60, 6.4, 5.2, STEEL); ring(c, 44, 6, 'rgba(40,44,48,.45)'); ring(c, 56, 5.4, 'rgba(40,44,48,.45)');
    seg(c, 60, 140, 5.2, 4, gloss('#1D1D21')); seg(c, 63, 66, 5.2, 5.1, BRASS); c.globalAlpha = 0.8; print(c, 'ROUND 10', 76, '#D9C27E', 4.6); c.globalAlpha = 1;
  },
  sponge(c, col, R) {
    const p = new Path2D(), n = 22;
    for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, r = 1 + Math.sin(a * 3 + 0.6) * 0.07 + Math.sin(a * 7) * 0.035, x = 30 + Math.cos(a) * 30 * r, y = -2 + Math.sin(a) * 22 * r; i ? p.lineTo(x, y) : p.moveTo(x, y); }
    p.closePath(); c.save(); c.clip(p);
    const g = c.createRadialGradient(22, -12, 4, 30, -2, 36); g.addColorStop(0, '#F6DC97'); g.addColorStop(0.6, '#E2B75B'); g.addColorStop(1, '#B98631'); c.fillStyle = g; c.fillRect(-4, -30, 70, 60);
    const pg = c.createRadialGradient(6, 6, 2, 8, 4, 30); pg.addColorStop(0, col); pg.addColorStop(0.55, col); pg.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.9; c.fillStyle = pg; c.fillRect(-4, -30, 70, 60); c.globalAlpha = 1;
    for (let i = 0; i < 90; i++) { const x = R() * 66 - 2, y = R() * 52 - 28, r = 0.6 + R() * R() * 3.4; c.fillStyle = `rgba(70,42,8,${0.16 + R() * 0.3})`; c.beginPath(); c.ellipse(x, y, r, r * (0.6 + R() * 0.4), R() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,246,214,.5)'; c.beginPath(); c.ellipse(x + r * 0.5, y + r * 0.6, r * 0.7, r * 0.3, 0, 0, 7); c.fill(); }
    c.restore();
  },
  splatter(c, col, R) { // an old toothbrush
    for (let i = 0; i < 60; i++) { const x = -3 + R() * 24, len = 9.5 + R() * 2; c.strokeStyle = R() < 0.5 ? '#F3F5F7' : '#C7D0D8'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, 2); c.lineTo(x + (R() - 0.5) * 2.4, 2 + len); c.stroke(); c.strokeStyle = col; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(x + (R() - 0.5) * 1.5, 2 + len * 0.55); c.lineTo(x + (R() - 0.5) * 2.4, 2 + len); c.stroke(); c.globalAlpha = 1; }
    c.beginPath(); c.roundRect(-5, -4.2, 29, 6.6, 3.2); c.fillStyle = across(c, 4.2, gloss('#E8E4DB')); c.fill();
    seg(c, 22, 36, 2.6, 2.6, gloss('#E8E4DB')); seg(c, 36, 140, 2.8, 4.6, gloss('#E8E4DB')); seg(c, 52, 96, 3.4, 4.2, gloss('#3F7A70'));
  },
  wipe(c, col, R) {
    const pts = [[-2, -6], [8, -19], [28, -22], [44, -17], [62, -20], [70, -4], [64, 12], [48, 19], [30, 15], [14, 20], [0, 10]], p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath();
    c.fillStyle = '#F7F5F0'; c.fill(p); c.save(); c.clip(p);
    for (let i = 0; i < 5; i++) { const x = 8 + i * 13 + R() * 5, g = c.createLinearGradient(x, 0, x + 9, 3); g.addColorStop(0, 'rgba(120,125,135,.3)'); g.addColorStop(1, 'rgba(120,125,135,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, -24); c.lineTo(x + 12, -24); c.lineTo(x + 6 + R() * 8, 22); c.lineTo(x - 4 + R() * 6, 22); c.fill(); }
    for (let i = 0; i < 7; i++) { const g = c.createRadialGradient(4 + R() * 16, R() * 16 - 4, 0, 8 + R() * 10, R() * 10, 9 + R() * 8); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.22; c.fillStyle = g; c.fillRect(-6, -24, 50, 48); }
    c.restore(); c.globalAlpha = 1; c.strokeStyle = 'rgba(90,95,105,.3)'; c.lineWidth = 0.5; c.stroke(p);
  },
  // pens
  liner(c, col) {
    seg(c, 0, 5, 0.6, 0.75, STEEL); seg(c, 5, 9, 1.3, 2.1, STEEL); seg(c, 9, 22, 2.3, 5.4, gloss('#27272A')); seg(c, 22, 140, 5.7, 5.7, gloss('#D6CAB0'));
    seg(c, 22, 25, 5.7, 5.7, gloss(col)); print(c, '0.3', 31, '#27272A', 7); c.globalAlpha = 0.65; print(c, 'FINELINER', 48, '#27272A', 4.2); c.globalAlpha = 1;
  },
  bold(c, col) {
    c.fillStyle = shade(col, -0.25); c.beginPath(); c.ellipse(4, 0, 4.4, 2.7, 0, 0, 7); c.fill(); seg(c, 4, 8, 2.7, 2.9, matte(shade(col, -0.15)));
    seg(c, 8, 20, 3.6, 7.6, gloss('#232326')); seg(c, 20, 140, 8, 8, gloss('#232326')); seg(c, 30, 62, 8, 8, gloss(col)); ring(c, 20, 7.8, 'rgba(255,255,255,.25)');
  },
  marker(c) {
    c.fillStyle = '#FBFAF7'; c.beginPath(); c.ellipse(4, 0, 4.2, 2.5, 0, 0, 7); c.fill(); seg(c, 4, 8, 2.5, 2.8, matte('#F1EFEA'));
    seg(c, 8, 18, 3.4, 7.6, gloss('#ECE9E2')); seg(c, 18, 140, 8.4, 8.4, gloss('#F0EEE8')); seg(c, 28, 66, 8.4, 8.4, gloss('#24386C')); print(c, 'WHITE', 34, '#FFFFFF', 5.6); ring(c, 18, 8, 'rgba(60,60,70,.35)');
  },
  brushpen(c, col, R) {
    const p = new Path2D(); p.moveTo(18, -3.4); p.quadraticCurveTo(8, -3.2, 0, 0.6); p.quadraticCurveTo(9, 3.6, 18, 3.4); p.closePath();
    c.fillStyle = across(c, 3.6, matte(col)); c.fill(p); c.save(); c.clip(p); for (let i = 0; i < 12; i++) { const y = (R() * 2 - 1) * 3; c.strokeStyle = shade(col, (R() - 0.5) * 0.4); c.lineWidth = 0.35; c.beginPath(); c.moveTo(18, y); c.lineTo(0, 0.6); c.stroke(); } c.restore();
    seg(c, 18, 26, 3.8, 5.6, gloss('#2A2C30')); seg(c, 26, 140, 6.4, 6.4, gloss('#2A2C30')); seg(c, 32, 37, 6.4, 6.4, gloss(col)); c.globalAlpha = 0.7; print(c, 'BRUSH', 43, '#E9E6DF', 4.6); c.globalAlpha = 1;
  },
  pencil(c, col) {
    const body = '#274F40';
    seg(c, 4, 21, 1.2, 5.5, matte('#E6C79B')); seg(c, 0, 4.6, 0.2, 1.4, matte('#3B3B3E'));
    c.fillStyle = shade(body, 0.2); c.fillRect(21, -5.6, 120, 3.6); c.fillStyle = body; c.fillRect(21, -2, 120, 4.2); c.fillStyle = shade(body, -0.34); c.fillRect(21, 2.2, 120, 3.4);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(21, -4.6, 120, 0.7);
    c.fillStyle = body; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(21, -3.8 + i * 3.8, 2.6, 1.9, 0, 0, 7); c.fill(); }
    print(c, 'HB', 30, '#D9C27E', 4.4);
  },
  pastel(c, col, R) {
    c.fillStyle = across(c, 7.5, matte(col)); c.beginPath(); c.moveTo(24, -7.5); c.lineTo(3, -7.2); c.quadraticCurveTo(-2, -2, 0.5, 5); c.lineTo(4, 7.5); c.lineTo(24, 7.5); c.closePath(); c.fill();
    for (let i = 0; i < 26; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.14)'; c.fillRect(R() * 22 + 1, R() * 13 - 6.5, 0.8 + R(), 0.6); }
    seg(c, 22, 140, 7.9, 7.9, matte('#F4EFE3')); seg(c, 26, 28.4, 7.9, 7.9, matte(col)); seg(c, 31, 32, 7.9, 7.9, matte(col)); c.globalAlpha = 0.7; print(c, 'OIL PASTEL', 38, '#55514B', 4.4); c.globalAlpha = 1;
  },
};

// A tool lying on the card: its own soft shadow underneath.
function lay(c, id, col, tipX, tipY, angle) {
  const o = mk(LW * K, LH * K), x = o.getContext('2d');
  x.scale(K, K); x.translate(tipX, tipY); x.rotate(angle); OBJ[id](x, col, rng(id.length * 977 + id.charCodeAt(0) * 31));
  c.save(); c.shadowColor = 'rgba(40,30,18,.42)'; c.shadowBlur = 5 * K; c.shadowOffsetY = 3 * K; c.shadowOffsetX = -1 * K; c.drawImage(o, 0, 0); c.restore();
}
function standing(c, draw) {
  const o = mk(LW * K, LH * K), x = o.getContext('2d'); x.scale(K, K); draw(x);
  c.save(); c.shadowColor = 'rgba(40,30,18,.4)'; c.shadowBlur = 6 * K; c.shadowOffsetY = 3 * K; c.shadowOffsetX = -2 * K; c.drawImage(o, 0, 0); c.restore();
}
const path = (x0, x1, y, amp, waves, n = 30) => Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y + Math.sin((i / n) * 6.283 * waves) * amp * (1 - (i / n) * 0.75) }));
const kraft = (c) => { c.fillStyle = '#B79C76'; c.fillRect(0, 0, LW * K, LH * K); c.globalAlpha = 0.5; c.fillStyle = paperPattern(c, 'kraft'); c.fillRect(0, 0, LW * K, LH * K); c.globalAlpha = 1; };

// tip position, tilt, stroke width (in canvas pixels) and how the sample line moves
const SET = {
  roller: { tip: [88, 44], a: -0.05, w: 84, line: [22, 196, 88, 3, 0.5] },
  flat: { tip: [86, 47], a: -0.12, w: 48, line: [20, 182, 94, 9, 1] },
  water: { tip: [86, 48], a: -0.14, w: 34, line: [26, 176, 96, 10, 1] },
  sponge: { tip: [98, 44], a: 0, w: 22, line: [24, 200, 88, 12, 1.2] },
  splatter: { tip: [92, 32], a: -0.1, w: 16, line: [60, 190, 104, 4, 1] },
  liner: { tip: [84, 50], a: -0.16, w: 2.6, line: [18, 168, 100, 18, 2.4] },
  bold: { tip: [84, 50], a: -0.16, w: 8, line: [18, 168, 100, 16, 1.8] },
  marker: { tip: [84, 50], a: -0.16, w: 9, line: [18, 168, 100, 16, 1.8] },
  brushpen: { tip: [84, 50], a: -0.16, w: 17, line: [18, 168, 100, 15, 1.5] },
  pencil: { tip: [84, 50], a: -0.16, w: 4.4, line: [18, 168, 100, 18, 2.6] },
  pastel: { tip: [82, 48], a: -0.13, w: 20, line: [18, 166, 96, 13, 1.4] },
};
export const USES_COLOR = new Set(['roller', 'flat', 'water', 'sponge', 'splatter', 'wipe', 'stamp', 'liner', 'bold', 'brushpen', 'pencil', 'pastel']);
const cache = new Map();
const keep = (key, url) => { if (cache.size > 160) cache.clear(); cache.set(key, url); return url; };

export function toolPicture(id, color = '#35B8B0') {
  const key = id + (USES_COLOR.has(id) ? color : ''); if (cache.has(key)) return cache.get(key);
  const cv = mk(LW * K, LH * K), c = cv.getContext('2d'), s = SET[id];
  const shadowed = (fn) => { c.save(); c.shadowColor = 'rgba(40,30,18,.34)'; c.shadowBlur = 8; c.shadowOffsetY = 4; fn(); c.restore(); };
  const m = /^#([0-9a-f]{6})$/i.exec(color), n = m ? parseInt(m[1], 16) : 0, pale = USES_COLOR.has(id) && ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 232;
  if (id === 'gesso' || id === 'marker' || pale) kraft(c); // pale paint needs a darker card to show
  if (s) {
    const [x0, x1, y, amp, waves] = s.line, pts = path(x0, x1, y, amp, waves); pts[pts.length - 1] = { x: s.tip[0] * K + (id === 'roller' ? 16 : id === 'sponge' ? 30 : 0), y: s.tip[1] * K + (id === 'splatter' ? 30 : 0) };
    strokeOn(c, id, color, id === 'splatter' ? path(30, 176, 108, 8, 1, 14) : pts, s.w);
    lay(c, id, color, s.tip[0], s.tip[1], s.a);
  } else if (id === 'gesso') {
    strokeOn(c, 'gesso', color, path(22, 200, 92, 4, 0.5), 76);
    standing(c, (x) => { // a jar of gesso
      const g = x.createLinearGradient(118, 0, 166, 0); [[0, '#C9C6BF'], [0.2, '#FFFFFF'], [0.55, '#F1EFEA'], [1, '#A9A69F']].forEach(([p, v]) => g.addColorStop(p, v));
      x.fillStyle = g; x.beginPath(); x.roundRect(118, 26, 48, 50, [2, 2, 5, 5]); x.fill();
      const l = x.createLinearGradient(116, 0, 168, 0); [[0, '#17171A'], [0.22, '#55565C'], [0.5, '#2A2B2F'], [1, '#0E0E10']].forEach(([p, v]) => l.addColorStop(p, v));
      x.fillStyle = l; x.beginPath(); x.roundRect(116, 14, 52, 14, 2); x.fill(); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 0.5; for (let i = 118; i < 168; i += 2.6) { x.beginPath(); x.moveTo(i, 16); x.lineTo(i, 27); x.stroke(); }
      x.fillStyle = '#2A2B2F'; x.fillRect(118, 40, 48, 22); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(126, 40, 7, 22);
      x.fillStyle = '#FFFFFF'; x.font = '700 9px Assistant, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.fillText('GESSO', 142, 49); x.font = '600 4.6px Assistant, Arial, sans-serif'; x.globalAlpha = 0.75; x.fillText('WHITE · 250 ml', 142, 57);
    });
  } else if (id === 'wipe') {
    strokeOn(c, 'roller', color, path(14, 206, 88, 0, 0), 96); eraseSeg(c, { x: 44, y: 128 }, { x: 196, y: 62 }, 38);
    lay(c, 'wipe', color, 96, 34, 0.08);
  } else if (id === 'stamp') {
    const st = stampCanvas(STAMPS[0], 118, color); c.save(); c.translate(98, 84); c.rotate(-0.08); c.drawImage(st, -st.width / 2, -st.height / 2); c.restore();
    standing(c, (x) => { // a wood-mounted rubber stamp
      const f = x.createLinearGradient(0, 28, 0, 58); f.addColorStop(0, '#D7A869'); f.addColorStop(1, '#A87538'); x.fillStyle = f; x.fillRect(108, 28, 50, 30);
      x.fillStyle = '#E6BF86'; x.beginPath(); x.moveTo(108, 28); x.lineTo(158, 28); x.lineTo(168, 19); x.lineTo(118, 19); x.fill();
      x.fillStyle = '#8F6230'; x.beginPath(); x.moveTo(158, 28); x.lineTo(168, 19); x.lineTo(168, 49); x.lineTo(158, 58); x.fill();
      x.fillStyle = '#7E2F33'; x.fillRect(108, 58, 50, 4.5); x.fillStyle = '#5E2125'; x.beginPath(); x.moveTo(158, 58); x.lineTo(168, 49); x.lineTo(168, 53.5); x.lineTo(158, 62.5); x.fill();
      x.globalAlpha = 0.18; x.strokeStyle = '#4A2E12'; x.lineWidth = 0.5; const R = rng(7); for (let i = 0; i < 9; i++) { const y = 30 + R() * 26; x.beginPath(); x.moveTo(108, y); x.quadraticCurveTo(133, y + (R() - 0.5) * 3, 158, y + (R() - 0.5) * 2); x.stroke(); }
      x.globalAlpha = 0.75; const ink = stampCanvas(STAMPS[0], 40, INK); x.drawImage(ink, 123, 33, 20, 20 * (ink.height / ink.width));
    });
  } else if (id === 'sticker') { // a sheet of stickers, one already peeled off
    shadowed(() => { c.save(); c.translate(236, 84); c.rotate(0.05); c.fillStyle = '#F6F3EC'; c.beginPath(); c.roundRect(-96, -64, 192, 128, 6); c.fill(); c.restore(); });
    const put = (sid, x, y, k, r, lift) => { const st = stickerCanvas(sid); c.save(); c.translate(x, y); c.rotate(r); if (lift) { c.shadowColor = 'rgba(40,30,18,.4)'; c.shadowBlur = 9; c.shadowOffsetY = 5; } c.drawImage(st, -st.width * k / 2, -st.height * k / 2, st.width * k, st.height * k); c.restore(); };
    put('flower', 188, 62, 0.3, 0.05); put('star', 252, 56, 0.28, 0.1); put('sprig', 300, 86, 0.36, 0.2); put('cup', 196, 116, 0.27, 0); put('check', 250, 114, 0.26, 0.05);
    put('heart', 78, 86, 0.5, -0.2, true);
  } else if (id === 'torn') {
    shadowed(() => drawPaper(c, [{ x: 150, y: 30 }, { x: 318, y: 22 }, { x: 326, y: 130 }, { x: 160, y: 142 }], true, 'book'));
    shadowed(() => drawPaper(c, [{ x: 40, y: 52 }, { x: 214, y: 40 }, { x: 222, y: 124 }, { x: 46, y: 134 }], true, 'kraft'));
  } else if (id === 'cut') {
    shadowed(() => drawPaper(c, [{ x: 34, y: 134 }, { x: 70, y: 34 }, { x: 118, y: 96 }, { x: 160, y: 30 }, { x: 196, y: 138 }], false, 'magazine'));
    standing(c, (x) => { // scissors
      x.translate(126, 44); x.rotate(0.05);
      const blade = (flip) => { x.save(); x.scale(1, flip); x.rotate(0.1); const g = x.createLinearGradient(0, -6, 0, 4); g.addColorStop(0, '#F4F6F7'); g.addColorStop(0.55, '#AEB4BA'); g.addColorStop(1, '#6E747A'); x.fillStyle = g; x.beginPath(); x.moveTo(-50, -1); x.lineTo(2, -6); x.lineTo(10, 1.5); x.lineTo(2, 4); x.closePath(); x.fill();
        x.strokeStyle = '#17171A'; x.lineWidth = 4.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(8, 1); x.lineTo(24, -7); x.stroke(); x.lineWidth = 4.4; x.beginPath(); x.ellipse(36, -13, 12, 8.5, -0.25, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 0.8; x.beginPath(); x.ellipse(36, -13.6, 12, 8.5, -0.25, 3.5, 5.4); x.stroke(); x.restore(); };
      blade(1); blade(-1); x.fillStyle = '#D5D9DC'; x.beginPath(); x.arc(3, 0, 2.3, 0, 7); x.fill(); x.fillStyle = '#5B6167'; x.beginPath(); x.arc(3, 0, 0.9, 0, 7); x.fill();
    });
  } else if (id === 'punch') {
    shadowed(() => { c.fillStyle = paperPattern(c, 'music'); c.save(); c.translate(252, 84); c.rotate(0.04); c.fillRect(-76, -56, 152, 112); c.restore(); });
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(254, 84, 42, 0, 7); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(254, 84, 42, 0, 7); c.clip(); c.strokeStyle = 'rgba(40,30,18,.35)'; c.lineWidth = 6; c.shadowColor = 'rgba(40,30,18,.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.beginPath(); c.arc(254, 84, 45, 0, 7); c.stroke(); c.restore();
    shadowed(() => { c.beginPath(); c.arc(98, 90, 42, 0, 7); c.fillStyle = paperPattern(c, 'music'); c.fill(); });
  } else if (id === 'washi') {
    drawTape(c, { x: 26, y: 100 }, { x: 250, y: 72 }, 40, 'w-dots');
    standing(c, (x) => { // the roll
      const ring2 = (r0, r1, fill) => { x.beginPath(); x.arc(140, 42, r0, 0, 7); x.arc(140, 42, r1, 0, 7, true); x.fillStyle = fill; x.fill('evenodd'); };
      const g = x.createRadialGradient(140, 42, 15, 140, 42, 27); g.addColorStop(0, '#B93567'); g.addColorStop(0.5, '#E2588A'); g.addColorStop(1, '#C23C6E'); ring2(27, 15, g);
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 0.4; for (let r = 16.5; r < 27; r += 1.5) { x.beginPath(); x.arc(140, 42, r, 0, 7); x.stroke(); }
      const k = x.createRadialGradient(140, 42, 11, 140, 42, 15); k.addColorStop(0, '#9C7A4C'); k.addColorStop(1, '#D8B988'); ring2(15, 11.5, k);
    });
  } else if (id === 'bgphoto') { // a photograph filling the page
    const g = c.createLinearGradient(0, 0, 0, LH * K); g.addColorStop(0, '#8FBBE0'); g.addColorStop(0.5, '#F2D6B8'); g.addColorStop(0.52, '#7FA37F'); g.addColorStop(1, '#4E6E52'); c.fillStyle = g; c.fillRect(0, 0, LW * K, LH * K);
    c.fillStyle = '#FFF3C4'; c.beginPath(); c.arc(250, 62, 20, 0, 7); c.fill(); c.fillStyle = '#5E7F62'; c.beginPath(); c.moveTo(0, 96); c.quadraticCurveTo(90, 50, 180, 92); c.quadraticCurveTo(260, 60, 360, 96); c.lineTo(360, 168); c.lineTo(0, 168); c.fill();
    standing(c, (x) => { // a small camera
      x.fillStyle = '#232326'; x.beginPath(); x.roundRect(20, 30, 46, 32, 5); x.fill(); x.fillRect(32, 25, 16, 7); x.fillStyle = '#D5D9DC'; x.beginPath(); x.arc(43, 46, 11, 0, 7); x.fill(); x.fillStyle = '#1B2733'; x.beginPath(); x.arc(43, 46, 8, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(40, 43, 2.4, 0, 7); x.fill();
    });
  } else if (id === 'photo') {
    const snap = (x, y, r, sky, land) => shadowed(() => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = '#FDFCF8'; c.fillRect(-58, -62, 116, 124); c.shadowColor = 'transparent'; const g = c.createLinearGradient(0, -54, 0, 30); g.addColorStop(0, sky); g.addColorStop(0.62, '#F2D6B8'); g.addColorStop(0.64, land); g.addColorStop(1, shade(land, -0.3)); c.fillStyle = g; c.fillRect(-50, -54, 100, 86); c.restore(); });
    snap(214, 84, 0.1, '#E9A0A8', '#8C8F6A'); snap(128, 86, -0.07, '#A9CBE8', '#6B8F71');
  }
  return keep(key, cv.toDataURL());
}

// A pan of paint, as it sits in the tin.
export function panPicture(color) {
  const key = 'pan' + color; if (cache.has(key)) return cache.get(key);
  const w = 104, h = 80, cv = mk(w, h), c = cv.getContext('2d'), R = rng(parseInt(color.slice(1), 16) || 5);
  const pl = c.createLinearGradient(0, 0, 0, h); pl.addColorStop(0, '#FFFFFF'); pl.addColorStop(1, '#D9D6CF'); c.fillStyle = pl; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 9); c.fill();
  c.save(); c.beginPath(); c.roundRect(9, 9, w - 18, h - 18, 5); c.clip();
  c.fillStyle = color; c.fillRect(0, 0, w, h);
  const worn = c.createRadialGradient(58, 44, 2, 56, 42, 34); worn.addColorStop(0, shade(color, 0.3)); worn.addColorStop(0.55, shade(color, 0.1)); worn.addColorStop(0.8, shade(color, -0.12)); worn.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.5; c.fillStyle = worn; c.beginPath(); c.ellipse(57, 43, 34, 23, -0.2, 0, 7); c.fill(); c.globalAlpha = 1;
  c.globalAlpha = 0.14; for (let i = 0; i < 46; i++) { c.fillStyle = R() < 0.5 ? '#fff' : '#000'; c.beginPath(); c.arc(R() * w, R() * h, 0.6 + R() * 1.4, 0, 7); c.fill(); } c.globalAlpha = 1;
  const wall = c.createLinearGradient(0, 9, 0, 30); wall.addColorStop(0, 'rgba(0,0,0,.42)'); wall.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = wall; c.fillRect(0, 0, w, 32);
  const side = c.createLinearGradient(9, 0, 22, 0); side.addColorStop(0, 'rgba(0,0,0,.22)'); side.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = side; c.fillRect(0, 0, 24, h);
  const gl = c.createRadialGradient(36, 30, 0, 36, 30, 20); gl.addColorStop(0, 'rgba(255,255,255,.4)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(36, 30); c.rotate(-0.35); c.scale(1, 0.4); c.translate(-36, -30); c.fillStyle = gl; c.fillRect(10, 0, 56, 60); c.restore();
  c.restore(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.roundRect(9, 9, w - 18, h - 18, 5); c.stroke();
  return keep(key, cv.toDataURL());
}
