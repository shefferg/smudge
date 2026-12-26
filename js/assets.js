import { isRtl } from './i18n.js';
// Materials: palettes, papers, stencils and stamps. Everything is drawn in code,
// so there are no image files to download and nothing here is copied artwork.
import { knock } from './textures.js';

export const W = 1000, H = 1400;
export const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

export const PALETTES = [
  { name: 'חורף רגוע', colors: ['#35B8B0', '#9C8CC8', '#F4B6C6', '#F3CB3C', '#D83A6E', '#26356B'] },
  { name: 'שוק', colors: ['#E8532E', '#F6A21E', '#F3CB3C', '#2FA7A0', '#D83A6E', '#3B2A20'] },
  { name: 'ים', colors: ['#2F5D8A', '#7FA8D9', '#A9CBE8', '#35B8B0', '#F2D6B8', '#1E2E4A'] },
  { name: 'גינה', colors: ['#6B8F71', '#B9CDBB', '#F3CB3C', '#E9A0A8', '#C46A4D', '#34452F'] },
  { name: 'אדמה', colors: ['#B0703C', '#C9A77A', '#E9B04A', '#8C8F6A', '#D9A3A3', '#4A3A2C'] },
  { name: 'פסטל', colors: ['#F4B6C6', '#C9B8E6', '#A9CBE8', '#B9E0D2', '#F7E3A1', '#8A7CA8'] },
];
export const INK = '#1E1D1C';
// Lighten (d > 0) or darken (d < 0) a #rrggbb colour.
export function shade(hex, d) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  const n = parseInt(m[1], 16), f = (v) => Math.max(0, Math.min(255, Math.round(d < 0 ? v * (1 + d) : v + (255 - v) * d)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export const PAPER_BG = { plain: '#FFFDF9', dots: '#FFFDF9', kraft: '#C9A77A', black: '#1F1E24' };

// ---------- page paper ----------
export function pagePaper(kind = 'plain') {
  const c = mk(), x = c.getContext('2d');
  x.fillStyle = kind[0] === '#' ? kind : PAPER_BG[kind] || PAPER_BG.plain; x.fillRect(0, 0, W, H);
  if (kind[0] === '#') { // a cloth cover
    for (let xx = 0; xx < W; xx += 5) { x.fillStyle = `rgba(255,255,255,${rnd(0.02, 0.07)})`; x.fillRect(xx, 0, 1.5, H); }
    for (let yy = 0; yy < H; yy += 5) { x.fillStyle = `rgba(0,0,0,${rnd(0.03, 0.09)})`; x.fillRect(0, yy, W, 1.5); }
  }
  if (kind === 'dots') {
    x.fillStyle = '#C9C0B2';
    for (let yy = 25; yy < H; yy += 50) for (let xx = 25; xx < W; xx += 50) { x.beginPath(); x.arc(xx, yy, 2.2, 0, 7); x.fill(); }
  }
  if (kind === 'kraft') {
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,215' : '90,60,30'},${rnd(0.04, 0.12)})`; x.fillRect(rnd(W), rnd(H), rnd(2, 22), 1); }
  }
  return c;
}

// ---------- collage papers (tiles) ----------
const HEB = 'אבגדהוזחטיכלמנסעפצקרשת';
function tile(fn, s = 320) {
  const c = mk(s, s), x = c.getContext('2d'); fn(x, s);
  // no paper is perfectly even: a little mottling and a few fibres on every sheet
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '60,45,30'},${rnd(0.02, 0.07)})`; x.fillRect(rnd(s), rnd(s), rnd(1, 3), rnd(1, 3)); }
  for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(90,70,50,${rnd(0.05, 0.12)})`; x.lineWidth = 0.7; const px = rnd(s), py = rnd(s), a = rnd(6.28), l = rnd(6, 18); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return c;
}
function fibres(x, s, n, light, dark) {
  for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? light : dark},${rnd(0.05, 0.14)})`; x.fillRect(rnd(s), rnd(s), rnd(2, 18), 1); }
}
const PAPER_DEFS = [
  ['kraft', 'קראפט', (x, s) => { x.fillStyle = '#C9A77A'; x.fillRect(0, 0, s, s); fibres(x, s, 500, '255,240,215', '90,60,30'); }],
  ['book', 'דף מספר ישן', (x, s) => {
    x.fillStyle = '#F1E6CE'; x.fillRect(0, 0, s, s); fibres(x, s, 120, '255,250,235', '150,120,80');
    x.fillStyle = '#4A4038'; x.font = '13px "Frank Ruhl Libre", "David", serif'; x.textAlign = 'right'; x.direction = 'rtl';
    for (let y = 16; y < s + 10; y += 20) {
      let line = '';
      while (line.length < 46) { const n = 2 + Math.floor(rnd(5)); for (let k = 0; k < n; k++) line += HEB[Math.floor(rnd(HEB.length))]; line += ' '; }
      x.fillText(line, s + 4, y);
    }
  }],
  ['music', 'דף תווים', (x, s) => {
    x.fillStyle = '#F3E9D2'; x.fillRect(0, 0, s, s); x.strokeStyle = '#5A554E'; x.lineWidth = 1; x.fillStyle = '#2E2C2A';
    for (let y = 22; y < s; y += 64) {
      for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(0, y + k * 7); x.lineTo(s, y + k * 7); x.stroke(); }
      for (let xx = 14; xx < s; xx += rnd(22, 40)) {
        const ny = y + Math.floor(rnd(-1, 6)) * 3.5 + 3.5;
        x.beginPath(); x.ellipse(xx, ny, 5, 3.6, -0.4, 0, 7); x.fill();
        x.beginPath(); x.moveTo(xx + 4.5, ny); x.lineTo(xx + 4.5, ny - 22); x.stroke();
      }
    }
  }],
  ['napkin', 'מפית פרחים', (x, s) => {
    x.fillStyle = '#EEF4F1'; x.fillRect(0, 0, s, s);
    const cols = ['#7FA8D9', '#F4B6C6', '#E9A0A8', '#B9CDBB', '#F7E3A1'];
    for (let i = 0; i < 16; i++) {
      const cx = rnd(s), cy = rnd(s), r = rnd(14, 30), col = cols[Math.floor(rnd(cols.length))];
      x.fillStyle = col; x.globalAlpha = 0.85;
      for (let p = 0; p < 5; p++) { const a = p * 1.257 + rnd(0.3); x.beginPath(); x.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, 7); x.fill(); }
      x.globalAlpha = 1; x.fillStyle = '#F3A93C'; x.beginPath(); x.arc(cx, cy, r * 0.2, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(78,107,83,.7)'; x.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const a = rnd(s), b = rnd(s); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + rnd(-30, 30), b + 30, a + rnd(-20, 20), b + 60); x.stroke(); }
  }],
  ['magazine', 'מגזין צבעוני', (x, s) => {
    const cols = ['#E8532E', '#F6A21E', '#2FA7A0', '#D83A6E', '#F4B6C6', '#2F5D8A', '#F3CB3C'];
    for (let i = 0; i < 26; i++) { x.fillStyle = cols[Math.floor(rnd(cols.length))]; const w = rnd(60, 180), hh = rnd(40, 160); x.fillRect(rnd(-40, s), rnd(-40, s), w, hh); }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.03, 0.1)})`; x.fillRect(rnd(s), rnd(s), 2, 2); }
  }],
  ['graph', 'נייר משבצות', (x, s) => {
    x.fillStyle = '#FBFAF4'; x.fillRect(0, 0, s, s); x.strokeStyle = '#9DB7C9'; x.lineWidth = 1;
    for (let i = 0; i <= s; i += 16) { x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, s); x.moveTo(0, i + 0.5); x.lineTo(s, i + 0.5); x.stroke(); }
  }],
  ['black', 'נייר שחור', (x, s) => { x.fillStyle = '#1F1E24'; x.fillRect(0, 0, s, s); fibres(x, s, 200, '120,120,130', '0,0,0'); }],
  ['tissue', 'נייר משי', (x, s) => { x.fillStyle = 'rgba(255,253,249,.72)'; x.fillRect(0, 0, s, s); fibres(x, s, 300, '255,255,255', '200,190,175'); }],
  ['w-stripe', 'וואשי פסים', (x, s) => { x.fillStyle = '#F4DADA'; x.fillRect(0, 0, s, s); x.fillStyle = '#D9A3A3'; for (let i = -s; i < s * 2; i += 20) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 10, 0); x.lineTo(i + 10 - s, s); x.lineTo(i - s, s); x.fill(); } }],
  ['w-dots', 'וואשי נקודות', (x, s) => { x.fillStyle = '#D83A6E'; x.fillRect(0, 0, s, s); for (let yy = 8; yy < s; yy += 16) for (let xx = 8; xx < s; xx += 16) { x.fillStyle = (xx + yy) % 32 ? '#26356B' : '#F7C9D6'; x.beginPath(); x.arc(xx, yy, 3, 0, 7); x.fill(); } }],
  ['w-plus', 'וואשי פלוסים', (x, s) => { x.fillStyle = '#F1E7D3'; x.fillRect(0, 0, s, s); x.strokeStyle = INK; x.lineWidth = 2; for (let yy = 16; yy < s; yy += 32) for (let xx = 16; xx < s; xx += 32) { x.beginPath(); x.moveTo(xx - 5, yy); x.lineTo(xx + 5, yy); x.moveTo(xx, yy - 5); x.lineTo(xx, yy + 5); x.stroke(); } }],
  ['w-teal', 'וואשי טורקיז', (x, s) => { x.fillStyle = '#9ED8D2'; x.fillRect(0, 0, s, s); x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < s; i += 12) x.fillRect(i, 0, 5, s); }],
  // ---- plain and useful ----
  ['lined', 'דף שורות', (x, s) => { x.fillStyle = '#FDFCF7'; x.fillRect(0, 0, s, s); x.strokeStyle = '#9DB7D6'; x.lineWidth = 1; for (let y = 20.5; y < s; y += 20) { x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke(); } x.strokeStyle = '#E08A8A'; x.beginPath(); x.moveTo(s - 40.5, 0); x.lineTo(s - 40.5, s); x.stroke(); }],
  ['ledger', 'פנקס ישן', (x, s) => { x.fillStyle = '#EFE6C8'; x.fillRect(0, 0, s, s); x.strokeStyle = '#7FA0B8'; x.lineWidth = 1; for (let y = 16.5; y < s; y += 16) { x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke(); } x.strokeStyle = '#C46A6A'; for (const v of [60.5, 64.5, 200.5, 260.5]) { x.beginPath(); x.moveTo(v, 0); x.lineTo(v, s); x.stroke(); } fibres(x, s, 160, '255,250,230', '140,110,70'); }],
  ['vellum', 'נייר פרגמנט', (x, s) => { x.fillStyle = 'rgba(244,238,226,.6)'; x.fillRect(0, 0, s, s); fibres(x, s, 380, '255,255,255', '170,160,140'); }],
  ['corr', 'קרטון גלי', (x, s) => { x.fillStyle = '#B98F5C'; x.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 10) { const g = x.createLinearGradient(i, 0, i + 10, 0); g.addColorStop(0, 'rgba(70,40,10,.3)'); g.addColorStop(0.5, 'rgba(255,235,200,.3)'); g.addColorStop(1, 'rgba(70,40,10,.3)'); x.fillStyle = g; x.fillRect(i, 0, 10, s); } }],
  ['wood', 'עץ', (x, s) => { x.fillStyle = '#C79A63'; x.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(90,55,20,${rnd(0.1, 0.3)})`; x.lineWidth = rnd(0.6, 2.2); const y = rnd(s); x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(s * 0.3, y + rnd(-9, 9), s * 0.7, y + rnd(-9, 9), s, y); x.stroke(); } }],
  ['denim', 'ג׳ינס', (x, s) => { x.fillStyle = '#46618C'; x.fillRect(0, 0, s, s); x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.2; for (let i = -s; i < s; i += 5) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); } fibres(x, s, 400, '200,215,240', '20,30,60'); }],
  // ---- printed ----
  ['news', 'עיתון', (x, s) => {
    x.fillStyle = '#E9E5DA'; x.fillRect(0, 0, s, s); x.fillStyle = '#35332F'; x.direction = 'rtl'; x.textAlign = 'right';
    const word = () => { let w = ''; const n = 2 + Math.floor(rnd(5)); for (let k = 0; k < n; k++) w += HEB[Math.floor(rnd(HEB.length))]; return w; };
    x.font = '700 30px Karantina, Assistant, sans-serif'; x.fillText(`${word()} ${word()} ${word()}`, s - 6, 30); x.fillText(`${word()} ${word()}`, s - 6, 196);
    x.font = '8px Assistant, sans-serif';
    for (const [top, bottom] of [[40, 160], [206, s + 8]]) for (let col = 0; col < 3; col++) for (let y = top + 8; y < bottom; y += 10) { let line = ''; while (line.length < 22) line += word() + ' '; x.fillText(line.slice(0, 24), s - 6 - col * 104, y); }
    x.fillStyle = '#8E8A80'; x.fillRect(8, 48, 92, 62);
  }],
  ['letter', 'מכתב בכתב יד', (x, s) => {
    x.fillStyle = '#F2E8D0'; x.fillRect(0, 0, s, s); fibres(x, s, 120, '255,250,235', '150,120,80'); x.strokeStyle = 'rgba(70,45,25,.8)'; x.lineWidth = 1.3; x.lineCap = 'round';
    for (let y = 22; y < s; y += 24) { x.beginPath(); let px = s - 8; x.moveTo(px, y); while (px > 14) { const w = rnd(8, 22); if (Math.random() < 0.16) { px -= w; x.moveTo(px, y); continue; } x.bezierCurveTo(px - w * 0.3, y - rnd(4, 11), px - w * 0.6, y + rnd(2, 8), px - w, y + rnd(-2, 2)); px -= w; } x.stroke(); }
  }],
  ['map', 'מפה ישנה', (x, s) => {
    x.fillStyle = '#EADFC2'; x.fillRect(0, 0, s, s); x.lineWidth = 1;
    for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(150,120,80,.5)'; const cx = rnd(s), cy = rnd(s); for (let r = 18; r < 90; r += 16) { x.beginPath(); x.ellipse(cx, cy, r * rnd(0.9, 1.3), r, rnd(3), 0, 7); x.stroke(); } }
    for (let i = 0; i < 6; i++) { x.strokeStyle = i % 2 ? '#B5564A' : '#5C7FA6'; x.lineWidth = i % 2 ? 1.6 : 2.4; x.beginPath(); x.moveTo(rnd(s), 0); x.bezierCurveTo(rnd(s), s * 0.3, rnd(s), s * 0.7, rnd(s), s); x.stroke(); }
    x.fillStyle = '#4A4038'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(rnd(s), rnd(s), 2.6, 0, 7); x.fill(); }
  }],
  // ---- patterns ----
  ['gingham', 'משבצות ורודות', (x, s) => { x.fillStyle = '#FFF6F4'; x.fillRect(0, 0, s, s); x.fillStyle = 'rgba(216,58,110,.36)'; for (let i = 0; i < s; i += 32) { x.fillRect(i, 0, 16, s); x.fillRect(0, i, s, 16); } }],
  ['gingham-b', 'משבצות כחולות', (x, s) => { x.fillStyle = '#F6FAFF'; x.fillRect(0, 0, s, s); x.fillStyle = 'rgba(47,93,138,.38)'; for (let i = 0; i < s; i += 40) { x.fillRect(i, 0, 20, s); x.fillRect(0, i, s, 20); } }],
  ['stars', 'כוכבים בלילה', (x, s) => { x.fillStyle = '#1E2E4A'; x.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { x.fillStyle = Math.random() < 0.3 ? '#F3CB3C' : '#FFFDF9'; const cx = rnd(s), cy = rnd(s), r = rnd(1, 5); x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * 0.785, rr = k % 2 ? r * 0.4 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); } }],
  ['polka', 'נקודות על שחור', (x, s) => { x.fillStyle = '#1F1E24'; x.fillRect(0, 0, s, s); x.fillStyle = '#FFFDF9'; for (let yy = 0; yy < s; yy += 20) for (let xx = (yy / 20) % 2 ? 10 : 0; xx < s; xx += 20) { x.beginPath(); x.arc(xx + 5, yy + 5, 4, 0, 7); x.fill(); } }],
  ['polka-y', 'נקודות על חרדל', (x, s) => { x.fillStyle = '#E9B04A'; x.fillRect(0, 0, s, s); x.fillStyle = '#FFFDF9'; for (let yy = 0; yy < s; yy += 32) for (let xx = (yy / 32) % 2 ? 16 : 0; xx < s; xx += 32) { x.beginPath(); x.arc(xx + 8, yy + 8, 8, 0, 7); x.fill(); } }],
  ['leaves', 'עלים', (x, s) => { x.fillStyle = '#F4F1E4'; x.fillRect(0, 0, s, s); const cols = ['#6B8F71', '#8FB08F', '#34452F', '#B9CDBB']; for (let i = 0; i < 46; i++) { x.save(); x.translate(rnd(s), rnd(s)); x.rotate(rnd(6.28)); x.fillStyle = cols[Math.floor(rnd(4))]; x.beginPath(); x.moveTo(0, -18); x.quadraticCurveTo(13, 0, 0, 18); x.quadraticCurveTo(-13, 0, 0, -18); x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -14); x.lineTo(0, 14); x.stroke(); x.restore(); } }],
  ['terrazzo', 'טרצו', (x, s) => { x.fillStyle = '#F3EEE6'; x.fillRect(0, 0, s, s); const cols = ['#E8532E', '#2FA7A0', '#F3CB3C', '#26356B', '#F4B6C6', '#8C8F6A']; for (let i = 0; i < 110; i++) { x.fillStyle = cols[Math.floor(rnd(6))]; const cx = rnd(s), cy = rnd(s), r = rnd(3, 13); x.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.257 + rnd(0.5); x.lineTo(cx + Math.cos(a) * r * rnd(0.5, 1), cy + Math.sin(a) * r * rnd(0.5, 1)); } x.fill(); } }],
  ['liberty', 'פרחים קטנים', (x, s) => { x.fillStyle = '#26356B'; x.fillRect(0, 0, s, s); const cols = ['#F4B6C6', '#F3CB3C', '#FFFDF9', '#E8532E', '#A9CBE8']; for (let i = 0; i < 90; i++) { const cx = rnd(s), cy = rnd(s), r = rnd(4, 9); x.fillStyle = cols[Math.floor(rnd(5))]; for (let p = 0; p < 5; p++) { x.beginPath(); x.arc(cx + Math.cos(p * 1.257) * r * 0.6, cy + Math.sin(p * 1.257) * r * 0.6, r * 0.45, 0, 7); x.fill(); } x.fillStyle = '#F6A21E'; x.beginPath(); x.arc(cx, cy, r * 0.28, 0, 7); x.fill(); } }],
  ['zigzag', 'זיגזג', (x, s) => { x.fillStyle = '#FBF4E2'; x.fillRect(0, 0, s, s); x.lineWidth = 7; x.lineJoin = 'miter'; ['#E9B04A', '#2FA7A0', '#D83A6E'].forEach((col, k) => { x.strokeStyle = col; for (let y = k * 20 - 10; y < s + 20; y += 60) { x.beginPath(); for (let i = 0; i <= s / 20; i++) x.lineTo(i * 20, y + (i % 2 ? 14 : 0)); x.stroke(); } }); }],
  ...[['wash-b', 'צבעי מים כחולים', ['#7FA8D9', '#A9CBE8', '#2F5D8A']], ['wash-p', 'צבעי מים ורודים', ['#F4B6C6', '#E9A0A8', '#D83A6E']], ['wash-g', 'צבעי מים ירוקים', ['#B9CDBB', '#6B8F71', '#F7E3A1']], ['wash-s', 'שקיעה', ['#F6A21E', '#E8532E', '#9C8CC8']]].map(([id, name, cols]) => [id, name, (x, s) => {
    x.fillStyle = '#FBF8F0'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) { const cx = rnd(s), cy = rnd(s), r = rnd(50, 130), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, cols[i % 3]); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = rnd(0.25, 0.5); x.fillStyle = g; x.fillRect(0, 0, s, s); } x.globalAlpha = 1;
  }]),
  ['gold', 'נייר זהב', (x, s) => { const g = x.createLinearGradient(0, 0, s, s); ['#A8842C', '#F1DC8E', '#C9A03C', '#FBF0B8', '#B08C30', '#EBD27C'].forEach((c, i) => g.addColorStop(i / 5, c)); x.fillStyle = g; x.fillRect(0, 0, s, s); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,250,210,${rnd(0.1, 0.4)})`; x.fillRect(rnd(s), rnd(s), rnd(1, 3), rnd(1, 3)); } }],
  // ---- more washi ----
  ['w-grid', 'וואשי משבצות', (x, s) => { x.fillStyle = '#FFFDF9'; x.fillRect(0, 0, s, s); x.strokeStyle = '#3F7A70'; x.lineWidth = 1.5; for (let i = 0; i <= s; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.moveTo(0, i); x.lineTo(s, i); x.stroke(); } }],
  ['w-flowers', 'וואשי פרחים', (x, s) => { x.fillStyle = '#F7E3A1'; x.fillRect(0, 0, s, s); for (let yy = 10; yy < s; yy += 20) for (let xx = (yy % 40 === 10 ? 10 : 20); xx < s; xx += 20) { x.fillStyle = '#FFFDF9'; for (let p = 0; p < 5; p++) { x.beginPath(); x.arc(xx + Math.cos(p * 1.257) * 4, yy + Math.sin(p * 1.257) * 4, 3, 0, 7); x.fill(); } x.fillStyle = '#E8532E'; x.beginPath(); x.arc(xx, yy, 2, 0, 7); x.fill(); } }],
  ['w-black', 'וואשי שחור לבן', (x, s) => { x.fillStyle = '#FFFDF9'; x.fillRect(0, 0, s, s); x.fillStyle = INK; for (let i = 0; i < s; i += 16) x.fillRect(i, 0, 8, s); }],
  ['w-gold', 'וואשי זהב', (x, s) => { const g = x.createLinearGradient(0, 0, s, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#F4E3A0' : '#C39A38'); x.fillStyle = g; x.fillRect(0, 0, s, s); }],
  ['w-rainbow', 'וואשי קשת', (x, s) => { ['#E8532E', '#F6A21E', '#F3CB3C', '#6B8F71', '#35B8B0', '#2F5D8A', '#9C8CC8', '#D83A6E'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 40, 0, 40, s); }); }],
  ['w-leaf', 'וואשי עלים', (x, s) => { x.fillStyle = '#E4EFE3'; x.fillRect(0, 0, s, s); x.fillStyle = '#5C8A5E'; for (let yy = 10; yy < s; yy += 20) for (let xx = 10; xx < s; xx += 24) { x.save(); x.translate(xx, yy); x.rotate(((xx + yy) % 3) - 1); x.beginPath(); x.moveTo(0, -8); x.quadraticCurveTo(6, 0, 0, 8); x.quadraticCurveTo(-6, 0, 0, -8); x.fill(); x.restore(); } }],
  // each is a small sign repeated on a colour: [id, name, ground, ink, step across, step down, how to draw one at 0,0]
  ...[
    ['w-hearts', 'וואשי לבבות', '#FBE3E6', '#D83A6E', 24, 20, (x) => { x.beginPath(); x.moveTo(0, 6); x.bezierCurveTo(-10, -1, -5, -8, 0, -3); x.bezierCurveTo(5, -8, 10, -1, 0, 6); x.fill(); }],
    ['w-stars', 'וואשי כוכבים', '#26356B', '#F3CB3C', 24, 20, (x) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 - 1.57, r = i % 2 ? 2.8 : 6.5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); }],
    ['w-waves', 'וואשי גלים', '#DDEEF6', '#2F6F9F', 20, 10, (x) => { x.beginPath(); x.moveTo(-10, 0); x.quadraticCurveTo(-5, -7, 0, 0); x.quadraticCurveTo(5, 7, 10, 0); x.stroke(); }],
    ['w-lemons', 'וואשי לימונים', '#EAF4E2', '#E9B92E', 30, 20, (x) => { x.rotate(0.5); x.beginPath(); x.ellipse(0, 0, 8, 5.5, 0, 0, 7); x.fill(); x.fillStyle = '#5C8A5E'; x.beginPath(); x.ellipse(9, -3, 4, 1.9, -0.5, 0, 7); x.fill(); }],
    ['w-rain', 'וואשי טיפות', '#F4F1FA', '#7C6CB8', 18, 20, (x) => { x.beginPath(); x.moveTo(0, -6); x.quadraticCurveTo(6, 3, 0, 5); x.quadraticCurveTo(-6, 3, 0, -6); x.fill(); }],
    ['w-moon', 'וואשי ירח', '#2C2A3A', '#F4E9C4', 32, 20, (x) => { x.beginPath(); x.arc(0, 0, 7, 0.6, 5.2); x.arc(3, -1.5, 6, 4.9, 0.75, true); x.fill(); x.fillRect(14, 4, 2, 2); }],
    ['w-triangles', 'וואשי משולשים', '#FFF7EA', '#E8532E', 20, 20, (x) => { x.beginPath(); x.moveTo(0, -7); x.lineTo(8, 7); x.lineTo(-8, 7); x.fill(); }],
    ['w-daisy', 'וואשי חינניות', '#A9CBE8', '#FFFDF9', 30, 20, (x) => { for (let i = 0; i < 7; i++) { x.save(); x.rotate(i * 0.898); x.beginPath(); x.ellipse(0, -5.2, 2.1, 3.9, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#F3CB3C'; x.beginPath(); x.arc(0, 0, 2.6, 0, 7); x.fill(); }],
    ['w-cherry', 'וואשי דובדבנים', '#FFFDF9', '#C22B4A', 30, 20, (x) => { x.strokeStyle = '#5C8A5E'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(-5, 3); x.quadraticCurveTo(-3, -5, 3, -8); x.quadraticCurveTo(4, -3, 5, 2); x.stroke(); for (const u of [-5, 5]) { x.beginPath(); x.arc(u, 4, 3.8, 0, 7); x.fill(); } }],
    ['w-bee', 'וואשי דבורים', '#F6DE8D', '#1E1D1C', 36, 20, (x) => { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(-1, -6, 3, 5, -0.4, 0, 7); x.ellipse(4, -6, 3, 5, 0.4, 0, 7); x.fill(); x.fillStyle = '#E9A91E'; x.beginPath(); x.ellipse(0, 0, 8, 5, 0, 0, 7); x.fill(); x.fillStyle = '#1E1D1C'; for (const u of [-4, 0, 4]) x.fillRect(u - 1, -4.4, 2, 8.8); }],
    ['w-scallop', 'וואשי קשקשים', '#BFE6DF', '#2B9690', 20, 10, (x) => { x.beginPath(); x.arc(0, 0, 9, 0, Math.PI); x.stroke(); }],
    ['w-cross', 'וואשי איקסים', '#F0E4D2', '#6B4A2A', 16, 20, (x) => { x.beginPath(); x.moveTo(-4, -4); x.lineTo(4, 4); x.moveTo(4, -4); x.lineTo(-4, 4); x.stroke(); }],
  ].map(([id, name, ground, ink, dx, dy, one]) => [id, name, (x, s) => {
    x.fillStyle = ground; x.fillRect(0, 0, s, s); const nx = Math.round(s / dx), ny = Math.round(s / dy); // a whole number of them, so the pattern has no seam
    for (let j = 0; j <= ny; j++) for (let i = -1; i <= nx + 1; i++) { x.save(); x.translate((i + (j % 2) / 2) * (s / nx), j * (s / ny)); x.fillStyle = x.strokeStyle = ink; x.lineWidth = 1.8; x.lineCap = 'round'; one(x); x.restore(); }
  }]),
  ...[['w-plaid', 'וואשי סקוטי', '#B23A3A', ['rgba(30,46,74,.5)', 'rgba(255,246,220,.5)']], ['w-sorbet', 'וואשי סורבה', '#FFF3E8', ['rgba(244,182,198,.75)', 'rgba(169,221,210,.75)']]].map(([id, name, ground, cols]) => [id, name, (x, s) => { x.fillStyle = ground; x.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 40) { x.fillStyle = cols[0]; x.fillRect(i, 0, 14, s); x.fillRect(0, i, s, 14); x.fillStyle = cols[1]; x.fillRect(i + 24, 0, 5, s); x.fillRect(0, i + 24, s, 5); } }]),
  ['w-lace', 'וואשי תחרה', (x, s) => { x.fillStyle = 'rgba(255,253,249,.96)'; x.fillRect(0, 0, s, s); x.globalCompositeOperation = 'destination-out'; for (let y = 0; y <= s; y += 20) for (let i = 0; i <= s; i += 20) { for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(i + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 1.9, 0, 7); x.fill(); } x.beginPath(); x.arc(i + 10, y + 10, 2.6, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over'; }],
  ['w-ruler', 'וואשי סרגל', (x, s) => { x.fillStyle = '#F3CB3C'; x.fillRect(0, 0, s, s); x.fillStyle = INK; for (let y = 0; y < s; y += 40) for (let i = 0; i < s; i += 8) x.fillRect(i, y, 1.6, (i / 8) % 5 ? 9 : 17); }],
  ['w-masking', 'מסקינג טייפ', (x, s) => { x.fillStyle = 'rgba(236,222,186,.88)'; x.fillRect(0, 0, s, s); fibres(x, s, 500, '255,250,230', '150,125,80'); }],
];
// The papers by family, for the picker.
export const PAPER_FAMILIES = [
  ['נייר', ['kraft', 'black', 'tissue', 'vellum', 'graph', 'lined', 'ledger', 'corr', 'wood', 'denim']],
  ['מודפס', ['book', 'music', 'news', 'letter', 'map', 'magazine']],
  ['דוגמאות', ['napkin', 'liberty', 'leaves', 'terrazzo', 'gingham', 'gingham-b', 'polka', 'polka-y', 'stars', 'zigzag', 'wash-b', 'wash-p', 'wash-g', 'wash-s', 'gold']],
  ['וואשי', ['w-dots', 'w-stripe', 'w-plus', 'w-teal', 'w-grid', 'w-flowers', 'w-black', 'w-gold', 'w-rainbow', 'w-leaf', 'w-masking', 'w-hearts', 'w-stars', 'w-waves', 'w-lemons', 'w-rain', 'w-moon', 'w-triangles', 'w-daisy', 'w-cherry', 'w-bee', 'w-scallop', 'w-cross', 'w-plaid', 'w-sorbet', 'w-lace', 'w-ruler']],
];
// Shapes for the punch, each a path inside a d x d box.
export const PUNCHES = [['circle', 'עיגול'], ['heart', 'לב'], ['star', 'כוכב'], ['hex', 'משושה'], ['scallop', 'עיגול מסולסל'], ['square', 'ריבוע'], ['tag', 'תגית'], ['leaf', 'עלה'], ['arch', 'קשת'], ['oval', 'אליפסה'], ['cloud', 'ענן'], ['flower', 'פרח'], ['diamond', 'מעוין'], ['drop', 'טיפה'], ['house', 'בית'], ['moon', 'ירח'], ['stamp', 'בול'], ['ticket', 'כרטיס'], ['bfly', 'פרפר'], ['burst', 'פיצוץ'], ['bubble', 'בועת דיבור'], ['blob', 'כתם'], ['tri', 'משולש']];
export function punchPath(shape, d, o = 0) {
  const p = new Path2D(), c = o + d / 2, r = d / 2, P = (x, y) => [o + x * d, o + y * d];
  if (shape === 'heart') { p.moveTo(...P(0.5, 0.95)); p.bezierCurveTo(...P(-0.15, 0.55), ...P(0.05, 0.02), ...P(0.5, 0.3)); p.bezierCurveTo(...P(0.95, 0.02), ...P(1.15, 0.55), ...P(0.5, 0.95)); }
  else if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = -1.5708 + i * 0.6283, rr = i % 2 ? r * 0.46 : r; p[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rr, c + Math.sin(a) * rr); } p.closePath(); }
  else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = i * 1.0472; p[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + Math.sin(a) * r); } p.closePath(); }
  else if (shape === 'scallop') { for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.2832, a2 = a - 6.2832 / 28; if (i) p.quadraticCurveTo(c + Math.cos(a2) * r * 1.04, c + Math.sin(a2) * r * 1.04, c + Math.cos(a) * r * 0.86, c + Math.sin(a) * r * 0.86); else p.moveTo(c + r * 0.86, c); } p.closePath(); }
  else if (shape === 'square') p.roundRect(o + d * 0.06, o + d * 0.06, d * 0.88, d * 0.88, d * 0.05);
  else if (shape === 'tag') { [[0.3, 0.02], [0.7, 0.02], [0.86, 0.22], [0.86, 0.98], [0.14, 0.98], [0.14, 0.22]].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](...P(x, y))); p.closePath(); p.moveTo(...P(0.56, 0.16)); p.arc(...P(0.5, 0.16), d * 0.06, 0, 7, true); }
  else if (shape === 'leaf') { p.moveTo(...P(0.5, 0.02)); p.quadraticCurveTo(...P(1.05, 0.5), ...P(0.5, 0.98)); p.quadraticCurveTo(...P(-0.05, 0.5), ...P(0.5, 0.02)); }
  else if (shape === 'arch') { p.moveTo(...P(0.12, 0.98)); p.lineTo(...P(0.12, 0.42)); p.arc(c, o + d * 0.42, d * 0.38, Math.PI, 0); p.lineTo(...P(0.88, 0.98)); p.closePath(); }
  else if (shape === 'oval') p.ellipse(c, c, r * 0.76, r, 0, 0, 7);
  else if (shape === 'cloud') { p.moveTo(...P(0.22, 0.8)); p.bezierCurveTo(...P(-0.06, 0.78), ...P(-0.03, 0.42), ...P(0.2, 0.44)); p.bezierCurveTo(...P(0.2, 0.12), ...P(0.6, 0.08), ...P(0.66, 0.34)); p.bezierCurveTo(...P(0.86, 0.24), ...P(0.98, 0.42), ...P(0.88, 0.52)); p.bezierCurveTo(...P(1.06, 0.6), ...P(0.98, 0.82), ...P(0.8, 0.8)); p.closePath(); }
  else if (shape === 'flower') { for (let i = 0; i <= 96; i++) { const a = (i / 96) * 6.2832, rr = r * (0.76 + 0.24 * Math.cos(a * 6)); p[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rr, c + Math.sin(a) * rr); } p.closePath(); }
  else if (shape === 'diamond') { [[0.5, 0], [0.9, 0.5], [0.5, 1], [0.1, 0.5]].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](...P(x, y))); p.closePath(); }
  else if (shape === 'drop') { p.moveTo(...P(0.5, 0.01)); p.bezierCurveTo(...P(0.6, 0.25), ...P(0.87, 0.45), ...P(0.87, 0.64)); p.bezierCurveTo(...P(0.87, 1.11), ...P(0.13, 1.11), ...P(0.13, 0.64)); p.bezierCurveTo(...P(0.13, 0.45), ...P(0.4, 0.25), ...P(0.5, 0.01)); }
  else if (shape === 'house') { [[0.5, 0.02], [0.98, 0.42], [0.86, 0.42], [0.86, 0.98], [0.14, 0.98], [0.14, 0.42], [0.02, 0.42]].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](...P(x, y))); p.closePath(); }
  else if (shape === 'moon') { p.moveTo(...P(0.68, 0.03)); p.bezierCurveTo(...P(-0.02, -0.05), ...P(-0.02, 1.05), ...P(0.68, 0.97)); p.bezierCurveTo(...P(0.28, 0.8), ...P(0.28, 0.2), ...P(0.68, 0.03)); }
  else if (shape === 'stamp') { // a postage stamp: a row of small bites on every side
    const n = 8, g = 0.9 / n; p.moveTo(...P(0.05, 0.05));
    for (const [x, y, ux, uy, a] of [[0.05, 0.05, 1, 0, Math.PI], [0.95, 0.05, 0, 1, -Math.PI / 2], [0.95, 0.95, -1, 0, 0], [0.05, 0.95, 0, -1, Math.PI / 2]]) for (let i = 0; i < n; i++) { const q = (i + 0.5) * g; p.arc(o + (x + ux * q) * d, o + (y + uy * q) * d, d * g * 0.3, a, a - Math.PI, true); }
    p.closePath();
  } else if (shape === 'ticket') { p.moveTo(...P(0, 0.2)); p.lineTo(...P(1, 0.2)); p.lineTo(...P(1, 0.4)); p.arc(o + d, c, d * 0.1, -Math.PI / 2, Math.PI / 2, true); p.lineTo(...P(1, 0.8)); p.lineTo(...P(0, 0.8)); p.lineTo(...P(0, 0.6)); p.arc(o, c, d * 0.1, Math.PI / 2, -Math.PI / 2, true); p.closePath(); }
  else if (shape === 'bfly') { p.moveTo(...P(0.5, 0.32)); p.bezierCurveTo(...P(0.62, -0.08), ...P(1.12, 0.06), ...P(0.96, 0.4)); p.bezierCurveTo(...P(0.92, 0.52), ...P(0.8, 0.54), ...P(0.72, 0.55)); p.bezierCurveTo(...P(1.0, 0.66), ...P(0.8, 1.08), ...P(0.5, 0.74)); p.bezierCurveTo(...P(0.2, 1.08), ...P(0, 0.66), ...P(0.28, 0.55)); p.bezierCurveTo(...P(0.2, 0.54), ...P(0.08, 0.52), ...P(0.04, 0.4)); p.bezierCurveTo(...P(-0.12, 0.06), ...P(0.38, -0.08), ...P(0.5, 0.32)); }
  else if (shape === 'burst') { for (let i = 0; i < 32; i++) { const a = i * 0.19635, rr = i % 2 ? r * 0.78 : r; p[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rr, c + Math.sin(a) * rr); } p.closePath(); }
  else if (shape === 'bubble') { const k = 0.2; p.moveTo(...P(0.02 + k, 0.08)); p.arcTo(...P(0.98, 0.08), ...P(0.98, 0.74), d * k); p.arcTo(...P(0.98, 0.74), ...P(0.02, 0.74), d * k); p.lineTo(...P(0.46, 0.74)); p.lineTo(...P(0.2, 0.97)); p.lineTo(...P(0.24, 0.74)); p.arcTo(...P(0.02, 0.74), ...P(0.02, 0.08), d * k); p.arcTo(...P(0.02, 0.08), ...P(0.98, 0.08), d * k); p.closePath(); }
  else if (shape === 'blob') { for (let i = 0; i <= 80; i++) { const a = (i / 80) * 6.2832, rr = r * (0.84 + 0.1 * Math.sin(a * 3 + 0.6) + 0.06 * Math.sin(a * 5 + 2)); p[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rr, c + Math.sin(a) * rr); } p.closePath(); }
  else if (shape === 'tri') { p.moveTo(...P(0.5, 0.06)); p.lineTo(...P(0.98, 0.92)); p.lineTo(...P(0.02, 0.92)); p.closePath(); }
  else p.arc(c, c, r, 0, 7);
  return p;
}
let papers;
export function getPapers() {
  if (!papers) papers = PAPER_DEFS.map(([id, name, fn]) => { let t; return { id, name, get tile() { return t || (t = tile(fn)); } }; }); // each sheet is made when it is first needed
  return papers;
}

// ---------- stencils: white = hole (paint goes through) ----------
function hex(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; x[i ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath(); x.fill(); }
const STENCIL_DEFS = [
  ['bubbles', 'בועות', (x) => {
    const placed = [];
    for (let i = 0; i < 2600 && placed.length < 420; i++) {
      const r = Math.random() < 0.15 ? rnd(36, 62) : rnd(9, 28), cx = rnd(W), cy = rnd(H);
      if (placed.every((p) => Math.hypot(p[0] - cx, p[1] - cy) > p[2] + r + 5)) { placed.push([cx, cy, r]); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    }
  }],
  ['honey', 'כוורת', (x) => { const r = 30, dx = r * Math.sqrt(3) + 7, dy = r * 1.5 + 6; for (let row = 0, y = 0; y < H + r; row++, y += dy) for (let xx = (row % 2) * dx / 2; xx < W + r; xx += dx) hex(x, xx, y, r); }],
  ['bricks', 'לבנים', (x) => { const bw = 96, bh = 44, g = 10; for (let row = 0, y = 6; y < H; row++, y += bh + g) for (let xx = (row % 2 ? -bw / 2 : 0); xx < W; xx += bw + g) { x.beginPath(); x.roundRect(xx, y, bw, bh, 6); x.fill(); } }],
  ['dots', 'נקודות', (x) => { for (let row = 0, y = 18; y < H; row++, y += 30) for (let xx = (row % 2) * 17 + 14; xx < W; xx += 34) { x.beginPath(); x.arc(xx, y, 9, 0, 7); x.fill(); } }],
  ['lattice', 'סורג', (x) => { x.lineWidth = 16; x.lineCap = 'round'; for (let i = -H; i < W + H; i += 70) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); x.beginPath(); x.moveTo(i + H, 0); x.lineTo(i, H); x.stroke(); } }],
  ['fern', 'ענף עלים', (x) => {
    x.lineWidth = 14; x.lineCap = 'round';
    const branch = (bx, by, len, tilt) => {
      x.save(); x.translate(bx, by); x.rotate(tilt);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -len); x.stroke();
      const n = Math.floor(len / 95);
      for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
        x.save(); x.translate(0, -i * 92 + 20); x.rotate(side * 0.95);
        x.beginPath(); x.ellipse(0, -62, 34, 62, 0, 0, 7); x.fill(); x.restore();
      }
      x.beginPath(); x.ellipse(0, -len - 50, 34, 62, 0, 0, 7); x.fill();
      x.restore();
    };
    branch(300, 1360, 1050, -0.06); branch(760, 1380, 760, 0.1);
  }],
  ['flowers', 'פרחים', (x) => { for (let row = 0, y = 70; y < H + 60; row++, y += 122) for (let xx = (row % 2) * 72 + 20; xx < W + 60; xx += 144) { for (let i = 0; i < 6; i++) { x.save(); x.translate(xx, y); x.rotate(i * 1.0472 + row); x.beginPath(); x.ellipse(0, -33, 13, 23, 0, 0, 7); x.fill(); x.restore(); } x.beginPath(); x.arc(xx, y, 7, 0, 7); x.fill(); } }],
  ['hearts', 'לבבות', (x) => { for (let row = 0, y = 20; y < H; row++, y += 84) for (let xx = (row % 2) * 48 - 20; xx < W; xx += 96) { x.save(); x.translate(xx, y); x.fill(punchPath('heart', 62)); x.restore(); } }],
  ['stars', 'כוכבים', (x) => { for (let row = 0, y = 14; y < H; row++, y += 88) for (let xx = (row % 2) * 50 - 20; xx < W; xx += 100) { const d = (row + Math.round(xx / 50)) % 3 ? 66 : 36; x.save(); x.translate(xx + (66 - d) / 2, y + (66 - d) / 2); x.fill(punchPath('star', d)); x.restore(); } }],
  ['waves', 'גלים', (x) => { x.lineWidth = 15; x.lineCap = 'round'; for (let y = 24; y < H + 20; y += 42) { x.beginPath(); for (let xx = -40; xx <= W + 40; xx += 8) x[xx === -40 ? 'moveTo' : 'lineTo'](xx, y + Math.sin(xx / 27) * 13); x.stroke(); } }],
  ['scales', 'קשקשים', (x) => { x.lineWidth = 11; for (let row = 0, y = 0; y < H + 50; row++, y += 42) for (let xx = (row % 2) * 45; xx < W + 50; xx += 90) { x.beginPath(); x.arc(xx, y, 36, 0.08, Math.PI - 0.08); x.stroke(); x.beginPath(); x.arc(xx, y, 15, 0, Math.PI); x.fill(); } }],
  ['tiles', 'אריחים', (x) => { for (let y = 60; y < H + 60; y += 120) for (let xx = 60; xx < W + 60; xx += 120) { x.save(); x.translate(xx, y); for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, -8); x.quadraticCurveTo(24, -28, 0, -50); x.quadraticCurveTo(-24, -28, 0, -8); x.fill(); x.beginPath(); x.moveTo(54, -54); x.lineTo(24, -54); x.quadraticCurveTo(28, -28, 54, -24); x.fill(); } x.restore(); } }],
  ['script', 'אותיות', (x) => { x.font = '700 104px Karantina, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = 'אבגדהוזחטיכלמנסעפצקרשתABCDEFGHKMNRSTWXYZ'; let i = 0; for (let y = 50; y < H + 40; y += 92) for (let xx = 40; xx < W; xx += 76) x.fillText(L[(i++ * 7) % L.length], xx, y); }],
  ['nums', 'מספרים', (x) => { x.font = '700 92px Assistant, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let i = 0; for (let y = 46; y < H + 40; y += 84) for (let xx = 40; xx < W; xx += 72) x.fillText(String((i++ * 7 + 3) % 10), xx, y); }],
  ['rays', 'קרניים', (x) => { for (let i = 0; i < 40; i++) { const a = i * 0.15708; x.beginPath(); x.moveTo(500 + Math.cos(a) * 90, 700 + Math.sin(a) * 90); x.lineTo(500 + Math.cos(a - 0.045) * 1300, 700 + Math.sin(a - 0.045) * 1300); x.lineTo(500 + Math.cos(a + 0.045) * 1300, 700 + Math.sin(a + 0.045) * 1300); x.fill(); } x.beginPath(); x.arc(500, 700, 64, 0, 7); x.fill(); }],
  ['mandala', 'מנדלה', (x) => { x.translate(500, 700); for (const [n, d, a, b] of [[8, 70, 16, 42], [12, 165, 21, 46], [16, 275, 23, 50], [20, 395, 27, 58], [28, 530, 27, 62], [36, 680, 27, 66], [44, 830, 27, 66]]) for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * 6.2832); x.beginPath(); x.ellipse(0, -d, a, b, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, -d - b - 12, 6, 0, 7); x.fill(); x.restore(); } x.beginPath(); x.arc(0, 0, 20, 0, 7); x.fill(); }],
  ['check', 'שחמט', (x) => { for (let r = 0; r * 56 < H; r++) for (let i = r % 2; i * 56 < W; i += 2) x.fillRect(i * 56 + 3, r * 56 + 3, 50, 50); }],
  ['net', 'רשת', (x) => { for (let y = 6; y < H; y += 46) for (let xx = 6; xx < W; xx += 46) x.fillRect(xx, y, 34, 34); }],
  ['stripes', 'פסים', (x) => { for (let y = 20; y < H; y += 64) { x.beginPath(); x.roundRect(30, y, W - 60, 30, 15); x.fill(); } }],
];
// The same stencil every time it is made, though its bubbles fall at random.
function steady(fn) { const real = Math.random; let n = 7; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; try { fn(); } finally { Math.random = real; } }
let inHand = null; // only the stencil in use is kept at full size: each is as large as a page
export const STENCILS = STENCIL_DEFS.map(([id, name]) => ({ id, name }));
export function getStencil(id) {
  if (!inHand || inHand.id !== id) {
    const def = STENCIL_DEFS.find((d) => d[0] === id); if (!def) return null;
    const mask = mk(), x = mask.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; steady(() => def[2](x));
    const sheet = mk(), s = sheet.getContext('2d');
    s.fillStyle = 'rgba(108,120,134,.34)'; s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = 'destination-out'; s.drawImage(mask, 0, 0);
    inHand = { id, mask, sheet };
  }
  return inHand;
}
const stencilUrls = new Map();
export function stencilThumb(id) { // drawn small from the start, as the address of a picture
  if (!stencilUrls.has(id)) {
    const size = 112, k = size / 300, hole = mk(size, size), x = hole.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.scale(k, k); const at = { mandala: [350, 550], rays: [350, 550], fern: [30, 450] }[id] || [250, 450]; x.translate(-at[0], -at[1]);
    const def = STENCIL_DEFS.find((d) => d[0] === id); steady(() => def[2](x));
    const c = mk(size, size), y = c.getContext('2d'); y.fillStyle = '#8D8698'; y.fillRect(0, 0, size, size); y.globalCompositeOperation = 'destination-out'; y.drawImage(hole, 0, 0);
    stencilUrls.set(id, c.toDataURL());
  }
  return stencilUrls.get(id);
}

// ---------- stamps: paths in a 100 x 100 box ----------
export const STAMPS = [
  { id: 'sprig', name: 'ענף', fill: 'M48 96 C 46 70 48 44 52 8 L 55 8 C 52 44 51 70 53 96 Z M50 78 C 30 74 22 60 24 48 C 40 52 49 64 50 78 Z M51 60 C 70 55 79 42 78 30 C 62 34 52 46 51 60 Z M50 44 C 34 40 28 28 30 18 C 43 22 50 32 50 44 Z M52 28 C 64 24 70 14 68 5 C 58 9 52 18 52 28 Z' },
  { id: 'poppy', name: 'פרג', stroke: 'M50 98 C 48 76 52 58 56 44 M56 44 C 30 40 22 16 38 4 C 52 0 72 2 82 14 C 88 34 76 44 56 44 Z M56 44 L 40 8 M56 44 L 56 4 M56 44 L 72 7 M56 44 L 84 20', w: 4 },
  { id: 'seeds', name: 'זרעים', stroke: 'M50 98 C 48 70 44 50 30 30 M48 74 C 60 60 68 50 74 34 M46 58 C 40 50 30 48 20 50', w: 3.5, fill: 'M30 30 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M74 34 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M20 50 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M44 16 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M84 18 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0' },
  { id: 'ring', name: 'טבעת', stroke: 'M50 8 a42 42 0 1 0 0.1 0 Z', w: 9 },
  { id: 'dot', name: 'עיגול', fill: 'M50 6 a44 44 0 1 0 0.1 0 Z' },
  { id: 'fernst', name: 'שרך', fill: 'M48 98 L 52 98 L 53 6 L 47 6 Z M50 84 L 14 66 L 18 60 L 50 74 Z M50 84 L 86 66 L 82 60 L 50 74 Z M50 64 L 18 46 L 22 40 L 50 54 Z M50 64 L 82 46 L 78 40 L 50 54 Z M50 44 L 24 28 L 28 22 L 50 34 Z M50 44 L 76 28 L 72 22 L 50 34 Z M50 26 L 34 14 L 38 9 L 50 17 Z M50 26 L 66 14 L 62 9 L 50 17 Z' },
  { id: 'tree', name: 'עץ', fill: 'M50 4 L 70 30 H 60 L 80 56 H 66 L 88 84 H 12 L 34 56 H 20 L 40 30 H 30 Z M45 84 h10 v14 h-10 z' },
  { id: 'star', name: 'כוכב', fill: 'M50 4 l12 30 32 3 -24 21 8 32 -28 -17 -28 17 8 -32 -24 -21 32 -3 z' },
  { id: 'heart', name: 'לב', fill: 'M50 92 C 8 62 6 22 28 14 C 40 10 48 18 50 26 C 52 18 60 10 72 14 C 94 22 92 62 50 92 Z' },
  { id: 'bird', name: 'ציפור', fill: 'M8 62 C 10 36 34 22 58 28 L 92 18 L 78 40 C 86 62 68 82 42 84 C 22 84 8 76 8 62 Z M40 84 l-4 12 h5 l5 -12 z' },
  { id: 'leaf1', name: 'עלה', fill: 'M50 96 C 8 70 12 26 50 4 C 88 26 92 70 50 96 Z M48 90 L48 60 L30 46 L32 43 L48 54 L48 38 L36 28 L38 25 L48 33 L48 14 L52 14 L52 33 L62 25 L64 28 L52 38 L52 54 L68 43 L70 46 L52 60 L52 90 Z' },
  { id: 'daisy', name: 'חיננית', fill: 'M50 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 M50 35 C 38 26 40 6 50 4 C 60 6 62 26 50 35 Z M50 65 C 38 74 40 94 50 96 C 60 94 62 74 50 65 Z M35 50 C 26 62 6 60 4 50 C 6 40 26 38 35 50 Z M65 50 C 74 62 94 60 96 50 C 94 40 74 38 65 50 Z M39.4 39.4 C 24 42 13 26 17 17 C 26 13 42 24 39.4 39.4 Z M60.6 39.4 C 76 42 87 26 83 17 C 74 13 58 24 60.6 39.4 Z M39.4 60.6 C 24 58 13 74 17 83 C 26 87 42 76 39.4 60.6 Z M60.6 60.6 C 76 58 87 74 83 83 C 74 87 58 76 60.6 60.6 Z' },
  { id: 'tulip', name: 'צבעוני', fill: 'M48 50 H52 V98 H48 Z M50 52 C 28 52 24 28 30 8 L41 22 L50 4 L59 22 L70 8 C 76 28 72 52 50 52 Z M48 92 C 26 88 22 70 24 60 C 40 64 48 78 48 92 Z M52 92 C 74 88 78 70 76 60 C 60 64 52 78 52 92 Z' },
  { id: 'mush', name: 'פטרייה', fill: 'M6 54 C 8 20 34 8 50 8 C 66 8 92 20 94 54 Z M38 58 H62 C 60 72 64 84 68 94 H32 C 36 84 40 72 38 58 Z M32 34 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M58 24 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M74 42 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0' },
  { id: 'butter', name: 'פרפר', fill: 'M48 30 C 40 4 6 4 6 26 C 6 44 28 50 46 50 C 24 52 14 64 20 78 C 28 92 46 78 48 58 Z M52 30 C 60 4 94 4 94 26 C 94 44 72 50 54 50 C 76 52 86 64 80 78 C 72 92 54 78 52 58 Z', stroke: 'M50 28 V80 M50 28 L42 12 M50 28 L58 12', w: 3 },
  { id: 'cat', name: 'חתול', fill: 'M20 92 C 16 62 24 48 34 42 L30 12 L44 24 H56 L70 12 L66 42 C 76 48 84 62 80 92 Z M40 32 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M60 32 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 38 l-4 -3 h8 z' },
  { id: 'fish', name: 'דג', fill: 'M4 50 C 18 24 50 20 70 44 L94 24 V76 L70 56 C 50 80 18 76 4 50 Z M24 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0' },
  { id: 'moon1', name: 'ירח', fill: 'M66 6 C 12 2 2 82 52 95 C 66 98 80 92 88 82 C 40 88 34 28 66 6 Z' },
  { id: 'sun1', name: 'שמש', fill: 'M50 30 a20 20 0 1 0 0.1 0 Z', stroke: 'M50 5 V18 M50 82 V95 M5 50 H18 M82 50 H95 M18 18 L28 28 M72 72 L82 82 M82 18 L72 28 M28 72 L18 82', w: 6 },
  { id: 'cloud1', name: 'ענן', fill: 'M26 80 C 2 80 2 48 24 48 C 24 20 62 16 68 42 C 94 38 100 78 74 80 Z' },
  { id: 'cup1', name: 'כוס קפה', fill: 'M14 38 H74 V46 C 94 44 96 74 71 74 C 68 86 60 90 54 90 H34 C 22 90 14 76 14 38 Z M74 54 V67 C 85 67 85 54 74 54 Z', stroke: 'M32 28 C 26 20 38 16 32 7 M46 28 C 40 20 52 16 46 7 M60 28 C 54 20 66 16 60 7', w: 4 },
  { id: 'feather', name: 'נוצה', fill: 'M20 96 L24 98 L34 78 C 74 74 92 38 88 4 C 48 8 22 38 28 74 Z M32 70 L74 20 L36 72 Z M40 52 L36 40 L44 47 Z M54 60 L68 60 L58 54 Z' },
  { id: 'arrow1', name: 'חץ', stroke: 'M8 50 H88 M66 28 L90 50 L66 72 M8 50 L20 38 M8 50 L20 62 M20 50 L32 38 M20 50 L32 62', w: 6 },
  { id: 'spiral', name: 'ספירלה', stroke: 'M50 50 C 54 44 62 50 58 58 C 52 68 36 62 36 48 C 36 32 56 26 68 36 C 84 50 76 78 52 80 C 24 82 12 54 22 34 C 32 14 58 8 76 18', w: 6 },
  { id: 'wave1', name: 'גלים', stroke: 'M4 30 C 14 14 24 14 34 30 C 44 46 54 46 64 30 C 74 14 84 14 96 30 M4 54 C 14 38 24 38 34 54 C 44 70 54 70 64 54 C 74 38 84 38 96 54 M4 78 C 14 62 24 62 34 78 C 44 94 54 94 64 78 C 74 62 84 62 96 78', w: 6 },
  { id: 'grid1', name: 'נקודות', fill: [14, 38, 62, 86].flatMap((y) => [14, 38, 62, 86].map((x) => `M${x} ${y} m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0`)).join(' ') },
  { id: 'lace1', name: 'עיגול תחרה', stroke: 'M50 22 a28 28 0 1 0 0.1 0 Z', w: 5, fill: Array.from({ length: 16 }, (_, i) => { const x = 50 + Math.cos(i * 0.3927) * 41, y = 50 + Math.sin(i * 0.3927) * 41; return `M${x.toFixed(1)} ${y.toFixed(1)} m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0`; }).join(' ') + ' M50 38 a12 12 0 1 0 0.1 0 Z' },
  { id: 'bike', name: 'אופניים', stroke: 'M24 48 a18 18 0 1 0 0.1 0 Z M76 48 a18 18 0 1 0 0.1 0 Z M24 66 L40 40 H66 L48 66 H24 M48 66 L38 32 H30 M66 40 L76 66 M66 40 L62 28 H74', w: 4 },
  { id: 'crown', name: 'כתר', fill: 'M10 84 L4 28 L28 50 L50 12 L72 50 L96 28 L90 84 Z M18 70 H82 V76 H18 Z' },
  { id: 'eye', name: 'עין', fill: 'M4 54 C 26 20 74 20 96 54 C 74 86 26 86 4 54 Z M50 34 a20 20 0 1 0 0.1 0 Z M50 44 a10 10 0 1 0 0.1 0 Z', stroke: 'M22 28 L14 16 M40 20 L36 6 M60 20 L64 6 M78 28 L86 16', w: 4 },
];
export function stampCanvas(stamp, size, color) {
  const pad = Math.ceil(size * 0.08), c = mk(size + pad * 2, size + pad * 2), x = c.getContext('2d');
  x.translate(pad, pad); x.scale(size / 100, size / 100);
  x.fillStyle = color; x.strokeStyle = color; x.lineCap = 'round'; x.lineJoin = 'round';
  if (stamp.fill) x.fill(new Path2D(stamp.fill), 'evenodd');
  if (stamp.stroke) { x.lineWidth = stamp.w || 4; x.stroke(new Path2D(stamp.stroke)); }
  // An ink pad never prints evenly: the ink breaks up on the paper tooth, one side
  // gets less pressure, and a few patches barely touch.
  x.setTransform(1, 0, 0, 1, 0, 0);
  knock(x, 'inkpad', Math.floor(rnd(500)), Math.floor(rnd(500)));
  x.globalCompositeOperation = 'destination-out';
  const ang = rnd(6.283), g = x.createLinearGradient(c.width / 2 - Math.cos(ang) * size / 2, c.height / 2 - Math.sin(ang) * size / 2, c.width / 2 + Math.cos(ang) * size / 2, c.height / 2 + Math.sin(ang) * size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${rnd(0.15, 0.45)})`);
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 4; i++) { x.globalAlpha = rnd(0.15, 0.4); x.beginPath(); x.ellipse(rnd(c.width), rnd(c.height), rnd(size * 0.06, size * 0.2), rnd(size * 0.03, size * 0.08), rnd(3), 0, 7); x.fill(); }
  return c;
}
const stampUrls = new Map();
export function stampThumb(stamp, size = 88) {
  if (stampUrls.has(stamp.id)) return stampUrls.get(stamp.id);
  const c = mk(size, size), x = c.getContext('2d');
  x.scale(size / 100, size / 100); x.fillStyle = INK; x.strokeStyle = INK; x.lineCap = 'round'; x.lineJoin = 'round';
  if (stamp.fill) x.fill(new Path2D(stamp.fill), 'evenodd');
  if (stamp.stroke) { x.lineWidth = stamp.w || 4; x.stroke(new Path2D(stamp.stroke)); }
  stampUrls.set(stamp.id, c.toDataURL()); return stampUrls.get(stamp.id);
}

// ---------- text pieces ----------
export const TEXT_STYLES = [
  { id: 'hand', name: 'כתב יד', font: '600 64px "Playpen Sans Hebrew", cursive', color: INK },
  { id: 'stamp', name: 'אותיות חותמת', font: '700 120px Karantina, sans-serif', color: INK, spacing: 10, patchy: true },
  { id: 'cut', name: 'מילה גזורה', font: '700 54px Assistant, sans-serif', color: INK, bg: '#F3E9D2', pad: 22 },
  { id: 'sticker', name: 'מדבקה', font: '700 72px Karantina, sans-serif', color: INK, bg: '#F4B6C6', pad: 26, round: true, border: '#FFFFFF' },
  { id: 'type', name: 'מכונת כתיבה', font: '56px "Courier New", monospace', color: '#2E2C2A', bg: '#FFFDF9', pad: 18 },
];
export function textCanvas(text, style, color) {
  const probe = mk(10, 10).getContext('2d'); probe.font = style.font;
  const spacing = style.spacing || 0;
  const m = probe.measureText(text), size = parseInt(style.font.match(/(\d+)px/)[1], 10);
  const pad = style.pad || 10, tw = Math.ceil(m.width + spacing * text.length), th = Math.ceil(size * 1.25);
  const c = mk(tw + pad * 2 + 12, th + pad * 2 + 12), x = c.getContext('2d');
  x.translate(6, 6);
  if (style.bg) {
    x.save(); x.shadowColor = 'rgba(40,30,20,.3)'; x.shadowBlur = 6; x.shadowOffsetY = 2;
    x.fillStyle = style.border || style.bg; x.beginPath(); x.roundRect(0, 0, tw + pad * 2, th + pad * 2, style.round ? (th + pad * 2) / 2 : 3); x.fill(); x.restore();
    if (style.border) { x.fillStyle = style.bg; x.beginPath(); x.roundRect(7, 7, tw + pad * 2 - 14, th + pad * 2 - 14, style.round ? (th + pad * 2) / 2 : 3); x.fill(); }
  }
  x.font = style.font; x.fillStyle = style.bg ? style.color : (color || style.color); x.textBaseline = 'middle'; x.direction = isRtl() ? 'rtl' : 'ltr'; x.textAlign = 'center';
  if (spacing && 'letterSpacing' in x) x.letterSpacing = spacing + 'px';
  x.fillText(text, pad + tw / 2, pad + th / 2 + size * 0.04);
  if (style.patchy) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < c.width * c.height / 70; i++) { x.globalAlpha = rnd(0.3, 1); const r = rnd(0.8, 2.6); x.fillRect(rnd(c.width), rnd(c.height), r, r); }
  }
  return c;
}
