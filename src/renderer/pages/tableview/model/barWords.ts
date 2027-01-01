// The words of the buttons of the bar.
//
// Purpose: `rowWords`, `sortWords`, `filterWords`.
// Does NOT: draw.
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-edit.test.ts.
import { cmpWords, thingCol, THINGS, type LineGroup, type TableDef, type ThingKey } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { countConds } from './conds';
import { ANY_OFFICE, type OfficeWords } from './officeWords';
import { colOf } from './edit';
import { GROUP_HEAD, rowHead } from './grid';

/** «Όπλα», «Όπλα ανά: Τύπος», «Ομάδες όπλων: Τύπος». */
function thingWords(row: Extract<TableDef['row'], { by: 'thing' }>, s: AppState | undefined): string {
  const { head, many } = THINGS[row.of];
  const under = row.under && s ? thingCol(s, row.under)?.name : undefined;
  if (!under) return head;
  return row.fold ? 'Ομάδες: ' + under + ' (' + many + ')' : head + ' · ομάδες: ' + under;
}

/** «Στρατιώτες ανά θάλαμο», «Ομάδες: Θάλαμος», «Μέρες», «Όλο το γραφείο». */
export function rowWords(def: TableDef, allOffices: boolean, s?: AppState, office = ANY_OFFICE): string {
  const row = def.row;
  if (def.cmp) return 'Σύγκριση: ' + cmpWords(def, [office.one, office.many]);
  if (row.by === 'thing') return thingWords(row, s);
  if (row.by === 'day') return STEP_ROWS[row.step ?? 'day'];
  if (row.by === 'office') return allOffices ? office.Many : 'Όλο το γραφείο';
  if (row.by === 'group') return 'Ομάδες: ' + GROUP_HEAD[row.key];
  return row.under ? 'Στρατιώτες ανά ' + PER[row.under] : 'Στρατιώτες';
}

/** The rows of a table of time. */
export const STEP_ROWS = { day: 'Μέρες', week: 'Εβδομάδες', month: 'Μήνες' } as const;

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

const THING_EACH: Record<ThingKey, string> = {
  cadre: 'στέλεχος',
  status: 'κατάσταση',
  seat: 'θέση',
  weapon: 'όπλο',
  wmove: 'κίνηση όπλου',
  out: 'έξοδο',
  vehicle: 'όχημα',
  room: 'θάλαμο',
  bed: 'κρεβάτι',
  locker: 'φοριαμό',
};

/**
 * The thing one row is, after «για κάθε»: «λόχο», «θάλαμο», «στρατιώτη».
 * @param office - the word of an office below, object case («λόχο»)
 */
export function eachWord(def: TableDef, office: string): string {
  const row = def.row;
  if (row.by === 'thing') return row.fold ? 'ομάδα' : THING_EACH[row.of];
  if (row.by === 'day') return { day: 'μέρα', week: 'εβδομάδα', month: 'μήνα' }[row.step ?? 'day'];
  if (row.by === 'office') return office;
  return row.by === 'group' ? PER[row.key] : 'στρατιώτη';
}

/** The order of the rows when nothing is sorted. */
export const orderWord = (def: TableDef, office: OfficeWords = ANY_OFFICE): string => {
  if (def.row.by === 'thing' && !def.row.fold) return THINGS[def.row.of].order;
  return def.row.by === 'office' ? office.One : rowHead(def);
};

/** «Υπηρεσίες ↓», or the name of the first column of the rows when nothing is sorted. */
export function sortWords(s: AppState, def: TableDef, office = ANY_OFFICE): string {
  const sort = def.sort;
  const col = sort && def.cols.includes(sort.col) ? colOf(s, def, sort.col) : undefined;
  return sort && col ? col.name + (sort.dir === 'up' ? ' ↑' : ' ↓') : orderWord(def, office);
}

/** «κανένα», «1 όρος», «4 όροι». */
export function filterWords(def: TableDef): string {
  const n = countConds(def);
  return n === 0 ? 'κανένα' : n === 1 ? '1 όρος' : n + ' όροι';
}
