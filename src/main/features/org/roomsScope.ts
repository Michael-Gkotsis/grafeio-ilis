// Whose data a paper of the θάλαμοι reads when another office is on the screen.
//
// Purpose: `roomsScope` = for one office below, the state of its copy; for a total, the ready table of «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ»
//   with the state of this office for the unit lines.
// Does NOT: write a copy or any data, or make the book (features/roomPrint).
// Owner layer: main (architecture), `features/org`.
// Why: the window sends only the scope it shows; an office that org.json does not have is refused here.
// Covering test: test/room-print-scope.test.ts.
import path from 'path';
import {
  isSub,
  mergeList,
  officeInTree,
  officeNodes,
  subRoot,
  tierRow,
  withCopy,
  type OrgFile,
} from '../../../core/org';
import { ownCounts } from '../../../core/org/ownPart';
import type { CoverTable } from '../../../core/rooms/paper';
import { coverOffice, totalCoverTable, type CoverOffice } from '../../../core/rooms/paperTotal';
import type { ISODate } from '../../../shared/dates';
import type { AppState } from '../../../shared/domain';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { loadMirror } from '../../shared/db/mirror';
import { off } from '../../shared/worker';
import { loadOrg } from './orgDisk';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
const UNKNOWN = 'Άγνωστο γραφείο.';

const copyOf = (id: string): Promise<AppState | null> =>
  off('mirrorState', [DATA, WASM(), id], () => loadMirror(DATA, WASM(), id));

/** `state` = what the book reads; `table` = the paper of a total; `office` = the name for the file name. */
export interface RoomsScope {
  state: AppState;
  table?: CoverTable;
  office?: string;
}

// one copy at a time: each state is dropped as soon as its numbers are taken
async function totalScope(org: OrgFile, day: ISODate, only?: 's' | 'c', root?: string): Promise<RoomsScope> {
  if (root && !org.children.some((c) => c.id === root)) throw new Error(UNKNOWN);
  const offices = new Map<string, CoverOffice>();
  const self = !root && ownCounts(store.state);
  if (self) offices.set(org.self.id, coverOffice(store.state, day, only));
  for (const o of withCopy(mergeList(org, root))) {
    const state = await copyOf(o.id);
    if (state) offices.set(o.id, coverOffice(state, day, only));
  }
  const nodes = officeNodes(org, self, root).map((n) =>
    n.self ? { ...n, name: n.name || tierRow(org.self).self } : n,
  );
  const office = root ? officeInTree(org, root)?.name : undefined;
  return { state: store.state, table: totalCoverTable(nodes, offices), office };
}

/** @param scope - an office id, 'ALL' or `sub:<id>`; a thrown Greek error when org.json does not have it */
export async function roomsScope(scope: string, day: ISODate, only?: 's' | 'c'): Promise<RoomsScope> {
  const org = loadOrg(DATA);
  if (scope === 'ALL' && org.children.length) return totalScope(org, day, only);
  if (isSub(scope)) return totalScope(org, day, only, subRoot(scope));
  const office = officeInTree(org, scope);
  if (!office) throw new Error(UNKNOWN);
  const state = await copyOf(office.id);
  if (!state) throw new Error('Δεν υπάρχει αντίγραφο αυτού του γραφείου.');
  return { state, office: office.name };
}
