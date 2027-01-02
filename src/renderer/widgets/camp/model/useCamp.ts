// What main says about the locked drawing, and the way to send a new one.
//
// Purpose: `useCamp` reads the state of the file when the part appears and keeps the open plans.
// Does NOT: keep the code (the dialogs hold it only while they are open) or the draft (model/useCampDraw.ts).
// Owner layer: renderer/widgets/camp. Why: main holds the open drawing; the screen only shows what main answers.
// Covering test: test/camp-screen.test.ts.
import { useCallback, useEffect, useState } from 'react';
import type { CampPlan } from '../../../../core/camp/types';

export type Camp =
  | { state: 'loading' }
  | { state: 'none' }
  | { state: 'locked' }
  | { state: 'open'; plans: CampPlan[] };

/** The state of the drawing. `error` = why the last call failed. */
export function useCamp() {
  const [camp, setCamp] = useState<Camp>({ state: 'loading' });
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    const r = await window.api.campState();
    if (!r.ok) {
      setError(r.error);
      setCamp({ state: 'none' });
      return;
    }
    setError('');
    setCamp(r.state === 'open' ? { state: 'open', plans: r.plans ?? [] } : { state: r.state });
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  /** Saves the whole list of plans; false when it did not (the reason is in `error`). */
  const save = useCallback(async (plans: CampPlan[]) => {
    const r = await window.api.campSave(plans);
    setError(r.ok ? '' : r.error);
    if (r.ok) setCamp({ state: 'open', plans: r.plans });
    return r.ok;
  }, []);
  const lock = useCallback(async () => {
    await window.api.campLock();
    await reload();
  }, [reload]);
  return { camp, error, setCamp, reload, save, lock };
}
