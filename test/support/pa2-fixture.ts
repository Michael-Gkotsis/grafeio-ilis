// PA.2 fixture: the screens world with a known set of statuses of soldiers and of cadre members (frozen clock, TODAY).
// Purpose: `pa2State` gives 12 soldiers, 6 cadre members and the statuses listed below, so the tests count by hand.
// Does NOT: render anything.
import type { AppState, Status } from '../../src/shared/domain';
import { addDays } from '../../src/shared/dates';
import { snapshotState, TODAY } from './screens-harness';

const st = (id: string, pid: number, type: string, from: number, to: number, kind?: string): Status =>
  ({ id, pid, type, from: addDays(TODAY, from), to: addDays(TODAY, to), ...(kind ? { kind } : {}) }) as Status;

/**
 * Soldiers: ΕΥ ×2 and ΕΟ ×1 in force, one ΕΥ ended 5 days ago (med); one penalty in force (pun); two LEAVE and one SICK in
 * force (leave); one secondment (kin).
 * Cadre (by `cadreList` order): ey (med), nos (med), tim (pun), ka (leave), os (kin), and one ka that ended 3 days ago.
 */
export function pa2State(): AppState {
  const base = snapshotState();
  const c = base.cadreList;
  const abs = (i: number, kind: string, from: number, to: number) => ({
    id: 'ca' + i + kind,
    cid: c[i].id,
    kind,
    from: addDays(TODAY, from),
    to: addDays(TODAY, to),
  });
  return {
    ...base,
    statuses: [
      st('m1', 1, 'EY', -2, 3),
      st('m2', 2, 'EY', -1, 1),
      st('m3', 3, 'EO', 0, 4),
      st('m4', 4, 'EY', -9, -5),
      st('p1', 5, 'PUN', -1, 2),
      st('l1', 6, 'LEAVE', -1, 3),
      st('l2', 7, 'LEAVE', 0, 2),
      st('l3', 8, 'SICK', -2, 1),
      st('k1', 9, 'APS', -3, 30),
    ],
    cadreAbs: [
      abs(0, 'ey', -1, 2),
      abs(1, 'nos', 0, 5),
      abs(2, 'tim', -2, 1),
      abs(3, 'ka', -1, 6),
      abs(4, 'os', 0, 0),
      abs(5, 'ka', -9, -3),
    ],
  };
}
