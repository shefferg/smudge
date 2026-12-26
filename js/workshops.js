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
