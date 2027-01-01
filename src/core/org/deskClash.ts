// The record of a clash of two desks: both changed the same record before they exchanged (improvement 1).
//
// Purpose: `DeskClash`, `readClashes` (never throws), `addClashes` (keeps at most `CLASH_MAX`, seen ones go first).
// Does NOT: find a clash (main/shared/db/deskReview.ts does, on the main desk only), write the lost value back
//   (core/commands/handlers/clash.ts) or say it in words (clashWords.ts).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the value that reached the main desk last wins on every desk, so the other one would vanish without a word. The record
//   keeps both (kv «deskClash», travels to every desk like any record; an older version does not read it).
// Covering test: test/levels-desk-clash.test.ts.
import type { DeskArea } from './types';

/** Most clashes kept. */
export const CLASH_MAX = 50;
/** A value with a longer text is not kept (`big`): then there is nothing to put back. */
export const CLASH_VALUE_MAX = 20000;

/** One record two desks changed. */
export interface DeskClash {
  id: string;
  /** The record as `rowId`: `<table>|<key>`. */
  key: string;
  area: DeskArea | 'any';
  /** The desk whose value is in force (it reached the main desk last). */
  desk: string;
  /** The desk whose value was covered. */
  other: string;
  /** When the main desk noted it (local `YYYY-MM-DDTHH:MM`; shown only, never compared with a file). */
  at: string;
  /** The value in force and the covered one, as JSON text; null = deleted. */
  win: string | null;
  lose: string | null;
  /** A value was too long to keep: `win` and `lose` are null and only «Εντάξει» is offered. */
  big?: true;
  seen?: true;
}

const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isValue = (v: unknown): v is string | null => v === null || typeof v === 'string';

const readOne = (v: unknown): DeskClash | null => {
  const c = v as Partial<DeskClash> | null;
  if (!c || typeof c !== 'object') return null;
  if (![c.id, c.key, c.area, c.desk, c.other, c.at].every(isText) || !isValue(c.win) || !isValue(c.lose)) return null;
  return c as DeskClash;
};

/** The clashes from unknown JSON: what is not a clash is left out. Never throws. */
export const readClashes = (v: unknown): DeskClash[] =>
  Array.isArray(v) ? v.map(readOne).filter((c): c is DeskClash => c !== null) : [];

/** True when the covered value can be written back: it was kept, and it is not a whole soldier added or removed. */
export const canTake = (c: DeskClash): boolean =>
  !c.big && !(c.key.startsWith('person|') && (c.win === null || c.lose === null));

/** `list` with `more` at the end, cut to `CLASH_MAX`: the oldest seen ones go first, then the oldest. */
export function addClashes(list: readonly DeskClash[], more: readonly DeskClash[]): DeskClash[] {
  const all = [...list, ...more];
  const over = all.length - CLASH_MAX;
  if (over <= 0) return all;
  const order = [...all.filter((c) => c.seen), ...all.filter((c) => !c.seen)];
  const drop = new Set(order.slice(0, over));
  return all.filter((c) => !drop.has(c));
}
