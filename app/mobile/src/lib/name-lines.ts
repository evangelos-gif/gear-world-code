// Product names cut at a whole word (Manager 6/12/2026: the picks' names in 2 lines, not 3, cut at a whole word, as the
// Hub's small cards). The phone's own "…" cuts inside a word ("Long Batter…"), so the card asks how wide its text is and
// keeps only the words that fit, then adds "…". The widths below are a little wider than the real letters of a bold
// font, so the words chosen always fit; the card still keeps the phone's own limit of lines in case a font is wider.

const NARROW = new Set(Array.from('iljtfrI1.,:;\'"!|()[]-–/'));
const WIDE = new Set(Array.from('mwMWŒÆ%@ΜΩΨШЩЖЮмшщжю'));
const SPACE_EM = 0.3;
const ELLIPSIS = '…';
const ELLIPSIS_EM = 0.9;
// A line counted 5% shorter than it is: fonts differ a little between phones.
const SAFETY = 0.95;
// Words that read badly at the end of a cut name ("Wireless Earbuds -…", "Bed, Cat Bed,…").
const TRAILING = /[\s,;:\-–—/|&+(]+$/u;

function charEm(ch: string): number {
  if (ch === ' ') return SPACE_EM;
  if (NARROW.has(ch)) return 0.36;
  if (WIDE.has(ch)) return 0.92;
  if (/\p{Lu}|\p{Nd}/u.test(ch)) return 0.72;
  return 0.6;
}

/** How wide a text is, in "em" (1 em = the font size). */
export function textEm(text: string): number {
  let em = 0;
  for (const ch of Array.from(text)) em += charEm(ch);
  return em;
}

/**
 * The name as it fits in `lines` lines of `widthPx` at `fontSize`: unchanged when it fits; otherwise the words that fit,
 * then "…" (never a word cut in two). A first word longer than all the lines: the name unchanged (the phone cuts it).
 */
export function wordCut(name: string, widthPx: number, fontSize: number, lines = 2): string {
  const text = name.replace(/\s+/g, ' ').trim();
  if (!text || !(widthPx > 0) || !(fontSize > 0) || lines < 1) return text;
  const capacity = (widthPx / fontSize) * SAFETY;
  const words = text.split(' ');
  // Lay the words out line by line, as the phone does (a word that does not fit goes to the next line).
  const placed: { word: string; line: number }[] = [];
  let line = 1;
  let used = 0;
  for (const word of words) {
    const w = textEm(word);
    if (used > 0 && used + SPACE_EM + w <= capacity) { used += SPACE_EM + w; placed.push({ word, line }); continue; }
    if (used > 0) { line += 1; used = 0; }
    if (line > lines) break;
    if (w > capacity) {
      // A word wider than a line: the phone breaks it over the lines; count the lines it takes.
      line += Math.ceil(w / capacity) - 1;
      if (line > lines) break;
      used = w - (Math.ceil(w / capacity) - 1) * capacity;
    } else used = w;
    placed.push({ word, line });
  }
  if (placed.length === words.length) return text;
  // Room for "…" on the last line: leave words out from the end until it fits.
  const lastLineEm = () => {
    const last = placed.filter(p => p.line === placed[placed.length - 1].line);
    return last.reduce((em, p, i) => em + (i ? SPACE_EM : 0) + textEm(p.word), 0);
  };
  while (placed.length && lastLineEm() + ELLIPSIS_EM > capacity) placed.pop();
  const kept = placed.map(p => p.word).join(' ').replace(TRAILING, '');
  return kept ? `${kept}${ELLIPSIS}` : text;
}
