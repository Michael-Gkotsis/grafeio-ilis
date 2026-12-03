// The «Έλεγχος υπηρεσιών» preview: the monthly grid as in sample 03.
// Purpose: `checkSheet` gives one row per person (and per cadre member who served, also by the cadre schedule) with the
//   post code(s) of each day.
// Does NOT: draw anything or write the Excel (main/excelCheck.ts does, with the same rules: core/cadre/checkRoster.ts).
// Owner layer: renderer/shared/lib. Why: moved verbatim from renderer/sheets.ts (Phase 5.3c part 2b); two duties of a
//   day and the cadre schedule codes as in the Excel since main #414 (@decision Michael 26/11).
// Covering tests: test/cadre-duty.test.ts, test/duty-once-2611.test.ts.
import { fullName, type AppState } from '../../../../shared/domain';
import { activePeople, isHol } from '../../../../shared/rules';
import { rankTxt } from '../../../../shared/ranks';
import { MONTHS } from '../../../../shared/dates';
import { norm } from '../../../../shared/text';
import { byName } from '../../../../shared/hkaiText';
import { dutyCheckCells } from '../../../../core/duty/dutyCheckCells';
import { checkCadres, checkRow, rosterCodes } from '../../../../core/cadre/checkRoster';
import { linkedSvc } from '../../../../core/cadre/seatLink';
import { goneWithDuty } from '../../../../core/people/personDelete';
import { E, type Cell, type SheetModel } from './model';

/**
 * Έλεγχος υπηρεσιών: the monthly grid as in sample 03. `only`: only these people (the search of the grid). Both codes
 * of a day with 2 duties («Θ1α/Μ1») and the cadre schedule codes after them; «ΣΥΝ.» counts «Μετρά για 1».
 */
export function checkSheet(s: AppState, ym: string, only?: Set<number>): SheetModel {
  const [y, m] = ym.split('-').map(Number);
  const nd = new Date(y, m, 0).getDate();
  const days = Array.from({ length: nd }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0'));
  const hol = days.map((d) => isHol(s.settings, d)); // once per day, not per cell
  // every post that ever existed (also of the other form) and the duties without a post (bare letter): as the export
  const { per } = dutyCheckCells(s, days, (k) => linkedSvc(s.settings, k)?.short);
  const roster = rosterCodes(s, ym);
  const W = 8 + nd;
  const rows: (Cell | null)[][] = [
    [E('ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + norm(MONTHS[m - 1]) + ' ' + y, 'ttl big', W)],
    [
      ...['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛ.', 'ΑΡΓ.', 'ΣΥΝ.', 'Θ', 'Μ', 'ΛΥ'].map((x) => E(x, 'b hdr sm')),
      ...days.map((_d, j) => E(j + 1, 'b hdr sm' + (hol[j] ? ' we' : ''))),
    ],
  ];
  // cadre members who served this month (Michael, 26/10) or have a duty in the cadre schedule (26/11): after the
  // soldiers, with rank
  const cad = checkCadres(s, roster, (pid) => per.has(pid)).filter((c) => !only || only.has(c.id));
  // deleted people with duties in the month keep their name (main #429, core/people/personDelete.ts)
  const gone = goneWithDuty(s, (pid) => per.has(pid) && (!only || only.has(pid)));
  rows.push(
    ...[
      ...activePeople(s)
        .filter((p) => !only || only.has(p.id))
        .sort((a, b) => (a.room ?? 99) - (b.room ?? 99) || byName(a, b)),
      ...cad,
      ...gone,
    ].map((p, i) => {
      const r = checkRow(s, p, days, hol, per.get(p.id), roster);
      const c = r.byKind;
      return [
        E(i + 1, 'b c'),
        E(p.cid ? rankTxt(p) + ' ' + fullName(p) : fullName(p), 'b'),
        E(p.room ?? '', 'b c'),
        E(r.hol, 'b c'),
        E(r.total, 'b c bold'),
        E(c.th || '', 'b c'),
        E(c.mg || '', 'b c'),
        E(c.ly || '', 'b c'),
        ...r.codes.map((code, j) => E(code || '', hol[j] ? 'b code we' : 'b code')),
      ];
    }),
  );
  return { cols: [30, 172, 34, 34, 34, 26, 26, 26, ...days.map(() => 24)], rows };
}
