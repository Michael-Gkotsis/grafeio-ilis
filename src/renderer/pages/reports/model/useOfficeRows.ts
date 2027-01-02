// Έντυπα › form page: the numbers of the tables whose rows come from many offices, read once for the whole page.
//
// Purpose: `useOfficeRows(r, d, on)` = for each table of records (0 = the first) the answer of IPC `repOffices` (the
//   list of the offices, and the rows of the chosen ones), or undefined for another table and before the first answer. It asks after the first paint and `WAIT` ms after the last change,
//   drops a late answer and keeps the old one on the screen while the new one comes.
// Does NOT: count anything (the window has no copies of the offices) or ask when `on` is false.
// Owner layer: renderer/pages/reports. Why: every number of such a table on the page comes from this one read.
// Covering test: test/rec-offices-screen.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report, RepTable } from '../../../../core/model/reportTypes';
import type { RecDef, RecOf } from '../../../../core/reports/recTypes';
import type { RepOfficeRows } from '../../../../shared/ipc/repOffices';
import type { Fail } from '../../../../shared/ipc/results';

/** The pause after a change before main is asked again. */
export const WAIT = 400;

/** The answer for one table; `of` = what the table held when it was asked. */
export interface OfficeAnswer {
  of: RecOf;
  got: RepOfficeRows | Fail;
}

type Asked = Pick<RepTable, 'rec' | 'tday'> | null;

const askedOf = (r: Report): Asked[] =>
  [r as RepTable, ...(r.more || [])].map((t) =>
    t.kind === 'blank' && !t.ana && t.rec ? { rec: t.rec, tday: t.tday } : null,
  );

const ask = async (t: NonNullable<Asked>, d: string): Promise<OfficeAnswer> => {
  const of = t.rec!.of;
  try {
    return { of, got: await window.api.repOffices(t.rec!, t.tday, d) };
  } catch (e) {
    return { of, got: { ok: false, error: e instanceof Error ? e.message : String(e) } };
  }
};

/**
 * The rows main gave a table of many offices; null before the answer (or on an error), undefined for a table with no
 * offices.
 */
export const officeRowsOf = (rec: RecDef | undefined, a: OfficeAnswer | undefined) =>
  rec?.offices ? (a?.got.ok ? a.got.rows : null) : undefined;

/**
 * Asks main after `wait` ms for every table of records. The stop it returns (a newer change, or the page that closed)
 * makes the answer useless: a late one is never delivered.
 */
export function askLater(
  tables: Asked[],
  d: string,
  wait: number,
  done: (got: (OfficeAnswer | undefined)[]) => void,
): () => void {
  let live = true;
  const timer = setTimeout(async () => {
    const got = await Promise.all(tables.map((t) => (t ? ask(t, d) : undefined)));
    if (live) done(got);
  }, wait);
  return () => {
    live = false;
    clearTimeout(timer);
  };
}

/** The answers by table; an answer of another kind of record is not shown. */
export function useOfficeRows(r: Report, d: string, on: boolean): (OfficeAnswer | undefined)[] {
  const tables = askedOf(r);
  const key = on && tables.some(Boolean) ? JSON.stringify([tables, d]) : '';
  const [answers, setAnswers] = useState<(OfficeAnswer | undefined)[]>([]);
  const asked = useRef(false);
  useEffect(() => {
    if (!key) return;
    const stop = askLater(tables, d, asked.current ? WAIT : 0, setAnswers);
    asked.current = true;
    return stop;
  }, [key]);
  // the same array until the question or the answer changes
  return useMemo(
    () => tables.map((t, i) => (key && t && answers[i]?.of === t.rec!.of ? answers[i] : undefined)),
    [key, answers],
  );
}
