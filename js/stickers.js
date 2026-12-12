// Stickers: die-cut pieces with a white edge, drawn in code. Each one is made on a
// 100 x 100 drawing (words are as wide as they need to be) and comes out at twice that.
import { mk, STAMPS } from './assets.js';
import { tr, getLang, isRtl } from './i18n.js';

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
function shape(draw, bare) { const cv = mk(100 * K, 100 * K), c = cv.getContext('2d'); c.scale(K, K); draw(c); return bare ? cv : dieCut(cv); }
function word([text0, bg, kind, ink = '#1E1D1C'], bare) {
  const text = tr(text0); // the word, in the journal's language
  const font = '700 30px Karantina, Assistant, sans-serif', probe = mk(4, 4).getContext('2d'); probe.font = font;
  const tw = Math.ceil(probe.measureText(text).width), w = tw + (kind === 'flag' ? 46 : 36), hgt = 46, cv = mk(w * K, hgt * K), c = cv.getContext('2d');
  c.scale(K, K); c.fillStyle = bg; c.beginPath();
  if (kind === 'flag') { c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w - 9, hgt / 2); c.lineTo(w, hgt); c.lineTo(0, hgt); c.lineTo(9, hgt / 2); c.closePath(); } else c.roundRect(0, 0, w, hgt, hgt / 2);
  c.fill(); c.fillStyle = ink; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = isRtl() ? 'rtl' : 'ltr'; c.fillText(text, w / 2, hgt / 2 + 2);
  return bare ? cv : dieCut(cv, 7);
}
// ---- many more: small helpers, then the drawings by family ----
const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const arc = (c, x, y, r, a0, a1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a0 * Math.PI, a1 * Math.PI); c.stroke(); };
const ell = (c, x, y, rx, ry, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
const txt = (c, t, x, y, size, col) => { c.fillStyle = col; c.font = `700 ${size}px Karantina, Assistant, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); };
const INKC = '#1E1D1C', turned = (draw, a) => (c) => { c.translate(50, 50); c.rotate(a); c.translate(-50, -50); draw(c); };
const face = (eyes, mouth, col = '#F3CB3C') => (c) => {
  disc(c, 50, 50, 38, col);
  if (eyes === 'dot') { disc(c, 36, 43, 4.6, INKC); disc(c, 64, 43, 4.6, INKC); }
  else if (eyes === 'wide') { disc(c, 36, 42, 8, '#FFFDF9'); disc(c, 64, 42, 8, '#FFFDF9'); disc(c, 37, 43, 3.6, INKC); disc(c, 65, 43, 3.6, INKC); }
  else if (eyes === 'closed') { arc(c, 36, 40, 7, 0.1, 0.9, 3.4, INKC); arc(c, 64, 40, 7, 0.1, 0.9, 3.4, INKC); }
  else if (eyes === 'happy') { arc(c, 36, 47, 7, 1.1, 1.9, 3.4, INKC); arc(c, 64, 47, 7, 1.1, 1.9, 3.4, INKC); }
  else if (eyes === 'heart') for (const x of [36, 64]) { disc(c, x - 4, 40, 5, '#D83A6E'); disc(c, x + 4, 40, 5, '#D83A6E'); poly(c, [[x - 9, 42], [x + 9, 42], [x, 53]], '#D83A6E'); }
  else if (eyes === 'shades') { rr(c, 22, 35, 24, 14, 5, INKC); rr(c, 54, 35, 24, 14, 5, INKC); bar(c, 44, 39, 56, 39, 3, INKC); }
  if (mouth === 'smile') arc(c, 50, 50, 22, 0.2, 0.8, 4, INKC);
  else if (mouth === 'big') { c.fillStyle = INKC; c.beginPath(); c.arc(50, 56, 19, 0, Math.PI); c.closePath(); c.fill(); rr(c, 40, 56, 20, 5, 2, '#FFFDF9'); }
  else if (mouth === 'sad') arc(c, 50, 80, 18, 1.22, 1.78, 4, INKC);
  else if (mouth === 'flat') bar(c, 38, 66, 62, 66, 4, INKC);
  else if (mouth === 'o') disc(c, 50, 68, 7, INKC);
  else if (mouth === 'tear') { arc(c, 50, 80, 18, 1.22, 1.78, 4, INKC); ell(c, 28, 56, 4, 6.5, '#7FB8E8'); }
  else if (mouth === 'zzz') { bar(c, 40, 66, 60, 66, 4, INKC); txt(c, 'z', 78, 26, 22, '#26356B'); txt(c, 'z', 88, 14, 15, '#26356B'); }
};
const NATURE = {
  rain: (c) => { c.save(); c.translate(0, -12); SHAPES.cloud(c); c.restore(); for (const x of [34, 50, 66]) bar(c, x, 70, x - 5, 84, 4.5, '#4E8FD0'); },
  snow: (c) => { c.translate(50, 50); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); bar(c, 0, 0, 0, -36, 4.5, '#7FB8E8'); bar(c, 0, -22, -9, -31, 3.4, '#7FB8E8'); bar(c, 0, -22, 9, -31, 3.4, '#7FB8E8'); } disc(c, 0, 0, 5, '#7FB8E8'); },
  rainbow: (c) => { ['#E8532E', '#F6A21E', '#F3CB3C', '#6B8F71', '#4E8FD0', '#9C8CC8'].forEach((col, i) => arc(c, 50, 68, 40 - i * 5.5, 1, 2, 6, col)); for (const x of [16, 84]) { disc(c, x, 70, 9, '#FFFDF9'); disc(c, x + (x < 50 ? 9 : -9), 73, 7, '#FFFDF9'); } },
  bolt: (c) => poly(c, [[58, 6], [26, 54], [46, 54], [38, 94], [76, 40], [54, 40]], '#F3CB3C'),
  drop: (c) => { c.fillStyle = '#4E8FD0'; c.beginPath(); c.moveTo(50, 10); c.bezierCurveTo(50, 10, 20, 48, 20, 62); c.arc(50, 62, 30, Math.PI, 0, true); c.bezierCurveTo(80, 48, 50, 10, 50, 10); c.fill(); arc(c, 50, 62, 19, 0.55, 0.9, 4, 'rgba(255,255,255,.7)'); },
  leaf: (c) => { c.fillStyle = '#5C8A5E'; c.beginPath(); c.moveTo(18, 84); c.quadraticCurveTo(14, 24, 82, 16); c.quadraticCurveTo(84, 82, 18, 84); c.fill(); bar(c, 20, 82, 70, 30, 2.6, '#DDEBD9'); },
  mushroom: (c) => { rr(c, 39, 50, 22, 36, 9, '#F3E9D2'); c.fillStyle = '#D83A3A'; c.beginPath(); c.arc(50, 52, 36, Math.PI, 0); c.closePath(); c.fill(); for (const [x, y, r] of [[34, 36, 6], [56, 28, 7], [70, 42, 5], [46, 44, 4]]) disc(c, x, y, r, '#FFFDF9'); },
  cactus: (c) => { rr(c, 39, 16, 22, 60, 11, '#4F8A5B'); arc(c, 39, 50, 13, 0.5, 1, 9, '#4F8A5B'); bar(c, 26, 50, 26, 38, 9, '#4F8A5B'); arc(c, 61, 42, 13, 0, 0.5, 9, '#4F8A5B'); bar(c, 74, 42, 74, 32, 9, '#4F8A5B'); poly(c, [[30, 72], [70, 72], [65, 92], [35, 92]], '#C9773C'); },
  tulip: (c) => { bar(c, 50, 50, 50, 92, 4.5, '#4F8A5B'); ell(c, 36, 76, 14, 6, '#5C8A5E', 0.6); ell(c, 64, 76, 14, 6, '#5C8A5E', -0.6); c.fillStyle = '#E86A8E'; c.beginPath(); c.moveTo(28, 18); c.quadraticCurveTo(38, 30, 50, 14); c.quadraticCurveTo(62, 30, 72, 18); c.quadraticCurveTo(76, 56, 50, 58); c.quadraticCurveTo(24, 56, 28, 18); c.fill(); },
  wave: (c) => { for (let k = 0; k < 3; k++) { c.strokeStyle = ['#2F5D8A', '#4E8FD0', '#A9CBE8'][k]; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(10, 36 + k * 18); for (let x = 10; x < 90; x += 20) c.quadraticCurveTo(x + 10, 22 + k * 18, x + 20, 36 + k * 18); c.stroke(); } },
  mountain: (c) => { poly(c, [[6, 84], [38, 26], [62, 84]], '#8C8F6A'); poly(c, [[36, 84], [66, 18], [96, 84]], '#6B7F71'); poly(c, [[66, 18], [56, 40], [64, 36], [70, 42], [76, 40]], '#FFFDF9'); poly(c, [[38, 26], [31, 39], [38, 36], [45, 39]], '#FFFDF9'); },
  flame: (c) => { c.fillStyle = '#E8532E'; c.beginPath(); c.moveTo(50, 8); c.bezierCurveTo(60, 30, 84, 44, 78, 68); c.arc(50, 66, 28, 0.07, Math.PI - 0.07); c.bezierCurveTo(16, 50, 34, 44, 38, 26); c.bezierCurveTo(44, 32, 46, 22, 50, 8); c.fill(); c.fillStyle = '#F3CB3C'; c.beginPath(); c.moveTo(50, 44); c.bezierCurveTo(62, 60, 66, 68, 62, 78); c.arc(50, 76, 13, 0.15, Math.PI - 0.15); c.bezierCurveTo(34, 68, 44, 60, 50, 44); c.fill(); },
  paw: (c) => { ell(c, 50, 64, 22, 18, '#8A5A3C'); for (const [x, y] of [[24, 42], [42, 26], [60, 26], [78, 42]]) ell(c, x, y, 8.5, 11, '#8A5A3C'); },
  shell: (c) => { c.fillStyle = '#F1C7A1'; c.beginPath(); c.moveTo(50, 88); c.bezierCurveTo(4, 70, 10, 14, 50, 14); c.bezierCurveTo(90, 14, 96, 70, 50, 88); c.fill(); for (const x of [26, 38, 50, 62, 74]) bar(c, 50, 84, x, 22 + Math.abs(50 - x) * 0.4, 2.4, '#C9905E'); },
};
const FOOD = {
  apple: (c) => { disc(c, 38, 56, 26, '#D83A3A'); disc(c, 62, 56, 26, '#D83A3A'); bar(c, 50, 34, 54, 16, 4, '#6B4A2A'); ell(c, 66, 22, 12, 6, '#5C8A5E', -0.5); arc(c, 36, 54, 15, 1.05, 1.4, 4, 'rgba(255,255,255,.6)'); },
  cherry: (c) => { arc(c, 44, 62, 44, 1.42, 1.9, 3.4, '#5C8A5E'); bar(c, 60, 20, 66, 56, 3.4, '#5C8A5E'); disc(c, 32, 70, 17, '#C22B4A'); disc(c, 68, 70, 17, '#C22B4A'); ell(c, 72, 20, 13, 6, '#5C8A5E', 0.3); },
  lemon: (c) => { disc(c, 50, 50, 38, '#F3CB3C'); disc(c, 50, 50, 31, '#FBF0A8'); for (let i = 0; i < 8; i++) bar(c, 50, 50, 50 + Math.cos(i * 0.785) * 29, 50 + Math.sin(i * 0.785) * 29, 2.4, '#F3CB3C'); disc(c, 50, 50, 4, '#F3CB3C'); },
  pizza: (c) => { poly(c, [[12, 22], [88, 22], [50, 92]], '#F6C25A'); c.fillStyle = '#C9773C'; c.beginPath(); c.roundRect(8, 12, 84, 14, 7); c.fill(); for (const [x, y] of [[36, 38], [60, 40], [50, 60]]) disc(c, x, y, 7, '#C22B2B'); for (const [x, y] of [[48, 34], [42, 52], [58, 54], [50, 76]]) disc(c, x, y, 2.6, '#4F8A5B'); },
  cupcake: (c) => { poly(c, [[24, 54], [76, 54], [68, 92], [32, 92]], '#A9DDD2'); for (const x of [36, 46, 56, 66]) bar(c, x, 58, x - (x - 50) * 0.16, 90, 2, '#6FB8AC'); for (const [x, y, r] of [[34, 46, 14], [66, 46, 14], [50, 38, 18], [50, 24, 11]]) disc(c, x, y, r, '#F4B6C6'); disc(c, 50, 12, 6, '#D83A3A'); },
  icecream: (c) => { poly(c, [[30, 52], [70, 52], [50, 96]], '#D9A55E'); bar(c, 36, 60, 58, 78, 1.6, '#B07E3C'); bar(c, 64, 60, 42, 78, 1.6, '#B07E3C'); disc(c, 38, 44, 16, '#F4B6C6'); disc(c, 62, 44, 16, '#BFE6DF'); disc(c, 50, 26, 16, '#FBF0D2'); },
  donut: (c) => { disc(c, 50, 50, 38, '#D9A55E'); disc(c, 50, 48, 33, '#F08AB0'); c.globalCompositeOperation = 'destination-out'; disc(c, 50, 50, 12, '#000'); c.globalCompositeOperation = 'source-over'; [[30, 36, '#FFFDF9'], [64, 28, '#F3CB3C'], [74, 52, '#7FB8E8'], [58, 72, '#FFFDF9'], [32, 62, '#A9DDD2'], [44, 24, '#7FB8E8']].forEach(([x, y, col], i) => bar(c, x, y, x + (i % 2 ? 5 : -4), y + 5, 3, col)); },
  melon: (c) => { c.fillStyle = '#4F8A5B'; c.beginPath(); c.arc(50, 34, 42, 0, Math.PI); c.closePath(); c.fill(); c.fillStyle = '#E8556A'; c.beginPath(); c.arc(50, 34, 34, 0, Math.PI); c.closePath(); c.fill(); for (const [x, y] of [[34, 44], [50, 52], [66, 44], [44, 40], [58, 40]]) ell(c, x, y, 2.2, 3.6, INKC); },
  togo: (c) => { poly(c, [[26, 26], [74, 26], [68, 92], [32, 92]], '#FFFDF9'); poly(c, [[28.5, 46], [71.5, 46], [69.6, 70], [30.4, 70]], '#C9905E'); rr(c, 22, 16, 56, 12, 4, '#8A5A3C'); c.strokeStyle = 'rgba(30,26,20,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(26, 26); c.lineTo(32, 92); c.lineTo(68, 92); c.lineTo(74, 26); c.stroke(); },
  carrot: (c) => { poly(c, [[34, 30], [66, 30], [50, 94]], '#F08A2E'); for (const y of [44, 58, 72]) bar(c, 40 + (y - 30) * 0.12, y, 52, y + 3, 2, '#C96A1C'); for (const a of [-0.5, 0, 0.5]) ell(c, 50 + a * 22, 18, 6, 15, '#4F8A5B', a); },
};
const DAILY = {
  house: (c) => { rr(c, 22, 44, 56, 46, 3, '#F3E9D2'); poly(c, [[12, 48], [50, 12], [88, 48]], '#C2493C'); rr(c, 43, 62, 14, 28, 2, '#8A5A3C'); rr(c, 28, 54, 11, 11, 1, '#7FB8E8'); rr(c, 61, 54, 11, 11, 1, '#7FB8E8'); },
  car: (c) => { rr(c, 10, 46, 80, 26, 9, '#2FA7A0'); poly(c, [[26, 48], [36, 28], [66, 28], [78, 48]], '#2FA7A0'); poly(c, [[33, 46], [40, 33], [50, 33], [50, 46]], '#DDF1EE'); poly(c, [[54, 46], [54, 33], [63, 33], [71, 46]], '#DDF1EE'); disc(c, 30, 72, 10, INKC); disc(c, 70, 72, 10, INKC); disc(c, 30, 72, 4, '#C9C0B2'); disc(c, 70, 72, 4, '#C9C0B2'); },
  plane: (c) => { poly(c, [[8, 46], [92, 12], [62, 88], [48, 58]], '#FFFDF9'); poly(c, [[48, 58], [92, 12], [56, 66]], '#C9D6E4'); c.strokeStyle = 'rgba(30,26,20,.3)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(8, 46); c.lineTo(92, 12); c.lineTo(62, 88); c.lineTo(48, 58); c.closePath(); c.stroke(); },
  phone: (c) => { rr(c, 28, 8, 44, 84, 8, INKC); rr(c, 32, 16, 36, 62, 3, '#A9DDD2'); disc(c, 50, 85, 3, '#6A655E'); },
  camera: (c) => { rr(c, 12, 30, 76, 50, 8, '#3A3D43'); rr(c, 34, 20, 24, 14, 4, '#3A3D43'); disc(c, 50, 55, 19, '#D5D9DC'); disc(c, 50, 55, 13, '#1B2733'); disc(c, 45, 50, 4, 'rgba(255,255,255,.6)'); rr(c, 70, 37, 11, 7, 2, '#F3CB3C'); },
  note: (c) => { ell(c, 32, 76, 13, 10, INKC, -0.4); ell(c, 70, 66, 13, 10, INKC, -0.4); bar(c, 43, 74, 43, 22, 4.5, INKC); bar(c, 81, 64, 81, 14, 4.5, INKC); c.strokeStyle = INKC; c.lineWidth = 9; c.lineCap = 'butt'; c.beginPath(); c.moveTo(43, 24); c.lineTo(81, 16); c.stroke(); },
  pencil: turned((c) => { rr(c, 42, 14, 16, 54, 0, '#F3CB3C'); rr(c, 42, 8, 16, 10, 3, '#F08AB0'); rr(c, 42, 16, 16, 5, 0, '#B9B0A2'); poly(c, [[42, 68], [58, 68], [50, 88]], '#F3E0BC'); poly(c, [[46.5, 79], [53.5, 79], [50, 88]], INKC); }, 0.7),
  envelope: (c) => { rr(c, 12, 26, 76, 50, 4, '#FFFDF9'); c.strokeStyle = '#B9B0A2'; c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(13, 28); c.lineTo(50, 56); c.lineTo(87, 28); c.stroke(); c.strokeRect(12, 26, 76, 50); disc(c, 50, 58, 6, '#D83A6E'); },
  key: turned((c) => { arc(c, 50, 26, 14, 0, 2, 8, '#C9A03C'); bar(c, 50, 42, 50, 88, 7, '#C9A03C'); bar(c, 52, 72, 62, 72, 6, '#C9A03C'); bar(c, 52, 84, 60, 84, 6, '#C9A03C'); }, 0.6),
  clock: (c) => { disc(c, 50, 50, 38, INKC); disc(c, 50, 50, 32, '#FFFDF9'); bar(c, 50, 50, 50, 28, 4, INKC); bar(c, 50, 50, 66, 58, 4, INKC); disc(c, 50, 50, 3.4, '#D83A6E'); for (let i = 0; i < 4; i++) disc(c, 50 + Math.cos(i * 1.571) * 26, 50 + Math.sin(i * 1.571) * 26, 2, INKC); },
  bag: (c) => { arc(c, 50, 34, 16, 1, 2, 4.5, '#8A5A3C'); poly(c, [[20, 34], [80, 34], [86, 90], [14, 90]], '#F4B6C6'); rr(c, 20, 34, 60, 9, 0, '#E28AA4'); },
  umbrella: (c) => { c.fillStyle = '#9C8CC8'; c.beginPath(); c.arc(50, 50, 40, Math.PI, 0); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const x of [23.3, 50, 76.7]) disc(c, x, 52, 13.4, '#000'); c.globalCompositeOperation = 'source-over'; bar(c, 50, 14, 50, 80, 4, '#6A655E'); arc(c, 57, 80, 7, 0, 1, 4, '#6A655E'); },
  glasses: (c) => { arc(c, 30, 54, 16, 0, 2, 5, INKC); arc(c, 70, 54, 16, 0, 2, 5, INKC); arc(c, 50, 54, 5, 1, 2, 4, INKC); bar(c, 14, 50, 8, 40, 4, INKC); bar(c, 86, 50, 92, 40, 4, INKC); disc(c, 30, 54, 13.5, 'rgba(169,203,232,.6)'); disc(c, 70, 54, 13.5, 'rgba(169,203,232,.6)'); },
  candle: (c) => { rr(c, 36, 40, 28, 52, 4, '#FBF0D2'); bar(c, 50, 40, 50, 32, 2.4, INKC); ell(c, 50, 20, 8, 13, '#F6A21E'); ell(c, 50, 23, 4, 7, '#F3CB3C'); },
  dumbbell: (c) => { bar(c, 26, 50, 74, 50, 7, '#8D949A'); for (const x of [14, 76]) rr(c, x, 28, 10, 44, 3, INKC); for (const x of [24, 66]) rr(c, x, 34, 10, 32, 3, '#3A3D43'); },
  laptop: (c) => { rr(c, 20, 22, 60, 42, 4, '#3A3D43'); rr(c, 24, 26, 52, 34, 2, '#A9CBE8'); poly(c, [[10, 78], [90, 78], [82, 66], [18, 66]], '#B9BEC4'); },
  yarn: (c) => { disc(c, 50, 52, 34, '#E86A8E'); for (const [a0, a1, r] of [[1.1, 1.9, 26], [0.1, 0.9, 26], [0.6, 1.4, 16], [1.6, 2.4, 16]]) arc(c, 50, 52, r, a0, a1, 2.6, '#C24A70'); c.strokeStyle = '#E86A8E'; c.lineWidth = 3; c.beginPath(); c.moveTo(76, 74); c.quadraticCurveTo(92, 84, 82, 94); c.stroke(); },
  brush: turned((c) => { rr(c, 44, 40, 12, 50, 5, '#C99A52'); rr(c, 42, 30, 16, 14, 2, '#B9BEC4'); c.fillStyle = '#35B8B0'; c.beginPath(); c.moveTo(42, 30); c.quadraticCurveTo(44, 12, 52, 6); c.quadraticCurveTo(58, 16, 58, 30); c.fill(); }, 0.7),
};
const FEAST = {
  bcake: (c) => { rr(c, 18, 56, 64, 32, 5, '#F4B6C6'); rr(c, 28, 34, 44, 24, 5, '#FBF0D2'); for (const x of [26, 42, 58, 74]) arc(c, x, 56, 8, 0, 1, 4, '#FFFDF9'); for (const x of [38, 50, 62]) { rr(c, x - 2, 20, 4, 14, 1, '#7FB8E8'); ell(c, x, 15, 3.4, 5.5, '#F6A21E'); } },
  balloon: (c) => { ell(c, 50, 38, 27, 32, '#D83A6E'); poly(c, [[45, 68], [55, 68], [50, 76]], '#D83A6E'); c.strokeStyle = '#6A655E'; c.lineWidth = 2; c.beginPath(); c.moveTo(50, 76); c.quadraticCurveTo(40, 86, 52, 96); c.stroke(); ell(c, 40, 28, 6, 10, 'rgba(255,255,255,.45)', 0.5); },
  balloons: (c) => { for (const [x, y, col] of [[32, 38, '#F3CB3C'], [68, 40, '#35B8B0'], [50, 28, '#D83A6E']]) { c.strokeStyle = '#6A655E'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y + 22); c.lineTo(50, 94); c.stroke(); ell(c, x, y, 17, 21, col); } },
  hat: (c) => { poly(c, [[50, 12], [20, 86], [80, 86]], '#35B8B0'); c.save(); c.beginPath(); c.moveTo(50, 12); c.lineTo(20, 86); c.lineTo(80, 86); c.clip(); for (let y = 30; y < 90; y += 18) bar(c, 10, y + 8, 90, y - 8, 7, '#F3CB3C'); c.restore(); disc(c, 50, 12, 8, '#D83A6E'); rr(c, 16, 82, 68, 9, 4, '#D83A6E'); },
  bunting: (c) => { c.strokeStyle = '#6A655E'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, 26); c.quadraticCurveTo(50, 50, 96, 26); c.stroke(); ['#D83A6E', '#F3CB3C', '#35B8B0', '#9C8CC8', '#F6A21E'].forEach((col, i) => { const x = 13 + i * 18.5, y = 30 + Math.sin(((i + 0.5) / 5) * Math.PI) * 11; poly(c, [[x - 8, y], [x + 8, y], [x, y + 24]], col); }); },
  sparkle: (c) => { const star = (x, y, r, col) => poly(c, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], col); star(42, 44, 30, '#F3CB3C'); star(76, 24, 14, '#F6A21E'); star(74, 74, 11, '#F4B6C6'); },
  hanukkiah: (c) => { rr(c, 30, 84, 40, 8, 3, '#C9A03C'); bar(c, 50, 84, 50, 30, 5, '#C9A03C'); for (let i = 1; i <= 4; i++) arc(c, 50, 44, i * 10, 0, 1, 4, '#C9A03C'); for (let i = -4; i <= 4; i++) { const x = 50 + i * 10, top = i ? 40 : 26; if (i) bar(c, x, 44, x, top, 4, '#C9A03C'); ell(c, x, top - 8, 3, 5.5, '#F6A21E'); } },
  dreidel: (c) => { rr(c, 46, 8, 8, 22, 3, '#8A5A3C'); c.fillStyle = '#4E8FD0'; c.beginPath(); c.moveTo(24, 30); c.lineTo(76, 30); c.lineTo(76, 62); c.lineTo(50, 92); c.lineTo(24, 62); c.closePath(); c.fill(); poly(c, [[50, 30], [76, 30], [76, 62], [50, 92]], '#3B74B0'); },
  pomegranate: (c) => { disc(c, 50, 58, 32, '#C22B4A'); poly(c, [[38, 30], [42, 12], [50, 22], [58, 12], [62, 30]], '#C22B4A'); arc(c, 42, 54, 17, 1.05, 1.45, 4, 'rgba(255,255,255,.5)'); },
  magen: (c) => { c.strokeStyle = '#2F5D8A'; c.lineWidth = 6; c.lineJoin = 'round'; for (const flip of [1, -1]) { c.beginPath(); c.moveTo(50, 50 - 38 * flip); c.lineTo(83, 50 + 19 * flip); c.lineTo(17, 50 + 19 * flip); c.closePath(); c.stroke(); } },
  honey: (c) => { rr(c, 28, 34, 44, 54, 12, '#F6A21E'); rr(c, 30, 22, 40, 14, 4, '#C9773C'); rr(c, 36, 50, 28, 20, 3, '#FBF0D2'); bar(c, 66, 16, 84, 4, 4, '#8A5A3C'); },
  ring: (c) => { arc(c, 50, 60, 24, 0, 2, 7, '#C9A03C'); poly(c, [[40, 30], [50, 18], [60, 30], [50, 42]], '#A9DDD2'); },
};
const dot = (n) => (c) => { disc(c, 50, 50, 34, INKC); txt(c, String(n), 50, 53, 52, '#FFFDF9'); };
const MARKS = {
  x: (c) => { disc(c, 50, 50, 36, '#C2493C'); bar(c, 36, 36, 64, 64, 9, '#FFFDF9'); bar(c, 64, 36, 36, 64, 9, '#FFFDF9'); },
  q: (c) => { disc(c, 50, 50, 36, '#9C8CC8'); txt(c, '?', 50, 54, 58, '#FFFDF9'); },
  burst: (c) => { c.fillStyle = '#F3CB3C'; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i * 0.2618, r = i % 2 ? 30 : 42; c.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } c.closePath(); c.fill(); },
  flag: (c) => { bar(c, 28, 12, 28, 90, 5, '#6A655E'); poly(c, [[30, 14], [82, 22], [64, 36], [82, 52], [30, 50]], '#D83A6E'); },
  pin: (c) => { c.fillStyle = '#D83A3A'; c.beginPath(); c.arc(50, 38, 26, Math.PI * 0.85, Math.PI * 0.15); c.lineTo(50, 92); c.closePath(); c.fill(); disc(c, 50, 38, 10, '#FFFDF9'); },
  box: (c) => { c.strokeStyle = INKC; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeRect(22, 22, 56, 56); },
  boxed: (c) => { c.strokeStyle = INKC; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeRect(22, 22, 56, 56); c.strokeStyle = '#2B9690'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(32, 50); c.lineTo(46, 66); c.lineTo(84, 18); c.stroke(); },
  swash: (c) => { c.strokeStyle = '#D83A6E'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(6, 50); for (let x = 6; x < 94; x += 22) c.quadraticCurveTo(x + 5.5, 34, x + 11, 50), c.quadraticCurveTo(x + 16.5, 66, x + 22, 50); c.stroke(); },
  curve: (c) => { c.strokeStyle = INKC; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(82, 22); c.quadraticCurveTo(30, 16, 28, 70); c.stroke(); c.beginPath(); c.moveTo(14, 56); c.lineTo(28, 74); c.lineTo(44, 58); c.stroke(); },
  medal: (c) => { poly(c, [[34, 8], [50, 8], [56, 44], [44, 44]], '#D83A6E'); poly(c, [[50, 8], [66, 8], [56, 44], [44, 44]], '#4E8FD0'); disc(c, 50, 64, 26, '#C9A03C'); disc(c, 50, 64, 19, '#F3CB3C'); txt(c, '1', 50, 67, 30, '#8A6A1C'); },
};
const FRAMES = {
  ringf: (c) => { arc(c, 50, 50, 38, 0, 2, 6, INKC); arc(c, 50, 50, 31, 0, 2, 1.6, INKC); },
  dashf: (c) => { c.strokeStyle = INKC; c.lineWidth = 3; c.setLineDash([7, 5]); c.strokeRect(10, 18, 80, 64); c.setLineDash([]); },
  heartf: (c) => { c.strokeStyle = '#D83A6E'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(50, 86); c.bezierCurveTo(-6, 50, 18, 6, 50, 30); c.bezierCurveTo(82, 6, 106, 50, 50, 86); c.stroke(); },
  think: (c) => { c.fillStyle = '#FFFDF9'; c.strokeStyle = INKC; c.lineWidth = 3; for (const [x, y, r] of [[34, 40, 20], [56, 32, 22], [72, 46, 17], [50, 52, 20]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } for (const [x, y, r] of [[34, 40, 20], [56, 32, 22], [72, 46, 17], [50, 52, 20]]) disc(c, x, y, r - 1.5, '#FFFDF9'); for (const [x, y, r] of [[30, 78, 6], [20, 90, 3.5]]) { disc(c, x, y, r, '#FFFDF9'); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } },
  sign: (c) => { bar(c, 50, 30, 50, 94, 6, '#8A5A3C'); poly(c, [[14, 14], [74, 14], [90, 30], [74, 46], [14, 46]], '#F3E9D2'); c.strokeStyle = '#8A5A3C'; c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); [[14, 14], [74, 14], [90, 30], [74, 46], [14, 46]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); },
  scroll: (c) => { rr(c, 14, 22, 72, 56, 3, '#F3E9D2'); ell(c, 14, 22, 7, 7, '#D9C9A6'); ell(c, 86, 78, 7, 7, '#D9C9A6'); c.strokeStyle = '#B79C76'; c.lineWidth = 1.6; c.strokeRect(14, 22, 72, 56); },
};
const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'].map((w, i) => [w, ['#F3CB3C', '#F4B6C6', '#A9DDD2', '#C9B8E6', '#F1C7A1', '#A9CBE8', '#1E1D1C'][i], i % 2 ? 'flag' : 'pill', i === 6 ? '#FFFDF9' : '#1E1D1C']);
const MORE_WORDS = [['תזכורת', '#D83A6E', 'pill', '#FFFDF9'], ['מחר', '#A9DDD2', 'pill'], ['סופ״ש', '#F3CB3C', 'flag'], ['חג שמח', '#C22B4A', 'flag', '#FFFDF9'], ['שבת שלום', '#FFFDF9', 'pill'], ['בוקר טוב', '#F7E3A1', 'pill'], ['תודה', '#F4B6C6', 'flag'], ['משימה', '#26356B', 'pill', '#FFFDF9'], ['פגישה', '#C9B8E6', 'flag'], ['חוג', '#35B8B0', 'pill'], ['טיול', '#6B8F71', 'flag', '#FFFDF9'], ['אהבה', '#D83A6E', 'pill', '#FFFDF9'], ['לנשום', '#A9CBE8', 'pill'], ['הצלחתי!', '#F6A21E', 'flag'], ['יום כיף', '#F3CB3C', 'pill'], ['זמן לעצמי', '#9C8CC8', 'flag', '#FFFDF9'], ['לזכור', '#1E1D1C', 'pill', '#FFFDF9'], ['מבחן', '#C2493C', 'flag', '#FFFDF9'], ['תשלום', '#8C8F6A', 'pill', '#FFFDF9'], ['רופא', '#FFFDF9', 'flag']];
const W = (list, pre) => list.map((w, i) => [pre + i, w[0], null, w]);
const F = true; // drawn with letters or digits: kept only once the fonts are in
export const STICKERS = [
  { name: 'צמחים', items: [['sprig', 'ענף', stamp('sprig', '#5C8A5E')], ['fernst', 'שרך', stamp('fernst', '#3F7A70')], ['seeds', 'זרעים', stamp('seeds', '#B0703C', 5)], ['poppy', 'פרג', stamp('poppy', '#D83A6E', 5)], ['tree', 'עץ', stamp('tree', '#34452F')], ['flower', 'פרח', SHAPES.flower], ['daisy', 'חיננית', SHAPES.daisy], ['tulip', 'צבעוני', NATURE.tulip], ['leaf', 'עלה', NATURE.leaf], ['cactus', 'קקטוס', NATURE.cactus], ['mushroom', 'פטרייה', NATURE.mushroom]] },
  { name: 'טבע', items: [['sun', 'שמש', SHAPES.sun], ['moon', 'ירח', SHAPES.moon], ['cloud', 'ענן', SHAPES.cloud], ['rain', 'גשם', NATURE.rain], ['snow', 'פתית שלג', NATURE.snow], ['rainbow', 'קשת', NATURE.rainbow], ['bolt', 'ברק', NATURE.bolt], ['drop', 'טיפה', NATURE.drop], ['wave', 'גלים', NATURE.wave], ['mountain', 'הרים', NATURE.mountain], ['flame', 'אש', NATURE.flame], ['shell', 'צדף', NATURE.shell], ['paw', 'כף רגל', NATURE.paw], ['bird', 'ציפור', stamp('bird', '#2F5D8A')]] },
  { name: 'פרצופים', items: [['f-smile', 'מחייך', face('dot', 'smile')], ['f-big', 'צוחק', face('happy', 'big')], ['f-love', 'מאוהב', face('heart', 'smile')], ['f-cool', 'קוּל', face('shades', 'smile')], ['f-wow', 'מופתע', face('wide', 'o')], ['f-meh', 'ככה ככה', face('dot', 'flat')], ['f-sad', 'עצוב', face('dot', 'sad', '#A9CBE8')], ['f-cry', 'בוכה', face('closed', 'tear', '#A9CBE8')], ['f-sleep', 'עייף', face('closed', 'zzz', '#C9B8E6'), null, F], ['heart', 'לב', stamp('heart', '#D83A6E')], ['star', 'כוכב', stamp('star', '#F3CB3C')]] },
  { name: 'אוכל', items: [['cup', 'כוס קפה', SHAPES.cup], ['togo', 'קפה בדרך', FOOD.togo], ['apple', 'תפוח', FOOD.apple], ['cherry', 'דובדבנים', FOOD.cherry], ['lemon', 'לימון', FOOD.lemon], ['melon', 'אבטיח', FOOD.melon], ['carrot', 'גזר', FOOD.carrot], ['pizza', 'פיצה', FOOD.pizza], ['cupcake', 'קאפקייק', FOOD.cupcake], ['icecream', 'גלידה', FOOD.icecream], ['donut', 'דונאט', FOOD.donut]] },
  { name: 'יומיום', items: [['book', 'ספר', SHAPES.book], ['bulb', 'רעיון', SHAPES.bulb], ['house', 'בית', DAILY.house], ['car', 'מכונית', DAILY.car], ['plane', 'מטוס נייר', DAILY.plane], ['phone', 'טלפון', DAILY.phone], ['laptop', 'מחשב', DAILY.laptop], ['camera', 'מצלמה', DAILY.camera], ['note', 'מוזיקה', DAILY.note], ['pencil', 'עיפרון', DAILY.pencil], ['brush', 'מכחול', DAILY.brush], ['yarn', 'צמר', DAILY.yarn], ['envelope', 'מעטפה', DAILY.envelope], ['key', 'מפתח', DAILY.key], ['clock', 'שעון', DAILY.clock], ['bag', 'שקית קניות', DAILY.bag], ['umbrella', 'מטרייה', DAILY.umbrella], ['glasses', 'משקפיים', DAILY.glasses], ['candle', 'נר', DAILY.candle], ['dumbbell', 'משקולת', DAILY.dumbbell]] },
  { name: 'חגים', items: [['gift', 'מתנה', SHAPES.gift], ['bcake', 'עוגת יום הולדת', FEAST.bcake], ['balloon', 'בלון', FEAST.balloon], ['balloons', 'בלונים', FEAST.balloons], ['hat', 'כובע מסיבה', FEAST.hat], ['bunting', 'שרשרת דגלים', FEAST.bunting], ['sparkle', 'נצנוץ', FEAST.sparkle], ['ring', 'טבעת', FEAST.ring], ['hanukkiah', 'חנוכייה', FEAST.hanukkiah], ['dreidel', 'סביבון', FEAST.dreidel], ['pomegranate', 'רימון', FEAST.pomegranate], ['honey', 'דבש', FEAST.honey], ['magen', 'מגן דוד', FEAST.magen]] },
  { name: 'סימנים', items: [['check', 'נעשה', SHAPES.check], ['bang', 'שימו לב', SHAPES.bang], ['x', 'לא', MARKS.x], ['q', 'שאלה', MARKS.q, null, F], ['box', 'משבצת', MARKS.box], ['boxed', 'משבצת מסומנת', MARKS.boxed], ['arrow', 'חץ', SHAPES.arrow], ['arrow-r', 'חץ ימינה', turned(SHAPES.arrow, Math.PI)], ['arrow-u', 'חץ למעלה', turned(SHAPES.arrow, Math.PI / 2)], ['arrow-d', 'חץ למטה', turned(SHAPES.arrow, -Math.PI / 2)], ['curve', 'חץ מתעקל', MARKS.curve], ['flag', 'דגל', MARKS.flag], ['pin', 'נעץ מפה', MARKS.pin], ['burst', 'פיצוץ', MARKS.burst], ['medal', 'מדליה', MARKS.medal, null, F], ['swash', 'קו גלי', MARKS.swash], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ['n' + n, 'מספר ' + n, dot(n), null, F])] },
  { name: 'פיסות', items: [['ticket', 'כרטיס', BITS.ticket], ['tag', 'תגית', BITS.tag], ['postage', 'בול', BITS.postage], ['label', 'תווית', BITS.label], ['tab', 'סימנייה', BITS.tab], ['tape', 'פיסת טייפ', BITS.tape], ['clip', 'אטב', BITS.clip], ['bubble', 'בועת דיבור', BITS.bubble], ['think', 'בועת מחשבה', FRAMES.think], ['ribbon', 'סרט', BITS.ribbon], ['sign', 'שלט', FRAMES.sign], ['scroll', 'פתק', FRAMES.scroll], ['frame', 'מסגרת לתמונה', BITS.frame], ['ringf', 'מסגרת עגולה', FRAMES.ringf], ['dashf', 'מסגרת מקווקוות', FRAMES.dashf], ['heartf', 'מסגרת לב', FRAMES.heartf], ['doily', 'מפית תחרה', BITS.doily], ['corner', 'פינת תמונה', BITS.corner]] },
  { name: 'ימים', items: W(WEEKDAYS, 'd') },
  { name: 'מילים', items: [...W(WORDS, 'w'), ...W(MORE_WORDS, 'm')] },
];
const cache = new Map();
// The sticker itself, ready to be laid on the page. bare: without the white edge. Words wait for the fonts before they are kept.
export function stickerCanvas(id, bare = false) {
  const key = (bare ? id + '|bare' : id) + '|' + getLang();
  if (cache.has(key)) return cache.get(key);
  for (const cat of STICKERS) for (const [sid, , draw, w, lettered] of cat.items) if (sid === id) {
    const cv = w ? word(w, bare) : shape(draw, bare);
    if (!(w || lettered) || !document.fonts || document.fonts.status === 'loaded') cache.set(key, cv);
    return cv;
  }
  return null;
}
// The same sticker as a picture for a button. Made once.
const urls = new Map();
export function stickerUrl(id, bare = false) {
  const key = (bare ? id + '|bare' : id) + '|' + getLang();
  if (urls.has(key)) return urls.get(key);
  const url = stickerCanvas(id, bare).toDataURL(); if (cache.has(key)) urls.set(key, url); return url;
}
