// Pure rules of «Ποιοι μπαίνουν στις θέσεις» (PD.1, mockup A19): how many seats are armed and how many unarmed, and
//   «Αυστηρά» or «Χαλαρά» for each kind.
// Purpose: `mixOf` (the numbers of a form), the changes the screen makes (`setUnarmedCount`, `toggleSeat`, `setKind`,
//   `readyMix`), the seat boxes and the words of the help lines; each change returns a patch of `BlockF`.
// Does NOT: render, hold state or save (`blockCommand` in view.ts writes the command), or decide who enters (core/duty/unarmed.ts).
// Owner layer: renderer/features/duty-blocks. Why: the form keeps the old fields (`armed`, `unarmed` seat keys, `only`)
//   and adds only `loose`, so a stored block and an old command read the same; this file maps both ways.
// Data: all armed -> armed, no unarmed seats, `loose` by choice; all unarmed -> not armed, `only` = «Αυστηρά»;
//   a mix -> armed + `PostDef.unarmed` on the seats, `loose` for the armed ones, `only` = `unarmedStrict` for the unarmed ones.
// Covering test: test/pd1-mix-model.test.ts.
import type { BlockF } from './view';

/** «Αυστηρά» or «Χαλαρά». */
export type Strictness = 'strict' | 'loose';

/** The numbers of the form: seats, armed, unarmed and the choice of each kind. */
export interface Mix {
  total: number;
  armed: number;
  unarmed: number;
  /** «Χαλαρά» for the armed seats. */
  armedKind: Strictness;
  /** «Αυστηρά» or «Χαλαρά» for the unarmed seats. */
  unarmedKind: Strictness;
}

/** One seat box: «1ο Ε·αυστ.». */
export interface SeatBox {
  k: string;
  label: string;
  unarmed: boolean;
  /** «Ε·αυστ.», «Ε·χαλ.», «Α·αυστ.» or «Α·χαλ.». */
  tag: string;
}

/** The three ready buttons of the mockup. */
export type Ready = 'armed' | 'unarmed' | 'strict';

/** The keys of the seats that are unarmed now (all of them when the duty is not armed). */
export const unarmedKeys = (f: BlockF, keys: readonly string[]): string[] =>
  f.armed ? keys.filter((k) => f.unarmed.includes(k)) : [...keys];

/** The numbers of the form for the seats `keys`. */
export function mixOf(f: BlockF, keys: readonly string[]): Mix {
  const unarmed = unarmedKeys(f, keys).length;
  return {
    total: keys.length,
    armed: keys.length - unarmed,
    unarmed,
    armedKind: f.loose ? 'loose' : 'strict',
    unarmedKind: f.only ? 'strict' : 'loose',
  };
}

/** The patch that makes exactly the seats `chosen` unarmed: none = armed, all = not armed, else a mix. */
export function withUnarmed(keys: readonly string[], chosen: readonly string[]): Partial<BlockF> {
  const u = keys.filter((k) => chosen.includes(k));
  if (!keys.length || u.length === 0) return { armed: true, unarmed: [] };
  if (u.length === keys.length) return { armed: false, unarmed: [] };
  return { armed: true, unarmed: u };
}

/** «− n +» of the unarmed seats: a new unarmed seat is the last armed one, a seat that leaves is the first unarmed one. */
export function setUnarmedCount(f: BlockF, keys: readonly string[], n: number): Partial<BlockF> {
  const want = Math.max(0, Math.min(keys.length, Math.floor(n) || 0));
  let u = unarmedKeys(f, keys);
  if (want < u.length) u = u.slice(u.length - want);
  else
    u = [
      ...keys
        .filter((k) => !u.includes(k))
        .reverse()
        .slice(0, want - u.length),
      ...u,
    ];
  return withUnarmed(keys, u);
}

/** «− n +» of the armed seats (the unarmed ones are the rest). */
export const setArmedCount = (f: BlockF, keys: readonly string[], n: number): Partial<BlockF> =>
  setUnarmedCount(f, keys, keys.length - (Math.floor(n) || 0));

/** A press on a seat box: an armed seat becomes unarmed and the other way round. */
export function toggleSeat(f: BlockF, keys: readonly string[], k: string): Partial<BlockF> {
  const u = unarmedKeys(f, keys);
  return withUnarmed(keys, u.includes(k) ? u.filter((x) => x !== k) : [...u, k]);
}

/** «Αυστηρά | Χαλαρά» of the armed seats (`armed`) or of the unarmed seats. */
export const setKind = (which: 'armed' | 'unarmed', v: Strictness): Partial<BlockF> =>
  which === 'armed' ? { loose: v === 'loose' } : { only: v === 'strict' };

/** The ready buttons: all armed, all unarmed, or «Αυστηρά άοπλη» (all unarmed and strict). */
export function readyMix(r: Ready, keys: readonly string[]): Partial<BlockF> {
  if (r === 'armed') return withUnarmed(keys, []);
  return { ...withUnarmed(keys, keys), ...(r === 'strict' ? { only: true } : {}) };
}

const ORD = (i: number) => i + 1 + 'ο';
const KIND_TAG: Record<Strictness, string> = { strict: 'αυστ.', loose: 'χαλ.' };

/** The seat boxes in the order of the seats. */
export function seatBoxes(f: BlockF, keys: readonly string[]): SeatBox[] {
  const u = unarmedKeys(f, keys);
  const m = mixOf(f, keys);
  return keys.map((k, i) => {
    const unarmed = u.includes(k);
    return {
      k,
      label: ORD(i),
      unarmed,
      tag: (unarmed ? 'Α·' : 'Ε·') + KIND_TAG[unarmed ? m.unarmedKind : m.armedKind],
    };
  });
}

/** The help line of a kind (the texts of the mockup A19). */
export function kindHelp(which: 'armed' | 'unarmed', v: Strictness, weapons = true): string {
  if (!weapons && which === 'armed' && v === 'strict')
    return 'Μόνο ένοπλοι. Δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.). Αλλιώς η θέση μένει κενή.';
  if (!weapons && which === 'unarmed')
    return v === 'strict'
      ? 'Μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση.'
      : 'Μπαίνει όποιος επιτρέπεται σε άοπλη θέση, ένοπλος ή άοπλος.';
  if (which === 'armed')
    return v === 'strict'
      ? 'Μόνο όποιος παίρνει όπλο. Δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.). Αλλιώς η θέση μένει κενή.'
      : 'Πρώτα οι ένοπλοι. Αν δεν υπάρχει ελεύθερος ένοπλος, μπαίνει άοπλος, με προειδοποίηση.';
  return v === 'strict'
    ? 'Χωρίς όπλο. Μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση.'
    : 'Χωρίς όπλο: μπαίνει όποιος επιτρέπεται σε άοπλη θέση, ένοπλος ή άοπλος.';
}

/** The words of the choice in a sentence: «αυστηρά» or «χαλαρά». */
export const kindWord = (v: Strictness): string => (v === 'strict' ? 'αυστηρά' : 'χαλαρά');

/**
 * The part of the glance and the review about the seats: «2 ένοπλες αυστηρά, 1 άοπλη χαλαρά» for a mix, `''` when the
 * duty has no mix (the old texts then stay).
 */
export function mixText(f: BlockF, keys: readonly string[]): string {
  const m = mixOf(f, keys);
  if (!f.armed || m.unarmed === 0) return '';
  const a = m.armed + (m.armed === 1 ? ' ένοπλη ' : ' ένοπλες ') + kindWord(m.armedKind);
  const u = m.unarmed + (m.unarmed === 1 ? ' άοπλη ' : ' άοπλες ') + kindWord(m.unarmedKind);
  return a + ', ' + u;
}
