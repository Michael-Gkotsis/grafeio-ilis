// The facts of the soldier of a record (rank, room, ΕΣΣΟ).
//
// Purpose: `soldierCols(of)` = the three columns of a thing whose record may carry a soldier.
// Does NOT: show a private field.
// Owner layer: core/tableview/things (pure).
// Why: statuses, seats and exits are grouped and filtered by the same facts as the soldier table.
// Covering test: test/tableview-things.test.ts.
import type { Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { canSplit, placeOf } from '../groups';
import { PAGE } from '../columnsMeta';
import type { CellV, GroupKey, ThingKey } from '../types';
import { textCol } from './make';
import type { ThingCol, ThingRec } from './types';

/** A record with the soldier it is about. */
export interface SoldierRec extends ThingRec {
  p?: Person;
  /** The cadre member of a record whose name opens no card (the holder of a weapon). */
  hcid?: string;
}

const FACTS: [GroupKey, string][] = [
  ['rank', 'Βαθμός'],
  ['room', 'Θάλαμος'],
  ['esso', 'ΕΣΣΟ'],
];

/** The group word of the soldier; null with no soldier, no value or a unit that cannot split by it. */
export function factOf(s: AppState, key: GroupKey): (p: Person | undefined) => CellV {
  if (!canSplit(s, key)) return () => null;
  const at = placeOf(s, key);
  return (p) => {
    const x = p && at(p);
    return x?.id ? x.label : null;
  };
}

/** Rank, room and ΕΣΣΟ of the soldier of the record. */
export const soldierCols = <R extends SoldierRec>(of: ThingKey, s: AppState): ThingCol<R>[] =>
  FACTS.map(([key, name]) => {
    const get = factOf(s, key);
    return textCol<R>(
      of,
      {
        id: of + '.' + key,
        name,
        section: 'Στρατιώτης',
        means: name + ' του στρατιώτη',
        how: 'Από την καρτέλα του',
        page: PAGE.people,
      },
      (r) => get(r.p),
      true,
    );
  });
