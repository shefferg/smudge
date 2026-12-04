// The creation page engine: five layers on a fixed-size page, a stroke buffer,
// and tools that try to behave like the real materials.
import { W, H, mk, INK, pagePaper, getStencil, getPapers, STAMPS, stampCanvas, TEXT_STYLES, textCanvas } from './assets.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const TAPE = 54; // masking-tape frame width, in page units

// ---- brushes: each draws one segment a -> b into the stroke buffer ----
// A roller or a flat brush is a row of narrow lanes. Each lane runs dry now and
// then, which gives the streaks and gaps of real paint.
function lanes({ lane, gap, edge, jitter = 0 }) {
  return {
    init: () => ({ lanes: null }),
    seg(c, a, b, st, e) {
      const d = dist(a, b); if (d < 0.5) return;
      const w = e.w, n = Math.max(5, Math.round(w / lane)), lw = w / n;
      if (!st.lanes || st.lanes.length !== n) st.lanes = Array.from({ length: n }, () => ({ on: Math.random() > gap, t: rnd(10, 140), a: 1 - rnd(jitter) }));
      c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x)); c.fillStyle = e.color;
      for (let i = 0; i < n; i++) {
        const L = st.lanes[i], side = Math.abs(i - (n - 1) / 2) / (n / 2), g = gap + edge * side * side * side;
        let x = 0;
        while (x < d) {
          const run = Math.min(L.t, d - x);
          if (L.on) { c.globalAlpha = L.a; c.fillRect(x - 0.6, -w / 2 + i * lw - 0.35, run + 1.2, lw + 0.7); }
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
    const c = mk(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(0.75, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.globalAlpha = 1; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'destination-in';
    const f = x.createRadialGradient(64, 64, 30, 64, 64, 64); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = f; x.fillRect(0, 0, 128, 128);
    blobCache.set(color, c);
  }
  return blobCache.get(color);
}
function along(a, b, step, fn) { const d = dist(a, b), n = Math.max(1, Math.round(d / step)); for (let i = 1; i <= n; i++) fn(lerp(a.x, b.x, i / n), lerp(a.y, b.y, i / n)); }
const line = (c, a, b, w, color, alpha = 1) => { c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.globalAlpha = 1; };

const BR = {
  water: { init: () => ({}), seg(c, a, b, st, e) { const img = softBlob(e.color); c.globalAlpha = 0.07; along(a, b, Math.max(2, e.w * 0.12), (x, y) => { const r = e.w * rnd(0.85, 1.2); c.drawImage(img, x - r + rnd(-3, 3), y - r + rnd(-3, 3), r * 2, r * 2); }); c.globalAlpha = 1; } },
  sponge: { init: () => ({}), seg(c, a, b, st, e) { c.fillStyle = e.color; along(a, b, Math.max(3, e.w * 0.3), (x, y) => { for (let k = 0; k < 16; k++) { const r = e.w * Math.sqrt(Math.random()), t = rnd(6.283); c.globalAlpha = rnd(0.25, 0.8); c.beginPath(); c.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, rnd(0.8, 3.6), 0, 7); c.fill(); } }); c.globalAlpha = 1; } },
  splatter: { init: () => ({}), seg(c, a, b, st, e) { c.fillStyle = e.color; along(a, b, 14, (x, y) => { for (let k = 0; k < 3; k++) { const r = e.w * 2.4 * Math.random(), t = rnd(6.283); c.beginPath(); c.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, 1 + Math.pow(Math.random(), 4) * e.w * 0.3, 0, 7); c.fill(); } }); } },
  pen: { init: () => ({}), seg(c, a, b, st, e) { line(c, a, b, e.w, e.color); } },
  brushpen: { init: () => ({ w: null }), seg(c, a, b, st, e) { const target = Math.max(e.w * 0.22, Math.min(e.w * 1.25, e.w * (1.35 - dist(a, b) / 26))); st.w = st.w == null ? e.w * 0.4 : lerp(st.w, target, 0.28); line(c, a, b, st.w, e.color); } },
  pencil: { init: () => ({}), seg(c, a, b, st, e) { for (let k = 0; k < 3; k++) { const j = e.w * 0.35; line(c, { x: a.x + rnd(-j, j), y: a.y + rnd(-j, j) }, { x: b.x + rnd(-j, j), y: b.y + rnd(-j, j) }, Math.max(1, e.w * 0.35), e.color, 0.38); } } },
  pastel: { init: () => ({}), seg(c, a, b, st, e) { c.fillStyle = e.color; along(a, b, Math.max(2, e.w * 0.18), (x, y) => { for (let k = 0; k < 14; k++) { c.globalAlpha = rnd(0.3, 0.75); c.fillRect(x + rnd(-e.w / 2, e.w / 2), y + rnd(-e.w / 2, e.w / 2), rnd(1.4, 3.4), rnd(1.4, 3.4)); } }); c.globalAlpha = 1; } },
};

// id -> tool. size: [min, max, default] in page units. kind decides how the pointer is used.
export const TOOLS = {
  roller: { name: 'רולר', kind: 'brush', size: [30, 170, 90], smooth: 0.5, ...lanes({ lane: 4, gap: 0.14, edge: 0.55 }) },
  flat: { name: 'מכחול רחב', kind: 'brush', size: [14, 110, 46], smooth: 0.5, ...lanes({ lane: 2.4, gap: 0.04, edge: 0.3, jitter: 0.3 }) },
  water: { name: 'צבעי מים', kind: 'brush', size: [20, 130, 60], smooth: 0.5, alpha: 0.62, ...BR.water },
  sponge: { name: 'ספוג', kind: 'brush', size: [12, 90, 38], smooth: 1, alpha: 0.9, ...BR.sponge },
  splatter: { name: 'התזה', kind: 'brush', size: [6, 40, 16], smooth: 1, ...BR.splatter },
  gesso: { name: 'ג׳סו לבן', kind: 'brush', size: [30, 170, 90], smooth: 0.5, alpha: 0.9, fixed: '#FFFDF9', ...lanes({ lane: 4, gap: 0.2, edge: 0.6 }) },
  wipe: { name: 'מגבון', kind: 'erase', size: [14, 110, 44] },
  stamp: { name: 'חותמת', kind: 'stamp', size: [60, 420, 190] },
  torn: { name: 'נייר קרוע', kind: 'lasso', torn: true },
  cut: { name: 'מספריים', kind: 'lasso' },
  punch: { name: 'עיגול', kind: 'punch', size: [50, 420, 180] },
  washi: { name: 'וואשי', kind: 'strip', size: [18, 90, 44] },
  photo: { name: 'תמונה שלי', kind: 'photo' },
  liner: { name: 'ליינר 0.3', kind: 'brush', size: [1.5, 5, 2.6], smooth: 0.34, ...BR.pen },
  bold: { name: 'עט עבה', kind: 'brush', size: [5, 26, 9], smooth: 0.34, ...BR.pen },
  marker: { name: 'טוש לבן', kind: 'brush', size: [4, 30, 10], smooth: 0.34, fixed: '#FFFDF9', ...BR.pen },
  brushpen: { name: 'עט מכחול', kind: 'brush', size: [6, 44, 20], smooth: 0.4, ...BR.brushpen },
  pencil: { name: 'עיפרון', kind: 'brush', size: [2, 9, 4], smooth: 0.5, ...BR.pencil },
  pastel: { name: 'פסטל שמן', kind: 'brush', size: [8, 60, 24], smooth: 0.6, alpha: 0.95, ...BR.pastel },
  text: { name: 'מילים', kind: 'text' },
};

export class Engine {
  constructor(view, { paper = 'plain' } = {}) {
    this.view = view; view.width = W; view.height = H; this.vx = view.getContext('2d');
    this.layers = Array.from({ length: 5 }, () => mk());
    this.vis = [true, true, true, true, true];
    this.buf = mk(); this.bx = this.buf.getContext('2d');
    this.paper = pagePaper(paper);
    this.active = 0; this.toolId = 'roller'; this.color = '#35B8B0';
    this.sizes = {}; this.undoStack = []; this.redoStack = []; this.dirty = new Set();
    this.stencil = null; this.tape = false; this.sym = false; this.smooth = true;
    this.paperId = 'kraft'; this.stampId = 'sprig'; this.piece = null; this.stroke = null; this.lasso = null; this.strip = null;
    this.onchange = () => {}; this.onpiece = () => {};
    this._raf = 0;
    view.addEventListener('pointerdown', (e) => this._down(e));
    view.addEventListener('pointermove', (e) => this._move(e));
    view.addEventListener('pointerup', (e) => this._up(e));
    view.addEventListener('pointercancel', (e) => this._up(e));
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
  get stencilOn() { return this.stencil && this.active === 1; }

  // ---- pointer ----
  _pt(e) { const r = this.view.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  _down(e) {
    if (this._pid != null) return; this._pid = e.pointerId; this.view.setPointerCapture(e.pointerId); e.preventDefault();
    const p = this._pt(e), t = this.tool;
    if (this.piece) { this._drag = { dx: p.x - this.piece.x, dy: p.y - this.piece.y }; return; }
    if (t.kind === 'brush') {
      this.bx.clearRect(0, 0, W, H);
      this.stroke = { last: p, sm: p, st: [t.init(), t.init()], moved: false };
    } else if (t.kind === 'erase') {
      this._snapshot(this.active); this.stroke = { last: p, erase: true }; this._erase(p, p);
    } else if (t.kind === 'stamp') {
      this._stamp(p);
    } else if (t.kind === 'lasso') {
      this.lasso = [p];
    } else if (t.kind === 'strip') {
      this.strip = { a: p, b: p };
    } else if (t.kind === 'punch') {
      this._punch(p);
    }
    this.render();
  }
  _move(e) {
    if (e.pointerId !== this._pid) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = this._pt(ev);
      if (this._drag && this.piece) { this.piece.x = p.x - this._drag.dx; this.piece.y = p.y - this._drag.dy; continue; }
      if (this.stroke && this.stroke.erase) { this._erase(this.stroke.last, p); this.stroke.last = p; continue; }
      if (this.stroke) {
        const k = this.smooth ? (this.tool.smooth || 1) : 1, s = this.stroke;
        const sm = { x: lerp(s.sm.x, p.x, k), y: lerp(s.sm.y, p.y, k) };
        this._seg(s.sm, sm); s.sm = sm; s.moved = true;
      } else if (this.lasso) { if (dist(this.lasso[this.lasso.length - 1], p) > 5) this.lasso.push(p); }
      else if (this.strip) this.strip.b = p;
    }
    if (this.stroke && !this.stroke.erase) this._mask();
    this.render();
  }
  _up(e) {
    if (e.pointerId !== this._pid) return; this._pid = null;
    if (this._drag) { this._drag = null; this.render(); return; }
    if (this.stroke && this.stroke.erase) { this.stroke = null; this._changed(this.active); }
    else if (this.stroke) {
      const s = this.stroke;
      if (!s.moved) this._seg(s.sm, { x: s.sm.x + 0.6, y: s.sm.y + 0.6 }); // a tap leaves a dab
      else this._seg(s.sm, s.last = this._pt(e));
      this._mask();
      this._snapshot(this.active);
      const lx = this.layers[this.active].getContext('2d');
      lx.globalAlpha = this.tool.alpha ?? 1; lx.drawImage(this.buf, 0, 0); lx.globalAlpha = 1;
      this.bx.clearRect(0, 0, W, H); this.stroke = null; this._changed(this.active);
    } else if (this.lasso) { const pts = this.lasso; this.lasso = null; if (pts.length > 5) this._paper(pts, this.tool.torn); }
    else if (this.strip) { const s = this.strip; this.strip = null; if (dist(s.a, s.b) > 14) this._tapeStrip(s.a, s.b); }
    this.render();
  }
  _seg(a, b) {
    const t = this.tool, e = { color: t.fixed || this.color, w: this.size() }, s = this.stroke;
    t.seg(this.bx, a, b, s.st[0], e);
    if (this.sym) t.seg(this.bx, { x: W - a.x, y: a.y }, { x: W - b.x, y: b.y }, s.st[1], e);
  }
  _mask() {
    const b = this.bx; b.save(); b.globalCompositeOperation = 'destination-in';
    if (this.stencilOn) b.drawImage(this.stencil.mask, 0, 0);
    if (this.tape) { b.fillStyle = '#000'; b.fillRect(TAPE, TAPE, W - TAPE * 2, H - TAPE * 2); }
    b.restore();
  }
  _erase(a, b) {
    const c = this.layers[this.active].getContext('2d'), w = this.size();
    c.save(); c.globalCompositeOperation = 'destination-out';
    line(c, a, b, w * 0.7, '#000', 0.9);
    along(a, b, Math.max(3, w * 0.3), (x, y) => { for (let k = 0; k < 10; k++) { const r = w * 0.62 * Math.sqrt(Math.random()), t = rnd(6.283); c.globalAlpha = rnd(0.3, 0.9); c.beginPath(); c.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, rnd(1, 4), 0, 7); c.fill(); } });
    c.restore();
  }

  // ---- stamps, paper, tape ----
  _stamp(p) {
    const def = STAMPS.find((s) => s.id === this.stampId) || STAMPS[0], size = this.size('stamp');
    const cv = stampCanvas(def, Math.round(size), this.color);
    this._snapshot(this.active);
    const c = this.layers[this.active].getContext('2d');
    c.save(); c.translate(p.x, p.y); c.rotate(rnd(-0.14, 0.14)); c.globalAlpha = rnd(0.82, 1); c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore();
    this._changed(this.active);
  }
  _pattern(c) {
    const paper = getPapers().find((p) => p.id === this.paperId) || getPapers()[0];
    const pat = c.createPattern(paper.tile, 'repeat');
    try { pat.setTransform(new DOMMatrix().translate(rnd(300), rnd(300)).rotate(rnd(-8, 8))); } catch (err) { /* older browsers: untransformed pattern */ }
    return pat;
  }
  _paper(pts, torn) {
    this._snapshot(this.active);
    const c = this.layers[this.active].getContext('2d');
    let poly = pts;
    if (torn) {
      poly = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(dist(a, b) / 7));
        for (let k = 0; k < n; k++) poly.push({ x: lerp(a.x, b.x, k / n) + rnd(-2.6, 2.6), y: lerp(a.y, b.y, k / n) + rnd(-2.6, 2.6) });
      }
    }
    const path = new Path2D();
    if (torn) { poly.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](p.x, p.y)); }
    else { // scissors: a smooth curve through the midpoints
      const m = (i) => ({ x: (poly[i].x + poly[(i + 1) % poly.length].x) / 2, y: (poly[i].y + poly[(i + 1) % poly.length].y) / 2 });
      const s = m(poly.length - 1); path.moveTo(s.x, s.y);
      for (let i = 0; i < poly.length; i++) { const q = m(i); path.quadraticCurveTo(poly[i].x, poly[i].y, q.x, q.y); }
    }
    path.closePath();
    c.save(); c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 9; c.shadowOffsetY = 3;
    c.fillStyle = '#FDFBF6'; c.fill(path); c.restore();
    c.save(); c.fillStyle = this._pattern(c); c.fill(path);
    if (torn) { c.strokeStyle = 'rgba(253,251,246,.92)'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(path); }
    c.restore();
    this._changed(this.active);
  }
  _tapeStrip(a, b) {
    this._snapshot(this.active);
    const c = this.layers[this.active].getContext('2d'), len = dist(a, b), w = this.size('washi');
    c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    const path = new Path2D(); path.moveTo(rnd(-3, 3), -w / 2);
    path.lineTo(len + rnd(-3, 3), -w / 2);
    for (let i = 1; i <= 5; i++) path.lineTo(len + (i % 2 ? 5 : -2) + rnd(-2, 2), -w / 2 + (w * i) / 5);
    path.lineTo(rnd(-3, 3), w / 2);
    for (let i = 4; i >= 1; i--) path.lineTo((i % 2 ? -5 : 2) + rnd(-2, 2), -w / 2 + (w * i) / 5);
    path.closePath();
    c.shadowColor = 'rgba(40,30,20,.22)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    c.globalAlpha = 0.9; c.fillStyle = this._pattern(c); c.fill(path); c.restore();
    this._changed(this.active);
  }
  _punch(p) {
    const d = Math.round(this.size('punch')), cv = mk(d + 20, d + 20), x = cv.getContext('2d');
    x.beginPath(); x.arc(d / 2 + 10, d / 2 + 10, d / 2, 0, 7); x.fillStyle = this._pattern(x); x.fill();
    this._float(cv, p.x, p.y, { shadow: true });
  }
  _float(cv, x, y, opts = {}) {
    this.piece = { cv, x, y, s: 1, r: 0, layer: this.active, ...opts };
    this.onpiece(this.piece); this.render();
  }
  placeText(text, styleId) {
    const style = TEXT_STYLES.find((s) => s.id === styleId) || TEXT_STYLES[0];
    this._float(textCanvas(text, style, this.color), W / 2, H / 2, { shadow: false });
  }
  placeImage(img) {
    const k = Math.min(1, 640 / Math.max(img.width, img.height)), cv = mk(Math.round(img.width * k), Math.round(img.height * k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    this._float(cv, W / 2, H / 2, { shadow: true });
  }
  glue() {
    const p = this.piece; if (!p) return;
    this._snapshot(p.layer);
    const c = this.layers[p.layer].getContext('2d');
    c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(p.s, p.s);
    if (p.shadow) { c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 9; c.shadowOffsetY = 3; }
    c.drawImage(p.cv, -p.cv.width / 2, -p.cv.height / 2); c.restore();
    this.piece = null; this.onpiece(null); this._changed(p.layer); this.render();
  }
  cancelPiece() { this.piece = null; this.onpiece(null); this.render(); }

  // ---- history ----
  _snapshot(i) {
    const cv = mk(); cv.getContext('2d').drawImage(this.layers[i], 0, 0);
    this.undoStack.push({ i, cv }); if (this.undoStack.length > 14) this.undoStack.shift();
    this.redoStack.length = 0;
  }
  _swap(from, to) {
    const s = from.pop(); if (!s) return false;
    const now = mk(); now.getContext('2d').drawImage(this.layers[s.i], 0, 0); to.push({ i: s.i, cv: now });
    const c = this.layers[s.i].getContext('2d'); c.clearRect(0, 0, W, H); c.drawImage(s.cv, 0, 0);
    this._changed(s.i); this.render(); return true;
  }
  undo() { return this._swap(this.undoStack, this.redoStack); }
  redo() { return this._swap(this.redoStack, this.undoStack); }
  clearLayer(i = this.active) { this._snapshot(i); this.layers[i].getContext('2d').clearRect(0, 0, W, H); this._changed(i); this.render(); }
  _changed(i) { this.dirty.add(i); this.onchange(); }

  // ---- drawing the screen ----
  render() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; this._draw(); }); }
  _compose(c, withLive) {
    c.drawImage(this.paper, 0, 0);
    for (let i = 0; i < 5; i++) {
      if (!this.vis[i]) continue;
      c.drawImage(this.layers[i], 0, 0);
      if (withLive && i === this.active && this.stroke && !this.stroke.erase) { c.globalAlpha = this.tool.alpha ?? 1; c.drawImage(this.buf, 0, 0); c.globalAlpha = 1; }
    }
  }
  _draw() {
    const c = this.vx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    this._compose(c, true);
    if (this.stencilOn) c.drawImage(this.stencil.sheet, 0, 0);
    if (this.tape) {
      c.fillStyle = 'rgba(240,228,196,.9)'; c.fillRect(0, 0, W, TAPE); c.fillRect(0, H - TAPE, W, TAPE); c.fillRect(0, 0, TAPE, H); c.fillRect(W - TAPE, 0, TAPE, H);
      c.strokeStyle = 'rgba(150,130,90,.35)'; c.lineWidth = 2; c.strokeRect(TAPE, TAPE, W - TAPE * 2, H - TAPE * 2);
    }
    if (this.lasso) { c.setLineDash([10, 8]); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); this.lasso.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.stroke(); c.setLineDash([]); }
    if (this.strip) { c.globalAlpha = 0.55; line(c, this.strip.a, this.strip.b, this.size('washi'), '#D9A3A3', 0.55); c.globalAlpha = 1; }
    if (this.piece) {
      const p = this.piece; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(p.s, p.s);
      c.drawImage(p.cv, -p.cv.width / 2, -p.cv.height / 2);
      c.setLineDash([12, 9]); c.strokeStyle = '#D83A6E'; c.lineWidth = 3 / p.s; c.strokeRect(-p.cv.width / 2 - 6, -p.cv.height / 2 - 6, p.cv.width + 12, p.cv.height + 12);
      c.restore(); c.setLineDash([]);
    }
  }
  flat(scale = 1) { const cv = mk(Math.round(W * scale), Math.round(H * scale)), c = cv.getContext('2d'); c.scale(scale, scale); this._compose(c, false); return cv; }
  artOnly(scale = 1) { // layers without the paper, for showing under a planner page
    const cv = mk(Math.round(W * scale), Math.round(H * scale)), c = cv.getContext('2d'); c.scale(scale, scale);
    for (let i = 0; i < 5; i++) if (this.vis[i]) c.drawImage(this.layers[i], 0, 0); return cv;
  }
  get empty() { return this.dirty.size === 0 && !this._loaded; }

  // ---- saving ----
  async load(getBlob) {
    for (let i = 0; i < 5; i++) {
      const blob = await getBlob(i); if (!blob) continue;
      const bmp = await createImageBitmap(blob); this.layers[i].getContext('2d').drawImage(bmp, 0, 0); this._loaded = true;
    }
    this.render();
  }
  async save(putBlob) {
    const list = [...this.dirty]; this.dirty.clear();
    for (const i of list) { const blob = await new Promise((res) => this.layers[i].toBlob(res, 'image/png')); await putBlob(i, blob); }
    return list.length;
  }
}
