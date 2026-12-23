// The sentences of a column without the parts that name a closed function.
//
// Purpose: `colWords(settings, col)` = the column as the page explains it; the same object when nothing is closed.
// Does NOT: change the catalogue or the sheet «ΤΙ ΣΗΜΑΙΝΕΙ» of the Excel file, and never cuts a part when the rest
//   would say something false.
// Owner layer: renderer/pages/tableview (pure).
// Why: «Λειτουργίες» (@decision Michael 23/12): a sentence that names several functions loses only the closed one.
// Covering test: test/closed-tables.test.ts.
import type { ColDef } from '../../../../core/tableview';
import type { Settings } from '../../../../core/model/settings';
import { fnShown, sideShown, type Fn } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';

type Hide = Pick<Settings, 'hide'>;

/** A part of a sentence that goes with its function, and what stands in its place. */
type Cut = readonly [gone: Fn | 'cadre.side', part: string | RegExp, rest?: string];

const CUTS: readonly Cut[] = [
  ['cadre.side', 'Τα στελέχη και τις θέσεις', 'Τις θέσεις'],
  ['cadre.side', 'Τα στελέχη. '],
  ['cadre.side', /^Τα στελέχη$/],
  ['outs', ' έξοδο, ΔΝ,'],
  ['outs', 'Εξόδους και ΔΝ, και απουσίες', 'Απουσίες'],
  ['outs', 'Εξόδους, ΔΝ, νοσοκομείο', 'Νοσοκομείο'],
  ['outs', /^Εξόδους και ΔΝ$/],
  ['outs', '. Μετρά και τις μέρες με έξοδο ή ΔΝ'],
  ['outs', /^Τους εξοδούχους, αν η ΗΚΑΙ.*$/],
  ['guard', ' ένοπλες υπηρεσίες,'],
  ['guard', /^Τις ένοπλες υπηρεσίες: .*$/],
  ['hkai', '. Η ΗΚΑΙ τους γράφει στους κωλυόμενους'],
  ['records.leave', 'έχουν άδεια, ', 'έχουν '],
  ['records.leave', /^Την αναρρωτική: είναι άδεια$/],
  ['records.leave', ' και αναρρωτική άδεια'],
  ['records.med', ' νοσοκομείο,'],
  ['records.med', ', π.χ. ΕΥ'],
  ['records.med', /(\. )?Όσους έχουν ΕΥ, αν και είναι στους παρόντες/],
  ['records.kin', ', απόσπαση ή', ' ή'],
  ['strength', '. Δεν είναι ο ίδιος αριθμός με τους «Κωλυόμενους» της Δύναμης'],
];

/** «υπηρεσία, ΕΥ ή ποινή», the reasons that leave a soldier among the present. */
const STAY = /υπηρεσία, ΕΥ ή ποινή/;
const STAY_WORDS: readonly (readonly [Fn, string])[] = [
  ['guard', 'υπηρεσία'],
  ['records.med', 'ΕΥ'],
  ['records.pun', 'ποινή'],
];

const closed = (st: Hide, gone: Cut[0]): boolean => (gone === 'cadre.side' ? !sideShown(st, 'c') : !fnShown(st, gone));

/** One sentence without its closed parts. */
export function shownSentence(st: Hide, text: string): string {
  const open = STAY_WORDS.filter(([fn]) => fnShown(st, fn)).map(([, word]) => word);
  const listed = open.length && open.length < STAY_WORDS.length ? text.replace(STAY, joinWords(open, 'ή')) : text;
  const out = CUTS.reduce(
    (now, [gone, part, rest]) => (closed(st, gone) ? now.replace(part, rest ?? '') : now),
    listed,
  ).trim();
  return out === text ? text : out.charAt(0).toUpperCase() + out.slice(1);
}

const FIELDS = ['means', 'how', 'not', 'days', 'ahead'] as const;

/** The column with the sentences the page may show. */
export function colWords<C extends ColDef>(st: Hide, col: C): C {
  const cut = FIELDS.flatMap((field) => {
    const text = col[field];
    const next = text === undefined ? undefined : shownSentence(st, text);
    return next === text ? [] : [[field, next] as const];
  });
  return cut.length ? { ...col, ...Object.fromEntries(cut) } : col;
}
