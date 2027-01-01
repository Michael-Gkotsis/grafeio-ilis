// The ends of «Λήξεις» as jobs of «Σήμερα» (B22): «Λήγει σήμερα», «Λήγουν αύριο», the later days up to the days the user chose.
// Purpose: `endJobs` turns the rows of `endsOf` into up to four jobs (what ended and wants an answer, today, tomorrow, later),
//   with the colour step of the strongest row and ONE button that opens «Λήξεις».
// Does NOT: find the ends (core/ends/ends.ts), look back at what ended (that is `scanRecords`, the card «Λήγουν»), or open anything itself.
// Owner layer: renderer/pages/today. Why: PE.1 (Michael 15/12): the jobs use the days of warning of each kind and the same
//   colours as the page; `settings.endDays.today` = how many days from today count (0 = none, default 2 = today and tomorrow).
// Covering test: test/pe1-ends-today.test.ts.
import { dm, dow } from '../../../../core/lib/dates';
import { readEndDays, todayDaysOf } from '../../../../core/ends/endDays';
import { isDeparture } from '../../../../core/ends/departures';
import type { EndRow } from '../../../../core/ends/types';
import type { Settings } from '../../../../core/model/settings';
import type { Nav } from '../../../shared/model';
import { endJobsOpen } from '../../../shared/lib/todayWidgets';
import type { TodayTask } from './view';

const names = (rows: readonly EndRow[]): string =>
  rows.map((r) => r.whoText ?? r.who.map((w) => w.name).join(', ')).join(' · ');
// the ΤΑΠ words have no kind word in them («8 μέρες ως 09/12»), so the job names it
const what = (r: EndRow): string =>
  r.kind === 'tap' ? 'ΤΑΠ ' + r.what : r.kind === 'apal' ? 'Απαλλαγή · ' + r.what : r.what;
const strongest = (rows: readonly EndRow[]): TodayTask['step'] =>
  Math.max(...rows.map((r) => r.step)) as TodayTask['step'];

/**
 * The jobs of the ends.
 * @param rows - `endsOf` rows (any range)
 * @param settings - the settings (the days of «Σήμερα» and whether the page is shown)
 * @param nav - navigation (the button opens «Λήξεις»)
 */
export function endJobs(rows: readonly EndRow[], settings: Settings, nav: Nav): TodayTask[] {
  const days = todayDaysOf(readEndDays(settings.endDays));
  if (days <= 0 || !endJobsOpen(settings)) return [];
  const go = () => nav.go('ends');
  // the exact discharge day (G2) has its own job the day before (below), never «Λήγουν ως …»
  const inWarning = rows.filter(
    (r) => r.kind !== 'discharge' && (r.late || (r.step >= 1 && r.daysLeft < days)) && r.who.length,
  );
  const leaving = rows.filter((r) => r.kind === 'discharge' && r.daysLeft === 1 && r.who.length);
  const part = (key: string, list: EndRow[], title: string, sub: string, urgent = false): TodayTask[] =>
    list.length ? [{ key, kind: 'ends', title, sub, urgent, step: strongest(list), btn: 'Λήξεις ›', fn: go }] : [];
  const late = inWarning.filter((r) => r.late);
  const live = inWarning.filter((r) => !r.late);
  // a departure of today is the job «Φεύγει σήμερα» (leavingTask), not an end of a record (M2)
  const on = (n: number) => live.filter((r) => r.daysLeft === n && !(n === 0 && isDeparture(r)));
  const later = live.filter((r) => r.daysLeft >= 2);
  const first = later.length ? later[later.length - 1] : null;
  const dischargeTomorrow: TodayTask[] = leaving.length
    ? [
        {
          key: 'dischargeTomorrow',
          kind: 'ends',
          title: 'Απολύονται αύριο: ' + leaving.reduce((n, r) => n + r.who.length, 0),
          sub: names(leaving),
          urgent: false,
          step: strongest(leaving),
          btn: 'Άνοιξε ›',
          fn: go,
        },
      ]
    : [];
  return [
    ...dischargeTomorrow,
    ...part(
      'endsLate',
      late,
      'Έληξε και θέλει απάντηση: ' + late.length,
      late.map((r) => names([r]) + ' (' + what(r) + ')').join(' · '),
      true,
    ),
    ...part('endsToday', on(0), 'Λήγει σήμερα: ' + names(on(0)), on(0).map(what).join(' · ')),
    ...part(
      'endsTomorrow',
      on(1),
      'Λήγουν αύριο: ' + on(1).length,
      on(1)
        .map((r) => what(r) + ' ' + names([r]))
        .join(' · '),
    ),
    ...part(
      'endsLater',
      later,
      'Λήγουν ως ' + (first ? dow(first.day) + ' ' + dm(first.day) : '') + ': ' + later.length,
      later.map((r) => what(r) + ' ' + names([r])).join(' · '),
    ),
  ];
}
