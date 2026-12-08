// Template map: the rows of a service that still has seats on some day, when the user deletes them (P-200).
//
// Purpose: `aheadOnRows` = the dated services with seat cells in some rows that still run on a day from today on;
//   `aheadText` = the sentence of the question «Η ΚΑΨΙΜΙ έχει θέσεις ως 14/01.».
// Does NOT: ask the user, change the map or the file; the answer «Κρύψε τις γραμμές…» is the change `hide` (cellMapTypes.ts) and
//   the hiding is main/shared/forms/cellCopyHide.ts.
// Owner layer: core/excel-in (pure).
// Why: the unit's form has ONE map for every day. A service that stops (or starts) on a date cannot have a right paper on
//   both sides of that date: the rows deleted for the days after it are gone for the days before it too (sim P-200).
//   A service with no dates always runs, so deleting its rows is the answer «we do not have it» and is not asked.
// Covering test: test/cell-map-hide.test.ts.
import type { ISODate } from '../lib/dates';
import { dm } from '../lib/dates';
import type { Phase } from '../model/duty';
import { blocksOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { refRC } from './cellMapShift';
import type { MapSlot } from './cellMapTypes';

/** A service that still has seats on some day from today on. `last` = its last day; null = it has no last day. */
export interface AheadSvc {
  value: string;
  label: string;
  last: ISODate | null;
}

/**
 * The services with a seat cell in the rows `rows` that run on some day from `today` on and have dates («Πότε ισχύει», or
 * a new version).
 * @param slots the cells of the draft
 * @param svcs the services of the form (`mapServices`)
 */
export function aheadOnRows(
  s: AppState,
  phase: Phase,
  slots: MapSlot[],
  rows: { r: number; n: number },
  svcs: { value: string; label: string; seats: { k: string }[] }[],
  today: ISODate,
): AheadSvc[] {
  const keys = new Set(
    slots.flatMap((slot) => {
      const row = refRC(slot.ref).r;
      return !slot.sheet && slot.t === 'seat' && row >= rows.r && row < rows.r + rows.n ? [slot.k] : [];
    }),
  );
  const list = blocksOf(s.settings, phase) || [];
  return svcs.flatMap((svc): AheadSvc[] => {
    const id = svc.value.startsWith('blk:') ? svc.value.slice(4) : '';
    if (!id || !svc.seats.some((seat) => keys.has(seat.k))) return [];
    const mine = list.filter((b) => b.id === id || b.of === id);
    if (!mine.some((b) => b.from || b.to)) return [];
    const last = mine.every((b) => b.to) ? mine.map((b) => b.to as ISODate).sort()[mine.length - 1] : null;
    return last == null || last >= today ? [{ value: svc.value, label: svc.label, last }] : [];
  });
}

/** «Η ΚΑΨΙΜΙ έχει θέσεις ως 14/01.», or «…και τις επόμενες μέρες.» when the service has no last day. */
export function aheadText(svc: AheadSvc): string {
  return 'Η ' + svc.label + ' έχει θέσεις ' + (svc.last ? 'ως ' + dm(svc.last) : 'και τις επόμενες μέρες') + '.';
}
