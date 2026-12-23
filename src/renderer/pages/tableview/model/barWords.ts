// The words of the buttons of the bar.
//
// Purpose: `rowWords`, `sortWords`, `filterWords`, `turnable`.
// Does NOT: draw.
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-edit.test.ts.
import { cmpWords, thingCol, THINGS, type LineGroup, type TableAnswer, type TableDef } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { countConds } from './conds';
import { colOf } from './edit';
import { GROUP_HEAD, rowHead } from './grid';

/** A turned table stays readable up to this many lines. */
const TURN_MAX = 12;

/** «Όπλα», «Όπλα ανά: Τύπος», «Ομάδες όπλων: Τύπος». */
function thingWords(row: Extract<TableDef['row'], { by: 'thing' }>, s: AppState | undefined): string {
  const { head, many } = THINGS[row.of];
  const under = row.under && s ? thingCol(s, row.under)?.name : undefined;
  if (!under) return head;
  return row.fold ? 'Ομάδες: ' + under + ' (' + many + ')' : head + ' · ομάδες: ' + under;
}

/** «Στρατιώτες ανά θάλαμο», «Ομάδες: Θάλαμος», «Μέρες», «Όλο το γραφείο». */
export function rowWords(def: TableDef, allOffices: boolean, s?: AppState): string {
  const row = def.row;
  if (def.cmp) return 'Σύγκριση: ' + cmpWords(def);
  if (row.by === 'thing') return thingWords(row, s);
  if (row.by === 'day') return 'Μέρες';
  if (row.by === 'office') return allOffices ? 'Γραφεία' : 'Όλο το γραφείο';
  if (row.by === 'group') return 'Ομάδες: ' + GROUP_HEAD[row.key];
  return row.under ? 'Στρατιώτες ανά ' + PER[row.under] : 'Στρατιώτες';
}

/** «ανά …» of each group. */
const PER: Record<LineGroup, string> = {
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

/** The order of the rows when nothing is sorted. */
export const orderWord = (def: TableDef): string =>
  def.row.by === 'thing' && !def.row.fold ? THINGS[def.row.of].order : rowHead(def);

/** «Υπηρεσίες ↓», or the name of the first column of the rows when nothing is sorted. */
export function sortWords(s: AppState, def: TableDef): string {
  const sort = def.sort;
  const col = sort && def.cols.includes(sort.col) ? colOf(s, def, sort.col) : undefined;
  return sort && col ? col.name + (sort.dir === 'up' ? ' ↑' : ' ↓') : orderWord(def);
}

/** «κανένα», «1 όρος», «4 όροι». */
export function filterWords(def: TableDef): string {
  const n = countConds(def);
  return n === 0 ? 'κανένα' : n === 1 ? '1 όρος' : n + ' όροι';
}

/** Only a table of groups or offices with few lines can be turned. */
export const turnable = (def: TableDef, a: TableAnswer | undefined): boolean =>
  !def.cmp &&
  (def.row.by === 'group' || def.row.by === 'office') &&
  (!!def.turned || (!!a && a.rows.filter((r) => r.kind === 'row').length <= TURN_MAX));
