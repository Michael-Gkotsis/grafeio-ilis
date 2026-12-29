// A total can have hundreds of names in one group: the first 50 are drawn, then «Δείξε κι άλλους».
//
// Purpose: `useFirstNames` (the rows to draw now) and `MoreNames` (the button that draws the next ones).
// Does NOT: cut anything outside a total, or before the search (the rows come already filtered).
// Owner layer: renderer/pages/strength. Why: an Atom cannot draw thousands of rows at once.
// Covering test: test/office-table.test.ts.
import { useState } from 'react';
import { useScope } from '../../../shared/model';
import { Button } from '../../../shared/ui';

export const FIRST_NAMES = 50;

export function useFirstNames<T>(all: T[]) {
  const total = !!useScope().all;
  const [shown, setShown] = useState(FIRST_NAMES);
  const rows = total && all.length > shown ? all.slice(0, shown) : all;
  return { rows, more: all.length - rows.length, showMore: () => setShown((n) => n + FIRST_NAMES * 4) };
}

export function MoreNames({ n, onMore }: { n: number; onMore: () => void }) {
  if (!n) return null;
  return (
    <Button variant="ghost" size="sm" onClick={onMore}>
      Δείξε κι άλλους ({n})
    </Button>
  );
}
