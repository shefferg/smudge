// The opening screen: what Smudge is, and the thought behind it. Shown once by itself, and always from the About tab.
import { h, svg } from './ui.js';
import { tr } from './i18n.js';
import { DAYS } from './planner.js';
import { LOCK } from './lock.js';

const SEEN = 'smudge-welcomed';
export const firstTime = () => { try { return !localStorage.getItem(SEEN); } catch (e) { return false; } };
const pic = (name, cls) => h('img', { class: cls, src: `icons/welcome-${name}.webp`, alt: '', draggable: 'false' });
export function welcomeView(app, onstart) {
  const page = h('div', { class: 'wl-page' }, h('b', {}, tr('השבוע שלי')), ...[0, 1, 2, 3].map((i) => h('span', {}, h('i', {}, DAYS[i]), h('u', { class: i % 2 ? 'done' : '' }), i < 3 ? h('u', {}) : null)));
  const book = h('div', { class: 'wl-book' }, h('span', { class: 'elastic' }), h('span', { class: 'wl-lock' }, svg(LOCK, 30)));
  const part = (art, title, ...text) => h('section', { class: 'wl-part' }, h('div', { class: 'wl-art' }, art), h('div', {}, h('h2', {}, title), ...text.map((t) => h('p', {}, t))));
  const start = () => { try { localStorage.setItem(SEEN, '1'); } catch (e) { /* shown again next time */ } onstart(); };
  app.replaceChildren(h('main', { class: 'welcome' },
    h('div', { class: 'wl-scroll' },
      h('header', { class: 'wl-hero' }, pic('s', 'wl-s'), h('div', {}, h('h1', { lang: 'en', dir: 'ltr' }, 'Smudge'), h('p', { class: 'wl-lead' }, 'יומן שהוא גם סטודיו'), h('p', {}, 'מחברת נקודות אחת לשני דברים שבדרך כלל מפרידים ביניהם: לתכנן את היום, וליצור.'))),
      part(pic('smear', 'wl-smear'), 'הכול מתחיל בכתם', 'Smudge זה כתם, מריחה. דף לבן יכול להרתיע, וכתם אחד של צבע כבר פותח אותו.', 'לא צריך לדעת לצייר, ואין כאן נכון ולא נכון.'),
      part(page, 'לתכנן בדרך שלך', 'עמודים ליום, לשבוע, לחודש ולשנה, רשימות ומעקבים. אפשר להשתמש בהם כמו שהם, או לסדר ולעצב כל אחד מחדש.', 'הכללים של יומן נקודות הם הצעה, לא חובה.'),
      part(pic('collage', 'wl-collage'), 'חומרים שמרגישים אמיתיים', 'רולר, צבעי מים, נייר קרוע, וואשי, חותמות ומדבקות. עובדים בשכבות, כמו על השולחן, וכל דבר אפשר להזיז, לשנות או למחוק.', 'גם עמוד של משימות יכול להיות עמוד יפה.'),
      part(book, 'רק שלך', 'בלי הרשמה, בלי פרסומות ובלי מי שמסתכל. היומנים נשמרים במכשיר שלך, ואפשר גם לנעול יומן בסיסמה.'),
      h('p', { class: 'wl-by' }, 'מבית Page By Page, סדנאות ליומן ויזואלי')),
    h('div', { class: 'wl-foot' }, h('button', { class: 'btn primary', onclick: start }, 'להתחיל'))));
}
