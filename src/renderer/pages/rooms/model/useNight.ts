// The day of «Απόψε» and the state of the page of one θάλαμος in that view (route params `rmN`, `rmDay`).
//
// Purpose: `useRoomDay` (the chosen day), `useNight` (where each man sleeps, null in «Ποιος μένει») and `useNightCount`
//   (the words of the head).
// Does NOT: decide where somebody sleeps (core/rooms/tonight.ts).
// Owner layer: renderer/pages/rooms. Why: the drawing, the head, the side column and the table share one day.
// Covering test: test/rooms-cover.test.ts.
import { useMemo } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import { tonightCount, tonightOf } from '../../../../core/rooms/tonight';
import { useNav, useStore } from '../../../shared/model';

/** The chosen day (today by default) and its setter. */
export function useRoomDay(): [ISODate, (d: ISODate) => void] {
  const nav = useNav();
  const { today } = useStore();
  const day = String(nav.params.rmDay || today);
  return [day, (d) => nav.set({ rmDay: d === today ? undefined : d })];
}

export function useNight() {
  const nav = useNav();
  const { state } = useStore();
  const [day] = useRoomDay();
  const on = nav.params.rmN === '1';
  return useMemo(() => (on ? { day, at: tonightOf(state, day) } : null), [on, day, state]);
}

/** «15 από 17 κοιμούνται εδώ» in «Απόψε», else null. */
export function useNightCount(planId: string): string | null {
  const { state } = useStore();
  const night = useNight();
  if (!night) return null;
  const n = tonightCount(state, night.day)[planId];
  return n ? `${n.in} από ${n.of} ${n.in === 1 ? 'κοιμάται' : 'κοιμούνται'} εδώ` : null;
}
