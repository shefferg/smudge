// What is on the page after each step of each workshop, as a list of things done with the real tools.
// Only workshops/make.html reads this, to make the step pictures; the app itself never loads it.
// Page units: 1000 wide, 1400 high.
const wave = (x0, y0, x1, y1, n = 8, amp = 14) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + Math.sin(i * 1.7) * amp]);
const blob = (cx, cy, rx, ry, n = 12) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 6.283) * rx * (0.88 + 0.14 * Math.sin(i * 2.3)), cy + Math.sin((i / n) * 6.283) * ry * (0.9 + 0.12 * Math.cos(i * 1.9))]);
const dabs = (pts) => pts.map(([x, y]) => ['stroke', 'sponge', null, 60, [[x, y], [x + 26, y + 18], [x - 10, y + 30], [x + 20, y - 12]]]);
export const OPS = {
  bg: [
    [['stroke', 'roller', '#35B8B0', 150, wave(120, 260, 900, 220)], ['stroke', 'roller', '#35B8B0', 150, wave(880, 520, 140, 560)], ['stroke', 'roller', '#35B8B0', 150, wave(150, 860, 860, 900)]],
    [['stroke', 'roller', '#F4B6C6', 140, wave(200, 380, 820, 700)], ['stroke', 'roller', '#F4B6C6', 140, wave(160, 1080, 880, 1180)]],
    [...[[170, 190], [270, 250], [170, 320], [300, 150], [760, 1130], [850, 1210], [730, 1250], [860, 1090]].map(([x, y]) => ['stroke', 'sponge', '#26356B', 70, [[x, y], [x + 40, y + 24], [x - 14, y + 44], [x + 30, y - 16], [x + 60, y + 50]], 'honey'])],
    [['stamp', 'sprig', '#26356B', 300, 760, 330, 0.3], ['stamp', 'sprig', '#26356B', 250, 250, 1110, -0.5], ['stamp', 'sprig', '#26356B', 210, 640, 470, 0.9]],
    [['text', 'היום', 'stamp', '#1E1D1C', 470, 740, 1.5, -0.05]],
  ],
  collage: [
    [['paper', 'book', blob(430, 520, 300, 330), true]],
    [['paper', 'liberty', blob(640, 820, 230, 250), true]],
    [['tape', 'w-stripe', [150, 300], [640, 230], 62], ['tape', 'w-stripe', [520, 1090], [900, 1040], 62]],
    [['sticker', 'flower', 300, 860, 1.25, -0.2], ['sticker', 'cup', 730, 430, 1.05, 0.15]],
    [['text', 'רגע קטן של שקט', 'type', '#2E2C2A', 440, 560, 0.95, -0.04]],
  ],
  frames: [
    [['line', 'bold', '#1E1D1C', 9, [125, 375], [875, 375]]],
    [['line', 'bold', '#1E1D1C', 9, [875, 375], [875, 1125]], ['line', 'bold', '#1E1D1C', 9, [875, 1125], [125, 1125]], ['line', 'bold', '#1E1D1C', 9, [125, 1125], [125, 375]]],
    [...[525, 675, 825, 975].map((y) => ['line', 'liner', '#1E1D1C', 3, [125, y], [875, y]]), ['line', 'liner', '#1E1D1C', 3, [375, 375], [375, 1125]]],
    [['tape', 'w-masking', [210, 262], [790, 250], 84]],
    [['text', 'השבוע שלי', 'hand', '#1E1D1C', 500, 256, 1.05, -0.02]],
  ],
  thanks: [
    [['stroke', 'water', '#F4B6C6', 120, blob(380, 470, 200, 190)], ['stroke', 'water', '#F4B6C6', 120, blob(390, 480, 110, 100)], ['stroke', 'water', '#F4B6C6', 110, wave(250, 470, 520, 480, 5, 40)]],
    [['stroke', 'water', '#F3CB3C', 120, blob(640, 640, 190, 180)], ['stroke', 'water', '#F3CB3C', 110, blob(650, 650, 100, 90)], ['stroke', 'water', '#F3CB3C', 100, wave(520, 640, 760, 650, 5, 36)]],
    [['stamp', 'sprig', '#6B8F71', 330, 220, 300, -0.5], ['stamp', 'sprig', '#6B8F71', 290, 820, 400, 0.6], ['stamp', 'sprig', '#6B8F71', 260, 170, 760, -1.1], ['stamp', 'sprig', '#6B8F71', 240, 850, 880, 1.2]],
    [['paper', 'vellum', blob(500, 1040, 330, 190, 14), true]],
    [['text', 'קפה עם חברה', 'hand', '#1E1D1C', 500, 970, 0.78, -0.03], ['text', 'שמש בחלון', 'hand', '#1E1D1C', 480, 1045, 0.78, 0.02], ['text', 'סיימתי ספר', 'hand', '#1E1D1C', 510, 1120, 0.78, -0.01]],
  ],
};
