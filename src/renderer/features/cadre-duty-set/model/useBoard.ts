// The actions of the board «Ομάδες» (PR 2.35): put a member in a group, take him out, make a new group.
// Purpose: `useBoard` gives the board and one function for each change; every change is ONE command, so ONE undo.
// Does NOT: draw anything (ui/GroupsBoard.tsx) or edit the services of a group (the part «Όρια»).
// Owner layer: renderer/features/cadre-duty-set. Why: the drag, the menu «Βάλ' τον στην ομάδα…» and the «×» all end here.
// Covering test: test/pr235-groups-board.test.ts.
import { useMemo } from 'react';
import { dutyCfgOf, newDutyId } from '../../../../shared/cadreDuty';
import { useStore } from '../../../shared/model';
import { boardOf } from './boardView';

/** The board and its actions. `newGroup` answers true when the group was made. */
export function useBoard() {
  const { state, run } = useStore();
  const board = useMemo(
    () => boardOf(state),
    // `boardOf` reads only these parts of the state
    [state.cadreList, state.cadreDutyOf, state.settings],
  );
  const join = (cid: string, gid: string) => run({ t: 'setCadreMember', gid, cid, on: true }, false);
  const leave = (cid: string, gid: string) => run({ t: 'setCadreMember', gid, cid, on: false }, false);
  const newGroup = async (name: string): Promise<boolean> => {
    const cfg = dutyCfgOf(state.settings);
    const text = name.trim();
    if (!text) return false;
    const id = newDutyId(
      cfg.groups.map((g) => g.id),
      'g',
    );
    const ok = await run(
      {
        t: 'setSettings',
        settings: { cadreDuty: { ...cfg, groups: [...cfg.groups, { id, name: text, services: [] }] } },
        text: 'υπηρεσίες στελεχών (νέα ομάδα ' + text + ')',
      },
      false,
    );
    return !!ok;
  };
  return { board, join, leave, newGroup };
}
