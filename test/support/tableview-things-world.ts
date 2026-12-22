// A made-up office with cadre, their duties and absences, weapons, vehicles, exits, leaves and medical records.
import type { TableDef, ThingKey } from '../../src/core/tableview';
import type { AppState } from '../../src/shared/domain';
import { benchState } from '../../bench/state';

export const TODAY = '2026-12-15';
export const WHEN = { today: TODAY, now: 9 * 60 + 41 };

let kept: AppState | undefined;

/** Built once for each test file: the full setup takes some seconds. */
export function thingsWorld(): AppState {
  kept ??= benchState({ n: 60, days: 40, fut: 8, end: TODAY, unit: true, full: true });
  return kept;
}

/** A table of one kind of thing, over one day unless `period` says else. */
export const thingDef = (of: ThingKey, cols: string[], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'thing', of },
  cols,
  period: { k: 'range', from: TODAY, to: TODAY },
  ...more,
});
