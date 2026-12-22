// The words of the buttons of the bar.
//
// Purpose: `rowWords`, `sortWords`, `filterWords`, `turnable`.
// Does NOT: draw.
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-edit.test.ts.
import { colById, type GroupKey, type TableAnswer, type TableDef } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { countConds } from './conds';
import { GROUP_HEAD, rowHead } from './grid';

/** A turned table stays readable up to this many lines. */
const TURN_MAX = 12;

/** «Στρατιώτες ανά θάλαμο», «Ομάδες: Θάλαμος», «Μέρες», «Όλο το γραφείο». */
export function rowWords(def: TableDef, allOffices: boolean): string {
  const row = def.row;
  if (row.by === 'day') return 'Μέρες';
  if (row.by === 'office') return allOffices ? 'Γραφεία' : 'Όλο το γραφείο';
  if (row.by === 'group') return 'Ομάδες: ' + GROUP_HEAD[row.key];
  return row.under ? 'Στρατιώτες ανά ' + PER[row.under] : 'Στρατιώτες';
}

/** «ανά …» of each group. */
const PER: Record<GroupKey, string> = {
  room: 'θάλαμο',
  platoon: 'ουλαμό',
  rank: 'βαθμό',
  esso: 'ΕΣΣΟ',
  si: 'Σ.Ι.',
  eid: 'ειδικότητα',
  spec: 'Ο/Σ',
  post: 'πόστο',
  role: 'ρόλο',
};

/** «Υπηρεσίες ↓», or the name of the first column of the rows when nothing is sorted. */
export function sortWords(s: AppState, def: TableDef): string {
  const sort = def.sort;
  const col = sort && def.cols.includes(sort.col) ? colById(s, sort.col) : undefined;
  return sort && col ? col.name + (sort.dir === 'up' ? ' ↑' : ' ↓') : rowHead(def);
}

/** «κανένα», «1 όρος», «4 όροι». */
export function filterWords(def: TableDef): string {
  const n = countConds(def);
  return n === 0 ? 'κανένα' : n === 1 ? '1 όρος' : n + ' όροι';
}

/** Only a table of groups or offices with few lines can be turned. */
export const turnable = (def: TableDef, a: TableAnswer | undefined): boolean =>
  (def.row.by === 'group' || def.row.by === 'office') &&
  (!!def.turned || (!!a && a.rows.filter((r) => r.kind === 'row').length <= TURN_MAX));
