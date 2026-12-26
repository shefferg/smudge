// The workshops: short lessons that are followed step by step, first by reading and then on a real page of the journal.
// A step shows a picture (workshops/img/<id>-<n>.jpg, made by workshops/make.html) or a film (video: { src, poster }),
// and `set` says what the studio should have ready for it: the kind of layer, the tool, and what goes with the tool.
// words: the first step whose picture has writing in it; from there on the pictures come in each language.
export const WORKSHOPS = [
  { id: 'bg', title: 'רקע ראשון', sub: 'רולר, ספוג ושבלונה', minutes: 10, paper: 'plain', words: 4,
    intro: 'רקע טוב הוא חצי עמוד. בונים אותו בשכבות דקות: צבע, עוד צבע, ואז טקסטורה מעל.',
    steps: [
      { title: 'צבע ראשון ברולר', text: 'בוחרים צבע בהיר ומעבירים את הרולר בכמה משיכות רחבות. לא צריך לכסות הכול: רווחים לבנים נותנים אוויר.', set: { kind: 0, tool: 'roller', color: '#35B8B0' } },
      { title: 'צבע שני מעליו', text: 'מחליפים צבע ומעבירים שוב, קצת באלכסון. במקום שבו הצבעים נפגשים נוצר גוון שלישי.', set: { kind: 0, tool: 'roller', color: '#F4B6C6' } },
      { title: 'טקסטורה דרך שבלונה', text: 'עוברים לשכבת הטקסטורה, בוחרים שבלונה, ומטפחים בספוג רק בפינה או שתיים. הדוגמה מופיעה רק איפה שנגעת.', set: { kind: 1, tool: 'sponge', stencil: 'honey', color: '#26356B' } },
      { title: 'שתיים־שלוש חותמות', text: 'מחליפים לחותמת ונוגעים בעמוד כדי להטביע. כל הטבעה יוצאת קצת אחרת, כמו בחותמת אמיתית.', set: { kind: 1, tool: 'stamp', stencil: null, stamp: 'sprig', color: '#26356B' } },
      { title: 'מילה אחת', text: 'עוברים לשכבת המילים, בוחרים אותיות חותמת וכותבים מילה אחת. מניחים אותה איפה שהעין נחה.', set: { kind: 4, tool: 'text:stamp', color: '#1E1D1C' } },
    ] },
  { id: 'collage', title: 'קולאז׳ קטן', sub: 'נייר קרוע, וואשי ומדבקה', minutes: 10, paper: 'kraft', words: 4,
    intro: 'קולאז׳ הוא משחק של חפיפות: כל פיסה עולה קצת על הקודמת, ושום דבר לא צריך להיות ישר.',
    steps: [
      { title: 'נייר קרוע ראשון', text: 'בשכבת הקולאז׳ בוחרים נייר קרוע ומציירים באצבע צורה גדולה. הנייר נקרע לפיה, והקצוות הלא ישרים הם כל היופי.', set: { kind: 2, tool: 'torn', paper: 'book' } },
      { title: 'נייר שני, חופף', text: 'בוחרים נייר אחר וקורעים פיסה קטנה יותר, שעולה קצת על הראשונה.', set: { kind: 2, tool: 'torn', paper: 'liberty' } },
      { title: 'פס וואשי', text: 'גוררים מקצה לקצה כדי להדביק פס טייפ. הוא "מחזיק" את הניירות במקום.', set: { kind: 2, tool: 'washi', paper: 'w-stripe' } },
      { title: 'מדבקה או שתיים', text: 'בוחרים מדבקה, מזיזים, מסובבים קצת ומדביקים. הטיה קלה נראית טבעית יותר מיישור מושלם.', set: { kind: 2, tool: 'sticker' } },
      { title: 'משפט קצר', text: 'עוברים לשכבת המילים וכותבים משפט קצר במכונת כתיבה. מניחים אותו על אחד הניירות.', set: { kind: 4, tool: 'text:type' } },
    ] },
  { id: 'frames', title: 'מסגרות על דף נקודות', sub: 'סרגל, עט ופס טייפ', minutes: 8, paper: 'dots', words: 4,
    intro: 'הנקודות של הדף הן הסרגל שלך. עם הכלי "סרגל" כל קו יוצא ישר ונצמד אליהן, וכך בונים כל פריסה שרוצים.',
    steps: [
      { title: 'מפעילים את הסרגל', text: 'בשכבת הסימנים בוחרים עט עבה ולוחצים על "סרגל", ליד מחוון הגודל. גוררים קו ראשון מנקודה לנקודה.', set: { kind: 3, tool: 'bold', ruler: true, color: '#1E1D1C' } },
      { title: 'סוגרים מסגרת', text: 'עוד שלושה קווים, וכל קצה נתפס בנקודה. יוצא מלבן מדויק בלי למדוד.', set: { kind: 3, tool: 'bold', ruler: true, color: '#1E1D1C' } },
      { title: 'מחלקים אותה', text: 'עוברים לליינר הדק ומוסיפים קווים פנימיים: שורות לרשימה או עמודות לימים.', set: { kind: 3, tool: 'liner', ruler: true, color: '#1E1D1C' } },
      { title: 'פס טייפ לכותרת', text: 'בשכבת הקולאז׳ מדביקים פס וואשי מעל המסגרת. הוא יהיה הרקע של הכותרת.', set: { kind: 2, tool: 'washi', paper: 'w-masking', ruler: false } },
      { title: 'כותבים כותרת', text: 'בשכבת המילים כותבים כותרת בכתב יד ומניחים אותה על הטייפ.', set: { kind: 4, tool: 'text:hand', color: '#1E1D1C' } },
    ] },
  { id: 'thanks', title: 'עמוד תודה', sub: 'צבעי מים, חותמות ומילים', minutes: 12, paper: 'plain', words: 4,
    intro: 'עמוד קטן לסוף היום: כתמי צבע רכים, כמה ענפים, ושלושה דברים טובים שקרו.',
    steps: [
      { title: 'כתם צבעי מים', text: 'בשכבת הרקע בוחרים צבעי מים ומורחים כתם רך. הצבע שקוף, אז מעבר שני באותו מקום יוצא כהה יותר.', set: { kind: 0, tool: 'water', color: '#F4B6C6' } },
      { title: 'כתם שני, נוגע', text: 'מחליפים צבע ומורחים כתם שני שנוגע בראשון. בקו המפגש הצבעים מתערבבים.', set: { kind: 0, tool: 'water', color: '#F3CB3C' } },
      { title: 'ענפים בחותמת', text: 'בשכבת הטקסטורה בוחרים חותמת ענף ומטביעים כמה פעמים. מסובבים אותה בין הטבעה להטבעה.', set: { kind: 1, tool: 'stamp', stencil: null, stamp: 'sprig', color: '#6B8F71' } },
      { title: 'פתק קרוע', text: 'בשכבת הקולאז׳ קורעים פיסת נייר בהירה. זה יהיה המקום לכתוב.', set: { kind: 2, tool: 'torn', paper: 'vellum' } },
      { title: 'שלושה דברים טובים', text: 'בשכבת המילים כותבים דבר טוב אחד מהיום ומניחים אותו על הפתק. חוזרים על זה עוד פעמיים.', set: { kind: 4, tool: 'text:hand', color: '#1E1D1C' } },
    ] },
  // ---- from Page By Page's own films: each step is a short clip of the real thing on paper, then the same move here ----
  { id: 'tape', film: true, title: 'מסגרת נקייה', sub: 'מסקינג טייפ, צבע, שבלונה וחותמות', minutes: 10, paper: 'plain',
    intro: 'מדביקים טייפ מסביב לעמוד, מתפרעים עם צבע, ובסוף מקלפים. נשארת מסגרת לבנה ונקייה שמחזיקה את כל הבלגן.',
    steps: [
      { title: 'טייפ מסביב לעמוד', text: 'בסרטון מדביקים מסקינג טייפ על ארבעת השוליים. כאן המסגרת כבר מודלקת בשבילך; היא נמצאת ב"עוזרים".', set: { kind: 0, tool: 'roller', tape: true, color: '#C9C0B2' } },
      { title: 'צבע בשכבות', text: 'מורחים צהוב ואפור בלי לחשוש לצאת מהקווים: הטייפ שומר על השוליים. כאן עושים את זה ברולר, ומחליפים צבע באמצע.', set: { kind: 0, tool: 'roller', color: '#F3CB3C' } },
      { title: 'לבנים דרך שבלונה', text: 'מניחים שבלונת לבנים ומטפחים מעליה חום. בשכבת הטקסטורה הספוג והשבלונה כבר מוכנים.', set: { kind: 1, tool: 'sponge', stencil: 'bricks', color: '#8A5A3C' } },
      { title: 'עצים וציפור בחותמת', text: 'מטביעים שורת עצים, ואז ציפור אחת. את החותמת מחליפים בשורת החותמות.', set: { kind: 1, tool: 'stamp', stencil: null, stamp: 'tree', color: '#1E1D1C' } },
      { title: 'מקלפים את הטייפ', text: 'הרגע הכי כיפי: מקלפים, ונשארת מסגרת נקייה. כאן הטייפ כבר ירד, והשוליים נשארו לבנים.', set: { kind: 1, tape: false } },
    ] },
  { id: 'layers', film: true, title: 'רקע בשכבות', sub: 'ורוד, כוורת, עיגולים ונקודות', minutes: 12, paper: 'plain',
    intro: 'חמש שכבות דקות, אחת על השנייה. אף אחת מהן לא מסובכת, וביחד יוצא רקע עשיר.',
    steps: [
      { title: 'ורוד על כל העמוד', text: 'מורחים צבע ורוד דליל על כל העמוד. כאן: רולר בשכבת הרקע.', set: { kind: 0, tool: 'roller', color: '#F4B6C6' } },
      { title: 'כוורת בלבן', text: 'מטפחים צבע בהיר דרך שבלונת כוורת, רק בחלק מהעמוד.', set: { kind: 1, tool: 'sponge', stencil: 'honey', color: '#FFFDF9' } },
      { title: 'עיגולים', text: 'בסרטון מטביעים עיגולים עם מכסה של צנצנת וממלאים אותם בכחול. כאן יש חותמת טבעת: נוגעים כמה פעמים, בגדלים שונים.', set: { kind: 1, tool: 'stamp', stencil: null, stamp: 'ring', color: '#4E8FD0' } },
      { title: 'נקודות וגבעולים בשחור', text: 'חותמות שחורות קטנות נותנות ניגוד לכל הוורוד והכחול.', set: { kind: 1, tool: 'stamp', stencil: null, stamp: 'seeds', color: '#1E1D1C' } },
      { title: 'פרטים בעט', text: 'בסוף מוסיפים בעט קווקווים, קשתות ונקודות, איפה שנשאר ריק מדי.', set: { kind: 3, tool: 'liner', color: '#1E1D1C' } },
    ] },
  { id: 'leaf', film: true, title: 'ענף דרך שבלונה', sub: 'ספוג, שבלונה וקו מתאר', minutes: 8, paper: 'plain',
    intro: 'שבלונה אחת, שלושה צבעים ועט. עמוד שמצליח תמיד.',
    steps: [
      { title: 'רקע ירקרק', text: 'בסרטון מרססים דיו ירוק וצהוב. כאן מטפחים בספוג בשכבת הרקע, בעדינות ובלי לכסות הכול.', set: { kind: 0, tool: 'sponge', color: '#9DBF9E' } },
      { title: 'הענף באדום', text: 'מניחים שבלונת ענף ומטפחים מעליה אדום. כשמרימים אותה, הענף נשאר.', set: { kind: 1, tool: 'sponge', stencil: 'fern', color: '#D83A3A' } },
      { title: 'כתמים צהובים', text: 'כמה נגיעות צהובות מסביב, הפעם בלי שבלונה.', set: { kind: 1, tool: 'sponge', stencil: null, color: '#F3CB3C' } },
      { title: 'קו מתאר', text: 'עוברים בעט דק מסביב לעלים. הקו לא צריך להיות מדויק: קו רועד נראה חי יותר.', set: { kind: 3, tool: 'liner', color: '#1E1D1C' } },
      { title: 'מסגרת דקה', text: 'קו אחד מסביב לעמוד סוגר את היצירה.', set: { kind: 3, tool: 'liner', color: '#1E1D1C' } },
    ] },
  { id: 'poem', film: true, title: 'שיר ממילים שמצאתי', sub: 'רקע סגול, התזה ומילים גזורות', minutes: 12, paper: 'plain',
    intro: 'לוקחים עמוד מספר ישן, מחפשים מילים שמדברות אלייך, והופכים אותן לשיר קצר משלך.',
    steps: [
      { title: 'רקע סגול', text: 'מורחים סגול בהיר במכחול רחב, במשיכות אופקיות.', set: { kind: 0, tool: 'flat', color: '#C9B8E6' } },
      { title: 'טקסטורה בלבן', text: 'מטפחים לבן דרך שבלונה, כדי לשבור את המשטח האחיד.', set: { kind: 1, tool: 'sponge', stencil: 'lattice', color: '#FFFDF9' } },
      { title: 'שחור: כתמים והתזה', text: 'בסרטון מוסיפים פנים בשבלונה ומתיזים דיו שחור. כאן מספיקה התזה: משיכה קצרה או שתיים.', set: { kind: 0, tool: 'splatter', color: '#1E1D1C' } },
      { title: 'מחפשים מילים', text: 'בסרטון גוזרים מילים מדף של ספר ישן. כאן כותבים כל מילה בנפרד בסגנון "מילה גזורה", והיא נראית כמו פיסת נייר.', set: { kind: 4, tool: 'text:cut', color: '#1E1D1C' } },
      { title: 'מרכיבים שיר', text: 'מניחים את המילים אחת מתחת לשנייה, קצת עקום. שלוש עד שש מילים מספיקות.', set: { kind: 4, tool: 'text:cut', color: '#1E1D1C' } },
    ] },
  { id: 'month', film: true, page: 'month', title: 'עמוד חודש מקושט', sub: 'וואשי, מדבקות ופיסות נייר', minutes: 6,
    intro: 'עמוד חודש לא חייב להיות רק טבלה. שלושה דברים קטנים בשוליים, והוא כבר שלך.',
    steps: [
      { title: 'פס וואשי', text: 'מדביקים פס טייפ לאורך אחד הצדדים. כאן: גוררים מקצה לקצה בשכבת הקולאז׳.', set: { kind: 2, tool: 'washi', paper: 'w-flowers' } },
      { title: 'מדבקות', text: 'שתיים־שלוש מדבקות קטנות בפינות. הכתב של היומן נשאר קריא, כי הוא נזהר ממה שמודבק.', set: { kind: 2, tool: 'sticker' } },
      { title: 'פיסות נייר', text: 'פיסה קרועה קטנה של נייר קראפט מוסיפה חום.', set: { kind: 2, tool: 'torn', paper: 'kraft' } },
    ] },
  { id: 'newbook', film: true, title: 'כך פותחים מחברת חדשה', sub: 'לוח שנה, רשימות ועמוד יצירה', minutes: 15,
    intro: 'ארבעה דברים שכדאי לשים בתחילת כל יומן חדש. כל צעד נפתח ישר ביומן שלך.',
    steps: [
      { title: 'מחברת חדשה', text: 'מתחילים ממחברת ריקה ונותנים לה שם.', open: 'journal', go: 'לפתוח יומן חדש' },
      { title: 'לוח שנה: שישה חודשים בעמוד', text: 'שני עמודים שמחזיקים את כל השנה. רושמים בהם מראש ימי הולדת, חופשות ואירועים.', open: 'year', go: 'לפתוח תכנון שנתי' },
      { title: 'מקום לרשימות', text: 'בסרטון מדביקים כיס לפתקים. ביומן הזה פותחים עמוד רשימה לכל נושא: ספרים, רעיונות, מתנות.', open: 'list', go: 'לפתוח רשימה' },
      { title: 'עמוד יצירה לנשמה', text: 'ועמוד אחד שהוא רק בשבילך: ציור וצבע, בלי תכנון.', open: 'art', go: 'לפתוח עמוד יצירה' },
    ] },
];
// A workshop made from a film keeps its clips beside it: workshops/media/<id>-<n>.mp4, each with a still of the same name.
for (const w of WORKSHOPS) if (w.film) w.steps.forEach((st, n) => { st.video = { src: `workshops/media/${w.id}-${n + 1}.mp4`, poster: `workshops/media/${w.id}-${n + 1}.jpg` }; });
WORKSHOPS.sort((a, b) => (b.film ? 1 : 0) - (a.film ? 1 : 0)); // the filmed ones come first on the shelf
export const workshop = (id) => WORKSHOPS.find((w) => w.id === id);
// The picture of a step (n from 0), or of the finished page when n is left out.
export function stepPicture(w, n, lang = 'he') {
  if (n === undefined && w.film) return `workshops/media/${w.id}.jpg`;
  if (n === undefined) n = w.steps.length - 1;
  if (w.steps[n].video) return w.steps[n].video.poster;
  return `workshops/img/${w.id}-${n + 1}${n >= (w.words ?? 99) ? (lang === 'he' ? '-he' : '-en') : ''}.jpg`;
}
