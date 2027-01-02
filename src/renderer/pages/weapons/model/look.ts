// Pure screen rules of «Όπλα ανά άτομο»: the words and numbers of the filter line, the reason chips, the line under the
// search box and the words of the ticked bar.
// Purpose: `COUNT_FILTERS`, `countTone`, `outHere`, `outRow`, `reasonChips`, `reasonName`, `hitLine`, `barWord`.
// Does NOT: change the rules of core/weapons (the Excel keeps `weaponMatch`), render or read the store.
// Owner layer: renderer/pages/weapons. Why: new look, step 1 (Michael 1/1/2027): the number in the tab, the filter and
//   the reasons must be the SAME number: the weapons out (`weaponsOut`).
// Covering test: test/weapons-look-rules.test.ts.
import { reasonLbl } from '../../../features/weapon-move';
import { rkShort } from '../../../entities/person';
import type { Asset } from '../../../../core/model/assets';
import type { Person } from '../../../../shared/domain';
import {
  AWAY_KEY,
  awayPeople,
  canOut,
  isOut,
  outReasons,
  seatTxt,
  secondShown,
  weaponOutOf,
  weaponsOut,
  type WeaponFilter,
  type WeaponInfo,
} from '../../../../shared/weapons';

/** The filters of the line, in order. The first `NARROW_FILTERS` stay on a 1024 px window; the rest go in «Άλλα ▾». */
export const COUNT_FILTERS: [WeaponFilter, string][] = [
  ['all', 'Όλοι'],
  ['with', 'Με όπλο'],
  ['out', 'Εκτός'],
  ['without', 'Χωρίς όπλο'],
  ['unarmed', 'Άοπλοι με όπλο'],
  ['dup', 'Ίδιος αριθμός'],
  ['away', 'Απόντα'],
  ['return', 'Να παραδώσουν'],
];
/** How many filters a narrow window shows in the line. */
export const NARROW_FILTERS = 5;

const FAULTS: WeaponFilter[] = ['unarmed', 'dup', 'return'];

/** Colour of a filter number: grey for 0, amber for «Εκτός», red only for a fault. */
export function countTone(filter: WeaponFilter, n: number): 'zero' | 'warn' | 'bad' | '' {
  if (!n) return 'zero';
  if (filter === 'out') return 'warn';
  return FAULTS.includes(filter) ? 'bad' : '';
}

/** Is `p` a row of the «Εκτός» filter: his weapon is out, or one of his second weapons is. */
export function outRow(p: Person, info: WeaponInfo, seconds: Map<number, Asset[]>): boolean {
  if (weaponOutOf(info, p)) return true; // also a man who left while his weapon was out
  return p.active && (seconds.get(p.id) || []).some((a) => secondShown('out', p, a, info));
}

/** The name of an exit reason in a chip («Απόντα» for the duties outside the camp). */
export const reasonName = (key: string): string => (key === AWAY_KEY ? 'Απόντα' : reasonLbl(key));

/** The chips of the reasons; their numbers add up to `weaponsOut(people, info).length`. */
export function reasonChips(people: Person[], info: WeaponInfo): [string, number][] {
  const away = awayPeople(people, info).length;
  return [...outReasons(people, info), ...(away ? [[AWAY_KEY, away] as [string, number]] : [])];
}

/** The number of the «Εκτός» filter for the people of the screen (unit / room filter). */
export const outHere = (people: Person[], info: WeaponInfo): number => weaponsOut(people, info).length;

/** What the line under the search box says about the people a seat, a number or an ΑΣΜ names. */
export interface HitLine {
  seat: string;
  weapon: string;
  name: string;
  /** Why Enter does not tick him, or `''`. */
  note: string;
  /** How many more people the text names. */
  more: number;
}

/** The line for the hits of the search text (`null` with none). */
export function hitLine(hits: Person[], info: WeaponInfo, ticked: Set<number>): HitLine | null {
  const p = hits[0];
  if (!p) return null;
  const note = ticked.has(p.id)
    ? 'ήδη επιλεγμένος'
    : canOut(p, info)
      ? ''
      : isOut(info, p.id)
        ? 'ήδη εκτός'
        : 'χωρίς αριθμό όπλου';
  return {
    seat: p.rack ? seatTxt(p.rack, p.wpos) : '',
    weapon: [p.wtype, p.weapon].filter(Boolean).join(' '),
    name: rkShort(p) + (hits.length > 1 ? '' : p.first ? ' ' + p.first : ''),
    note,
    more: hits.length - 1,
  };
}

/** The words before the reason buttons of the ticked bar: «4 όπλα για», «3 από 4 όπλα για». */
export function barWord(go: number, ticked: number): string {
  const word = (n: number) => (n === 1 ? ' όπλο' : ' όπλα');
  return go < ticked ? go + ' από ' + ticked + word(ticked) + ' για' : go + word(go) + ' για';
}
