// The pure rules of the field «text with values»: where the words are, the list after «{{», and the text changes.
// Purpose: split a stored text into text and known words (`splitText`), find the «{{query» before the caret
//   (`queryAt`), filter and group the words for the list (`filterWords`, `groupWords`), put, replace or take out a word
//   (`replaceRange`, `insertAt`), and make the HTML the field draws (`editorHtml`, `chipSig`).
// Does NOT: touch the DOM, read the caret, open a list or know a screen (`shared/ui/ValueText.tsx` does), or fill a
//   word with its value (`fillWords`, core/forms/textWords.ts).
// Owner layer: renderer/shared/lib. Why: the stored value of the field stays the plain text with the words
//   («ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}»); the chip is only how a screen shows it, so every rule is a function of strings.
// Covering test: test/pc1b-value-text.test.ts.
import { TEXT_WORDS, wordsIn, type TextWord, type WordGroup } from '../../../core/forms/textWords';
import { normGreek } from '../../../core/lib/text';

/** A part of the text: plain text, or a known word with the place (`at`) where it starts in the stored text. */
export type VSegment =
  | { kind: 'text'; text: string; at: number }
  | { kind: 'word'; w: string; word: TextWord; at: number };

const WORD_RE = /\{[A-Za-z0-9]+\}/g;

/**
 * The text as text and words, in order. A word that is not in `TEXT_WORDS` (an unknown `{x}`) stays plain text.
 * @returns the parts; joined again with `joinSegments` they give back `text` exactly
 */
export function splitText(text: string, words: readonly TextWord[] = TEXT_WORDS): VSegment[] {
  const out: VSegment[] = [];
  let last = 0;
  const plain = (to: number) => {
    if (to > last) out.push({ kind: 'text', text: text.slice(last, to), at: last });
  };
  for (const m of text.matchAll(WORD_RE)) {
    const word = words.find((x) => x.w === m[0]);
    if (!word) continue;
    plain(m.index ?? 0);
    out.push({ kind: 'word', w: m[0], word, at: m.index ?? 0 });
    last = (m.index ?? 0) + m[0].length;
  }
  plain(text.length);
  return out;
}

/** The stored text of the parts. */
export const joinSegments = (segs: readonly VSegment[]): string =>
  segs.map((s) => (s.kind === 'text' ? s.text : s.w)).join('');

/** The «{{query» that ends at the caret: `start` = where the «{{» is, `query` = the letters after it. A single «{» is nothing. */
export interface QueryAt {
  start: number;
  query: string;
}

/**
 * @param text the stored text
 * @param caret the caret place in `text` (0…length)
 * @returns the «{{» before the caret with the letters typed after it (no braces, no line end, up to 30 letters), or
 *   `null` when there is none. Only «{{» opens the list (Michael Q16): one «{» is a letter like any other.
 */
export function queryAt(text: string, caret: number): QueryAt | null {
  const m = /\{\{([^{}\n]{0,30})$/.exec(text.slice(0, caret));
  return m ? { start: m.index, query: m[1] } : null;
}

const hayOf = (x: TextWord): string => normGreek([x.label, x.group, x.w, ...(x.alt ?? [])].join(' '));

/**
 * The words that match the letters typed. Every typed piece (split at spaces) must be inside the label, the group, the
 * word itself or its other names; Greek is searched without accents and capitals. An empty query keeps all words.
 */
export function filterWords(query: string, words: readonly TextWord[] = TEXT_WORDS): TextWord[] {
  const parts = normGreek(query).split(/\s+/).filter(Boolean);
  if (!parts.length) return [...words];
  return words.filter((x) => {
    const hay = hayOf(x);
    return parts.every((p) => hay.includes(p));
  });
}

/** The words of one group, for a heading and its rows. */
export interface WordGroupRows {
  group: WordGroup;
  words: TextWord[];
}

/** The words under their group headings, groups in the order of the catalogue. */
export function groupWords(words: readonly TextWord[]): WordGroupRows[] {
  const order = [...new Set(TEXT_WORDS.map((x) => x.group))];
  return order.flatMap((group) => {
    const own = words.filter((x) => x.group === group);
    return own.length ? [{ group, words: own }] : [];
  });
}

/** A text and the place of the caret after a change. */
export interface Edited {
  text: string;
  caret: number;
}

/** Replaces `text[start, end)` by `w` (a word, or '' to take it out); the caret goes right after the new part. */
export function replaceRange(text: string, start: number, end: number, w: string): Edited {
  return { text: text.slice(0, start) + w + text.slice(end), caret: start + w.length };
}

/**
 * Puts word `w` at the caret. When a «{{query» ends at the caret it is replaced; with no caret (`null`) the word goes at
 * the end.
 */
export function insertAt(text: string, caret: number | null, w: string): Edited {
  const at = caret === null ? text.length : Math.min(Math.max(caret, 0), text.length);
  const q = queryAt(text, at);
  return replaceRange(text, q ? q.start : at, at, w);
}

/** The word that starts at `at` in `text`, or `undefined` (the chip a click or a key points to). */
export const wordAt = (text: string, at: number, words: readonly TextWord[] = TEXT_WORDS): VSegment | undefined =>
  splitText(text, words).find((s) => s.kind === 'word' && s.at === at);

/** The forms of a date, with the name each has in the menu of a chip. */
export const DATE_FORMS: readonly { w: string; name: string }[] = [
  { w: '{date}', name: 'κανονική' },
  { w: '{dateShort}', name: 'σύντομη' },
  { w: '{dateLong}', name: 'ολογράφως' },
  { w: '{dateDay}', name: 'με την ημέρα' },
];

/** True for a word that has the forms of a date (the menu of its chip lists them). */
export const hasDateForms = (w: string): boolean => DATE_FORMS.some((f) => f.w === w);

/**
 * The known words of `text` that an older version of the app does not know: it writes them as plain text («{ly}»).
 * @param old the words the older version knows (`MAP_WORDS`)
 */
export const newWordsIn = (text: string, old: readonly string[]): TextWord[] =>
  wordsIn(text).filter((x) => !old.includes(x.w));

/**
 * The 12 words an older version of the app already fills (the old `MAP_WORDS` of the template map). Any other known word
 * is written by it as plain text («{ly}»). `test/pc1b-value-text.test.ts` checks this list against `MAP_WORDS`.
 */
export const OLD_WORDS: readonly string[] = [
  '{date}',
  '{dateLong}',
  '{weekday}',
  '{out}',
  '{back}',
  '{backDn}',
  '{unit1}',
  '{unit2}',
  '{unit3}',
  '{unitName}',
  '{commander}',
  '{sergeant}',
];

/** The note under a field whose text holds a new word, or '' when it holds none. */
export function oldVersionNote(text: string, words: readonly TextWord[] = TEXT_WORDS): string {
  const fresh = splitText(text, words).flatMap((s) => (s.kind === 'word' && !OLD_WORDS.includes(s.w) ? [s.word] : []));
  return fresh.length ? `Μια παλιά έκδοση της εφαρμογής θα γράψει «${fresh[0].w}» όπως είναι.` : '';
}

/** The text of a chip: «label (value)»; a word with no value today says «κενό». */
export const chipText = (word: TextWord, value: string): string => `${word.label} (${value || 'κενό'})`;

/** The words of `text` with the text each chip shows, in order: when it changes the chips must be drawn again. */
export const chipSig = (text: string, sample: (w: string) => string, words: readonly TextWord[] = TEXT_WORDS): string =>
  splitText(text, words)
    .flatMap((s) => (s.kind === 'word' ? [s.w + '=' + chipText(s.word, sample(s.w))] : []))
    .join('|');

// A zero-width space gives the caret a place before, between and after chips (a browser cannot put it next to a chip
// with no text beside it). The reader of the field drops it, so it is never in the stored text.
export const ZWSP = '​';

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The HTML inside the field: text, and a chip `<span data-w="{date}" contenteditable="false">` for each known word.
 * @param sample the value of a word today; the chip says «label (value)»
 */
export function editorHtml(
  text: string,
  sample: (w: string) => string,
  words: readonly TextWord[] = TEXT_WORDS,
): string {
  const segs = splitText(text, words);
  return segs
    .map((s, i) => {
      if (s.kind === 'text') return esc(s.text);
      const chip =
        `<span class="vtext__chip" contenteditable="false" data-w="${esc(s.w)}" role="button" tabindex="-1">` +
        `${esc(chipText(s.word, sample(s.w)))}</span>`;
      const before = i === 0 || segs[i - 1].kind === 'word' ? ZWSP : '';
      const after = i === segs.length - 1 ? ZWSP : '';
      return before + chip + after;
    })
    .join('');
}
