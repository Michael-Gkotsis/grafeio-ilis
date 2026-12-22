// Asks the engine for the table: one question at a time, the newest wins, the old answer stays meanwhile.
//
// Purpose: `useTable(def, key, scope)` = the last answer with its question, an error, and `slow` after `SLOW_MS`.
// Does NOT: count anything or keep answers of other questions.
// Owner layer: renderer/pages/tableview. Why: the question runs in the worker; a state change, another office, another
//   period or (only for a clock column, only while the page is seen) a new minute asks again.
// Covering test: test/tableview-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { TableAnswer, TableDef } from '../../../../core/tableview';
import { useNowMin } from '../../../shared/lib/clock';
import { useStore } from '../../../shared/model';
import { colOf } from './edit';
import { trimShown } from './ownLive';
import type { Moment } from './words';

/** After this the page shows that it is waiting. */
export const SLOW_MS = 150;

/** An answer with the question it answers. */
export interface Shown {
  /** The view id and period of the question: the grid scrolls again when it changes. */
  key: string;
  def: TableDef;
  answer: TableAnswer;
  moment: Moment;
  scope: string;
  /** The asked table with its answer, when it had more columns than the screen shows (ownLive.ts). */
  full?: { def: TableDef; answer: TableAnswer };
}

function useVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

/** The state of the question. */
export interface TableState {
  shown: Shown | null;
  error: string;
  busy: boolean;
  /** Busy for longer than `SLOW_MS`. */
  slow: boolean;
  retry: () => void;
}

/**
 * @param key - the view id and period, so that equal questions of one view compare
 * @param scope - whose numbers (`askScopeOf`)
 * @param off - the table cannot be asked (a filter names a column that does not exist): nothing is shown
 * @param extra - columns at the end of `def.cols` that are asked but not shown
 */
export function useTable(def: TableDef, key: string, scope: string, off = false, extra: string[] = []): TableState {
  const { state, today } = useStore();
  const now = useNowMin();
  const visible = useVisible();
  const clocked = def.cols.some((id) => colOf(state, def, id)?.clock);
  const minute = clocked ? now : 0;
  // why a text: the definition is a new object on every draw
  const askKey = JSON.stringify(def) + extra.join();
  const nowRef = useRef(now);
  nowRef.current = now;
  const [shown, setShown] = useState<Shown | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [slow, setSlow] = useState(false);
  const [again, setAgain] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    if (!visible) return;
    if (off) {
      ++seq.current;
      setShown(null);
      setError('');
      setBusy(false);
      setSlow(false);
      return;
    }
    const mine = ++seq.current;
    const moment = { today, now: nowRef.current };
    setBusy(true);
    const late = setTimeout(() => setSlow(true), SLOW_MS);
    const ask = async () => {
      const r = await window.api
        .tableRun(scope, def, moment)
        .catch((e: unknown) => ({ ok: false, error: String(e) }) as const);
      clearTimeout(late);
      if (mine !== seq.current) return;
      setSlow(false);
      setBusy(false);
      setError(r.ok ? '' : r.error);
      if (r.ok) setShown({ key, ...trimShown(def, r, extra), moment, scope, full: { def, answer: r } });
    };
    void ask();
    return () => clearTimeout(late);
  }, [state, scope, key, askKey, today, minute, visible, again, off]);
  return { shown, error, busy, slow, retry: () => setAgain((n) => n + 1) };
}
