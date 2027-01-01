// The edits of the choice rows in the form of a list field (pure).
//
// Purpose: `renamed`, `moved`, `added`, `removed`, `pasted` over the rows of a draft.
// Does NOT: check the names (view.ts `draftProblem`) or draw (ui/ChoiceRows.tsx).
// Owner layer: renderer/features/own-fields. Why: a test can read the rules with no screen.
// Covering test: test/own-fields-types-ui.test.ts.
import type { ChoiceRow } from './view';

const fresh = (rows: readonly ChoiceRow[], offset = 0): number => Math.max(-1, ...rows.map((r) => r.key)) + 1 + offset;

const row = (key: number, name: string): ChoiceRow => ({ key, name, off: false, used: false });

export const renamed = (rows: readonly ChoiceRow[], i: number, name: string): ChoiceRow[] =>
  rows.map((r, k) => (k === i ? { ...r, name } : r));

export const toggled = (rows: readonly ChoiceRow[], i: number): ChoiceRow[] =>
  rows.map((r, k) => (k === i ? { ...r, off: !r.off } : r));

/** Row `i` one place up (`by` -1) or down (1); the same rows at an end. */
export function moved(rows: readonly ChoiceRow[], i: number, by: -1 | 1): ChoiceRow[] {
  const j = i + by;
  const next = [...rows];
  if (j < 0 || j >= rows.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export const added = (rows: readonly ChoiceRow[]): ChoiceRow[] => [...rows, row(fresh(rows), '')];

export const removed = (rows: readonly ChoiceRow[], i: number): ChoiceRow[] => {
  const next = rows.filter((_, k) => k !== i);
  return next.length ? next : [row(fresh(rows), '')];
};

/**
 * Several lines pasted in row `i` (between the characters `from` and `to` of its name): the first stays in the row, each of
 * the others becomes a new row after it.
 */
export function pasted(rows: readonly ChoiceRow[], i: number, text: string, from: number, to: number): ChoiceRow[] {
  const name = rows[i].name;
  const parts = (name.slice(0, from) + text + name.slice(to)).split(/\r?\n/).map((p) => p.trim());
  const [first = '', ...rest] = parts.filter(Boolean);
  const more = rest.map((p, k) => row(fresh(rows, k), p));
  return [...rows.slice(0, i), { ...rows[i], name: first }, ...more, ...rows.slice(i + 1)];
}
