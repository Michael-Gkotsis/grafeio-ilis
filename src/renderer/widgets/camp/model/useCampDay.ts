// What the day view of the camp shows and what the user has chosen in it.
//
// Purpose: `useCampDay`: the day of the camp, the mode, the piece of the hours strip and the place chosen.
// Does NOT: draw or save anything; nothing of this is stored.
// Owner layer: renderer/widgets/camp. Why: the picture, the strip and the panel read one answer.
// Covering test: test/camp-day-screen.test.ts.
import { useCallback, useMemo, useState } from 'react';
import { campDay, cutNow, runningDay } from '../../../../core/camp/day';
import type { CampPlan } from '../../../../core/camp/types';
import type { ISODate } from '../../../../core/lib/dates';
import { dutyStartOf } from '../../../../core/model/settingsAccess';
import { useNowMin } from '../../../shared/lib/clock';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model/store';

/** `hour` = «Ανά ώρα», `day` = «Όλη η μέρα». */
export type DayMode = 'hour' | 'day';

export function useCampDay(plan: CampPlan, plans: readonly CampPlan[], date: ISODate) {
  const { state, today } = useStore();
  const min = useNowMin();
  // why: a closed function leaves the screen, so the cadre duties are left out before anything is counted
  const view = useMemo(() => (fnShown(state.settings, 'cadre') ? state : { ...state, cadreDuties: [] }), [state]);
  const data = useMemo(() => campDay(view, plan, date, plans), [view, plan, date, plans]);
  const now = { day: today, min };
  const running = runningDay(dutyStartOf(state.settings), now);
  const nowCut = cutNow(data.cuts, date, now);
  const [mode, setMode] = useState<DayMode>('hour');
  const [picked, setPicked] = useState<{ date: ISODate; start: number } | null>(null);
  const cut = data.cuts.find((c) => picked?.date === date && c.start === picked.start) ?? nowCut ?? data.cuts[0]!;
  const [selected, setSelected] = useState<string | null>(null);
  const place = data.places.find((p) => p.item.id === selected) ?? null;
  // why: a second press takes the selection away, for a user with no keyboard
  const press = useCallback((id: string) => setSelected((old) => (old === id ? null : id)), []);
  return {
    data,
    mode,
    setMode,
    cut,
    nowCut,
    pickCut: (start: number) => setPicked({ date, start }),
    running,
    place,
    press,
    clear: () => setSelected(null),
  };
}
