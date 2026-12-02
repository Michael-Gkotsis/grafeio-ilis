// The «Λόγος» of a move out: the buttons from the list «Λόγοι κίνησης», the text for «Άλλο…» and the option to keep it.
// Purpose: `useMoveWhy` (state and the buttons) and `rememberWhy` (adds an «Άλλο…» reason to the list).
// Does NOT: save the move (ui/MoveDialog.tsx) or draw anything.
// Owner layer: renderer/features/unit-moves. Why: MoveDialog stays under the function size limit.
// Covering test: test/audit-1811-phase5.test.ts.
import { useState } from 'react';
import { itemKey, itemName, listRows } from '../../../../shared/ranks';
import type { AppState } from '../../../../shared/domain';
import type { Command } from '../../../../shared/commands';

/**
 * State of the reason. The buttons are the base reasons first (they stay), then the list; «ΑΛΛΟ» is last for a reason
 * written now.
 * @decision Michael 18/11: «Λόγοι κίνησης» is a list in Settings.
 */
export function useMoveWhy(state: AppState) {
  const rows = listRows(state.settings.lists, 'moveWhys');
  const whys = [...rows.filter((r) => r.builtin || !r.hidden).map((r) => r.name), 'ΑΛΛΟ'];
  const [why, setWhy] = useState('ΜΕΤΑΘΕΣΗ');
  const [other, setOther] = useState('');
  const [remember, setRemember] = useState(false);
  const reason = why === 'ΑΛΛΟ' ? itemName(other, 'moveWhys') : why;
  const known = rows.some((r) => itemKey(r.name) === itemKey(reason) && (r.builtin || !r.hidden));
  return { whys, why, setWhy, other, setOther, remember, setRemember, reason, known };
}

/** The command that adds a written reason to the list «Λόγοι κίνησης» (and shows it again if it was hidden). */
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
          add: [...(u.add || []), { name: reason }],
          hide: (u.hide || []).filter((x) => itemKey(x) !== itemKey(reason)),
        },
      },
    },
    text: 'λίστα Λόγοι κίνησης: + ' + reason,
  };
}
