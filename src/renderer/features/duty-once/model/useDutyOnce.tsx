// After an assign or a fill: asks «Μετρά για 1 ή για 2;» when someone got a 2nd duty on a day and has no answer yet.
// Purpose: `useDutyOnce` gives `ask(prev, next, dates, whos?)` and the open `dialog` (or null).
// Does NOT: find the people (core/cadre/dutyOnceAsk.ts `onceCandidates`) or keep the answer (command `setDutyOnce`).
// Owner layer: renderer/features/duty-once. Why: @decision Michael 26/11 (main #414). Used by «Υπηρεσίες» (assign,
//   auto-fill, ΠΣΚ fill) and by the cadre schedule (assign, auto-fill).
// Covering test: test/duty-once-2611.test.ts.
import { useCallback, useState } from 'react';
import type { AppState } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { onceCandidates, type OnceItem } from '../../../../core/cadre/dutyOnceAsk';
import { DutyOnceDialog } from '../ui/DutyOnceDialog';

/** What `useDutyOnce` returns. */
export interface DutyOnceAsk {
  /**
   * Opens the question when `next` gave someone a 2nd duty on one of `dates` (`whos`: only these «Μετρά για 1» keys).
   * `next` null (the command failed): nothing.
   */
  ask: (prev: AppState, next: AppState | null, dates: ISODate[], whos?: string[]) => void;
  /** The open dialog, or null. */
  dialog: JSX.Element | null;
}

/** The «Μετρά για 1» question of a screen. */
export function useDutyOnce(): DutyOnceAsk {
  const [items, setItems] = useState<OnceItem[] | null>(null);
  const ask = useCallback((prev: AppState, next: AppState | null, dates: ISODate[], whos?: string[]) => {
    if (!next) return;
    const l = onceCandidates(prev, next, dates, whos);
    if (l.length) setItems(l);
  }, []);
  const dialog = items && <DutyOnceDialog items={items} onClose={() => setItems(null)} />;
  return { ask, dialog };
}
