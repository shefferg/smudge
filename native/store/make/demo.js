// Fills a demo journal through the app's own modules. Runs inside the page.
import { W, H, mk, pagePaper, getStencil, getPapers, STAMPS, stampCanvas, TEXT_STYLES, textCanvas, punchPath } from '/js/assets.js';
import { strokeOn, drawPaper, drawTape } from '/js/engine.js';
import { stickerCanvas } from '/js/stickers.js';
import { store, uid } from '/js/store.js';
import { setLang } from '/js/i18n.js';
const P = (pts) => pts.map(([x, y]) => ({ x, y }));
const wave = (x0, y0, x1, y1, n = 8, amp = 14) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + Math.sin(i * 1.7) * amp]);
const blob = (cx, cy, rx, ry, n = 14) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 6.283) * rx * (0.9 + 0.12 * Math.sin(i * 2.3)), cy + Math.sin((i / n) * 6.283) * ry * (0.92 + 0.1 * Math.cos(i * 1.9))]);
function seed(n) { let s = n >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function run(c, op) {
  const [kind, a, b, d, e, f, g, i] = op;
  if (kind === 'stroke') { const t = mk(), x = t.getContext('2d'); strokeOn(x, a, b, P(e), d); const st = f ? getStencil(f) : null; if (st) { x.globalCompositeOperation = 'destination-in'; x.drawImage(st.mask, 0, 0); } c.drawImage(t, 0, 0); }
  else if (kind === 'stamp') { const cv = stampCanvas(STAMPS.find((s) => s.id === a), d, b); c.save(); c.translate(e, f); c.rotate(g); c.globalAlpha = i || 0.92; c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); }
  else if (kind === 'paper') drawPaper(c, P(b), d, a);
  else if (kind === 'punch') { const [, paper, shape, size, x, y, r] = op, t = mk(size, size), k = t.getContext('2d'); k.save(); const p = new Path2D(); p.addPath(punchPath(shape, 100), new DOMMatrix().scale(size / 100)); k.clip(p, 'evenodd'); const pp = getPapers().find((z) => z.id === paper); k.fillStyle = k.createPattern(pp.tile, 'repeat'); k.fillRect(0, 0, size, size); k.restore(); c.save(); c.translate(x, y); c.rotate(r); c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 9; c.shadowOffsetY = 3; c.drawImage(t, -size / 2, -size / 2); c.restore(); }
  else if (kind === 'tape') drawTape(c, { x: b[0], y: b[1] }, { x: d[0], y: d[1] }, e, a);
  else if (kind === 'sticker') { const cv = stickerCanvas(a); c.save(); c.translate(b, d); c.rotate(f); c.scale(e, e); c.shadowColor = 'rgba(40,30,20,.3)'; c.shadowBlur = 9; c.shadowOffsetY = 3; c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); }
  else if (kind === 'text') { const cv = textCanvas(a, TEXT_STYLES.find((s) => s.id === b), d); c.save(); c.translate(e, f); c.rotate(i); c.scale(g, g); c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); }
}
const art = {
  hero: (T) => ({
    L0: [['stroke', 'roller', '#35B8B0', 170, wave(60, 210, 950, 170)], ['stroke', 'roller', '#35B8B0', 170, wave(930, 360, 90, 390)], ['stroke', 'roller', '#F3CB3C', 150, wave(120, 1180, 900, 1140)], ['stroke', 'roller', '#D83A6E', 150, wave(880, 1290, 130, 1310)],
      ...[[120, 620], [200, 700], [140, 780], [850, 640], [900, 740], [820, 560]].map(([x, y]) => ['stroke', 'sponge', '#26356B', 64, [[x, y], [x + 40, y + 24], [x - 14, y + 44], [x + 30, y - 16]], 'honey'])],
    L2: [['paper', 'book', blob(520, 760, 350, 330), true], ['paper', 'liberty', blob(690, 960, 210, 190), true], ['paper', 'kraft', blob(290, 560, 170, 150), true], ['punch', 'gold', 'circle', 210, 700, 500, 0], ['tape', 'w-dots', [180, 1090], [560, 1060], 62], ['tape', 'w-teal', [620, 330], [880, 370], 58], ['sticker', 'camera', 270, 560, 1.15, -0.14], ['sticker', 'flower', 760, 980, 1.35, 0.2]],
    L3: [['stamp', 'butter', '#26356B', 210, 705, 500, 0.25], ['stamp', 'sprig', '#1E1D1C', 330, 470, 930, -0.5], ['stroke', 'splatter', '#D83A6E', 26, wave(150, 950, 360, 990, 4)], ['stroke', 'marker', '#FFFDF9', 9, wave(120, 1235, 560, 1220, 12, 16)]],
    L4: [['text', T.hero1, 'stamp', '#1E1D1C', 500, 730, T.hs || 1.7, -0.05], ['text', T.hero2, 'cut', '#1E1D1C', 470, 860, 0.95, 0.03]],
  }),
  studio: (T) => ({
    L0: [['stroke', 'water', '#F4B6C6', 130, blob(330, 440, 220, 210)], ['stroke', 'water', '#F4B6C6', 120, blob(340, 450, 110, 100)], ['stroke', 'water', '#F3CB3C', 130, blob(690, 560, 210, 200)], ['stroke', 'water', '#F3CB3C', 120, blob(690, 560, 100, 90)], ['stroke', 'water', '#35B8B0', 130, blob(420, 850, 260, 190)], ['stroke', 'water', '#35B8B0', 120, blob(420, 850, 120, 90)]],
    L2: [['paper', 'music', blob(700, 960, 190, 170), true], ['tape', 'w-flowers', [90, 1200], [900, 1160], 66], ['sticker', 'daisy', 730, 960, 1.4, 0.1]],
    L3: [['stamp', 'poppy', '#D83A6E', 420, 330, 560, -0.2], ['stamp', 'poppy', '#26356B', 340, 560, 640, 0.25], ['stamp', 'sprig', '#3F7A70', 330, 180, 880, -0.5]],
    L4: [['text', T.studio, 'hand', '#1E1D1C', 500, 200, 1.35, -0.03]],
  }),
  week: () => ({ L0: [['stroke', 'water', '#A9DDD2', 120, wave(640, 90, 960, 70, 6)], ['stroke', 'water', '#F4B6C6', 110, wave(700, 1330, 960, 1300, 5)]], L2: [['tape', 'w-lemons', [740, 30], [995, 52], 46], ['sticker', 'lemon', 905, 118, 0.8, 0.2]] }),
  month: () => ({ L0: [['stroke', 'water', '#C9B8E6', 120, wave(560, 90, 950, 80, 6)], ['stroke', 'water', '#F3CB3C', 130, wave(80, 1290, 930, 1310, 8)]], L2: [['tape', 'w-daisy', [40, 1190], [470, 1175], 54], ['sticker', 'mountain', 790, 1230, 1.25, 0.06], ['sticker', 'sun', 900, 95, 0.75, 0]], L3: [['stamp', 'bird', '#26356B', 110, 560, 1230, -0.1], ['stamp', 'bird', '#26356B', 80, 470, 1290, 0.1]] }),
  habits: () => ({ L0: [['stroke', 'water', '#A9DDD2', 130, wave(560, 90, 950, 80, 6)], ['stroke', 'water', '#F4B6C6', 130, blob(250, 1220, 160, 80)], ['stroke', 'water', '#F3CB3C', 120, blob(480, 1260, 150, 60)]], L2: [['sticker', 'cactus', 840, 1190, 1.35, 0.08], ['sticker', 'drop', 900, 100, 0.7, 0.1]], L3: [['stamp', 'daisy', '#D83A6E', 170, 250, 1215, 0.2], ['stamp', 'sprig', '#3F7A70', 210, 470, 1225, 1.1]] }),
  cover: () => ({ L0: [['stroke', 'roller', '#D83A6E', 150, wave(-40, 1010, 1040, 900)], ['stroke', 'roller', '#F3CB3C', 150, wave(1040, 1100, -40, 1190)]], L2: [['punch', 'liberty', 'flower', 260, 250, 330, 0.2], ['sticker', 'daisy', 780, 1000, 1.5, 0.2]], L3: [['stamp', 'sprig', '#FFFDF9', 380, 240, 1010, -0.4], ['stamp', 'butter', '#F3CB3C', 200, 730, 260, 0.3]] }),
  cover3: () => ({ L0: [['stroke', 'roller', '#35B8B0', 150, wave(-40, 1000, 1040, 1060)]], L2: [['punch', 'map', 'circle', 300, 270, 320, 0]], L3: [['stamp', 'bike', '#1E1D1C', 330, 700, 1010, -0.06], ['stamp', 'sun1', '#D83A6E', 170, 270, 320, 0.1]] }),
  cover2: () => ({ L0: [['stroke', 'water', '#FFFDF9', 130, blob(500, 1010, 330, 210)]], L3: [['stamp', 'fernst', '#26356B', 420, 330, 1020, -0.35], ['stamp', 'poppy', '#D83A6E', 420, 640, 1000, 0.2], ['stamp', 'moon1', '#26356B', 170, 770, 250, 0.1]] }),
};
const flipX = (ops) => ops.map((o) => { const q = structuredClone(o), f = (v) => 1000 - v; if (o[0] === 'stroke') q[4] = q[4].map(([x, y]) => [f(x), y]); else if (o[0] === 'tape') { q[2][0] = f(q[2][0]); q[3][0] = f(q[3][0]); [q[2], q[3]] = [q[3], q[2]]; } else if (o[0] === 'stamp') { q[4] = f(q[4]); q[6] = -q[6]; } else if (o[0] === 'sticker') { q[2] = f(q[2]); q[5] = -q[5]; } return q; });
let rtl = false;
async function put(page, name, T) {
  seed(name.length * 7919 + 13); const made = [];
  for (const [k, ops] of Object.entries(art[name](T))) { const cv = mk(); made.push(cv); const c = cv.getContext('2d'); for (const op of (rtl && ['week', 'month', 'habits'].includes(name) ? flipX(ops) : ops)) run(c, op); await store.putBlob(`${page.id}:${k}`, await new Promise((r) => cv.toBlob(r))); }
  const full = mk(500, 700), fx = full.getContext('2d'); fx.scale(.5, .5); fx.imageSmoothingQuality = 'high'; if (!page.id.startsWith('cover')) fx.drawImage(pagePaper(page.paper), 0, 0); for (const cv of made) fx.drawImage(cv, 0, 0);
  if (page.kind === 'art') page.thumb = full.toDataURL(page.id.startsWith('cover') ? 'image/png' : 'image/jpeg', .9);
  await store.putPage(page);
}
export async function demo(lang, T) {
  rtl = lang === 'he'; setLang(lang); getPapers(); await document.fonts.ready; for (const f of ['600 64px "Playpen Sans Hebrew"', '700 120px Karantina', '700 54px Assistant']) await document.fonts.load(f, 'אבג Abc éß');
  stickerCanvas('camera'); await new Promise((r) => setTimeout(r, 300)); const real = Math.random;
  const t0 = Date.now(), js = [{ id: 'main', name: T.j1, lang, created: t0 - 5e8 }, { id: 'jb', name: T.j2, lang, created: t0 - 9e9 }, { id: 'jc', name: T.j3, lang, created: t0 - 2e9 }]; await store.saveJournals(js);
  await store.setJmeta('guide', { off: true }, 'main'); await store.setJmeta('guide', { off: true }, 'jb'); store.use('main');
  await store.setJmeta('cover', { color: '#22304F', name: T.j1, line: '2027', label: true, band: true }, 'main'); await store.setJmeta('cover', { color: '#B9CFC4', name: T.j2, line: '2026', label: true, band: true }, 'jb');
  await store.setJmeta('cover', { color: '#C9A77A', name: T.j3, line: '', label: true, band: true }, 'jc'); await store.setJmeta('guide', { off: true }, 'jc'); await put({ id: store.coverId('jc'), j: 'jc', created: t0, kind: 'art', paper: '#C9A77A', title: 'c' }, 'cover3', T); for (let i = 0; i < 6; i++) await store.putPage({ id: 'q' + i, j: 'jc', created: t0 + i, kind: 'list', data: { title: '-', items: [] } });
  await store.setJmeta('holidays', [], 'main');
  await store.setJmeta('events', [{ id: 'e1', t: T.trip, from: '2027-01-21', to: '2027-01-23', c: '#A9DDD2' }, { id: 'e2', t: T.bday, from: '2027-01-15', to: '2027-01-15', c: '#F4B6C6' }], 'main');
  const L = (s) => s.split('|').map((x) => { const m = x.match(/^([*oh-])(!?)\s*(.*)$/); return { k: { '*': 't', o: 'e', h: 'h', '-': 'n' }[m[1]], s: m[2] ? 1 : 0, t: m[3] }; });
  const ts = (paper, c, font = 'hand', shape = 'tape') => ({ shape, paper, c, font, ink: null, size: 1.1, tilt: -1.4, a: 'start' });
  const pages = {
    hero: { kind: 'art', paper: 'plain', title: T.hero1 }, studio: { kind: 'art', paper: 'plain', title: T.studio },
    week: { kind: 'week', paper: 'dots', data: { start: '2027-01-10', days: T.days.map(L), habits: T.habits.slice(0, 2).map((name, i) => ({ name, on: [[1, 1, 1, 0, 1, 1, 0], [1, 0, 1, 1, 0, 1, 1]][i] })), carry: false, ts: ts('w-plaid', '#1E1D1C') } },
    month: { kind: 'month', paper: 'dots', data: { y: 2027, m: 0, cells: T.cells, ts: ts(null, '#D83A6E', 'stamp', 'ribbon') } },
    habits: { kind: 'habits', paper: 'dots', data: { y: 2027, m: 0, habits: T.habits.map((name, i) => ({ name, on: Object.fromEntries(['1101110111101','1011010110110','0110101001011','1010011011101'][i].split('').map((v, d) => (v === '1' ? d + 1 : 0)).filter(Boolean).map((d) => [d, 1])) })), ts: ts(null, '#2B9690', 'sticker', 'strip') } },
  };
  let n = 0; const order = [];
  for (const [id, p] of Object.entries(pages)) { const page = { id: 'd-' + id, created: t0 - 1e6 + n++, ...p }; order.push(page.id); if (art[id]) await put(page, id, T); else await store.putPage(page); }
  await store.setJmeta('order', order, 'main');
  await put({ id: store.coverId('main'), j: 'main', created: t0, kind: 'art', paper: '#22304F', title: 'c' }, 'cover', T);
  await put({ id: store.coverId('jb'), j: 'jb', created: t0, kind: 'art', paper: '#B9CFC4', title: 'c' }, 'cover2', T); for (let i = 0; i < 9; i++) await store.putPage({ id: 'o' + i, j: 'jb', created: t0 + i, kind: 'list', data: { title: '-', items: [] } });
  Math.random = real;
}
