// Handler: «Άλλοι θάλαμοι αυτό το ΣΚ…» (the rooms that go out on given days of a weekend).
//
// Purpose: `handleSetOutRooms` writes (or takes away) `DayPlan.rooms` of the given days, ONE command = ONE undo.
// Does NOT: change `rules.outRooms` (Ρυθμίσεις › Θάλαμοι), the hours of the day (dayPlans.ts) or who is out.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: PR 2.21 (P-098, P-233): other rooms for ONE weekend, with no change of the rule. Stored in the optional field
//   `rooms` of the existing `state.dayPlan` (kv «dayPlan»): no new key, no schema change; an older version ignores it.
// Covering test: test/pr221-rooms.test.ts.
import { dm, DOW_FULL, weekday } from '../../lib/dates';
import type { DayPlan } from '../../model/dutyRules';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

const same = (a?: number[], b?: number[]) => (a || []).join(',') === (b || []).join(',');
const roomsText = (rs: number[]) => (rs.length ? 'θάλαμοι ' + rs.join(', ') : 'οι θάλαμοι των Κανόνων');

/**
 * Handler of the command `setOutRooms`: `rooms` of a day = the rooms that go out; `null` or empty = back to the rule.
 * A day plan with nothing else left is removed, so «Ώρες» shows no change for it.
 */
export function handleSetOutRooms(s: AppState, c: CommandOf<'setOutRooms'>): Result {
  const dayPlan: Record<string, DayPlan> = { ...(s.dayPlan || {}) };
  const parts: string[] = [];
  for (const x of c.days) {
    const rooms = [...new Set(x.rooms || [])].sort((a, b) => a - b);
    const old = dayPlan[x.date];
    if (same(old?.rooms, rooms)) continue;
    const { rooms: _drop, ...rest } = old || {};
    const next: DayPlan = rooms.length ? { ...rest, rooms } : rest;
    if (Object.keys(next).length) dayPlan[x.date] = next;
    else delete dayPlan[x.date];
    parts.push(DOW_FULL[weekday(x.date)] + ' ' + dm(x.date) + ': ' + roomsText(rooms));
  }
  if (!parts.length) return { state: s, text: '', files: [] };
  return {
    state: { ...s, dayPlan },
    text: 'Θάλαμοι εξόδου: ' + parts.join(' · '),
    files: ['Εξοδούχοι-Παραμένοντες'],
  };
}
