// The value words of a paper text: `{date}`, `{ly}`, `{strength}`… written inside any text the user types.
//
// Purpose: ONE catalogue of the words (`TEXT_WORDS`), the ONE expander (`fillWords`), which words a text holds
//   (`wordsIn`), the value of one word for a screen sample (`sampleOf`), and the header helper (`headWords`: the text
//   items of a designed header with the words filled).
// Does NOT: write a file, make capitals (the writers do: `upperOrd`, `lowerOrd`), know the Greek tags of an Excel
//   template (`{ΗΜΕΡΟΜΗΝΙΑ}` is main/reports.ts) or draw a list on a screen (the next PR does).
// Owner layer: core/forms (pure).
// Why: a map text cell, a header line and an Έντυπο title must give the same words with the same values for the DAY OF
//   THE PAPER (a ΦΡΟΥΡΑ made for tomorrow writes tomorrow). The numbers of the day (`hkaiCounts`) cost a full count, so
//   they are made only when the text holds a word of them (lazy).
// Covering test: test/pc1-words.test.ts (also test/cell-map.test.ts for the first 12 words).
import type { AppState } from '../model/state';
import type { DocHead, HeadItem } from '../model/docHead';
import { DOW_FULL, MONTHS, addDays, dmy, dmyy, parseD, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { fullName, type Person } from '../model/person';
import { dutyStartOf } from '../model/settingsAccess';
import { dayTimes } from '../outs/dayTimes';
import { hkaiCounts, type Hkai } from '../duty/hkaiCount';
import { seatMap } from '../duty/indexes';
import { hkOrganLists } from '../hkai/hkaiText';
import { rankTxt } from '../people/ranks';
import { currentEsso, essoName } from '../esso/esso';

/** The state a word may read: the hours need `rules` + `settings`; the duty and strength words need the whole state. */
export type WordState = Pick<AppState, 'rules' | 'settings'> & Partial<AppState>;

/** The groups of the list, in the order a screen shows them. */
export type WordGroup = 'Ημερομηνία' | 'Μονάδα' | 'Υπογράφοντες' | 'Ώρες' | 'Υπηρεσία' | 'Δύναμη' | 'ΕΣΣΟ';

/** One word: how it is typed, what the screen calls it, its group and more words a search may use. */
export interface TextWord {
  w: string;
  label: string;
  group: WordGroup;
  alt?: string[];
}

/**
 * Every word a paper text may hold. The first 12 are the old words of the template map (`MAP_WORDS` keeps them as the
 * list the old map screen shows); the values are the same as before.
 */
export const TEXT_WORDS: readonly TextWord[] = [
  { w: '{date}', label: 'Ημερομηνία', group: 'Ημερομηνία', alt: ['μέρα', '16/11/2026'] },
  { w: '{dateLong}', label: 'Ημερομηνία με το μήνα', group: 'Ημερομηνία', alt: ['16 ΝΟΕΜΒΡΙΟΥ 2026'] },
  { w: '{weekday}', label: 'Ημέρα της εβδομάδας', group: 'Ημερομηνία', alt: ['Δευτέρα'] },
  { w: '{dateShort}', label: 'Ημερομηνία (σύντομη)', group: 'Ημερομηνία', alt: ['16/11/26'] },
  { w: '{dateDay}', label: 'Ημέρα και ημερομηνία', group: 'Ημερομηνία', alt: ['ΔΕΥΤΕΡΑ 16/11/2026'] },
  { w: '{dateNext}', label: 'Αύριο', group: 'Ημερομηνία', alt: ['επόμενη μέρα'] },
  { w: '{month}', label: 'Μήνας και έτος', group: 'Ημερομηνία', alt: ['ΝΟΕΜΒΡΙΟΣ 2026'] },
  { w: '{year}', label: 'Έτος', group: 'Ημερομηνία' },
  { w: '{unit1}', label: 'Γραμμή μονάδας 1', group: 'Μονάδα' },
  { w: '{unit2}', label: 'Γραμμή μονάδας 2', group: 'Μονάδα' },
  { w: '{unit3}', label: 'Γραμμή μονάδας 3', group: 'Μονάδα' },
  { w: '{unitName}', label: 'Όνομα μονάδας', group: 'Μονάδα' },
  { w: '{place}', label: 'Τόπος', group: 'Μονάδα', alt: ['τόπος υπογραφών'] },
  { w: '{commander}', label: 'Διοικητής', group: 'Υπογράφοντες' },
  { w: '{sergeant}', label: 'Λοχίας', group: 'Υπογράφοντες', alt: ['γραμματέας'] },
  { w: '{out}', label: 'Ώρα εξόδου', group: 'Ώρες' },
  { w: '{back}', label: 'Ώρα επιστροφής', group: 'Ώρες' },
  { w: '{backDn}', label: 'Ώρα επιστροφής ΔΝ', group: 'Ώρες' },
  { w: '{change}', label: 'Ώρα αλλαγής υπηρεσιών', group: 'Ώρες', alt: ['αλλαγή'] },
  { w: '{ly}', label: 'Λ/Υ της μέρας', group: 'Υπηρεσία', alt: ['λοχίας υπηρεσίας'] },
  { w: '{dy}', label: 'Δ/Υ της μέρας', group: 'Υπηρεσία', alt: ['διοικητής υπηρεσίας'] },
  { w: '{strength}', label: 'Δύναμη', group: 'Δύναμη', alt: ['σύνολο'] },
  { w: '{present}', label: 'Παρόντες', group: 'Δύναμη', alt: ['διαθέσιμοι'] },
  { w: '{absent}', label: 'Απόντες', group: 'Δύναμη' },
  { w: '{esso}', label: 'Τρέχουσα ΕΣΣΟ', group: 'ΕΣΣΟ' },
];

/** What a value needs: the state, the day, and the count of the day (made once, only when asked). */
interface Ctx {
  s: WordState;
  date: ISODate;
  counts: () => Hkai | null;
  full: () => AppState | null;
}

/** The person as the ΗΚΑΙ back page writes him: rank, (specialty), name (capitals are the writer's). */
export const organPerson = (p: Person): string =>
  [rankTxt(p), p.spec ? '(' + p.spec + ')' : '', fullName(p)].filter(Boolean).join(' ');

/** The people on the seats of Λ/Υ or Δ/Υ as one text, in the order of the seats, «A / B». */
export function organNames(s: AppState, ids: readonly number[], name: (p: Person) => string): string {
  const people = seatMap(s);
  return ids
    .flatMap((id) => {
      const person = people.get(id);
      return person ? [name(person)] : [];
    })
    .join(' / ');
}

const organText = (c: Ctx, k: 'ly' | 'dy'): string => {
  const state = c.full();
  return state ? organNames(state, hkOrganLists(state, c.date)[k], organPerson) : '';
};

const longDate = (date: ISODate) => {
  const day = parseD(date);
  return day.getDate() + ' ' + MONTH_GEN[day.getMonth()] + ' ' + day.getFullYear();
};
const MONTH_GEN = [
  'ΙΑΝΟΥΑΡΙΟΥ',
  'ΦΕΒΡΟΥΑΡΙΟΥ',
  'ΜΑΡΤΙΟΥ',
  'ΑΠΡΙΛΙΟΥ',
  'ΜΑΪΟΥ',
  'ΙΟΥΝΙΟΥ',
  'ΙΟΥΛΙΟΥ',
  'ΑΥΓΟΥΣΤΟΥ',
  'ΣΕΠΤΕΜΒΡΙΟΥ',
  'ΟΚΤΩΒΡΙΟΥ',
  'ΝΟΕΜΒΡΙΟΥ',
  'ΔΕΚΕΜΒΡΙΟΥ',
];

/** The value of each word (by the name inside the braces). A missing value is the empty text. */
const VALUES: Record<string, (c: Ctx) => string | undefined> = {
  date: (c) => dmy(c.date),
  dateLong: (c) => longDate(c.date),
  weekday: (c) => DOW_FULL[parseD(c.date).getDay()],
  dateShort: (c) => dmyy(c.date),
  dateDay: (c) => upper(DOW_FULL[parseD(c.date).getDay()]) + ' ' + dmy(c.date),
  dateNext: (c) => dmy(addDays(c.date, 1)),
  month: (c) => upper(MONTHS[parseD(c.date).getMonth()]) + ' ' + parseD(c.date).getFullYear(),
  year: (c) => String(parseD(c.date).getFullYear()),
  unit1: (c) => c.s.settings.unit?.[0],
  unit2: (c) => c.s.settings.unit?.[1],
  unit3: (c) => c.s.settings.unit?.[2],
  unitName: (c) => c.s.settings.unitName,
  place: (c) => c.s.settings.place,
  commander: (c) => c.s.settings.signers?.commander,
  sergeant: (c) => c.s.settings.signers?.sergeant,
  out: (c) => dayTimes(c.s, c.date).out,
  back: (c) => dayTimes(c.s, c.date).backOut,
  // the ΔΝ return of day `date` is kept on the next day
  backDn: (c) => dayTimes(c.s, addDays(c.date, 1)).backDn,
  change: (c) => dutyStartOf(c.s.settings),
  ly: (c) => organText(c, 'ly'),
  dy: (c) => organText(c, 'dy'),
  strength: (c) => String(c.counts()?.total ?? ''),
  present: (c) => String(c.counts()?.avail ?? ''),
  absent: (c) => String(c.counts()?.apo ?? ''),
  esso: (c) => {
    const state = c.full();
    const esso = state ? currentEsso(state) : null;
    return esso ? essoName(esso) : '';
  },
};

const WORD_RE = /\{[A-Za-z0-9]+\}/g;

/** The known words a text holds, each once, in the order of the text. Unknown `{x}` is not listed. */
export function wordsIn(text: string): TextWord[] {
  const seen = new Set<string>();
  return (text.match(WORD_RE) || []).flatMap((w) => {
    const word = TEXT_WORDS.find((x) => x.w === w);
    if (!word || seen.has(w)) return [];
    seen.add(w);
    return [word];
  });
}

/** The whole state, only when the caller gave one (a hours-only state has no people: the word is empty). */
const asFull = (s: WordState): AppState | null => (Array.isArray(s.people) ? (s as AppState) : null);

/**
 * Fills every known word of `text` with its value for day `date`. An unknown `{x}` stays as typed. One pass, so a value
 * that holds a word is not filled again, and a «$» in a name is a name. The numbers of the day (`{strength}`,
 * `{present}`, `{absent}`) are counted only when the text holds one of them.
 * @param s the state; the hours words need `rules` + `settings`, the duty, strength and ΕΣΣΟ words the whole state
 * @returns the text; the writer makes capitals
 */
export function fillWords(text: string, date: ISODate, s: WordState): string {
  if (!text.includes('{')) return text;
  let counted: Hkai | null | undefined;
  const ctx: Ctx = {
    s,
    date,
    full: () => asFull(s),
    counts: () => {
      if (counted === undefined) {
        const state = asFull(s);
        counted = state ? hkaiCounts(state, date) : null;
      }
      return counted;
    },
  };
  return text.replace(WORD_RE, (match) => {
    const value = VALUES[match.slice(1, -1)];
    return value ? value(ctx) || '' : match;
  });
}

/** The value of one word for a screen sample (the list of words shows each value of the day). */
export const sampleOf = (word: string, date: ISODate, s: WordState): string => fillWords(word, date, s);

/**
 * The header with the words of its text items filled for day `date` (other items stay the same). The same head object
 * comes back when no text holds a word.
 */
export function headWords(head: DocHead, date: ISODate, s: WordState): DocHead {
  const fill = (it: HeadItem): HeadItem =>
    it.k === 'text' && it.t.includes('{') ? { ...it, t: fillWords(it.t, date, s) } : it;
  if (!head.z.some((zone) => zone.some((it) => it.k === 'text' && it.t.includes('{')))) return head;
  return { ...head, z: [head.z[0].map(fill), head.z[1].map(fill), head.z[2].map(fill)] };
}
