// One place up or down in the order of the own fields (pure).
//
// Purpose: `movedField`: the stored list with the new `ord` of the field that moves one place among the fields that are
//   not hidden.
// Does NOT: rearrange the stored list (each field is one journal row), change a field of another desk, or make the history
//   text (core/commands/handlers/ownFields.ts).
// Owner layer: core/people (pure).
// Why: two desks must not write each other's rows, so the order is a number on the field. Numbers can be equal (two desks
//   that add a field at the same time), so every new place is checked against the stored order, which breaks the tie.
// Covering test: test/own-fields-order.test.ts.
import type { OwnField } from '../model/ownField';
import { orderKey } from './ownFields';

interface Slot {
  f: OwnField;
  i: number;
  key: number;
}

const before = (a: Slot, b: Slot): number => a.key - b.key || a.i - b.i;

/** A key that puts `x` after `a` and before `b`, or null when their equal keys leave no room for him. */
function between(x: Slot, a: Slot | undefined, b: Slot | undefined): number | null {
  if (!a) return b ? b.key - 1 : null;
  if (!b) return a.key + 1;
  if (a.key === b.key) return a.i < x.i && x.i < b.i ? a.key : null;
  const mid = (a.key + b.key) / 2;
  return mid > a.key && mid < b.key ? mid : null;
}

const put = (list: readonly OwnField[], ords: ReadonlyMap<string, number>): OwnField[] =>
  list.map((f) => {
    const ord = ords.get(f.id);
    return ord === undefined ? f : { ...f, ord };
  });

/** Two neighbours of the same desk change keys; null when equal keys would give another order. */
function swapped(vis: readonly Slot[], at: number, desk: string): Map<string, number> | null {
  const [a, b] = [vis[at], vis[at + 1]];
  if (a.f.desk !== desk || b.f.desk !== desk) return null;
  const next = vis.map((s) => (s === a ? { ...s, key: b.key } : s === b ? { ...s, key: a.key } : s)).sort(before);
  if (next[at].f !== b.f || next[at + 1].f !== a.f) return null;
  return new Map([
    [a.f.id, b.key],
    [b.f.id, a.key],
  ]);
}

/** New keys for every field of `desk` that stands together with `m` in the wanted order; null when there is no room. */
function spread(want: readonly Slot[], m: Slot, desk: string): Map<string, number> | null {
  let lo = want.indexOf(m);
  let hi = lo;
  while (want[lo - 1]?.f.desk === desk) lo--;
  while (want[hi + 1]?.f.desk === desk) hi++;
  const run = want.slice(lo, hi + 1);
  const [a, b] = [want[lo - 1], want[hi + 1]];
  const low = a?.key ?? (b?.key ?? 0) - run.length - 1;
  const high = b?.key ?? low + run.length + 1;
  const keys = run.map((_, n) => low + ((high - low) * (n + 1)) / (run.length + 1));
  const fits = keys.every((k, n) => k > (keys[n - 1] ?? low) && k < high);
  return fits ? new Map(run.map((s, n) => [s.f.id, keys[n]])) : null;
}

/** Only the field `m` gets a key: the nearest place in the direction `by` that the keys of the others leave open. */
function alone(vis: readonly Slot[], m: Slot, by: -1 | 1): Map<string, number> {
  const rest = vis.filter((s) => s !== m);
  const from = vis.indexOf(m) + by;
  for (let step = 0; step < vis.length; step++) {
    const at = from + by * step;
    const key = between(m, rest[at - 1], rest[at]);
    if (key !== null) return new Map([[m.f.id, key]]);
  }
  return new Map();
}

/**
 * The list with the field `id` one place up (`by` -1) or down (1) among the fields that are not hidden; the same list at an
 * end. Only fields of `desk` change. Edge case: when two fields of OTHER desks have the same key around the new place and
 * the stored order does not let it in between them, it goes past both (no change of fields of `desk` can do less).
 */
export function movedField(list: readonly OwnField[], id: string, by: -1 | 1, desk: string): readonly OwnField[] {
  const vis = list
    .map((f, i): Slot => ({ f, i, key: orderKey(f, i) }))
    .filter((s) => !s.f.hidden)
    .sort(before);
  const pos = vis.findIndex((s) => s.f.id === id);
  const to = pos + by;
  if (pos < 0 || to < 0 || to >= vis.length) return list;
  const m = vis[pos];
  const want = [...vis];
  [want[pos], want[to]] = [want[to], want[pos]];
  const one = (): Map<string, number> | null => {
    const key = between(m, want[to - 1], want[to + 1]);
    return key === null ? null : new Map([[id, key]]);
  };
  const ords = swapped(vis, Math.min(pos, to), desk) ?? one() ?? spread(want, m, desk) ?? alone(vis, m, by);
  return put(list, ords);
}
