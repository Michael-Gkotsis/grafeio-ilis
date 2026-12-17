// The words and counts the unit's «Υπηρεσίες» screens show about the men of the offices below (L4.3).
//
// Purpose: `officeOfPid` (which office a pooled soldier comes from), `poolDay` (dd/mm of a pool), `lateOffices` (offices whose
//   package is older than `remindDays`), `poolsLine` («Στοιχεία λόχων: 1ος Λόχος 16/12 · 2ος Λόχος 12/12»), `spreadCounts`
//   and `spreadLine` («Από: Μονάδα 4 · 1ος Λόχος 30»), `poolsSame` (the same pools again, so a reload keeps the reference).
// Does NOT: read a copy (main does), colour anything or draw (renderer/pages/guard).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the picker, the seat line and the day strip must agree on the office of a man and on a late package.
// Covering test: test/levels-pool-screens.test.ts.
import type { ISODate } from '../lib/dates';
import { freshness } from './orgFile';
import { belowIndex, type PoolOffice } from './pool';

/** The office a pooled soldier comes from; null for the unit's own man, a cadre seat number or an unknown office. */
export function officeOfPid(pools: readonly PoolOffice[], pid: number): PoolOffice | null {
  const i = belowIndex(pid);
  if (i === null) return null;
  return pools.find((p) => p.index === i) ?? null;
}

/** The name of an office as the picker and the seat line say it: «1ος Λόχος», or «2η Διμοιρία (1ος Λόχος)» for an office further below (L5.6). */
export const officeLabel = (p: Pick<PoolOffice, 'name' | 'via'>): string => (p.via ? `${p.name} (${p.via})` : p.name);

/** The label of the office a pooled soldier comes from (`officeLabel`); undefined for the unit's own man. */
export const officeLabelOf = (pools: readonly PoolOffice[], pid: number): string | undefined => {
  const o = officeOfPid(pools, pid);
  return o ? officeLabel(o) : undefined;
};

/** «16/12» of a pool: the day of its data (`at` = 'YYYY-MM-DD…'), '' when the pool has none. */
export function poolDay(pool: Pick<PoolOffice, 'at'>): string {
  const d = pool.at?.slice(0, 10);
  return d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
}

/** The offices whose package is older than `remindDays` days (or has no day): the data of their men may be old. */
export function lateOffices(pools: readonly PoolOffice[], today: ISODate, remindDays: number): PoolOffice[] {
  return pools.filter((p) => !freshness(p.at, today, remindDays).ok);
}

/** One office of the line «Στοιχεία λόχων»: its name with the day, and whether it is late. */
export interface PoolLinePart {
  id: string;
  text: string;
  late: boolean;
}

/** The parts of the line «Στοιχεία λόχων: 1ος Λόχος 16/12 · …»; empty with no pools. */
export function poolsLine(pools: readonly PoolOffice[], today: ISODate, remindDays: number): PoolLinePart[] {
  const late = new Set(lateOffices(pools, today, remindDays).map((p) => p.id));
  return pools.map((p) => ({ id: p.id, text: (p.name + ' ' + poolDay(p)).trim(), late: late.has(p.id) }));
}

/** How many seats of the day each office holds: `own` = the unit's own men, then one entry per office below with seats. */
export interface SpreadCount {
  name: string;
  n: number;
}

/** Counts the filled seats of `guards` (seat key → pid) by office. Cadre seats (pid ≤ 0) are not counted. */
export function spreadCounts(
  guards: Readonly<Record<string, number | null | undefined>>,
  pools: readonly PoolOffice[],
  own: string,
): SpreadCount[] {
  const pids = Object.values(guards).filter((pid): pid is number => !!pid && pid > 0);
  const ownN = pids.filter((pid) => belowIndex(pid) === null).length;
  const below = pools
    .map((p) => ({ name: p.name, n: pids.filter((pid) => belowIndex(pid) === p.index).length }))
    .filter((c) => c.n > 0);
  return [{ name: own, n: ownN }, ...below];
}

/** «Από: Μονάδα 4 · 1ος Λόχος 30» (an office with no seat is left out); '' when every seat is the unit's own (or none is filled). */
export function spreadLine(counts: readonly SpreadCount[]): string {
  if (counts.length < 2) return '';
  return (
    'Από: ' +
    counts
      .filter((c) => c.n > 0)
      .map((c) => c.name + ' ' + c.n)
      .join(' · ')
  );
}

/** True when `next` holds the same pools as `prev` (ids, days, soldiers, statuses, duties by length and signature), so the reference can stay. */
export function poolsSame(prev: readonly PoolOffice[], next: readonly PoolOffice[]): boolean {
  return prev.length === next.length && prev.every((p, i) => JSON.stringify(p) === JSON.stringify(next[i]));
}
