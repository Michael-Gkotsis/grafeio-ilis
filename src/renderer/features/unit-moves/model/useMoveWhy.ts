// The «Λόγος» of a move out: the buttons from the list «Λόγοι κίνησης», the text for «Άλλο…» and the option to keep it.
// Purpose: `useMoveWhy` (state and the buttons) and `rememberWhy` (adds an «Άλλο…» reason to the list).
// Does NOT: save the move (ui/MoveDialog.tsx) or draw anything.
// Owner layer: renderer/features/unit-moves. Why: MoveDialog stays under the function size limit.
// Covering test: test/audit-1811-phase5.test.ts.
import { useState } from 'react';
import { itemKey, itemName, LEAVE_AWAY_NO_COL, listRows, moveStays } from '../../../../shared/ranks';
import type { AppState } from '../../../../shared/domain';
import type { Command } from '../../../../shared/commands';

/**
 * State of the reason. The buttons are the base reasons first (they stay), then the list; «ΑΛΛΟ» is last for a reason
 * written now. `first`: the reason picked at the start when it is one of the buttons (else «ΜΕΤΑΘΕΣΗ»).
 * @decision Michael 18/11: «Λόγοι κίνησης» is a list in Settings.
 */
export function useMoveWhy(state: AppState, first?: string) {
  const rows = listRows(state.settings.lists, 'moveWhys');
  const whys = [...rows.filter((r) => r.builtin || !r.hidden).map((r) => r.name), 'ΑΛΛΟ'];
  const [why, setWhy] = useState(first && whys.includes(first) ? first : 'ΜΕΤΑΘΕΣΗ');
  const [other, setOther] = useState('');
  const [remember, setRemember] = useState(false);
  const reason = why === 'ΑΛΛΟ' ? itemName(other, 'moveWhys') : why;
  const known = rows.some((r) => itemKey(r.name) === itemKey(reason) && (r.builtin || !r.hidden));
  return { whys, why, setWhy, other, setOther, remember, setRemember, reason, known };
}

/**
 * True when a move out for this reason keeps the soldier in the strength (main #428). A reason written under «Άλλο…»
 * that the list will keep gets the default «Απών, πουθενά» of a new reason; one that is not kept leaves the strength.
 */
export function whyStays(state: AppState, w: ReturnType<typeof useMoveWhy>): boolean {
  if (w.why === 'ΑΛΛΟ' && !w.known) return w.remember;
  return moveStays(w.reason, state.settings.lists);
}

/**
 * The command that adds a written reason to the list «Λόγοι κίνησης» (and shows it again if it was hidden), with the
 * default «Απών, πουθενά στην ΗΚΑΙ» of a new reason (main #428).
 */
export function rememberWhy(state: AppState, reason: string): Command {
  const l = state.settings.lists || {};
  const u = l.moveWhys || {};
  return {
    t: 'setSettings',
    settings: {
      lists: {
        ...l,
        moveWhys: {
          ...u,
          add: [...(u.add || []), { name: reason, col: LEAVE_AWAY_NO_COL }],
          hide: (u.hide || []).filter((x) => itemKey(x) !== itemKey(reason)),
        },
      },
    },
    text: 'λίστα Λόγοι κίνησης: + ' + reason,
  };
}
