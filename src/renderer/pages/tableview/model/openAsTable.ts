// «Άνοιξε ως πίνακα»: the new table whose lines are the soldiers of a list behind a number.
//
// Purpose: `menOf` = the soldiers of the lines of a list; `listTable` = the table of those soldiers, made from the open one.
// Does NOT: keep it (model/useSetup.ts), ask for it or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the soldiers are a filter «Στρατιώτης» on their ids, so the period can change and an app that does not know the
//   column stops the table instead of showing everybody.
// Covering test: test/tableview-open-as-table.test.ts.
import { isRowId, MAN_COL, MAX_COLS, periodWho, type TableDef, type When, type WhoAnswer } from '../../../../core/tableview';
import { roomsOn } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../shared/domain';
import { fitsCol } from './edit';

/** The number whose list is open, and the soldiers of the lines that show. */
export interface ListAt {
  col: string;
  row: string;
  pids: number[];
}

/** The soldiers of some lines of a list, each once (lines of cadre, weapons or empty seats have none). */
export const menOf = (rows: WhoAnswer['rows']): number[] => [
  ...new Set(rows.flatMap((r) => (r.pid === undefined ? [] : [r.pid]))),
];

/** Rank, room, the pressed column and the other columns of the open table, as far as soldiers can have them. */
function colsFor(s: AppState, def: TableDef, pressed: string): string[] {
  const lead = ['f.rank', ...(roomsOn(s.settings) ? ['f.room'] : [])];
  const people: TableDef = { v: 1, row: { by: 'person' }, cols: [], period: def.period, own: def.own };
  const rest = [...new Set([pressed, ...def.cols])].filter((id) => !lead.includes(id) && fitsCol(s, people, id));
  return [...lead, ...(rest.length ? rest : ['f.state'])].slice(0, MAX_COLS);
}

/** The first and second sort stay only between two tables of soldiers, on columns that are still there. */
function sortsFor(def: TableDef, cols: string[]): Pick<TableDef, 'sort' | 'then'> {
  const { sort, then } = def;
  if (def.row.by !== 'person' || def.cmp || !sort || !cols.includes(sort.col)) return {};
  return { sort, ...(then && cols.includes(then.col) ? { then } : {}) };
}

/** The reference day: the pressed day of a table of days, else that of the open table. */
const dayFor = (def: TableDef, row: string): string | undefined =>
  def.row.by !== 'day' ? def.day : row === 'total' || isRowId(row) ? undefined : row;

/**
 * The table of the soldiers `at.pids`. A comparison, hidden lines, filters on lines and the closing lines of days stay
 * behind; the soldiers replace the other filters, which the list has already applied.
 * @param when - the moment of the answer: a compared period gives its own days
 */
export function listTable(s: AppState, def: TableDef, at: ListAt, when: When): TableDef {
  const cols = colsFor(s, def, at.col);
  const day = dayFor(def, at.row);
  const ends = def.row.by === 'day' || def.cmp ? undefined : def.ends;
  const bars = def.bars?.filter((id) => cols.includes(id));
  return {
    v: 1,
    row: { by: 'person' },
    cols,
    period: periodWho(def, at.row, when)?.def.period ?? def.period,
    who: [[{ f: MAN_COL, op: 'is', v: at.pids.map(String) }]],
    ...sortsFor(def, cols),
    ...(day ? { day } : {}),
    ...(ends ? { ends } : {}),
    ...(bars?.length ? { bars } : {}),
    ...(def.own ? { own: def.own } : {}),
  };
}
