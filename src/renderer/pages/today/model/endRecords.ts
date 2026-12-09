// The scan of records for «Σήμερα» and the rows of the card «Λήγουν».
// Purpose: `scanRecords` (records that end today or tomorrow, that ended since the last use, and the men who came back)
//   and `endRows` (the rows of the card, with their words).
// Does NOT: read the store, render, or change a rule (the rules are in src/shared).
// Owner layer: renderer/pages/today. Why: moved out of view.ts (at its size limit) when PR 2.9 added the men who came back.
// Covering test: test/today-page-view.test.ts, test/pr29-today-ended.test.ts.
import type { AppState, Person, Status } from '../../../../shared/domain';
import { RECORD_CATS, TYPES } from '../../../../shared/domain';
import { addDays, dm, dow, type ISODate } from '../../../../shared/dates';
import { live } from '../../../../shared/ranks';
import { isRecordExpiredOn } from '../../../../shared/rules';
import { cameBack } from './endedSince';

/** What {@link scanRecords} finds. */
export interface RecordScan {
  /** Medical records and penalties that end today. */
  ending: Status[];
  /** Medical records and penalties that end tomorrow. */
  endTom: Status[];
  /** Records that expired yesterday. */
  expired: Status[];
  /** Records in force today (known or not). */
  nRec: number;
  /** Soldiers whose leave ended since the last time the app was used (`cameBack`); missing = not asked. */
  back?: Status[];
}

/**
 * One scan of all statuses, only when they change (not on every render of «Σήμερα»).
 * @param state - the app state
 * @param pm - people by id (a status of an unknown person is only counted, never listed)
 * @param today - ISODate, local app time
 * @param tomorrow - ISODate, `today + 1`
 * @param since - the first day to look at for ended records and men who came back (`sinceDay`); missing = yesterday only
 */
export function scanRecords(
  state: AppState,
  pm: ReadonlyMap<number, Person>,
  today: ISODate,
  tomorrow: ISODate,
  since?: ISODate,
): RecordScan {
  const o: RecordScan = { ending: [], endTom: [], expired: [], nRec: 0 };
  for (const s of live(state)) {
    const cat = TYPES[s.type].cat;
    const rec = RECORD_CATS.includes(cat);
    const known = pm.has(s.pid);
    if (s.from <= today && s.to >= today && rec) o.nRec++;
    if (!known) continue;
    // Only medical records and penalties: leaves show in «Ποιοι γυρίζουν» (not the same person three times)
    // P-105 c (PR 2.5): a record with no end holds today's date as its end; it is not «λήγει σήμερα»
    if (s.to === today && rec && !s.open) o.ending.push(s);
    if (s.to === tomorrow && !s.open && (rec || s.type === 'PUN')) o.endTom.push(s);
    // P-105: after days with the app closed, every record that ended since the last use, not only yesterday's
    const gone = since ? !s.open && rec && s.to >= since && s.to < today : isRecordExpiredOn(s, today);
    if (gone) o.expired.push(s);
  }
  if (since) o.back = cameBack(state, pm, today, since);
  return o;
}

/** One line of «Λήγουν»: the record, when it ends, and the tooltip. */
export interface EndRow {
  s: Status;
  /** «λήγει σήμερα», «λήγει αύριο», «έληξε χθες, αφαιρέθηκε αυτόματα» or «γύρισε Σάβ 19/12». */
  when: string;
  /** Tooltip text, empty for no tooltip. */
  tip: string;
}

/**
 * The rows of «Λήγουν»: expired yesterday first, then ending today, then ending tomorrow.
 * @param scan - what {@link scanRecords} found
 * @param endTxt - the tooltip sentence for a record that ends today
 */
export function endRows(
  { expired, ending, endTom, back = [] }: RecordScan,
  endTxt: (s: Status) => string,
  today?: ISODate,
): EndRow[] {
  const yesterday = today ? addDays(today, -1) : undefined;
  return [
    ...expired.map((s) => ({
      s,
      when:
        yesterday && s.to < yesterday
          ? 'έληξε ' + dow(s.to) + ' ' + dm(s.to) + ', αφαιρέθηκε αυτόματα'
          : 'έληξε χθες, αφαιρέθηκε αυτόματα',
      tip: 'Από σήμερα δεν ισχύει· γράφτηκε στο Ιστορικό',
    })),
    ...back.map((s) => ({
      s,
      when: 'γύρισε ' + dow(addDays(s.to, 1)) + ' ' + dm(addDays(s.to, 1)),
      tip: 'Η άδεια τελείωσε ' + dm(s.to) + ' και μετράει παρών',
    })),
    ...ending.map((s) => ({ s, when: 'λήγει σήμερα', tip: endTxt(s) })),
    ...endTom.map((s) => ({ s, when: 'λήγει αύριο', tip: '' })),
  ];
}
