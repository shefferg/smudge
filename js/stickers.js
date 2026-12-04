// Stickers: die-cut pieces with a white edge, drawn in code. Each one is made on a
// 100 x 100 drawing (words are as wide as they need to be) and comes out at twice that.
import { mk, STAMPS } from './assets.js';

const K = 2;
const stamp = (id, col, w) => (c) => {
  const st = STAMPS.find((s) => s.id === id); c.fillStyle = c.strokeStyle = col; c.lineCap = c.lineJoin = 'round';
  if (st.fill) c.fill(new Path2D(st.fill), 'evenodd');
  if (st.stroke) { c.lineWidth = w || st.w || 5; c.stroke(new Path2D(st.stroke)); }
};
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const bar = (c, x0, y0, x1, y1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
const SHAPES = {
  flower: (c) => { for (let i = 0; i < 6; i++) disc(c, 50 + Math.cos(i * 1.047) * 25, 50 + Math.sin(i * 1.047) * 25, 17, i % 2 ? '#F4B6C6' : '#EE9DB4'); disc(c, 50, 50, 14, '#F3CB3C'); disc(c, 46, 46, 4, '#F7E3A1'); },
  daisy: (c) => { c.fillStyle = '#FFFDF9'; for (let i = 0; i < 10; i++) { c.save(); c.translate(50, 50); c.rotate(i * 0.628); c.beginPath(); c.ellipse(0, -27, 8, 19, 0, 0, 7); c.fill(); c.restore(); } disc(c, 50, 50, 13, '#F6A21E'); c.strokeStyle = '#E4DCD0'; c.lineWidth = 1; for (let i = 0; i < 10; i++) { c.save(); c.translate(50, 50); c.rotate(i * 0.628); c.beginPath(); c.ellipse(0, -27, 8, 19, 0, 0, 7); c.stroke(); c.restore(); } disc(c, 50, 50, 13, '#F6A21E'); },
  sun: (c) => { for (let i = 0; i < 10; i++) { const a = i * 0.628; bar(c, 50 + Math.cos(a) * 31, 50 + Math.sin(a) * 31, 50 + Math.cos(a) * 43, 50 + Math.sin(a) * 43, 6, '#F6A21E'); } disc(c, 50, 50, 24, '#F3CB3C'); },
  moon: (c) => { disc(c, 50, 50, 36, '#F7E3A1'); c.globalCompositeOperation = 'destination-out'; disc(c, 66, 40, 31, '#000'); c.globalCompositeOperation = 'source-over'; },
  cloud: (c) => { for (const [x, y, r] of [[30, 58, 18], [50, 46, 24], [72, 58, 17], [50, 62, 20]]) disc(c, x, y, r, '#A9CBE8'); c.fillStyle = '#A9CBE8'; c.fillRect(30, 58, 42, 18); },
  cup: (c) => { c.strokeStyle = '#2FA7A0'; c.lineWidth = 7; c.beginPath(); c.arc(74, 56, 12, -1.3, 1.3); c.stroke(); c.fillStyle = '#35B8B0'; c.beginPath(); c.roundRect(24, 36, 50, 46, [4, 4, 20, 20]); c.fill(); c.fillStyle = '#2B9690'; c.fillRect(24, 36, 50, 7); for (const x of [38, 50, 62]) { c.strokeStyle = '#9C958B'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 28); c.quadraticCurveTo(x - 5, 20, x, 13); c.stroke(); } },
  book: (c) => { c.fillStyle = '#7C6DB0'; c.beginPath(); c.roundRect(20, 22, 60, 58, 4); c.fill(); c.fillStyle = '#9C8CC8'; c.beginPath(); c.roundRect(27, 22, 53, 52, [0, 4, 4, 0]); c.fill(); c.fillStyle = '#FFFDF9'; c.fillRect(27, 74, 51, 5); c.fillStyle = '#F7E3A1'; c.fillRect(38, 34, 30, 12); },
  gift: (c) => { c.fillStyle = '#D83A6E'; c.beginPath(); c.roundRect(20, 40, 60, 44, 4); c.fill(); c.fillStyle = '#C22B5E'; c.beginPath(); c.roundRect(16, 30, 68, 16, 4); c.fill(); c.fillStyle = '#F3CB3C'; c.fillRect(44, 30, 12, 54); c.strokeStyle = '#F3CB3C'; c.lineWidth = 6; c.beginPath(); c.ellipse(38, 22, 11, 8, 0.5, 0, 7); c.stroke(); c.beginPath(); c.ellipse(62, 22, 11, 8, -0.5, 0, 7); c.stroke(); },
  bulb: (c) => { disc(c, 50, 42, 26, '#F3CB3C'); c.fillStyle = '#F3CB3C'; c.fillRect(38, 56, 24, 14); c.fillStyle = '#8D949A'; c.beginPath(); c.roundRect(38, 68, 24, 16, [0, 0, 6, 6]); c.fill(); bar(c, 40, 74, 60, 74, 2, '#5F666C'); bar(c, 44, 46, 50, 38, 3, '#FFFDF9'); bar(c, 50, 38, 56, 46, 3, '#FFFDF9'); },
  check: (c) => { disc(c, 50, 50, 36, '#3F7A70'); c.strokeStyle = '#FFFDF9'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(33, 51); c.lineTo(46, 63); c.lineTo(68, 38); c.stroke(); },
  bang: (c) => { disc(c, 50, 50, 36, '#D83A6E'); bar(c, 50, 30, 50, 54, 10, '#FFFDF9'); disc(c, 50, 69, 5.5, '#FFFDF9'); },
  arrow: (c) => { c.fillStyle = '#26356B'; c.beginPath(); c.moveTo(12, 50); c.lineTo(44, 22); c.lineTo(44, 40); c.lineTo(88, 40); c.lineTo(88, 60); c.lineTo(44, 60); c.lineTo(44, 78); c.closePath(); c.fill(); },
};
const cut = (c, fn) => { c.globalCompositeOperation = 'destination-out'; fn(); c.globalCompositeOperation = 'source-over'; };
const BITS = {
  ticket: (c) => { c.fillStyle = '#F7E3A1'; c.beginPath(); c.roundRect(6, 28, 88, 44, 4); c.fill(); cut(c, () => { disc(c, 6, 50, 7, '#000'); disc(c, 94, 50, 7, '#000'); }); c.strokeStyle = '#B0703C'; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(68, 31); c.lineTo(68, 69); c.stroke(); c.setLineDash([]); c.strokeRect(13, 34, 49, 32); c.save(); c.translate(27, 39); c.scale(0.22, 0.22); stamp('star', '#B0703C')(c); c.restore(); },
  tag: (c) => { c.strokeStyle = '#8D7B62'; c.lineWidth = 2; c.beginPath(); c.moveTo(22, 50); c.quadraticCurveTo(8, 36, 4, 52); c.stroke(); c.fillStyle = '#C9A77A'; c.beginPath(); c.moveTo(14, 50); c.lineTo(32, 28); c.lineTo(94, 28); c.lineTo(94, 72); c.lineTo(32, 72); c.closePath(); c.fill(); cut(c, () => disc(c, 28, 50, 5, '#000')); bar(c, 44, 44, 84, 44, 2, 'rgba(60,40,20,.45)'); bar(c, 44, 56, 76, 56, 2, 'rgba(60,40,20,.45)'); },
  postage: (c) => { c.fillStyle = '#FFFDF9'; c.fillRect(18, 12, 64, 76); cut(c, () => { for (let i = 0; i < 9; i++) { disc(c, 18 + i * 8, 12, 3, '#000'); disc(c, 18 + i * 8, 88, 3, '#000'); } for (let i = 0; i < 11; i++) { disc(c, 18, 12 + i * 7.6, 3, '#000'); disc(c, 82, 12 + i * 7.6, 3, '#000'); } }); c.fillStyle = '#B9CDBB'; c.fillRect(26, 20, 48, 60); c.save(); c.translate(31, 26); c.scale(0.38, 0.48); stamp('sprig', '#34452F')(c); c.restore(); },
  label: (c) => { c.fillStyle = '#FFFDF9'; c.beginPath(); [[16, 26], [84, 26], [94, 36], [94, 64], [84, 74], [16, 74], [6, 64], [6, 36]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); c.strokeStyle = '#1E1D1C'; c.lineWidth = 2; c.beginPath(); [[18, 31], [82, 31], [89, 38], [89, 62], [82, 69], [18, 69], [11, 62], [11, 38]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.stroke(); },
  tab: (c) => { c.fillStyle = '#D83A6E'; c.beginPath(); c.moveTo(34, 8); c.lineTo(66, 8); c.lineTo(66, 92); c.lineTo(50, 78); c.lineTo(34, 92); c.closePath(); c.fill(); },
  tape: (c) => { c.fillStyle = 'rgba(233,216,170,.92)'; c.beginPath(); c.moveTo(6, 36); for (let x = 6; x <= 94; x += 8) c.lineTo(x, 36); c.lineTo(94, 36); for (let y = 36; y <= 64; y += 4) c.lineTo(y % 8 ? 91 : 94, y); for (let y = 64; y >= 36; y -= 4) c.lineTo(y % 8 ? 9 : 6, y === 64 ? 64 : y); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(8, 40, 84, 5); },
  clip: (c) => { c.strokeStyle = '#8D949A'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(58, 30); c.lineTo(58, 76); c.arc(46, 76, 12, 0, Math.PI); c.lineTo(34, 24); c.arc(49, 24, 15, Math.PI, 0); c.lineTo(64, 70); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(33, 26); c.lineTo(33, 74); c.stroke(); },
  bubble: (c) => { c.fillStyle = '#FFFDF9'; c.strokeStyle = '#1E1D1C'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.roundRect(10, 16, 80, 52, 22); c.fill(); c.stroke(); c.beginPath(); c.moveTo(58, 66); c.lineTo(70, 86); c.lineTo(74, 66); c.fill(); c.stroke(); c.fillRect(56, 60, 20, 7); },
  ribbon: (c) => { c.fillStyle = '#2B9690'; c.beginPath(); c.moveTo(2, 40); c.lineTo(22, 40); c.lineTo(22, 74); c.lineTo(2, 74); c.lineTo(10, 57); c.closePath(); c.fill(); c.beginPath(); c.moveTo(98, 40); c.lineTo(78, 40); c.lineTo(78, 74); c.lineTo(98, 74); c.lineTo(90, 57); c.closePath(); c.fill(); c.fillStyle = '#35B8B0'; c.fillRect(14, 30, 72, 34); },
  frame: (c) => { c.fillStyle = '#FFFDF9'; c.fillRect(14, 8, 72, 84); cut(c, () => c.fillRect(21, 15, 58, 56)); c.strokeStyle = 'rgba(30,26,20,.25)'; c.lineWidth = 1; c.strokeRect(21, 15, 58, 56); },
  doily: (c) => { c.fillStyle = '#FFFDF9'; for (let i = 0; i < 16; i++) disc(c, 50 + Math.cos(i * 0.3927) * 38, 50 + Math.sin(i * 0.3927) * 38, 9, '#FFFDF9'); disc(c, 50, 50, 38, '#FFFDF9'); cut(c, () => { for (let i = 0; i < 16; i++) disc(c, 50 + Math.cos(i * 0.3927) * 38, 50 + Math.sin(i * 0.3927) * 38, 2.6, '#000'); for (let i = 0; i < 12; i++) disc(c, 50 + Math.cos(i * 0.5236) * 27, 50 + Math.sin(i * 0.5236) * 27, 3.4, '#000'); }); },
  corner: (c) => { c.fillStyle = '#1E1D1C'; c.beginPath(); c.moveTo(12, 12); c.lineTo(88, 12); c.lineTo(88, 30); c.lineTo(30, 30); c.lineTo(30, 88); c.lineTo(12, 88); c.closePath(); c.fill(); },
};
const WORDS = [['היום', '#F3CB3C', 'pill'], ['חשוב!', '#D83A6E', 'flag', '#FFFDF9'], ['לא לשכוח', '#35B8B0', 'flag'], ['יום הולדת', '#F4B6C6', 'pill'], ['מזל טוב', '#9C8CC8', 'pill', '#FFFDF9'],
  ['חופש', '#A9CBE8', 'pill'], ['לקנות', '#F7E3A1', 'flag'], ['יש לי תור', '#FFFDF9', 'pill'], ['יצירה לנשמה', '#1E1D1C', 'flag', '#FFFDF9'], ['אופס', '#F6A21E', 'pill']];

// White edge all round, as if cut out of a sticker sheet.
function dieCut(src, r = 9) {
  const out = mk(src.width + r * 2 + 4, src.height + r * 2 + 4), c = out.getContext('2d'), white = mk(src.width, src.height), w = white.getContext('2d');
  w.drawImage(src, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#FFFDF9'; w.fillRect(0, 0, white.width, white.height);
  for (let i = 0; i < 24; i++) c.drawImage(white, r + 2 + Math.cos(i * 0.2618) * r, r + 2 + Math.sin(i * 0.2618) * r);
  c.drawImage(white, r + 2, r + 2);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#FFFDF9'; c.fillRect(0, 0, out.width, out.height); c.globalCompositeOperation = 'source-over';
  c.drawImage(src, r + 2, r + 2); return out;
}
function shape(draw) { const cv = mk(100 * K, 100 * K), c = cv.getContext('2d'); c.scale(K, K); draw(c); return dieCut(cv); }
function word([text, bg, kind, ink = '#1E1D1C']) {
  const font = '700 30px Karantina, Assistant, sans-serif', probe = mk(4, 4).getContext('2d'); probe.font = font;
  const tw = Math.ceil(probe.measureText(text).width), w = tw + (kind === 'flag' ? 46 : 36), hgt = 46, cv = mk(w * K, hgt * K), c = cv.getContext('2d');
  c.scale(K, K); c.fillStyle = bg; c.beginPath();
  if (kind === 'flag') { c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w - 9, hgt / 2); c.lineTo(w, hgt); c.lineTo(0, hgt); c.lineTo(9, hgt / 2); c.closePath(); } else c.roundRect(0, 0, w, hgt, hgt / 2);
  c.fill(); c.fillStyle = ink; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(text, w / 2, hgt / 2 + 2);
  return dieCut(cv, 7);
}
export const STICKERS = [
  { name: 'צמחים', items: [['sprig', 'ענף', stamp('sprig', '#5C8A5E')], ['fernst', 'שרך', stamp('fernst', '#3F7A70')], ['seeds', 'זרעים', stamp('seeds', '#B0703C', 5)], ['poppy', 'פרג', stamp('poppy', '#D83A6E', 5)], ['tree', 'עץ', stamp('tree', '#34452F')], ['flower', 'פרח', SHAPES.flower], ['daisy', 'חיננית', SHAPES.daisy]] },
  { name: 'צורות', items: [['heart', 'לב', stamp('heart', '#D83A6E')], ['star', 'כוכב', stamp('star', '#F3CB3C')], ['sun', 'שמש', SHAPES.sun], ['moon', 'ירח', SHAPES.moon], ['cloud', 'ענן', SHAPES.cloud], ['bird', 'ציפור', stamp('bird', '#2F5D8A')]] },
  { name: 'יומיום', items: [['cup', 'כוס קפה', SHAPES.cup], ['book', 'ספר', SHAPES.book], ['gift', 'מתנה', SHAPES.gift], ['bulb', 'רעיון', SHAPES.bulb], ['check', 'נעשה', SHAPES.check], ['bang', 'שימו לב', SHAPES.bang], ['arrow', 'חץ', SHAPES.arrow]] },
  { name: 'פיסות', items: [['ticket', 'כרטיס', BITS.ticket], ['tag', 'תגית', BITS.tag], ['postage', 'בול', BITS.postage], ['label', 'תווית', BITS.label], ['tab', 'סימנייה', BITS.tab], ['tape', 'פיסת טייפ', BITS.tape], ['clip', 'אטב', BITS.clip], ['bubble', 'בועת דיבור', BITS.bubble], ['ribbon', 'סרט', BITS.ribbon], ['frame', 'מסגרת לתמונה', BITS.frame], ['doily', 'מפית תחרה', BITS.doily], ['corner', 'פינת תמונה', BITS.corner]] },
  { name: 'מילים', items: WORDS.map((w, i) => ['w' + i, w[0], null, w]) },
];
const cache = new Map();
// The sticker itself, ready to be laid on the page. Words wait for the fonts before they are kept.
export function stickerCanvas(id) {
  if (cache.has(id)) return cache.get(id);
  for (const cat of STICKERS) for (const [sid, , draw, w] of cat.items) if (sid === id) {
    const cv = w ? word(w) : shape(draw);
    if (!w || !document.fonts || document.fonts.status === 'loaded') cache.set(id, cv);
    return cv;
  }
  return null;
}
