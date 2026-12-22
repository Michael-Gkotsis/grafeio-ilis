// Ημερήσια Διαταγή, officers' part: the «ΔΙΑΓΡΑΦΕΣ» and «ΠΟΙΝΕΣ» lines of the cadre, like their «ΑΔΕΙΕΣ».
// @decision Michael 17/12: the ΗΔ fills the officers' deletions and penalties from the cadre data, like their leaves.
//
// Purpose: `hkaiCadreDiaLines` (a member with `outOn` on the day: rank, name, reason, new unit) and `hkaiCadrePunLines`
//   (a cadre absence of the penalty column `tim` that starts on the day), numbered one per line.
// Does NOT: make «ΕΓΓΡΑΦΕΣ» (the cadre record has no arrival date, so there is no data source), write any file, or touch
//   the soldiers' lines of `hkaiText.ts`.
// Owner layer: core/hkai (pure). Why: the order must not stay empty («Ø») when the data has the change.
// Covering test: test/hd-officers.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Cadre } from '../model/cadreRecord';
import { cadreStatusOf, orderedCadre } from '../cadre/cadre';
import { rankTxt } from '../people/ranks';
import { guessHk, hkRowList, hkRowsOf } from '../people/hkRows';
import type { UserLists } from '../model/lists';
import { upper } from '../lib/text';
import { hkRange, type Line } from './hkaiText';

/** The penalty column of the cadre statuses (`CadreAbs` kind «Τιμωρημένος»). */
const PUN_COL = 'tim';
const nameOf = (c: Cadre) => [rankTxt(c), c.spec ? '(' + c.spec + ')' : '', c.last, c.first].filter(Boolean).join(' ');
const numbered = (ls: Line[]): Line[] => ls.map((l, i) => [{ ...l[0], t: i + 1 + '. ' + l[0].t }]);

/**
 * The one rule of who is an οπλίτης, asked by the ΗΚΑΙ row of a person (cadre or soldier): the rows of the group under
 * «ΣΥΝ. ΑΞΚΩΝ» (Αρχιλοχίες and below).
 * @decision Michael 22/12: in the Ημερήσια Διαταγή the ranks below Ανθυπασπιστής are οπλίτες.
 */
export function oplitisRow(lists: UserLists | undefined): (row: string) => boolean {
  const nco = new Set(hkRowsOf(lists).nco);
  return (row) => nco.has(row);
}

/**
 * True for a member the ΗΚΑΙ does not count with the οπλίτες: an officer row (ΔΕΑ included) or a civilian row. False for
 * every rank below Ανθυπασπιστής (the rows Αρχιλοχίες … ΟΒΑ Στρατιώτης and the user's own rows of that group). The row is
 * found as `cadreClassify` finds it.
 * @decision Michael 22/12: in the Ημερήσια Διαταγή the ranks below Ανθυπασπιστής are οπλίτες.
 */
export function officerOrCivilian(lists: UserLists | undefined): (c: Cadre) => boolean {
  const oplitis = oplitisRow(lists);
  const known = new Set(hkRowList(lists));
  return (c) => {
    const hk = known.has(c.hk) ? c.hk : guessHk(c.rank, lists, c.origin);
    return !oplitis(known.has(hk) ? hk : 'Λοχίες');
  };
}

/** The deletions of the members `keep` picks on day `d`, without numbers. */
export const cadreDiaBare = (s: Pick<AppState, 'cadreList'>, d: ISODate, keep: (c: Cadre) => boolean): Line[] =>
  orderedCadre(s.cadreList || [])
    .filter((c) => c.outOn === d && keep(c))
    .map((c) => {
      const why = c.outWhy ? c.outWhy + (c.outTo ? ': ' + c.outTo : '') : '';
      return [{ t: upper(nameOf(c) + (why ? ': ' + why.replace(/[.\s]+$/, '') : '') + '.') }];
    });

/** The penalties of the members `keep` picks that start on day `d`, without numbers. */
export const cadrePunBare = (s: AppState, d: ISODate, keep: (c: Cadre) => boolean): Line[] =>
  orderedCadre(s.cadreList || [])
    .filter((c) => c.active && keep(c))
    .flatMap((c) =>
      (s.cadreAbs || [])
        .filter((a) => a.cid === c.id && a.from === d)
        .map((a) => cadreStatusOf(a, s.settings.lists))
        .filter((st) => st.col === PUN_COL)
        .sort((a, b) => a.abs.id.localeCompare(b.abs.id))
        .map((st) => [{ t: upper(nameOf(c) + ': ' + st.label + ' ' + hkRange(st.abs) + '.') }]),
    );

/**
 * 2. ΔΙΑΓΡΑΦΕΣ of the officers: members whose «Εκτός δύναμης» day (`outOn`, also a planned one) is `d`, as
 * «ΒΑΘΜΟΣ ΕΠΩΝΥΜΟ ΟΝΟΜΑ: <λόγος>: <νέα μονάδα>.» (capitals, numbered). Inactive members are listed too: on the day
 * itself `applyMoves` has already made him inactive. `keep` picks the members (missing = all).
 */
export const hkaiCadreDiaLines = (
  s: Pick<AppState, 'cadreList'>,
  d: ISODate,
  keep: (c: Cadre) => boolean = () => true,
): Line[] => numbered(cadreDiaBare(s, d, keep));

/** 4. ΠΟΙΝΕΣ of the officers: active members with a status of the column `tim` that starts on `d`. */
export const hkaiCadrePunLines = (s: AppState, d: ISODate, keep: (c: Cadre) => boolean = () => true): Line[] =>
  numbered(cadrePunBare(s, d, keep));
