// The «Σήμερα» job «Φεύγει σήμερα: N» (M2, Michael 17/12).
// Purpose: `leavingTask` makes ONE job from the soldiers and cadre members who leave the strength today, with the names and
//   what each still holds (seats, weapons and other register items); its button opens the card of the first man.
// Does NOT: find the departures (core/ends/departures.ts), end the charges (the clerk does it from the card) or touch
//   «Λήγει σήμερα», which keeps only the ends of records (`endJobs`).
// Owner layer: renderer/pages/today. Why: a departure was a line of «Λήγει σήμερα» with no word about the weapon he holds.
// Covering test: test/gap-today-leaving.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { departuresOn, holdsText, type Departure } from '../../../../core/ends/departures';
import type { AppState } from '../../../../core/model/state';
import { sideShown } from '../../../shared/lib/functions';
import { isShown } from '../../../shared/lib/shown';
import type { Nav } from '../../../shared/model';
import type { TodayTask } from './view';

const line = (d: Departure): string => d.who.name + ' (' + holdsText(d) + (d.why ? ' · ' + d.why : '') + ')';

/** Opens the card of the first soldier, else of the first cadre member; the soldiers are the list for ↑ / ↓. */
function openFirst(list: readonly Departure[], nav: Nav): void {
  const soldiers = list.filter((d) => !d.who.cadre).map((d) => d.who.id as number);
  if (soldiers.length) {
    nav.openPerson(soldiers[0], soldiers);
    return;
  }
  const cadre = list.filter((d) => d.who.cadre).map((d) => String(d.who.id));
  if (cadre.length) nav.openCadre(cadre[0], cadre);
}

/**
 * The job: none when nobody leaves today.
 * @param state - the state (people, cadre, guards, register)
 * @param today - ISODate, local app time
 */
export function leavingTask(state: AppState, today: ISODate, nav: Nav): TodayTask[] {
  const st = state.settings;
  // only the departures of the open sides, and only the holdings whose screen is open
  const list = departuresOn(state, today)
    .filter((d) => sideShown(st, d.who.cadre ? 'c' : 'p'))
    .map((d) => ({
      ...d,
      seats: isShown(st, 'guard') ? d.seats : 0,
      heldCount: isShown(st, 'weapons') ? d.heldCount : 0,
    }));
  if (!list.length) return [];
  const open = list.some((d) => d.seats > 0 || d.heldCount > 0);
  return [
    {
      key: 'leavingToday',
      title: 'Φεύγει σήμερα: ' + list.length,
      sub: list.map(line).join(' · '),
      urgent: open,
      btn: 'Άνοιξε την καρτέλα',
      fn: () => openFirst(list, nav),
    },
  ];
}
