// Which duty jobs «Σήμερα» may ask of an office: a higher office that keeps no duties of its own gets none.
//
// Purpose: `dutiesKept` says if the empty seats and the empty cadre services are this office's work.
// Does NOT: count seats or make a job (dayJobs.ts, view.ts).
// Owner layer: renderer/pages/today (pure). Why: a Μονάδα or Ταξιαρχία with offices below that never put anybody on a
//   duty of its own was asked every day to fill the default seats. An office with nothing below is asked as always.
// Covering test: test/higher-office-duties.test.ts.
import type { AppState } from '../../../../shared/domain';

/** `guard`: the seats of the soldiers' duties; `cadre`: the cadre schedule. */
export interface DutiesKept {
  guard: boolean;
  cadre: boolean;
}

/**
 * @param s - the own state: `guards` (day -> seat -> person) and the cadre schedule, any day
 * @param officesBelow - the offices directly below; 0 = both true
 */
export function dutiesKept(s: Pick<AppState, 'guards' | 'cadreDuties'>, officesBelow: number): DutiesKept {
  if (!officesBelow) return { guard: true, cadre: true };
  return {
    guard: Object.values(s.guards).some((day) => Object.values(day).some(Boolean)),
    cadre: !!s.cadreDuties?.length,
  };
}
