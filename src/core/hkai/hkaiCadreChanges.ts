// Ημερήσια Διαταγή, officers' part: the «ΔΙΑΓΡΑΦΕΣ» and «ΠΟΙΝΕΣ» lines of the cadre, like their «ΑΔΕΙΕΣ».
// @decision Michael 17/12: the ΗΔ fills the officers' deletions and penalties from the cadre data, like their leaves.
//
// Purpose: `hkaiCadreDiaLines` (a member with `outOn` on the day: rank, name, reason, new unit) and `hkaiCadrePunLines`
//   (a cadre absence of the penalty column `tim` that starts on the day), numbered one per line; `hkPunLines` = all of
//   «4. ΠΟΙΝΕΣ» of the ΗΚΑΙ.
// Does NOT: make «ΕΓΓΡΑΦΕΣ» (the cadre record has no arrival date, so there is no data source), write any file, or touch
//   the soldiers' lines of `hkaiText.ts`.
// Owner layer: core/hkai (pure). Why: the order must not stay empty («Ø») when the data has the change.
// Covering test: test/hd-officers.test.ts.
import { hkDate, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Cadre } from '../model/cadreRecord';
import { cadreStatusOf, orderedCadre, type CadreStatus } from '../cadre/cadre';
import { punDurText } from '../statuses/punish';
import { withArticle } from '../lib/greek';
import { rankTxt } from '../people/ranks';
import { sideOfCadre } from '../people/rankSide';
import type { UserLists } from '../model/lists';
import { upper } from '../lib/text';
import { cadreOn } from '../people/strengthDay';
import { hkaiPunLines, hkRange, type Line } from './hkaiText';

/** The penalty column of the cadre statuses (`CadreAbs` kind «Τιμωρημένος»). */
const PUN_COL = 'tim';
const nameOf = (c: Cadre) => [rankTxt(c), c.spec ? '(' + c.spec + ')' : '', c.last, c.first].filter(Boolean).join(' ');
const numbered = (ls: Line[]): Line[] => ls.map((l, i) => [{ ...l[0], t: i + 1 + '. ' + l[0].t }, ...l.slice(1)]);

/**
 * True for a member the ΗΔ does not write with the οπλίτες: an officer or a civilian. The group is the one of
 * `sideOfCadre` (the ΗΚΑΙ row, or «Μετρά ως» of his rank).
 * @decision Michael 22/12: in the Ημερήσια Διαταγή the ranks below Ανθυπασπιστής are οπλίτες.
 */
export function officerOrCivilian(lists: UserLists | undefined): (c: Cadre) => boolean {
  return (c) => sideOfCadre(lists, c) !== 'nco';
}

/** The deletions of the members `keep` picks on day `d`, without numbers. */
export const cadreDiaBare = (s: Pick<AppState, 'cadreList'>, d: ISODate, keep: (c: Cadre) => boolean): Line[] =>
  orderedCadre(s.cadreList || [])
    .filter(keep)
    .flatMap((c) => {
      // the departure in force, else an earlier one of the day: he came back since
      const out = c.outOn === d ? { why: c.outWhy, where: c.outTo } : c.outs?.find((o) => o.from === d);
      if (!out) return [];
      const why = out.why ? out.why + (out.where ? ': ' + out.where : '') : '';
      return [[{ t: upper(nameOf(c) + (why ? ': ' + why.replace(/[.\s]+$/, '') : '') + '.') }]];
    });

/**
 * The penalties of the members `keep` picks that start on day `d`, without numbers. `kindOnly`: only those with a written
 * «Είδος ποινής».
 */
export const cadrePunBare = (s: AppState, d: ISODate, keep: (c: Cadre) => boolean, kindOnly = false): Line[] =>
  orderedCadre(s.cadreList || [])
    .filter((c) => cadreOn(c, d) && keep(c))
    .flatMap((c) =>
      (s.cadreAbs || [])
        .filter((a) => a.cid === c.id && a.from === d && (!kindOnly || !!a.pun?.kind))
        .map((a) => cadreStatusOf(a, s.settings.lists))
        .filter((st) => st.col === PUN_COL)
        .sort((a, b) => a.abs.id.localeCompare(b.abs.id))
        .map((st) => punLine(c, st, s.settings.lists)),
    );

/**
 * The line of one penalty: no «Είδος ποινής» = as before (the name of the status); with a kind it takes that place; with
 * who punished or a reason it is the sentence of the soldiers (an empty part is left out).
 */
function punLine(c: Cadre, st: CadreStatus, lists: UserLists | undefined): Line {
  const { pun } = st.abs;
  const by = pun?.by?.trim();
  const reason = pun?.reason?.trim().replace(/[.\s]+$/, '');
  if (!pun?.kind || (!by && !reason))
    return [{ t: upper(nameOf(c) + ': ' + (pun?.kind || st.label) + ' ' + hkRange(st.abs) + '.') }];
  const days = { id: '', pid: 0, type: 'PUN' as const, kind: pun.kind, from: st.abs.from, to: st.abs.to };
  return [
    {
      t: upper(
        (c.sex === 'Θ' ? 'Η ' : 'Ο ') +
          nameOf(c) +
          ' τιμωρήθηκε την ' +
          hkDate(pun.on || st.abs.from) +
          (by ? ' από ' + withArticle(by) : '') +
          ' με ',
      ),
    },
    { t: upper(punDurText(days, lists)), u: true },
    { t: upper((reason ? ', διότι ' + reason : '') + '.') },
  ];
}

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

/** 4. ΠΟΙΝΕΣ of the officers: members of the day with a status of the column `tim` that starts on `d`. */
export const hkaiCadrePunLines = (s: AppState, d: ISODate, keep: (c: Cadre) => boolean = () => true): Line[] =>
  numbered(cadrePunBare(s, d, keep));

/**
 * «4. ΠΟΙΝΕΣ» of the ΗΚΑΙ: the στελέχη whose penalty has a written «Είδος ποινής», then the soldiers. A penalty of a
 * στέλεχος with no kind is not written, as before.
 * @decision Michael 23/12 (ΦΕΚ proposal 6: the papers write the penalty of a στέλεχος when its kind is written).
 * @see test/cadre-pun.test.ts
 */
export const hkPunLines = (s: AppState, d: ISODate): Line[] =>
  hkaiPunLines(s, d, cadrePunBare(s, d, () => true, true));
