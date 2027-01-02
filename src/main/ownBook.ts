// Which function of the Excel bundle makes each of the app's own books, and what it needs besides the day.
//
// Purpose: `ownBook` (the book of a `MadeKind`, before the signatures) and the types of its arguments.
// Does NOT: load ExcelJS (the caller hands it the loaded module `excel.ts`), sign, write a file, or make «Έλεγχος
//   υπηρεσιών» of a month (its own worker job `dutyCheck`).
// Owner layer: main (architecture). Only types of the heavy files are imported, so the main bundle stays light.
// Why: the same list runs on the Excel thread (shared/worker/host.ts) and, when that thread is down, in the main process
//   (features/exports/build.ts). A book of a big unit takes seconds on the office PC; on the main process the window
//   did not answer all that time.
// Covering test: test/own-book-worker.test.ts.
import type { AssetRow } from '../core/assets/assets';
import type { WeaponPaper } from '../core/armory/paper';
import type { CampPaper } from '../core/camp/paper';
import type { CampPlan } from '../core/camp/types';
import type { CardPick, CardWho } from '../core/card';
import type { UnitSumLine } from '../core/org';
import type { CoverTable, RoomPaper } from '../core/rooms/paper';
import type { ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import type { ImerReq } from '../shared/imer';
import type { MadeKind } from './app/tables';
import type { Made } from './excelKit';
import type { DutyTotalsAsk } from './excelDutyTotals';

/**
 * What a book needs besides the day: Έλεγχος υπηρεσιών περιόδου (who, from, to, the split of the print), Συγκεντρωτική
 * δύναμη (the lines of the offices below), Ημερολόγιο (ImerReq), Άδειες (year, member), Πρόγραμμα αδειών (month, filter),
 * Μητρώο οπλισμού (the rows of the screen), the drawings and the personal card. Plain data only: it crosses to the thread.
 */
export type MadeArg =
  | ImerReq
  | { year: number; cid?: string }
  | { ym: string; filter?: string }
  | { rows: AssetRow[] }
  | Omit<DutyTotalsAsk, 'today'>
  | { lines: UnitSumLine[] }
  | { rooms: RoomPaper; table?: CoverTable }
  | { armory: WeaponPaper }
  | { camp: { paper: CampPaper; plans: CampPlan[] } }
  | { who: CardWho; pick: CardPick };

type Excel = typeof import('./excel');
/** The books made here: every own book except «Έλεγχος υπηρεσιών» of a month. */
export type OwnBookKind = Exclude<MadeKind, 'check'>;
/** A book with what only some of them carry: warnings of its own, «not signed», the page plan of a card. */
export type OwnBook = Made & {
  warnings?: string[];
  signed?: boolean;
  card?: Awaited<ReturnType<Excel['personCardBook']>>['card'];
};

/**
 * Makes one book.
 * @param x the loaded Excel module
 * @param date ISODate, local time
 * @param arg the data of that kind (`MadeArg`); the kinds that read only the state take none
 */
export async function ownBook(
  x: Excel,
  s: AppState,
  what: OwnBookKind,
  date: ISODate,
  arg?: MadeArg,
): Promise<OwnBook> {
  switch (what) {
    case 'lists':
      return x.rosterLists(s, date);
    case 'rosterPrint':
      return x.rosterPrint(s, date);
    case 'rosterPreview':
      return x.rosterPreview(s, date);
    case 'cadre':
      return x.cadreLists(s, date);
    case 'imer':
      return x.imerBook(s, arg as ImerReq);
    case 'cadreLeave':
      return x.cadreLeaveBook(s, (arg as { year: number }).year, date, (arg as { cid?: string }).cid);
    case 'cadrePlan':
      return x.cadrePlanBook(s, (arg as { ym: string }).ym, date, (arg as { filter?: string }).filter);
    case 'cadreDuty':
      return x.cadreDutyBook(s, (arg as { ym: string }).ym, date);
    case 'dutyTotals':
      return x.dutyTotalsBook(s, { ...(arg as Omit<DutyTotalsAsk, 'today'>), today: date });
    case 'monthCal':
      return x.monthCalBook(s, (arg as { ym: string }).ym, date);
    case 'unitSum':
      return x.unitSumBook(s, (arg as { lines: UnitSumLine[] }).lines, date);
    case 'roomPlans':
      return x.roomsBook(s, (arg as { rooms: RoomPaper }).rooms, (arg as { table?: CoverTable }).table);
    case 'weaponPlans':
      return x.armoryBook(s, (arg as { armory: WeaponPaper }).armory);
    case 'campPlan': {
      const { camp } = arg as { camp: { paper: CampPaper; plans: CampPlan[] } };
      return x.campBook(s, camp.paper, camp.plans);
    }
    case 'personCard': {
      const a = arg as { who: CardWho; pick: CardPick };
      return x.personCardBook(s, a.who, a.pick, date);
    }
    case 'assets':
      return x.assetBook(s, (arg as { rows: AssetRow[] }).rows, date);
    case 'vehicles':
      return x.vehicleBook(s, date);
    case 'weapons':
      return x.weaponsBook(s, date);
  }
}
