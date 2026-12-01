// Duties of the cadre: the data of the Excel book «ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ» (a new file, two sheets: per person, per day).
//
// Purpose: `dutySheet` builds the rows of both sheets for a month, all in capitals.
// Does NOT: write the file (main/excelCadre.ts does) or decide the numbers (dutyCount.ts does).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the grid of the screen and the Excel come from the same cells (`personCells`).
// Covering test: test/cadre-duty-roster.test.ts.
import { MONTHS, dmy, weekday } from '../lib/dates';
import { upper } from '../lib/text';
import { rankTxt } from '../people/ranks';
import type { AppState } from '../model/state';
import { monthLimit } from './dutyCount';
import { dutyCfgOf, personOf, runsOn } from './dutyCfg';
import { cellCode, duByDay, dutySections, limitText, nameOf, personCells } from './dutyView';
import { monthIndex, type PlanDay } from './plan';

/** The rows of the two sheets. */
export interface DutySheet {
  title: string;
  days: PlanDay[];
  shade: ('we' | 'hol' | '')[];
  byPerson: { rank: string; name: string; group: string; cells: string[]; sum: number; limit: string }[];
  byDay: { date: string; dow: string; svc: string; who: string; shade: 'we' | 'hol' | '' }[];
  legend: string;
}
const DOW_SHORT = ['ΚΥΡ', 'ΔΕΥ', 'ΤΡΙ', 'ΤΕΤ', 'ΠΕΜ', 'ΠΑΡ', 'ΣΑΒ'];
/** The data of the Excel «ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ» for the month `ym` (YYYY-MM). */
export function dutySheet(s: AppState, ym: string): DutySheet {
  const cfg = dutyCfgOf(s.settings);
  const index = monthIndex(s, ym);
  const days = index.days;
  const shade = days.map((d) => (d.hol ? ('hol' as const) : d.we ? ('we' as const) : ''));
  const byPerson: DutySheet['byPerson'] = [];
  for (const sec of dutySections(s, ym))
    for (const c of sec.people) {
      const cells = personCells(s, c, index);
      const lim = monthLimit(s, c, ym);
      const grp =
        sec.kind === 'group'
          ? sec.name
          : sec.kind === 'restr'
            ? cfg.groups.find((g) => g.id === personOf(s, c.id).group)?.name || sec.name
            : '';
      byPerson.push({
        rank: upper(rankTxt(c)),
        name: upper([c.last, c.first].filter(Boolean).join(' ')),
        group: upper(grp),
        cells: cells.map((x) =>
          upper(cellCode(x) + (!x.roster.length && !x.seat.length && !x.state && x.noDuty ? 'X' : '')),
        ),
        sum: lim.done,
        limit: upper(limitText(s, c, ym, lim)),
      });
    }
  const by = duByDay(s, ym);
  const pm = new Map((s.cadreList || []).map((c) => [c.id, c]));
  const byDay: DutySheet['byDay'] = [];
  for (const d of days)
    for (const g of cfg.groups)
      for (const v of g.services) {
        if (!runsOn(v, d.d)) continue;
        const l = by.get(d.d + '|' + v.id) || [];
        byDay.push({
          date: dmy(d.d),
          dow: DOW_SHORT[weekday(d.d)],
          svc: upper(v.name),
          who: l.length ? upper(l.map((x) => nameOf(pm.get(x.cid))).join(', ')) : '—',
          shade: d.hol ? 'hol' : d.we ? 'we' : '',
        });
      }
  const legend =
    'ΥΠΟΜΝΗΜΑ: ' +
    upper(
      cfg.groups
        .flatMap((g) => g.services.map((v) => v.short + ' = ' + v.name))
        .concat(['Σ = ΥΠΗΡΕΣΙΑ ΣΤΡΑΤΙΩΤΩΝ (ΜΕ ΤΟ ΧΕΡΙ)', 'X = ΔΕΝ ΘΕΛΕΙ ΥΠΗΡΕΣΙΑ'])
        .join(' · '),
    );
  return {
    title: upper('ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ' + MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4)),
    days,
    shade,
    byPerson,
    byDay,
    legend,
  };
}
