// The leave check of «Δήλωση κατάστασης» (G1 part 3, mockup 5): who may be given the leave and who is blocked.
// Purpose: `declareGate` (the check of the draft on step 3), `blockedText` (the red sentence) and `gateStop` (why «Συνέχεια»
//   cannot go on, or null).
// Does NOT: run or refuse a command (`declare` never refuses because of a limit) or draw the lines (entities/leave-limit does).
// Owner layer: renderer/features/declare-status. Why: Michael 17/12: a man without `overOk` is not given a leave over a limit.
// Covering test: test/leave-check-ui.test.ts.
import { chargedDays } from '../../../../core/leaves/freeDays';
import { gateOf, keyFor, type Gate } from '../../../entities/leave-limit';
import { freeField } from './freeDays';
import type { DeclareState } from './state';

/**
 * The check of the leave being declared, for every chosen man, on step 3 only. Null for a status that is not a leave, with no
 * man chosen, or on another step. The leave being corrected (`fix`) is not counted twice (`skipId`), and a correction of the same
 * kind that does not make it longer is never checked: he has those days already (an old leave over a limit stays correctable).
 */
export function declareGate(s: Pick<DeclareState, 'cmd' | 'fix' | 'store' | 'step'>): Gate | null {
  const { cmd, fix, store } = s;
  const key = keyFor(cmd.type, cmd.kind);
  if (s.step !== 3 || !key || !cmd.pids.length) return null;
  const free = freeField(s)?.free || 0;
  if (
    fix &&
    keyFor(fix.type, fix.kind) === key &&
    chargedDays(cmd.from, cmd.to, free) <= chargedDays(fix.from, fix.to, fix.free)
  )
    return null;
  return gateOf(store.state, cmd.pids, key, cmd.from, cmd.open ? cmd.from : cmd.to, store.today, fix?.id, free);
}

/** «ΣΤΡ ΝΙΚΑΣ Α., ΣΤΡ ΔΗΜΟΥ Κ.»: the blocked men, by their short names. */
export const blockedNames = (g: Gate): string =>
  g.rows
    .filter((r) => r.verdict.block)
    .map((r) => r.name)
    .join(', ');

/** Why step 3 cannot go on: nobody can be given the leave. Null when at least one man can. */
export function gateStop(g: Gate | null): string | null {
  if (!g?.blocked.length || g.allowed.length) return null;
  return (
    (g.blocked.length === 1
      ? 'Αυτή η άδεια περνά το όριο και δεν έχει άδεια να το περάσει.'
      : 'Αυτές οι άδειες περνούν το όριο και δεν έχουν άδεια να το περάσουν.') +
    ' Επίτρεψέ του να το περάσει, ή άλλαξε τις μέρες.'
  );
}

/** The sentence after the blocked men were taken out of the declaration. */
export const droppedText = (g: Gate): string =>
  'Βγήκαν από τη δήλωση: ' + blockedNames(g) + ' (περνούν το όριο). Πάτα ξανά «Συνέχεια» για τους υπόλοιπους.';
