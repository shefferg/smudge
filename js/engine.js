// The creation page engine: five layers on a fixed-size page, a stroke buffer,
// and tools that try to behave like the real materials.
import { W, H, mk, INK, pagePaper, getStencil, getPapers, STAMPS, stampCanvas, TEXT_STYLES, textCanvas, shade, punchPath } from './assets.js';
import { knock, grainOver, field } from './textures.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAPE = 54; // masking-tape frame width, in page units

// ---- brushes: each draws one segment a -> b into the stroke buffer ----
// A roller or a flat brush is a row of narrow lanes. Each lane carries a slightly
// different tone, starts a little late at the edges, and runs dry now and then.
function lanes({ lane, gap, edge, jitter = 0, tone = 0.07 }) {
  return {
    init: () => ({ lanes: null, cols: null, col: null }),
    seg(c, a, b, st, e) {
      const d = dist(a, b); if (d < 0.5) return;
      const w = e.w, n = Math.max(5, Math.round(w / lane)), lw = w / n;
      if (st.col !== e.color) { st.col = e.color; st.cols = [e.color, shade(e.color, -tone), shade(e.color, tone * 0.8), shade(e.color, -tone * 0.45)]; }
      if (!st.lanes || st.lanes.length !== n) {
        let tone0 = 0;
        st.lanes = Array.from({ length: n }, (_, i) => {
          const side = Math.abs(i - (n - 1) / 2) / (n / 2);
          if (Math.random() > 0.62) tone0 = Math.floor(rnd(4)); // neighbouring bristles share a tone, which reads as streaks
          return { on: false, t: rnd(0, 5 + w * 0.4 * side * side), a: 1 - rnd(jitter), c: tone0 };
        });
      }
      c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      for (let i = 0; i < n; i++) {
        const L = st.lanes[i], side = Math.abs(i - (n - 1) / 2) / (n / 2), g = gap + edge * side * side * side;
        let x = 0;
        while (x < d) {
          const run = Math.min(L.t, d - x);
          if (L.on) { c.globalAlpha = L.a; c.fillStyle = st.cols[L.c]; c.fillRect(x - 0.6, -w / 2 + i * lw - 0.35, run + 1.2, lw + 0.7); }
          x += run; L.t -= run;
          if (L.t <= 0) {
            L.on = L.on ? Math.random() > g : true; L.t = L.on ? rnd(40, 260) : rnd(4, 22 + 40 * side); L.a = 1 - rnd(jitter);
            // a dry patch is rarely one bristle wide: let it spread to the neighbours
            if (!L.on) for (let k = i + 1; k < Math.min(n, i + 1 + Math.floor(rnd(4))); k++) { st.lanes[k].on = false; st.lanes[k].t = L.t * rnd(0.5, 1.3); }
          }
        }
      }
      c.restore();
    },
  };
}
const blobCache = new Map();
function softBlob(color) {
  if (!blobCache.has(color)) {
    const c = mk(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 26, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 128, 128);
    blobCache.set(color, c); if (blobCache.size > 40) blobCache.delete(blobCache.keys().next().value);
  }
  return blobCache.get(color);
}
// A sea sponge leaves clusters of pores, never round dots.
const spongeMasks = [];
function spongeMask(i) {
  if (!spongeMasks[i]) {
    const c = mk(120, 120), x = c.getContext('2d'); x.fillStyle = '#fff';
    for (let k = 0; k < 95; k++) { const r = 52 * Math.pow(Math.random(), 0.7), t = rnd(6.283), s = rnd(1.5, 6.5); x.globalAlpha = rnd(0.5, 1); x.beginPath(); x.ellipse(60 + Math.cos(t) * r, 60 + Math.sin(t) * r, s, s * rnd(0.6, 1.3), rnd(3), 0, 7); x.fill(); }
    x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1;
    for (let k = 0; k < 42; k++) { x.beginPath(); x.arc(rnd(120), rnd(120), rnd(1.5, 5), 0, 7); x.fill(); }
    spongeMasks[i] = c;
  }
  return spongeMasks[i];
}
const tintCache = new Map();
function tinted(mask, key, color) {
  const k = key + color;
  if (!tintCache.has(k)) {
    const c = mk(mask.width, mask.height), x = c.getContext('2d'); x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    tintCache.set(k, c); if (tintCache.size > 60) tintCache.delete(tintCache.keys().next().value);
  }
  return tintCache.get(k);
}
function along(a, b, step, fn) { const d = dist(a, b), n = Math.max(1, Math.round(d / step)); for (let i = 1; i <= n; i++) fn(lerp(a.x, b.x, i / n), lerp(a.y, b.y, i / n)); }
const line = (c, a, b, w, color, alpha = 1) => { c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.globalAlpha = 1; };

// One drop with an uneven edge; a large one also has a few short spikes where it burst.
function blot(c, x, y, r) {
  const n = Math.round(clamp(r * 1.1, 9, 46)), p1 = rnd(6.283), p2 = rnd(6.283), wild = clamp(r / 40, 0.25, 1), pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.283, soft = 1 + 0.10 * Math.sin(t * 2 + p1) + 0.08 * Math.sin(t * 3 + p2), spike = Math.random() < 0.16 ? rnd(0.12, 0.42) * wild : 0, d = r * (soft + rnd(-0.07, 0.07) + spike);
    pts.push([x + Math.cos(t) * d, y + Math.sin(t) * d]);
    if (spike > 0.24 && r > 7) { const f = r * rnd(1.45, 1.9); c.beginPath(); c.ellipse(x + Math.cos(t) * f, y + Math.sin(t) * f, r * rnd(0.05, 0.12), r * rnd(0.02, 0.05), t, 0, 7); c.fill(); }
  }
  c.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!i) { const z = pts[n - 1]; c.moveTo((z[0] + p[0]) / 2, (z[1] + p[1]) / 2); } c.quadraticCurveTo(p[0], p[1], mx, my); }); c.closePath(); c.fill();
}
// A loaded brush flicked over the page: separate drops, crowded along the throw and thinner around it. Many are tiny, a few are large, and those that flew far are drawn out in its direction.
function flick(c, x, y, w, dir, n, long, wide) {
  const bell = () => clamp((Math.random() + Math.random() + Math.random() - 1.5) * 1.75, -2.3, 2.3), cos = Math.cos(dir), sin = Math.sin(dir);
  for (let k = 0; k < n; k++) {
    const u = bell() * long, v = bell() * wide, px = x + (cos * u - sin * v) * w, py = y + (sin * u + cos * v) * w, far = Math.min(1, Math.hypot(u, v) / (long * 1.5));
    const r = Math.max(0.7, w * (0.022 + 0.15 * Math.random() ** 2 + 0.66 * Math.random() ** 6.5)), away = Math.atan2(sin * u + cos * v, cos * u - sin * v);
    if (r > w * 0.3) { blot(c, px, py, r); for (let q = Math.floor(rnd(1, 4)); q > 0; q--) { const t = away + rnd(-0.8, 0.8), d = r * rnd(1.5, 3.2); c.beginPath(); c.arc(px + Math.cos(t) * d, py + Math.sin(t) * d, Math.max(0.6, r * rnd(0.07, 0.24)), 0, 7); c.fill(); } }
    else { const thin = Math.random() < 0.15 + far * 0.3 ? rnd(1.8, 4) : rnd(1, 1.45); c.beginPath(); c.ellipse(px, py, r * Math.sqrt(thin) * 1.15, r / Math.sqrt(thin), away + rnd(-0.2, 0.2), 0, 7); c.fill(); }
  }
}
const BR = {
  water: { init: () => ({}), seg(c, a, b, st, e) { const img = softBlob(e.color); c.globalAlpha = 0.09; along(a, b, Math.max(2, e.w * 0.12), (x, y) => { const r = e.w * rnd(0.8, 1.25); c.drawImage(img, x - r + rnd(-4, 4), y - r + rnd(-4, 4), r * 2, r * 2); }); c.globalAlpha = 1; } },
  sponge: { init: () => ({}), seg(c, a, b, st, e) { along(a, b, Math.max(4, e.w * 0.45), (x, y) => { const i = Math.floor(rnd(3)), img = tinted(spongeMask(i), 'sp' + i, e.color), s = (e.w * 2.1 / 120) * rnd(0.8, 1.15); c.save(); c.translate(x + rnd(-e.w * 0.15, e.w * 0.15), y + rnd(-e.w * 0.15, e.w * 0.15)); c.rotate(rnd(6.283)); c.globalAlpha = rnd(0.55, 0.95); c.drawImage(img, -60 * s, -60 * s, 120 * s, 120 * s); c.restore(); }); } },
  // Paint flicked from a brush: a touch throws one spray, and moving on keeps throwing in the direction of the hand.
  splatter: { init: () => ({ far: null, dir: rnd(6.283) }), seg(c, a, b, st, e) {
    c.fillStyle = e.color; const w = e.w, d = dist(a, b);
    if (st.far == null) { st.far = 0; flick(c, a.x, a.y, w, st.dir, 88, 3.9, 2.6); }
    if (d > 1) st.dir = Math.atan2(b.y - a.y, b.x - a.x);
    st.far += d;
    while (st.far > w * 1.5) { st.far -= w * 1.5; const t = Math.random(); flick(c, lerp(a.x, b.x, t), lerp(a.y, b.y, t), w, st.dir, 8, 3, 2.2); }
  } },
  pen: { init: () => ({}), seg(c, a, b, st, e) { line(c, a, b, e.w * rnd(0.9, 1.1), e.color); } },
  brushpen: { init: () => ({ w: null }), seg(c, a, b, st, e) { const target = Math.max(e.w * 0.18, Math.min(e.w * 1.25, e.w * (1.35 - dist(a, b) / 26))); st.w = st.w == null ? e.w * 0.3 : lerp(st.w, target, 0.28); line(c, a, b, st.w, e.color); } },
  pencil: { init: () => ({}), seg(c, a, b, st, e) { line(c, a, b, e.w, e.color, 0.82); const j = e.w * 0.3; line(c, { x: a.x + rnd(-j, j), y: a.y + rnd(-j, j) }, { x: b.x + rnd(-j, j), y: b.y + rnd(-j, j) }, e.w * 0.5, e.color, 0.4); } },
  pastel: { init: () => ({}), seg(c, a, b, st, e) { const j = e.w * 0.09; line(c, a, b, e.w, e.color); line(c, { x: a.x + rnd(-j, j), y: a.y + rnd(-j, j) }, { x: b.x + rnd(-j, j), y: b.y + rnd(-j, j) }, e.w * rnd(0.9, 1.08), e.color); } },
};

// Watercolour dries. While wet it is a soft cloud; when the stroke ends the wash
// takes a wobbly, crisp outline, pigment gathers in a darker rim along the edge,
// and the inside settles unevenly into the paper grain.
function toRGB(col) {
  let m = /^#?([0-9a-f]{6})$/i.exec(col); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  m = /rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(col); return m ? [+m[1], +m[2], +m[3]] : [60, 60, 60];
}
const scratch = new Map();
function sc(w, h) { const k = `${w}x${h}`; if (!scratch.has(k)) { if (scratch.size > 6) scratch.clear(); scratch.set(k, mk(w, h)); } return scratch.get(k); }
function washInto(lx, buf, color, box) {
  const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0)), x1 = Math.min(buf.width, Math.ceil(box.x1)), y1 = Math.min(buf.height, Math.ceil(box.y1));
  const bw = x1 - x0, bh = y1 - y0; if (bw <= 0 || bh <= 0) return;
  const img = buf.getContext('2d').getImageData(x0, y0, bw, bh), d = img.data, mid = field('mid'), fine = field('fine');
  const [r, g, b] = toRGB(color), [dr, dg, db] = toRGB(shade(color, -0.34)), ox = Math.floor(rnd(512)), oy = Math.floor(rnd(512));
  for (let y = 0; y < bh; y++) {
    const ty = ((y0 + y + oy) & 511) * 512;
    for (let x = 0; x < bw; x++) {
      const i = (y * bw + x) * 4, a = d[i + 3] / 255;
      if (a < 0.02) { d[i + 3] = 0; continue; }
      const tx = (x0 + x + ox) & 511, m = mid[ty + tx], n = fine[ty + tx];
      const t = 0.4 + (m - 0.5) * 0.34;                       // the edge wanders with the paper
      let body = (a - t + 0.03) / 0.06; if (body <= 0) { d[i + 3] = 0; continue; } if (body > 1) body = 1;
      let inner = (a - t - 0.02) / 0.2; inner = inner < 0 ? 0 : inner > 1 ? 1 : inner;
      const rim = (1 - inner) * (1 - inner);                  // strongest right at the edge
      const dens = 0.36 + 0.22 * m + (n > 0.6 ? -0.07 : 0.03) + rim * 0.34; // pooling, granulation, rim
      const k = rim * 0.6;
      d[i] = r + (dr - r) * k; d[i + 1] = g + (dg - g) * k; d[i + 2] = b + (db - b) * k; d[i + 3] = Math.round(255 * body * (dens > 0.95 ? 0.95 : dens));
    }
  }
  const s = sc(bw, bh), sx = s.getContext('2d'); sx.putImageData(img, 0, 0);
  lx.drawImage(s, 0, 0, bw, bh, x0, y0, bw, bh);
}

// ---- paper, tape and wiping, usable on any canvas ----
function paperPattern(c, paperId) {
  const paper = getPapers().find((p) => p.id === paperId) || getPapers()[0], pat = c.createPattern(paper.tile, 'repeat');
  try { pat.setTransform(new DOMMatrix().translate(rnd(300), rnd(300)).rotate(rnd(-8, 8))); } catch (err) { /* older browsers: untransformed pattern */ }
  return pat;
}
function curl(c, path, box) { // a faint light-to-shadow sweep, as if the piece is not perfectly flat
  c.save(); c.clip(path); const g = c.createLinearGradient(box.x0, box.y0, box.x1, box.y1);
  g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,30,20,.13)');
  c.fillStyle = g; c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); c.restore();
}
export function drawPaper(c, pts, torn, paperId) {
  let poly = pts;
  const box = pts.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const path = new Path2D();
  if (torn) {
    poly = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(dist(a, b) / 6));
      for (let k = 0; k < n; k++) poly.push({ x: lerp(a.x, b.x, k / n) + rnd(-2.4, 2.4), y: lerp(a.y, b.y, k / n) + rnd(-2.4, 2.4) });
    }
    poly.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    // the torn white core shows unevenly around the printed face
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, core = new Path2D();
    let wide = rnd(2, 6);
    poly.forEach((p, i) => { const d = Math.hypot(p.x - cx, p.y - cy) || 1; wide = Math.max(1, Math.min(9, wide + rnd(-1.4, 1.4))); core[i ? 'lineTo' : 'moveTo'](p.x + ((p.x - cx) / d) * wide, p.y + ((p.y - cy) / d) * wide); });
    core.closePath();
    c.save(); c.shadowColor = 'rgba(40,30,20,.32)'; c.shadowBlur = 9; c.shadowOffsetY = 3; c.fillStyle = '#FBF8F1'; c.fill(core); c.restore();
    c.save(); c.strokeStyle = 'rgba(251,248,241,.75)'; c.lineWidth = 1;
    for (let i = 0; i < poly.length; i += 3) { const p = poly[i], d = Math.hypot(p.x - cx, p.y - cy) || 1, l = rnd(4, 11); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + ((p.x - cx) / d) * l + rnd(-2, 2), p.y + ((p.y - cy) / d) * l + rnd(-2, 2)); c.stroke(); }
    c.restore();
  } else { // scissors: a smooth curve through the midpoints
    const m = (i) => ({ x: (poly[i].x + poly[(i + 1) % poly.length].x) / 2, y: (poly[i].y + poly[(i + 1) % poly.length].y) / 2 });
    const s0 = m(poly.length - 1); path.moveTo(s0.x, s0.y);
    for (let i = 0; i < poly.length; i++) { const q = m(i); path.quadraticCurveTo(poly[i].x, poly[i].y, q.x, q.y); }
    c.save(); c.shadowColor = 'rgba(40,30,20,.32)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = '#FBF8F1'; c.fill(path); c.restore();
  }
  path.closePath();
  c.save(); c.fillStyle = paperPattern(c, paperId); c.fill(path);
  if (!torn) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.stroke(path); }
  c.restore();
  curl(c, path, box);
}
export function drawTape(c, a, b, w, paperId) {
  const len = dist(a, b);
  c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const path = new Path2D(); path.moveTo(rnd(-3, 3), -w / 2); path.lineTo(len + rnd(-3, 3), -w / 2);
  for (let i = 1; i <= 5; i++) path.lineTo(len + (i % 2 ? 5 : -2) + rnd(-2, 2), -w / 2 + (w * i) / 5);
  path.lineTo(rnd(-3, 3), w / 2);
  for (let i = 4; i >= 1; i--) path.lineTo((i % 2 ? -5 : 2) + rnd(-2, 2), -w / 2 + (w * i) / 5);
  path.closePath();
  c.save(); c.shadowColor = 'rgba(40,30,20,.24)'; c.shadowBlur = 5; c.shadowOffsetY = 2; c.globalAlpha = 0.86; c.fillStyle = paperPattern(c, paperId); c.fill(path); c.restore();
  c.save(); c.clip(path); // rice-paper fibres and a soft sheen along the top edge
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.8;
  for (let i = 0; i < len / 9; i++) { const x = rnd(len), y = rnd(-w / 2, w / 2), l = rnd(8, 30); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + rnd(-1.5, 1.5)); c.stroke(); }
  const g = c.createLinearGradient(0, -w / 2, 0, w / 2); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,30,20,.08)');
  c.fillStyle = g; c.fillRect(-8, -w / 2, len + 16, w); c.restore();
  c.restore();
}
function eraseSeg(c, a, b, w) {
  c.save(); c.globalCompositeOperation = 'destination-out';
  line(c, a, b, w * 0.7, '#000', 0.9);
  along(a, b, Math.max(3, w * 0.3), (x, y) => { for (let k = 0; k < 10; k++) { const r = w * 0.62 * Math.sqrt(Math.random()), t = rnd(6.283); c.globalAlpha = rnd(0.3, 0.9); c.beginPath(); c.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, rnd(1, 4), 0, 7); c.fill(); } });
  c.restore();
}

// id -> tool. size: [min, max, default] in page units. kind decides how the pointer is used.
// tex: the texture knocked out of the stroke while it is drawn. finish: what happens when it "dries".
export const TOOLS = {
  roller: { name: 'רולר', kind: 'brush', size: [30, 170, 90], smooth: 0.5, tex: 'dry1', ...lanes({ lane: 3.4, gap: 0.05, edge: 0.55 }) },
  flat: { name: 'מכחול רחב', kind: 'brush', size: [14, 110, 46], smooth: 0.5, ...lanes({ lane: 2, gap: 0.035, edge: 0.32, jitter: 0.28, tone: 0.1 }) },
  water: { name: 'צבעי מים', kind: 'brush', size: [20, 130, 60], smooth: 0.5, alpha: 0.5, finish: 'wash', ...BR.water },
  sponge: { name: 'ספוג', kind: 'brush', size: [12, 90, 38], smooth: 1, alpha: 0.92, ...BR.sponge },
  splatter: { name: 'התזה', kind: 'brush', size: [6, 40, 16], smooth: 1, ...BR.splatter },
  gesso: { name: 'ג׳סו לבן', kind: 'brush', size: [30, 170, 90], smooth: 0.5, alpha: 0.88, fixed: '#FFFDF9', tex: 'dry2', ...lanes({ lane: 3.4, gap: 0.08, edge: 0.6, tone: 0.02 }) },
  wipe: { name: 'מגבון', kind: 'erase', size: [14, 110, 44] },
  stamp: { name: 'חותמת', kind: 'stamp', size: [60, 420, 190] },
  sticker: { name: 'מדבקות', kind: 'sticker' },
  torn: { name: 'נייר קרוע', kind: 'lasso', torn: true },
  cut: { name: 'מספריים', kind: 'lasso' },
  punch: { name: 'מחורר צורות', kind: 'punch', size: [50, 420, 180] },
  washi: { name: 'וואשי', kind: 'strip', size: [18, 90, 44] },
  photo: { name: 'תמונה שלי', kind: 'photo' },
  bgphoto: { name: 'תמונת רקע', kind: 'photo', cover: true },
  liner: { name: 'ליינר 0.3', kind: 'brush', size: [1.5, 5, 2.6], smooth: 0.34, alpha: 0.94, ...BR.pen },
  bold: { name: 'עט עבה', kind: 'brush', size: [5, 26, 9], smooth: 0.34, alpha: 0.96, ...BR.pen },
  marker: { name: 'טוש לבן', kind: 'brush', size: [4, 30, 10], smooth: 0.34, alpha: 0.97, fixed: '#FFFDF9', ...BR.pen },
  brushpen: { name: 'עט מכחול', kind: 'brush', size: [6, 44, 20], smooth: 0.4, ...BR.brushpen },
  pencil: { name: 'עיפרון', kind: 'brush', size: [2, 9, 4], smooth: 0.5, tex: 'tooth', ...BR.pencil },
  pastel: { name: 'פסטל שמן', kind: 'brush', size: [8, 60, 24], smooth: 0.6, alpha: 0.95, tex: 'tooth2', ...BR.pastel },
  text: { name: 'מילים', kind: 'text' },
  pick: { name: 'לבחור פרט', kind: 'pick' },
};

// One stroke of a real tool on any canvas (pixel coordinates). The pictures of the tools use it.
export function strokeOn(c, id, color, pts, tw) {
  const tool = TOOLS[id], w = c.canvas.width, h = c.canvas.height, buf = mk(w, h), b = buf.getContext('2d'), st = tool.init(), e = { color: tool.fixed || color, w: tw };
  for (let i = 0; i < pts.length - 1; i++) tool.seg(b, pts[i], pts[i + 1], st, e);
  if (tool.tex) knock(b, tool.tex, 40, 90);
  if (tool.finish === 'wash') washInto(c, buf, e.color, { x0: 0, y0: 0, x1: w, y1: h }); else { c.globalAlpha = tool.alpha ?? 1; c.drawImage(buf, 0, 0); c.globalAlpha = 1; }
}
export { eraseSeg, paperPattern };
// A small yes/no map of where the given canvases have something on them.
export function maskOf(canvases) {
  const w = W / 8, h = H / 8, cv = mk(w, h), c = cv.getContext('2d', { willReadFrequently: true });
  if (!canvases.length) return null;
  for (const l of canvases) c.drawImage(l, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); let any = false;
  for (let i = 0; i < a.length; i++) if (d[i * 4 + 3] > 70) { a[i] = 1; any = true; }
  return any ? { w, h, a } : null;
}

// ---- the things on a page ----
// A layer is a list of things, from the bottom up. Each is a picture with a place, a size and a turn, so it can be picked
// up again, changed or taken away: a stroke, a stamp, a piece of paper, a sticker, a photo, a word.
// { kind, cv, x, y, s, r, a, q, shadow, crop, word... }: x, y the middle, in page units; q picture dots per page unit.
// kind 'base' is paint that has set: the art of older pages, and the oldest strokes once there are very many.
const SET = new Set(['base']);
// The part of the picture that shows: trimmed, and cut to a shape when it has one.
function face(o) {
  if (!o.crop) return o.cv;
  const k = JSON.stringify(o.crop); if (o._v && o._k === k) return o._v;
  const r = o.crop, cv = mk(Math.max(1, Math.round(r.w)), Math.max(1, Math.round(r.h))), x = cv.getContext('2d');
  if (r.shape) { const fit = new Path2D(); fit.addPath(punchPath(r.shape, 100), new DOMMatrix().scale(cv.width / 100, cv.height / 100)); x.clip(fit, 'evenodd'); }
  x.drawImage(o.cv, -Math.round(r.x), -Math.round(r.y)); o._v = cv; o._k = k; return cv;
}
export function drawThing(c, o) {
  const f = face(o), k = o.s / (o.q || 1), hw = f.width / 2, hh = f.height / 2;
  c.save();
  if (o.r || k !== 1) { c.translate(o.x, o.y); c.rotate(o.r); c.scale(k, k); c.imageSmoothingQuality = 'high'; } else c.translate(o.x, o.y);
  if (o.shadow) { c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 9; c.shadowOffsetY = 3; }
  c.globalAlpha = o.a ?? 1; c.drawImage(f, -hw, -hh); c.restore();
}
function boxOf(o, m = 14) {
  const f = face(o), k = o.s / (o.q || 1), w = f.width * k / 2, h = f.height * k / 2, cs = Math.abs(Math.cos(o.r)), sn = Math.abs(Math.sin(o.r));
  const X = w * cs + h * sn + m, Y = w * sn + h * cs + m; return { x0: Math.floor(o.x - X), y0: Math.floor(o.y - Y), x1: Math.ceil(o.x + X), y1: Math.ceil(o.y + Y) };
}
const meets = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const join = (a, b) => (!a ? b : !b ? a : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
// Is there anything of `o` inside this box?
const probe = document.createElement('canvas'); probe.width = probe.height = 24; const px = probe.getContext('2d', { willReadFrequently: true });
function touches(o, b) {
  if (!meets(boxOf(o, 0), b)) return false;
  px.setTransform(1, 0, 0, 1, 0, 0); px.clearRect(0, 0, 24, 24); px.setTransform(24 / (b.x1 - b.x0), 0, 0, 24 / (b.y1 - b.y0), 0, 0); px.translate(-b.x0, -b.y0);
  drawThing(px, { ...o, shadow: false, a: 1 }); const d = px.getImageData(0, 0, 24, 24).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 24) return true; return false;
}
const bare = ({ _v, _k, rev, before, fresh, at, layer, ...o }) => o; // a thing without what belongs only to the moment it is held
const copyOf = (src) => { const c = mk(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; };
// Things <-> what is stored: { v: 2, flat, items: [{ ..., blob }] }. `flat` is the whole layer as one picture, which is all
// the book needs to show the page. Pages from before this hold only one flat picture for each layer.
// (toBlob of an ordinary canvas waits for the browser to be idle, which can take seconds. An offscreen one is written at once.)
const offscreen = typeof OffscreenCanvas !== 'undefined' && !!OffscreenCanvas.prototype.convertToBlob;
function blobOf(src, jpeg) {
  const type = jpeg ? 'image/jpeg' : 'image/png';
  if (offscreen) { const c = new OffscreenCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c.convertToBlob({ type, quality: 0.9 }); }
  const cv = src.toBlob ? src : copyOf(src); return new Promise((r) => cv.toBlob(r, type, 0.9));
}
async function pack(items, layer) {
  const flat = items.length ? blobOf(layer) : null; // everything is copied now, before the first wait: drawing may go on while this is written
  const out = items.map((o) => {
    const { cv, blob, ...rest } = bare(o), rev = o.rev;
    return (blob ? Promise.resolve(blob) : blobOf(cv, o.opaque).then((made) => { if (o.cv === cv && o.rev === rev) o.blob = made; return made; })).then((b) => ({ ...rest, blob: b }));
  });
  return { v: 2, flat: await flat, items: await Promise.all(out) };
}
export const flatOf = (rec) => (!rec ? null : rec instanceof Blob ? rec : rec.flat);
export async function unpack(rec) {
  if (!rec) return [];
  if (rec instanceof Blob) { const cv = await createImageBitmap(rec); return [{ kind: 'base', cv, blob: rec, x: W / 2, y: H / 2, s: 1, r: 0, a: 1 }]; }
  return (await Promise.all(rec.items.map(async (o) => { try { return { ...o, cv: await createImageBitmap(o.blob) }; } catch (err) { return null; } }))).filter(Boolean);
}
// The whole layer as one picture, made again from its things.
export async function flatten(rec) {
  const items = await unpack(rec); if (items.length !== rec.items.length) throw new Error('broken'); // a picture that cannot be read
  if (!items.length) return { ...rec, flat: null };
  const cv = mk(), c = cv.getContext('2d'); for (const o of items) drawThing(c, o);
  return { ...rec, flat: await blobOf(cv) };
}
const HANDLE = 46; // how near the corner handle a finger has to land

export class Engine {
  // `layers` is the stack from the bottom up: [{ id, kind }]. With a `top` canvas the page is drawn in two parts,
  // so the journal's own writing (HTML) can sit between them: layers below `split` go under it, the rest over it.
  constructor(view, { paper = 'plain', top = null, layers = null, split = 2 } = {}) {
    this.view = view; view.width = W; view.height = H; this.vx = view.getContext('2d');
    this.top = top; if (top) { top.width = W; top.height = H; this.tx = top.getContext('2d'); }
    const defs = layers && layers.length ? layers : [0, 1, 2, 3, 4].map((k) => ({ id: 'L' + k, kind: k }));
    this.layers = defs.map(() => mk()); this.items = defs.map(() => []); this.ids = defs.map((d) => d.id); this.kinds = defs.map((d) => d.kind); this.vis = defs.map(() => true);
    this.split = top ? Math.min(split, defs.length) : 0;
    this.buf = mk(); this.bx = this.buf.getContext('2d');
    this.paper = pagePaper(paper);
    this.active = 0; this.toolId = 'roller'; this.color = '#35B8B0';
    this.sizes = {}; this.undoStack = []; this.redoStack = []; this.dirty = new Set();
    this.stencil = null; this.tape = false; this.sym = false; this.smooth = true; this.ruler = false; this.snap = true; this.dotted = false; // ruler: every line is straight. snap: its ends catch the dots of a dotted page
    this.paperId = 'kraft'; this.stampId = 'sprig'; this.stampAngle = 0; this.punchShape = 'circle'; this.sticker = null; this.piece = null; this.stroke = null; this.lasso = null; this.strip = null;
    this.onchange = () => {}; this.onpiece = () => {}; this.onadjust = () => {}; // onpiece: a thing was picked up or put down. onadjust: it was resized or turned on the page itself
    this._r = null; this._all = true; this._over = null;
    this._raf = 0;
    const input = this.input = top || view;
    input.addEventListener('pointerdown', (e) => this._down(e));
    input.addEventListener('pointermove', (e) => this._move(e));
    input.addEventListener('pointerup', (e) => this._up(e));
    input.addEventListener('pointercancel', (e) => this._up(e));
    for (const ev of ['touchstart', 'touchend']) input.addEventListener(ev, (e) => e.preventDefault(), { passive: false }); // no zoom, scroll or selection from taps on the page
    this.render();
  }
  get tool() { return TOOLS[this.toolId]; }
  size(id = this.toolId) { const t = TOOLS[id]; return this.sizes[id] ?? (t.size ? t.size[2] : 0); }
  setSize01(v) { const t = this.tool; if (t.size) this.sizes[this.toolId] = lerp(t.size[0], t.size[1], v); }
  size01() { const t = this.tool; return t.size ? (this.size() - t.size[0]) / (t.size[1] - t.size[0]) : 0; }
  setTool(id) { this.toolId = id; }
  setLayer(i) { this.active = i; this.render(); }
  toggleVis(i) { this.vis[i] = !this.vis[i]; this.render(); }
  setStencil(id) { this.stencil = id ? getStencil(id) : null; this.render(); }
  setTape(on) { this.tape = on; this.render(); }
  get stencilOn() { return this.stencil && this.kinds[this.active] === 1; }
  // ---- the stack ----
  get stackDefs() { return this.ids.map((id, i) => ({ id, kind: this.kinds[i] })); }
  swapLayers(i, j) {
    for (const a of [this.layers, this.items, this.ids, this.kinds, this.vis]) [a[i], a[j]] = [a[j], a[i]];
    if (this.active === i) this.active = j; else if (this.active === j) this.active = i;
    this.render();
  }
  addLayer(kind) {
    let n = 5; while (this.ids.includes('L' + n)) n++;
    this.layers.push(mk()); this.items.push([]); this.ids.push('L' + n); this.kinds.push(kind); this.vis.push(true);
    this.render(); return this.layers.length - 1;
  }
  removeLayer(i) {
    const id = this.ids[i];
    for (const a of [this.layers, this.items, this.ids, this.kinds, this.vis]) a.splice(i, 1);
    for (const k of ['undoStack', 'redoStack']) { for (const st of this[k]) st.delete(id); this[k] = this[k].filter((st) => st.size); } this.dirty.delete(id);
    if (i < this.split) this.split--;
    if (this.active > i || this.active >= this.layers.length) this.active = Math.max(0, this.active - 1);
    this.render(); return id;
  }
  // What is glued on the page (paper, tape, stickers, words), at an eighth of the size: the journal's writing keeps clear of it.
  gluedMask() { return maskOf(this.layers.filter((l, i) => this.vis[i] && (this.kinds[i] === 2 || this.kinds[i] === 4))); }

  // ---- pointer ----
  _pt(e) { const r = this.input.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  _down(e) {
    // With an Apple Pencil or another pen, a palm resting on the screen while writing draws nothing.
    if (e.pointerType === 'pen') this._penAt = performance.now();
    else if (e.pointerType === 'touch' && this._penAt && performance.now() - this._penAt < 1500) return;
    if (this._pid != null) return; this._pid = e.pointerId; this.input.setPointerCapture(e.pointerId); e.preventDefault();
    const p = this._pt(e), t = this.tool;
    if (this.piece) {
      const o = this.piece, c = this._corner(o);
      if (dist(p, c) < HANDLE) { this._drag = { turn: true, d: Math.max(20, dist(o, p)), a: Math.atan2(p.y - o.y, p.x - o.x), s: o.s, r: o.r }; return; }
      if (t.kind !== 'pick' || this._inside(o, p, 24)) { this._drag = { dx: p.x - o.x, dy: p.y - o.y, from: p }; return; }
      this.glue();
    }
    if (t.kind === 'pick') { this._pick(p); if (this.piece) this._drag = { dx: p.x - this.piece.x, dy: p.y - this.piece.y, from: null, picked: true }; return; }
    if (t.kind === 'brush') {
      this.bx.clearRect(0, 0, W, H);
      const a = this.ruler ? this._dot(p) : p;
      this.stroke = { last: a, sm: a, st: [t.init(), t.init()], moved: false, ox: Math.floor(rnd(512)), oy: Math.floor(rnd(512)), box: { x0: a.x, y0: a.y, x1: a.x, y1: a.y }, pr: this._press(e, null) };
      if (this.ruler) { this.stroke.a = a; this.stroke.b = a; } // with the ruler the line waits, and is drawn in one go when the finger lifts
    } else if (t.kind === 'erase') {
      this._er = new Set(); this._before(this.active); this.stroke = { last: p, erase: true }; this._erase(p, p); return;
    } else if (t.kind === 'stamp') {
      this._stamp(p);
    } else if (t.kind === 'lasso') {
      this.lasso = [p];
    } else if (t.kind === 'strip') {
      this.strip = { a: p, b: p };
    } else if (t.kind === 'punch') {
      this._punch(p);
    } else if (t.kind === 'sticker' && this.sticker) {
      this._float(this.sticker(), p.x, p.y, { kind: 'sticker', shadow: true });
    }
    this.render();
  }
  _move(e) {
    if (e.pointerId !== this._pid) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; let fresh = null; // the part of the page this movement touched
    if (e.pointerType === 'pen') this._penAt = performance.now();
    for (const ev of evs.length ? evs : [e]) {
      const p = this._pt(ev);
      if (this.stroke && this.stroke.pr != null) this.stroke.pr = this._press(ev, this.stroke.pr);
      if (this._drag && this.piece) { this._dragTo(p); continue; }
      if (this.stroke && this.stroke.erase) { this._erase(this.stroke.last, p); this.stroke.last = p; continue; }
      if (this.stroke && this.stroke.a) { this.stroke.b = this._rule(this.stroke.a, p); continue; }
      if (this.stroke) {
        const k = this.smooth ? (this.tool.smooth || 1) : 1, s = this.stroke;
        const sm = { x: lerp(s.sm.x, p.x, k), y: lerp(s.sm.y, p.y, k) };
        this._seg(s.sm, sm); fresh = join(fresh, this._reach(s.sm, sm)); s.sm = sm; s.moved = true;
      } else if (this.lasso) { if (dist(this.lasso[this.lasso.length - 1], p) > 5) this.lasso.push(p); }
      else if (this.strip) this.strip.b = p;
    }
    if (this._drag || (this.stroke && this.stroke.erase)) return;
    if (fresh) { this._mask(fresh); this.render(fresh); } else this.render();
  }
  _up(e) {
    if (e.pointerId !== this._pid) return; this._pid = null;
    if (this._drag) { const d = this._drag; this._drag = null; if (d.from && this.tool.kind === 'pick' && dist(d.from, this._pt(e)) < 5) this._pick(d.from, true); this.render(); return; }
    if (this.stroke && this.stroke.erase) { this.stroke = null; if (this._er.size) this._changed(this.active); else this.undoStack.pop(); this._er = null; }
    else if (this.stroke) {
      const s = this.stroke;
      if (s.a && dist(s.a, s.b) > 3) { // the ruled line, laid down in short steps so the tool behaves as it does by hand
        const n = Math.max(1, Math.round(dist(s.a, s.b) / 12)); let q = s.a;
        for (let i = 1; i <= n; i++) { const nx = { x: lerp(s.a.x, s.b.x, i / n), y: lerp(s.a.y, s.b.y, i / n) }; this._seg(q, nx); q = nx; }
      } else if (!s.moved) this._seg(s.sm, { x: s.sm.x + 0.6, y: s.sm.y + 0.6 }); // a tap leaves a dab
      else this._seg(s.sm, s.last = this._pt(e));
      delete s.a;
      this._mask();
      this._keepStroke(s.box); this.stroke = null;
    } else if (this.lasso) { const pts = this.lasso; this.lasso = null; if (pts.length > 5) this._paper(pts, this.tool.torn); }
    else if (this.strip) { const s = this.strip; this.strip = null; if (dist(s.a, s.b) > 14) this._tapeStrip(s.a, s.b); }
    this.render();
  }
  // The ruler: a point near a dot of the page lands on it; otherwise a line close to level, upright or 45° is made exact.
  _dot(p) {
    if (!this.snap || !this.dotted) return p;
    const x = clamp(Math.round((p.x - 25) / 50) * 50 + 25, 25, W - 25), y = clamp(Math.round((p.y - 25) / 50) * 50 + 25, 25, H - 25);
    return Math.hypot(x - p.x, y - p.y) <= 20 ? { x, y } : p;
  }
  _rule(a, p) {
    const d = this._dot(p); if (d !== p) return d;
    const len = dist(a, p), ang = Math.atan2(p.y - a.y, p.x - a.x), near = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
    return Math.abs(ang - near) < 0.06 ? { x: a.x + Math.cos(near) * len, y: a.y + Math.sin(near) * len } : p;
  }
  // How hard a pen presses, smoothed so the line swells and thins gently. A finger has no pressure: null, and the line keeps its size.
  _press(ev, was) {
    if (ev.pointerType !== 'pen' || !(ev.pressure > 0)) return was;
    return was == null ? ev.pressure : lerp(was, ev.pressure, 0.3);
  }
  _seg(a, b) {
    const t = this.tool, s = this.stroke, bb = s.box;
    const w = this.size() * (s.pr == null || s.a ? 1 : clamp(0.35 + 1.3 * s.pr, 0.3, 1.7)); // a light touch about a third, a firm one up to almost double
    const e = { color: t.fixed || this.color, w };
    bb.x0 = Math.min(bb.x0, a.x, b.x); bb.y0 = Math.min(bb.y0, a.y, b.y); bb.x1 = Math.max(bb.x1, a.x, b.x); bb.y1 = Math.max(bb.y1, a.y, b.y);
    t.seg(this.bx, a, b, s.st[0], e);
    if (this.sym) t.seg(this.bx, { x: W - a.x, y: a.y }, { x: W - b.x, y: b.y }, s.st[1], e);
  }
  // How far a stretch of a stroke can reach round itself: drops fly, sponges and washes spread.
  _reach(a, b) {
    const w = this.size() * 1.7, m = Math.ceil(this.toolId === 'splatter' ? w * 11.5 + 10 : this.toolId === 'sponge' ? w * 1.1 + 8 : this.toolId === 'water' ? w + 10 : w * 0.62 + 8);
    const r = { x0: Math.floor(Math.min(a.x, b.x) - m), y0: Math.floor(Math.min(a.y, b.y) - m), x1: Math.ceil(Math.max(a.x, b.x) + m), y1: Math.ceil(Math.max(a.y, b.y) + m) };
    return this.sym ? join(r, { x0: W - r.x1, y0: r.y0, x1: W - r.x0, y1: r.y1 }) : r;
  }
  _keepStroke(bb) {
    const r = this._reach({ x: bb.x0, y: bb.y0 }, { x: bb.x1, y: bb.y1 }), x0 = clamp(r.x0, 0, W - 2), y0 = clamp(r.y0, 0, H - 2);
    const w = Math.max(2, Math.ceil((clamp(r.x1, x0 + 2, W) - x0) / 2) * 2), hh = Math.max(2, Math.ceil((clamp(r.y1, y0 + 2, H) - y0) / 2) * 2), cv = mk(w, hh), c = cv.getContext('2d'), wash = this.tool.finish === 'wash'; // even sizes, so its dots fall exactly on the page's
    c.translate(-x0, -y0);
    if (wash) washInto(c, this.buf, this.tool.fixed || this.color, { x0, y0, x1: x0 + w, y1: y0 + hh }); else c.drawImage(this.buf, 0, 0);
    this.bx.clearRect(0, 0, W, H);
    this._put({ kind: 'stroke', cv, x: x0 + w / 2, y: y0 + hh / 2, s: 1, r: 0, a: wash ? 1 : this.tool.alpha ?? 1 });
  }
  _mask(r) {
    const b = this.bx; b.save();
    if (r) { b.beginPath(); b.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); b.clip(); }
    if (this.tool.tex && this.stroke) knock(b, this.tool.tex, this.stroke.ox, this.stroke.oy);
    if (this.stencilOn) { b.save(); b.globalCompositeOperation = 'destination-in'; b.drawImage(this.stencil.mask, 0, 0); b.restore(); }
    if (this.tape) { b.save(); b.globalCompositeOperation = 'destination-in'; b.fillStyle = '#000'; b.fillRect(TAPE, TAPE, W - TAPE * 2, H - TAPE * 2); b.restore(); }
    b.restore();
  }
  // The wipe takes a bit off every thing on this layer that it passes over. Each gets a picture of its own first, so undo still has the whole one.
  _erase(a, b) {
    const w = this.size(), r = { x0: Math.min(a.x, b.x) - w, y0: Math.min(a.y, b.y) - w, x1: Math.max(a.x, b.x) + w, y1: Math.max(a.y, b.y) + w }; let any = false;
    for (const o of this.items[this.active]) {
      if (!meets(boxOf(o, 0), r)) continue; any = true;
      if (!this._er.has(o)) { o.cv = copyOf(face(o)); o.crop = null; o._v = null; o.opaque = false; this._er.add(o); }
      o.blob = null; o.rev = (o.rev || 0) + 1;
      const c = o.cv.getContext('2d'), k = (o.q || 1) / o.s; c.save(); c.translate(o.cv.width / 2, o.cv.height / 2); c.scale(k, k); c.rotate(-o.r); c.translate(-o.x, -o.y); eraseSeg(c, a, b, w); c.restore();
    }
    if (any) this._lay(this.active, r);
  }

  // ---- putting things on the layer ----
  _put(o, i = this.active) {
    this._before(i); this.items[i].push(o); drawThing(this.layers[i].getContext('2d'), o); this._settle(); this._changed(i); this.render(boxOf(o));
  }
  // Very many strokes would weigh on the device, so the oldest ones that lie together set into one picture.
  _settle() {
    let n = 0, dots = 0; for (const l of this.items) for (const o of l) if (o.kind === 'stroke') { n++; dots += o.cv.width * o.cv.height; }
    if (n <= 160 && dots <= 16e6) return;
    for (const l of this.items) {
      let a = 0; while (a < l.length) {
        let b = a; while (b < l.length && b - a < 30 && (l[b].kind === 'stroke' || SET.has(l[b].kind))) b++;
        if (b - a > 1) {
          const run = l.slice(a, b); let r = null; for (const o of run) r = join(r, boxOf(o, 0));
          const x0 = clamp(r.x0, 0, W - 2), y0 = clamp(r.y0, 0, H - 2), w = Math.ceil((clamp(r.x1, x0 + 2, W) - x0) / 2) * 2, hh = Math.ceil((clamp(r.y1, y0 + 2, H) - y0) / 2) * 2, cv = mk(w, hh), c = cv.getContext('2d');
          c.translate(-x0, -y0); for (const o of run) drawThing(c, o);
          l.splice(a, b - a, { kind: 'base', cv, x: x0 + w / 2, y: y0 + hh / 2, s: 1, r: 0, a: 1 }); return;
        }
        a = Math.max(b, a + 1);
      }
    }
  }
  _stamp(p) {
    const def = STAMPS.find((s) => s.id === this.stampId) || STAMPS[0], cv = stampCanvas(def, Math.round(this.size('stamp')), this.color);
    this._put({ kind: 'stamp', cv, x: p.x, y: p.y, s: 1, r: this.stampAngle + rnd(-0.07, 0.07), a: rnd(0.82, 1) });
  }
  // Draw something in page units, and keep only the part of the page it fills.
  _cutOut(kind, r, draw) {
    const x0 = Math.floor(r.x0), y0 = Math.floor(r.y0), w = Math.ceil((r.x1 - x0) / 2) * 2, hh = Math.ceil((r.y1 - y0) / 2) * 2, cv = mk(w, hh), c = cv.getContext('2d');
    c.translate(-x0, -y0); draw(c); this._put({ kind, cv, x: x0 + w / 2, y: y0 + hh / 2, s: 1, r: 0, a: 1 });
  }
  _paper(pts, torn) { let r = null; for (const p of pts) r = join(r, { x0: p.x - 26, y0: p.y - 26, x1: p.x + 26, y1: p.y + 26 }); this._cutOut('paper', r, (c) => drawPaper(c, pts, torn, this.paperId)); }
  _tapeStrip(a, b) { const m = this.size('washi') / 2 + 16; this._cutOut('tape', { x0: Math.min(a.x, b.x) - m, y0: Math.min(a.y, b.y) - m, x1: Math.max(a.x, b.x) + m, y1: Math.max(a.y, b.y) + m }, (c) => drawTape(c, a, b, this.size('washi'), this.paperId)); }
  _punch(p) {
    const d = Math.round(this.size('punch')), cv = mk(d + 20, d + 20), x = cv.getContext('2d');
    const path = punchPath(this.punchShape, d, 10);
    x.fillStyle = paperPattern(x, this.paperId); x.fill(path, 'evenodd');
    curl(x, path, { x0: 10, y0: 10, x1: d + 10, y1: d + 10 });
    this._float(cv, p.x, p.y, { kind: 'punch', shadow: true });
  }

  // ---- the thing in hand: new, or picked up from the page ----
  _float(cv, x, y, opts = {}) {
    const i = this.active; this.piece = { cv, x, y, s: 1, r: 0, a: 1, ...opts, layer: i, at: this.items[i].length, fresh: true, before: new Map() };
    this.onpiece(this.piece); this.render();
  }
  placeText(text, styleId) {
    const style = TEXT_STYLES.find((s) => s.id === styleId) || TEXT_STYLES[0];
    this._float(textCanvas(text, style, this.color), W / 2, H / 2, { kind: 'word', word: text, style: style.id, color: this.color });
  }
  rewrite(text) { const p = this.piece; if (!p || p.kind !== 'word' || !text) return; p.cv = textCanvas(text, TEXT_STYLES.find((s) => s.id === p.style) || TEXT_STYLES[0], p.color); p.word = text; p.blob = null; this.render(); }
  placeSticker(cv) { this._float(cv, W / 2, H / 2, { kind: 'sticker', shadow: true }); }
  // A picture from the gallery or the camera: a print to glue on, or, with `cover`, big enough to fill the page as a background.
  placeImage(img, cover = false) {
    const k = cover ? Math.max(W / img.width, H / img.height) : Math.min(1, 640 / Math.max(img.width, img.height)); // its size on the page
    const fine = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = mk(Math.round(img.width * fine), Math.round(img.height * fine)), x = cv.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, cv.width, cv.height);
    px.setTransform(1, 0, 0, 1, 0, 0); px.clearRect(0, 0, 24, 24); px.drawImage(cv, 0, 0, 24, 24); const d = px.getImageData(0, 0, 24, 24).data; let opaque = true; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) opaque = false;
    // a: how solid the picture is, from 0 to 1. q: picture dots per page unit, so a print that is enlarged or trimmed stays sharp.
    this._float(cv, W / 2, H / 2, { kind: 'photo', shadow: !cover, photo: true, q: fine / k, crop: null, opaque });
  }
  // Trim the picture in hand to a part of itself ({x, y, w, h} in the picture's own dots), cut to a shape if one is named. The whole picture is kept, and what is left stays where it was on the page.
  cropPiece(rect, shape = null) {
    const p = this.piece; if (!p || !p.photo) return;
    const whole = { x: 0, y: 0, w: p.cv.width, h: p.cv.height }, was = p.crop || whole, r = rect || whole;
    const k = p.s / (p.q || 1), dx = (r.x + r.w / 2 - was.x - was.w / 2) * k, dy = (r.y + r.h / 2 - was.y - was.h / 2) * k;
    p.x += dx * Math.cos(p.r) - dy * Math.sin(p.r); p.y += dx * Math.sin(p.r) + dy * Math.cos(p.r);
    p.crop = rect || shape ? { ...r, shape } : null; this.render();
  }
  _local(o, p) { const dx = p.x - o.x, dy = p.y - o.y, c = Math.cos(-o.r), s = Math.sin(-o.r), k = o.s / (o.q || 1); return { x: (dx * c - dy * s) / k, y: (dx * s + dy * c) / k }; }
  _inside(o, p, m = 0) { const l = this._local(o, p), f = face(o), k = m * (o.q || 1) / o.s; return Math.abs(l.x) < f.width / 2 + k && Math.abs(l.y) < f.height / 2 + k; }
  _corner(o) { const f = face(o), k = o.s / (o.q || 1), x = f.width * k / 2, y = f.height * k / 2, c = Math.cos(o.r), s = Math.sin(o.r); return { x: clamp(o.x + x * c - y * s, 24, W - 24), y: clamp(o.y + x * s + y * c, 24, H - 24) }; }
  _dragTo(p) {
    const o = this.piece, d = this._drag, was = boxOf(o, 60), r0 = this.input.getBoundingClientRect(), key = [r0.left, r0.top, r0.width].map(Math.round).join();
    // Picking something up changes the tray, and the page may be resized under the finger: hold on from the new spot, so the thing does not jump.
    if (d.key !== key) { const first = !d.key; d.key = key; if (!first || d.picked) { Object.assign(d, d.turn ? { d: Math.max(20, dist(o, p)), a: Math.atan2(p.y - o.y, p.x - o.x), s: o.s, r: o.r } : { dx: p.x - o.x, dy: p.y - o.y }); return; } }
    if (d.turn) {
      o.s = clamp(d.s * dist(o, p) / d.d, 0.1, 6); let r = d.r + Math.atan2(p.y - o.y, p.x - o.x) - d.a;
      const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(r - q) < 0.05) r = q; // straight is easy to find
      o.r = Math.atan2(Math.sin(r), Math.cos(r)); this.onadjust(o);
    } else { o.x = p.x - d.dx; o.y = p.y - d.dy; }
    this.render(join(was, boxOf(o, 60)));
  }
  // Pick up the thing under the finger, from the top down. A second tap on the same spot goes to the one beneath it.
  _pick(p, next = false) {
    const m = 16, b = { x0: p.x - m, y0: p.y - m, x1: p.x + m, y1: p.y + m }, held = this.piece ? { layer: this.piece.layer, at: this.piece.at } : null;
    if (held) this.glue();
    const hits = []; for (let i = this.layers.length - 1; i >= 0; i--) if (this.vis[i]) for (let n = this.items[i].length - 1; n >= 0; n--) if (!SET.has(this.items[i][n].kind) && touches(this.items[i][n], b)) hits.push([i, n]);
    if (!hits.length) { this.onpiece(null); return false; }
    let k = 0; if (next && held) { k = hits.findIndex(([i, n]) => i === held.layer && n === held.at) + 1; if (k >= hits.length) k = 0; }
    this.take(...hits[k]); return true;
  }
  take(i, n) {
    const before = new Map([[this.ids[i], this._list(i)]]), o = this.items[i].splice(n, 1)[0];
    this.piece = { ...o, layer: i, at: n, before }; this.start = JSON.stringify([o.x, o.y, o.s, o.r, o.a, o.crop, i, n, o.word]); this._lay(i); this.onpiece(this.piece);
  }
  // Above or below the nearest thing it overlaps, on this layer or on another one. False: nothing further that way.
  reorder(up) {
    const p = this.piece, b = boxOf(p, 0); let li = p.layer, k = up ? p.at : p.at - 1;
    while (li >= 0 && li < this.layers.length) {
      const l = this.items[li];
      if (this.vis[li]) for (; up ? k < l.length : k >= 0; k += up ? 1 : -1) if (touches(l[k], b)) {
        const was = p.layer; if (!p.before.has(this.ids[li])) p.before.set(this.ids[li], this._list(li));
        p.layer = li; p.at = up ? k + 1 : k; this._lay(was); if (li !== was) this._lay(li); return l[k]; // the thing it passed
      }
      li += up ? 1 : -1; k = up ? 0 : li >= 0 ? this.items[li].length - 1 : 0;
    }
    return false;
  }
  _down1() { const p = this.piece; this.piece = null; this.onpiece(null); return p; }
  glue() {
    const p = this.piece; if (!p) return;
    const id = this.ids[p.layer], same = !p.fresh && this.start === JSON.stringify([p.x, p.y, p.s, p.r, p.a, p.crop, p.layer, p.at, p.word]);
    if (!p.before.has(id)) p.before.set(id, this._list(p.layer));
    if (!same) this._step(p.before);
    this.items[p.layer].splice(p.at, 0, bare(p)); this._down1();
    for (const k of p.before.keys()) { const i = this.ids.indexOf(k); this._lay(i); if (!same) this._changed(i); }
    if (same) this.onchange();
  }
  // Put it back as it was; a new one is simply not glued.
  cancelPiece() { const p = this._down1(); if (!p) return; if (!p.fresh) this._restore(p.before); else if (p.layer < this.layers.length) this._lay(p.layer); this.render(); }
  // What was changed while it was in hand stays a step of its own, so undoing the delete brings it back just as it was seen last.
  removePiece() {
    const p = this.piece; if (!p) return; if (p.fresh) { this._down1(); this._lay(p.layer); return; }
    this.glue(); this._before(p.layer); this.items[p.layer].splice(p.at, 1); this._lay(p.layer); this._changed(p.layer);
  }
  twinPiece() { const p = this.piece; if (!p) return; const o = bare(p); this.glue(); this.piece = { ...o, x: clamp(o.x + 50, 0, W), y: clamp(o.y + 50, 0, H), layer: p.layer, at: p.at + 1, fresh: true, before: new Map() }; this._lay(p.layer); this.onpiece(this.piece); }
  words() { return this.items.flat().filter((o) => o.word).map((o) => o.word); }

  // ---- history: each step holds the lists of the layers it touched, as they were ----
  _list(i) { return this.items[i].map((o) => ({ ...o })); }
  _step(map) { this.undoStack.push(map); if (this.undoStack.length > 40) this.undoStack.shift(); this.redoStack.length = 0; }
  _before(i) { this._step(new Map([[this.ids[i], this._list(i)]])); }
  _restore(map) { for (const [id, list] of map) { const i = this.ids.indexOf(id); if (i < 0) continue; this.items[i] = list; this._lay(i); } }
  _swap(from, to) {
    const st = from.pop(); if (!st) return false;
    const now = new Map(); for (const id of st.keys()) { const i = this.ids.indexOf(id); if (i >= 0) now.set(id, this._list(i)); }
    to.push(now); this._restore(st); for (const id of now.keys()) this._changed(this.ids.indexOf(id)); return true;
  }
  undo() { if (this.piece) { this.cancelPiece(); return true; } return this._swap(this.undoStack, this.redoStack); }
  redo() { if (this.piece) this.glue(); return this._swap(this.redoStack, this.undoStack); }
  clearLayer(i = this.active) { this._before(i); this.items[i] = []; this._lay(i); this._changed(i); }
  _changed(i) { this.dirty.add(this.ids[i]); this.onchange(); }

  // ---- drawing the screen ----
  // render(box) redraws only that part of the page; render() all of it.
  render(r) {
    if (r && !this._all) this._r = join(this._r, r); else this._all = true;
    if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; const box = this._all ? null : this._r; this._all = false; this._r = null; this._draw(box); });
  }
  // Lay the things of one layer on its picture again. The thing in hand is left out, and what lies above it goes on a sheet of its own.
  _lay(i, r) {
    const held = this.piece && this.piece.layer === i ? this.piece.at : Infinity, l = this.items[i];
    const fill = (cv, part) => {
      const c = cv.getContext('2d'); c.save(); if (r) { c.beginPath(); c.rect(Math.floor(r.x0), Math.floor(r.y0), Math.ceil(r.x1 - r.x0) + 1, Math.ceil(r.y1 - r.y0) + 1); c.clip(); }
      c.clearRect(0, 0, W, H); for (const o of part) if (!r || meets(boxOf(o), r)) drawThing(c, o); c.restore();
    };
    fill(this.layers[i], held === Infinity ? l : l.slice(0, held));
    if (held < l.length) { if (!this._over) this._over = mk(); fill(this._over, l.slice(held)); }
    this.render(r);
  }
  _stack(c, withLive, a, b) {
    for (let i = a; i < b; i++) {
      if (!this.vis[i]) continue;
      if (this.items[i].length) c.drawImage(this.layers[i], 0, 0);
      if (this.piece && this.piece.layer === i) { drawThing(c, this.piece); if (this.piece.at < this.items[i].length) c.drawImage(this._over, 0, 0); }
      if (withLive && i === this.active && this.stroke && !this.stroke.erase) { c.globalAlpha = this.tool.alpha ?? 1; c.drawImage(this.buf, 0, 0); c.globalAlpha = 1; }
    }
  }
  _compose(c, withLive) { c.drawImage(this.paper, 0, 0); this._stack(c, withLive, 0, this.layers.length); }
  _draw(r) {
    if (r) r = { x0: Math.floor(r.x0) - 1, y0: Math.floor(r.y0) - 1, x1: Math.ceil(r.x1) + 1, y1: Math.ceil(r.y1) + 1 };
    const open = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.save(); if (r) { c.beginPath(); c.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); c.clip(); } c.clearRect(0, 0, W, H); };
    let c = this.vx; open(c);
    if (this.top) {
      c.drawImage(this.paper, 0, 0); this._stack(c, true, 0, this.split); grainOver(c);
      c.restore(); c = this.tx; open(c); this._stack(c, true, this.split, this.layers.length);
    } else { this._compose(c, true); grainOver(c); }
    if (this.stencilOn) c.drawImage(this.stencil.sheet, 0, 0);
    if (this.tape) {
      c.fillStyle = 'rgba(240,228,196,.9)'; c.fillRect(0, 0, W, TAPE); c.fillRect(0, H - TAPE, W, TAPE); c.fillRect(0, 0, TAPE, H); c.fillRect(W - TAPE, 0, TAPE, H);
      c.strokeStyle = 'rgba(150,130,90,.35)'; c.lineWidth = 2; c.strokeRect(TAPE, TAPE, W - TAPE * 2, H - TAPE * 2);
    }
    if (this.lasso) { c.setLineDash([10, 8]); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); this.lasso.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.stroke(); c.setLineDash([]); }
    if (this.strip) { c.globalAlpha = 0.55; line(c, this.strip.a, this.strip.b, this.size('washi'), '#D9A3A3', 0.55); c.globalAlpha = 1; }
    if (this.stroke && this.stroke.a && dist(this.stroke.a, this.stroke.b) > 3) {
      const { a, b } = this.stroke, w = this.size(), len = dist(a, b), ang = Math.atan2(b.y - a.y, b.x - a.x), col = this.tool.fixed || this.color;
      const both = this.sym ? [[a, b], [{ x: W - a.x, y: a.y }, { x: W - b.x, y: b.y }]] : [[a, b]];
      for (const [u, v] of both) { line(c, u, v, Math.max(2, w), col, 0.5); }
      c.save(); c.translate(a.x, a.y); c.rotate(ang); if (Math.cos(ang) < -0.0001) c.scale(1, -1); // the ruler lies under the line, never upside down over it
      const top = w / 2 + 5, x0 = -46, x1 = len + 46;
      c.fillStyle = 'rgba(250,246,236,.62)'; c.strokeStyle = 'rgba(30,29,28,.55)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x0, top, x1 - x0, 58, 5); c.fill(); c.stroke();
      c.beginPath(); for (let x = 0, i = 0; x <= len + 0.5; x += 10, i++) { c.moveTo(x, top); c.lineTo(x, top + (i % 5 ? 9 : 18)); } c.stroke();
      c.restore();
    }
    if (this.piece) {
      const p = this.piece, f = face(p), k = p.s / (p.q || 1), w = f.width * k, hh = f.height * k, q = this._corner(p);
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.setLineDash([12, 9]); c.strokeStyle = '#D83A6E'; c.lineWidth = 3; c.strokeRect(-w / 2 - 6, -hh / 2 - 6, w + 12, hh + 12); c.restore(); c.setLineDash([]);
      c.beginPath(); c.arc(q.x, q.y, 21, 0, 7); c.fillStyle = '#D83A6E'; c.fill(); c.strokeStyle = '#FFFDF9'; c.lineWidth = 4; c.stroke(); // the handle: pull to resize and turn
      c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x - 8, q.y - 8); c.lineTo(q.x + 8, q.y + 8); c.moveTo(q.x + 8, q.y + 1); c.lineTo(q.x + 8, q.y + 8); c.lineTo(q.x + 1, q.y + 8); c.moveTo(q.x - 8, q.y - 1); c.lineTo(q.x - 8, q.y - 8); c.lineTo(q.x - 1, q.y - 8); c.stroke();
    }
    c.restore();
  }
  flat(scale = 1) { const cv = mk(Math.round(W * scale), Math.round(H * scale)), c = cv.getContext('2d'); c.scale(scale, scale); this._compose(c, false); grainOver(c, scale); return cv; }
  artOnly(scale = 1) { // layers without the paper, for showing under a planner page
    const cv = mk(Math.round(W * scale), Math.round(H * scale)), c = cv.getContext('2d'); c.scale(scale, scale);
    this._stack(c, false, 0, this.layers.length); return cv;
  }

  // ---- saving ----
  async load(getBlob) {
    const all = await Promise.all(this.ids.map((id) => getBlob(id).then(unpack)));
    all.forEach((list, i) => { if (list.length) { this.items[i] = list; this._lay(i); } }); this.render();
  }
  async save(putBlob) {
    // a layer whose thing is in hand waits until it is put down
    const list = [...this.dirty].filter((id) => !(this.piece && (this.piece.before.has(id) || this.ids[this.piece.layer] === id)));
    for (const id of list) { this.dirty.delete(id); const i = this.ids.indexOf(id); if (i < 0) continue; try { await putBlob(id, await pack(this.items[i], this.layers[i])); } catch (err) { this.dirty.add(id); throw err; } } // not stored: it is still to be saved
    return list.length;
  }
}
