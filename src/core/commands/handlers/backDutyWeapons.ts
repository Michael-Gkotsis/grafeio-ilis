// Handler: «Γύρισαν»: the hand moves of a duty that ended come back at the end of the duty.
//
// Purpose: `handleBackDutyWeapons` writes `inDay` / `inTime` = the duty end and `inReason` = ARM_BACK («ΛΗΞ ΥΠΗΡΕΣΙΑΣ»)
//   on each open move named by `ids`; one command = one undo (the patch restores the open moves).
// Does NOT: find which moves ended (core/weapons/dutyEnded.ts) or touch the automatic duty moves.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: sim finding P-112 d: such a move stayed «Εκτός» for ever after its duty ended.
// Covering test: test/pr222b-duty-weapons-back.test.ts.
import type { AppState } from '../../model/state';
import type { WeaponMove } from '../../model/records';
import { ARM_BACK } from '../../weapons/armed';
import { moveDutyEnd } from '../../weapons/dutyEnded';
import { backDutyText } from '../../weapons/dutyEndedText';
import { upper } from '../../lib/text';
import type { CommandOf, Ctx, SeatMap, Result } from '../types';
import { shortName } from '../../model/person';

/** Handler of the command `backDutyWeapons`. A move that is closed or has no duty end is left as it is. */
export function handleBackDutyWeapons(s: AppState, c: CommandOf<'backDutyWeapons'>, _ctx: Ctx, pm: SeatMap): Result {
  const ids = new Set(c.ids);
  const done: WeaponMove[] = [];
  const weaponLog = (s.weaponLog || []).map((m) => {
    const e = ids.has(m.id) && !m.inDay ? moveDutyEnd(s, m) : null;
    if (!e) return m;
    const x: WeaponMove = { ...m, inDay: e.endDay, inTime: e.endTime, inReason: ARM_BACK };
    done.push(x);
    return x;
  });
  if (!done.length) throw new Error('Δεν βρέθηκε υπηρεσία που έληξε για αυτά τα όπλα');
  const names = done.map((m) => {
    const p = pm.get(m.pid);
    return p ? shortName(p) : '?';
  });
  return {
    state: { ...s, weaponLog },
    text: backDutyText(
      done.map((m) => upper(m.reason)),
      names,
    ),
    files: [],
  };
}
