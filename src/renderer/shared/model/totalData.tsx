// The numbers of a total that more than one place shows: the lines of `orgRows` and soldiers / cadre of each office.
//
// Purpose: `TotalProvider` (reads them once for the chosen scope) and `useTotalData()`; «Σήμερα» of a total and the chip
//   of the top bar read the same object, so they cannot say different numbers.
// Does NOT: join offices (ScopeProvider does) or decide the words.
// Owner layer: renderer/shared/model. Why: the chip is in app/ and the table in pages/; both may import from here.
// Outside a total the context is null and nothing is read or counted.
// Covering test: test/unit-today.test.ts.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { splitByOffice, type OfficeSplit } from '../../../core/org';
import type { OrgRowLine } from '../../../shared/ipc/org';
import type { AppState } from '../../../shared/domain';
import { useOrg } from './org';
import { useScope } from './scope';
import { useStore } from './store';

export interface TotalData {
  /** Null while main reads them. */
  lines: OrgRowLine[] | null;
  error: string;
  /** Office id → its soldiers and cadre of the day; an office with no copy (or no app) has no entry. */
  split: ReadonlyMap<string, OfficeSplit>;
  /** «<child> · όλο»: the id of that child. */
  root?: string;
  /** The settings of the own office while a total is shown (the joined or a copy's are not the brand of this PC). */
  home: AppState['settings'];
}

const TotalCtx = createContext<TotalData | null>(null);

/** The numbers of the total on the screen, or null outside a total. */
export const useTotalData = (): TotalData | null => useContext(TotalCtx);

/** Must stand under the store and the scope of the CHOSEN office (not of a page of the own office). */
export function TotalProvider({ children }: { children: ReactNode }) {
  const { all, root, own } = useScope();
  const { org } = useOrg();
  const { state, today } = useStore();
  // why `of`: after a change from one total to another the lines of the first must not show under the name of the second
  const [read, setRead] = useState<{ of?: string; lines: OrgRowLine[] | null; error: string }>({
    lines: null,
    error: '',
  });
  const { lines, error } = read.of === root ? read : { lines: null, error: '' };
  const total = !!all;
  const mine = own?.state ?? state;
  useEffect(() => {
    if (!total) return;
    let live = true;
    window.api.orgRows(today, root).then((r) => {
      if (!live) return;
      setRead((was) =>
        r.ok
          ? { of: root, lines: r.rows, error: '' }
          : { of: root, lines: was.of === root ? was.lines : null, error: r.error },
      );
    });
    return () => {
      live = false;
    };
    // a package taken changes `org`, the copies read again change `state`, a change of the own office (also made on
    // its own pages) changes `mine`; the old lines stay meanwhile
  }, [total, today, root, org, state, mine]);
  const selfId = org?.self.id;
  const split = useMemo(
    () =>
      total
        ? splitByOffice(state, today, !root && selfId ? { id: selfId, state: mine } : undefined)
        : new Map<string, OfficeSplit>(),
    [total, state, mine, today, root, selfId],
  );
  const value = useMemo<TotalData | null>(
    () => (total ? { lines, error, split, ...(root && { root }), home: mine.settings } : null),
    [total, lines, error, split, root, mine],
  );
  return <TotalCtx.Provider value={value}>{children}</TotalCtx.Provider>;
}
