// The answers of the cards and of the page of a measure: asked ONE AT A TIME, kept for the visit.
//
// Purpose: `useMeasureData(scope)` gives `get(key)` (the table of an answer, `null` = it failed, undefined = not yet) and
//   `ask(jobs)` (puts the questions in a queue and returns the function that stops it). The queue is `runQueue` of
//   gallery.ts, so the screen paints first and an answer comes after another; a newer period or another page stops the
//   queue (`stopped`), so a late answer is never kept for the wrong days (its key has the days anyway).
// Does NOT: know what a question means (measureAsk.ts) or draw.
// Owner layer: renderer/pages/analyses. Why: a question is a real query on a PC that is 6–10× slower than a development
//   PC. The answers are in a `Map` of a ref of this hook (never module state), key = scope + measure + days + role.
// Covering test: test/analyses-home-screen.test.ts.
import { useCallback, useRef, useState } from 'react';
import type { Table } from '../../../../core/analytics/types';
import { FIRST_PIC_MS, runQueue } from './gallery';
import type { Job } from './measureAsk';

/** What `useMeasureData()` gives. */
export interface MeasureData {
  /** The table of an answer; `null` = the question failed; undefined = not answered yet. */
  get: (key: string) => Table | null | undefined;
  /** Asks the jobs one at a time; returns the stop function (call it in the cleanup of the effect). */
  ask: (jobs: Job[], first?: number) => () => void;
}

/** The answers for `scope`. */
export function useMeasureData(scope: string): MeasureData {
  const kept = useRef(new Map<string, Table | null>());
  const [, setTick] = useState(0);
  const at = (key: string): string => scope + '\u0000' + key;
  const ask = useCallback(
    (jobs: Job[], first = FIRST_PIC_MS) => {
      let dead = false;
      const make = async (j: Job) => {
        let t: Table | null = null;
        try {
          const r = await window.api.analysisRun(scope, j.query);
          t = r.ok ? r : null;
        } catch {
          // a failed question shows «Χωρίς στοιχεία»
        }
        if (dead) return;
        kept.current.set(at(j.key), t);
        setTick((n) => n + 1);
      };
      // a macrotask between answers gives the screen its turn to paint and to answer a press
      const pause = (isFirst: boolean) => new Promise<void>((r) => setTimeout(r, isFirst ? first : 0));
      void runQueue(jobs, { done: (j) => kept.current.has(at(j.key)), run: make, stopped: () => dead, pause });
      return () => {
        dead = true;
      };
    },
    // `at` reads `scope`
    [scope],
  );
  return { get: (key) => kept.current.get(at(key)), ask };
}
