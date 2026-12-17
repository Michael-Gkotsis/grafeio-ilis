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
import { upper } from '../lib/text';
import { hkRange, type Line } from './hkaiText';

/** The penalty column of the cadre statuses (`CadreAbs` kind «Τιμωρημένος»). */
const PUN_COL = 'tim';
const nameOf = (c: Cadre) => [rankTxt(c), c.spec ? '(' + c.spec + ')' : '', c.last, c.first].filter(Boolean).join(' ');
const numbered = (ts: string[]): Line[] => ts.map((t, i) => [{ t: i + 1 + '. ' + t }]);

/**
 * 2. ΔΙΑΓΡΑΦΕΣ of the officers: members whose «Εκτός δύναμης» day (`outOn`, also a planned one) is `d`, as
 * «ΒΑΘΜΟΣ ΕΠΩΝΥΜΟ ΟΝΟΜΑ: <λόγος>: <νέα μονάδα>.» (capitals, numbered). Inactive members are listed too: on the day
 * itself `applyMoves` has already made him inactive.
 */
export const hkaiCadreDiaLines = (s: Pick<AppState, 'cadreList'>, d: ISODate): Line[] =>
  numbered(
    orderedCadre(s.cadreList || [])
      .filter((c) => c.outOn === d)
      .map((c) => {
        const why = c.outWhy ? c.outWhy + (c.outTo ? ': ' + c.outTo : '') : '';
        return upper(nameOf(c) + (why ? ': ' + why.replace(/[.\s]+$/, '') : '') + '.');
      }),
  );

/** 4. ΠΟΙΝΕΣ of the officers: active members with a status of the column `tim` that starts on `d`. */
export const hkaiCadrePunLines = (s: AppState, d: ISODate): Line[] =>
  numbered(
    orderedCadre(s.cadreList || [])
      .filter((c) => c.active)
      .flatMap((c) =>
        (s.cadreAbs || [])
          .filter((a) => a.cid === c.id && a.from === d)
          .map((a) => cadreStatusOf(a, s.settings.lists))
          .filter((st) => st.col === PUN_COL)
          .sort((a, b) => a.abs.id.localeCompare(b.abs.id))
          .map((st) => upper(nameOf(c) + ': ' + st.label + ' ' + hkRange(st.abs) + '.')),
      ),
  );
