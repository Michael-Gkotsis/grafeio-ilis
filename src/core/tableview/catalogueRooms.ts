// The columns of the κατόψεις for soldiers: «Κρεβάτι», «Φοριαμός» and the counts of who has a place.
//
// Purpose: `roomColumns(state)` = none while the unit has no κάτοψη.
// Does NOT: count places itself (`noBedList`, `noLockerList`, `roomIndex` of core/rooms) or list a θάλαμος
//   (things/rooms.ts).
// Owner layer: core/tableview (pure).
// Why: the numbers equal those of «Θάλαμοι»; the plans keep no history, so they are of today only.
// @decision Michael 1/1/2027: «be able to use those data also in entipa etc etc».
// Covering test: test/tableview-rooms.test.ts.
import type { WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';
import { noBedList, noLockerList } from '../rooms/coverage';
import { placeWords } from '../rooms/placeText';
import { roomIndex } from '../rooms/roomIndex';
import { factCol, nowSet, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';

/** Who of the unit each count holds, by ref. */
export const PLACE_REFS: Record<string, (s: AppState) => Iterable<WhoRef>> = {
  'plan.bed': (s) => roomIndex(s).bedOf.keys(),
  'plan.nobed': noBedList,
  'plan.nolocker': noLockerList,
  'plan.shared': (s) =>
    [...roomIndex(s).lockersOf].flatMap(([who, l]) => (l.some((d) => d.live.length > 1) ? [who] : [])),
};

const soldierIds = (refs: Iterable<WhoRef>): Set<number> =>
  new Set([...refs].filter((who) => who.startsWith('p:')).map((who) => +who.slice(2)));

const COUNTS: [string, string, string, string][] = [
  ['plan.bed', 'Με κρεβάτι', 'Όσοι έχουν κρεβάτι σε κάτοψη', 'Από τις κατόψεις'],
  [
    'plan.nobed',
    'Χωρίς κρεβάτι',
    'Όσοι κοιμούνται στη μονάδα και δεν έχουν κρεβάτι',
    'Όπως στο «Θάλαμοι»: όσοι είναι σε θάλαμο με κάτοψη ή χωρίς θάλαμο',
  ],
  ['plan.nolocker', 'Χωρίς φοριαμό', 'Όσοι δεν έχουν φοριαμό', 'Όπως στο «Θάλαμοι»'],
  ['plan.shared', 'Με κοινό φοριαμό', 'Όσοι έχουν φοριαμό μαζί με άλλον', 'Από τις κατόψεις'],
];

const counts = (): ColDef[] =>
  COUNTS.map(([id, name, means, how]) => {
    const x: Spec = { id, name, section: 'Θάλαμοι', means, how, page: PAGE.rooms };
    return nowSet(x, (c) => c.once(id, () => soldierIds(PLACE_REFS[id](c.vc.s))));
  });

const fact = (id: 'bed' | 'lockers', col: string, name: string, means: string): ColDef =>
  factCol(
    { id: col, name, section: 'Θάλαμοι', means, how: 'Από τις κατόψεις, όπως είναι σήμερα', page: PAGE.rooms },
    (c, p) => placeWords(c.s, `p:${p.id}`)[id] || null,
  );

export const roomColumns = (s: Partial<Pick<AppState, 'roomPlans'>>): ColDef[] =>
  s.roomPlans?.length
    ? [
        ...counts(),
        fact('bed', 'f.bed', 'Κρεβάτι', 'Το κρεβάτι του'),
        fact('lockers', 'f.locker', 'Φοριαμός', 'Οι φοριαμοί του'),
      ]
    : [];
