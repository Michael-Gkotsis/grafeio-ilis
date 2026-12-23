// «Μέρες που δεν χρεώνονται» of step 3 of the declaration: whether the field shows, its text and its number.
// Purpose: `freeField`: the holidays at the two ends of the leave, what is proposed and what was typed.
// Does NOT: draw (ui/leaveFields.tsx), judge the leave (model/leaveGate.ts) or write the command (model/draft.ts).
// Owner layer: renderer/features/declare-status. Why: the field, the check and the command read the same number.
// @decision Michael 23/12 (ΦΕΚ proposal 8).
// Covering test: test/leave-ready-ui.test.ts.
import { edgeDays } from '../../../../core/leaves/freeDays';
import { daysBetween, type ISODate } from '../../../../core/lib/dates';
import { hasFreeDays, keyFor } from '../../../entities/leave-limit';
import type { DeclareState } from './state';

/** The field of one leave. */
export interface FreeField {
  /** The non-working days at the start and at the end. */
  edge: ISODate[];
  /** The text of the field: typed, else the proposal; '' when a correction has no saved number. */
  value: string;
  /** The number that counts: never more than the days of the leave. */
  free: number;
}

/** The field for the draft, or null when it is not a leave with an end whose rule says holidays at its ends are free. */
export function freeField(s: Pick<DeclareState, 'cmd' | 'store'>): FreeField | null {
  const { cmd, store } = s;
  const { state } = store;
  const key = keyFor(cmd.type, cmd.kind);
  if (!key || cmd.open || cmd.to < cmd.from || !hasFreeDays(state, cmd.pids, key)) return null;
  const edge = edgeDays(state.settings, cmd.from, cmd.to);
  const value = cmd.free ?? String(edge.length);
  return { edge, value, free: Math.min(Number(value) || 0, daysBetween(cmd.from, cmd.to)) };
}
