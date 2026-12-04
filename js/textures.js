// Textures that make flat colour behave like real material: paper tooth, dry
// patches in rolled paint, pigment granulation. All generated once, from noise.
import { mk } from './assets.js';

const S = 512;
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Tileable value noise with `cells` lattice points across the tile.
function vnoise(cells, rand) {
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rand();
  const out = new Float32Array(S * S), k = cells / S;
  for (let y = 0; y < S; y++) {
    const fy = y * k, y0 = Math.floor(fy), y1 = (y0 + 1) % cells; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < S; x++) {
      const fx = x * k, x0 = Math.floor(fx), x1 = (x0 + 1) % cells; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
      out[y * S + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
  }
  return out;
}
function mix(parts, seed) {
  const out = new Float32Array(S * S); let tw = 0;
  parts.forEach(([cells, w], i) => { const n = vnoise(cells, prng(seed + i * 131 + cells)); for (let k = 0; k < out.length; k++) out[k] += n[k] * w; tw += w; });
  for (let k = 0; k < out.length; k++) out[k] /= tw;
  return out;
}
// The value above which `frac` of the tile lies.
function cut(vals, frac) {
  const s = []; for (let i = 0; i < vals.length; i += 53) s.push(vals[i]); s.sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * (1 - frac)))];
}
function tile(fn) {
  const c = mk(S, S), x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data;
  for (let i = 0; i < S * S; i++) fn(i, d, i * 4);
  x.putImageData(im, 0, 0); return c;
}
// Holes are fully opaque or fully clear, so knocking them out twice changes nothing.
function holes(parts, frac, seed) { const v = mix(parts, seed), t = cut(v, frac); return tile((i, d, o) => { d[o + 3] = v[i] > t ? 255 : 0; }); }

const DEFS = {
  dry1: () => holes([[5, 0.4], [36, 0.3], [140, 0.3]], 0.1, 11),      // rolled or brushed acrylic
  dry2: () => holes([[6, 0.35], [44, 0.3], [170, 0.35]], 0.27, 23),   // a nearly dry roller, gesso
  tooth: () => holes([[128, 0.5], [256, 0.5]], 0.2, 37),              // pencil on paper tooth
  tooth2: () => holes([[18, 0.22], [110, 0.4], [256, 0.38]], 0.3, 41), // oil pastel, wax skipping the valleys
  inkpad: () => holes([[9, 0.3], [70, 0.3], [256, 0.4]], 0.16, 53),    // a stamp never prints solid
  granule: () => { const v = mix([[90, 0.5], [210, 0.5]], 61); return tile((i, d, o) => { d[o + 3] = Math.max(0, Math.min(255, (v[i] - 0.36) * 2.4 * 255)); }); },
  paper: () => { // multiplied over the whole page: a little tooth under everything
    const v = mix([[256, 0.55], [64, 0.3], [8, 0.15]], 71);
    const c = tile((i, d, o) => { const g = 255 - Math.round(v[i] * 30); d[o] = g; d[o + 1] = g - 1; d[o + 2] = g - 3; d[o + 3] = 255; });
    const x = c.getContext('2d'), r = prng(77);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(120,105,85,${0.05 + r() * 0.08})`; x.lineWidth = 0.7; const px = r() * S, py = r() * S, a = r() * 6.28, l = 6 + r() * 16; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + r() * 4, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    return c;
  },
};
// Raw noise fields, for effects worked out pixel by pixel (watercolour drying).
const fields = {};
export function field(name) {
  if (!fields[name]) fields[name] = name === 'mid' ? mix([[9, 0.55], [22, 0.45]], 83) : mix([[128, 0.5], [256, 0.5]], 89);
  return fields[name];
}
const cache = {};
export function tex(name) { return cache[name] || (cache[name] = DEFS[name]()); }
function pattern(c, name, ox, oy) {
  const p = c.createPattern(tex(name), 'repeat');
  if (ox || oy) { try { p.setTransform(new DOMMatrix().translate(Math.round(ox), Math.round(oy))); } catch (err) { /* untransformed is fine */ } }
  return p;
}
// Remove paint where the texture has holes.
export function knock(c, name, ox = 0, oy = 0, alpha = 1) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = alpha;
  c.fillStyle = pattern(c, name, ox, oy); c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
}
// Lay paper tooth over everything already drawn.
export function grainOver(c, scale = 1) {
  c.save(); c.setTransform(scale, 0, 0, scale, 0, 0); c.globalCompositeOperation = 'multiply';
  c.fillStyle = pattern(c, 'paper', 0, 0); c.fillRect(0, 0, c.canvas.width / scale, c.canvas.height / scale); c.restore();
}
