// Which type of chart fits the data, and why one does not.
//
// Purpose: `whyNot(type, facts)` ('' = it fits), `typesOf(facts)` = the buttons of «Τύπος», `proposedType(facts)`.
// Does NOT: read the table (model/chart.ts gathers the facts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a chart must never say something the numbers do not: no stacked or pie percentages or means, no parts of
//   different wholes. A type that does not fit is greyed with one short sentence.
// Covering test: test/tableview-chart-types.test.ts.
import type { ChartType } from '../../../../core/tableview/chartLook';
import type { TableDef } from '../../../../core/tableview';

/** What the rules need to know about the choice. */
export interface TypeFacts {
  /** The rows of the table are time. */
  time: boolean;
  /** The chosen rows. */
  rows: number;
  /** The chosen columns. */
  cols: number;
  /** Every chosen column is a count: it can be added up. */
  summable: boolean;
  /** Some number is below zero. */
  negative: boolean;
  /** «Δύναμη» alone, whose present, prevented and absent add up on every row. */
  parts: boolean;
  /** «Δύναμη» is chosen together with one of its parts. */
  overlap: boolean;
  /** The rows are soldiers. */
  men?: boolean;
  /** «Πόσοι έκαναν» exists (soldiers, a count column). */
  countable: boolean;
  /** The pie slices above zero. */
  slices: number;
}

/** The most rows of «Στήλες». */
export const MAX_COLUMN_ROWS = 12;
/** The most rows of «Στήλες» for days with one column, and of «Σε κομμάτια». */
export const MAX_DAY_ROWS = 31;
/** The most slices of a pie. */
export const PIE_LIMIT = 5;

/** The buttons in the order of the line. */
export const TYPE_LABELS: Record<ChartType, string> = {
  columns: 'Στήλες',
  bars: 'Μπάρες',
  line: 'Γραμμή',
  stack: 'Σε κομμάτια',
  pie: 'Πίτα',
  count: 'Πόσοι έκαναν',
};

/** True when the rows of the table follow each other in time (days, weeks or months). */
export const isTime = (def: Pick<TableDef, 'row'>): boolean => def.row.by === 'day';

const PIE_PARTS = 'Η πίτα θέλει 2 ως 5 κομμάτια. ';
const OVERLAP = 'Η Δύναμη έχει ήδη μέσα τα κομμάτια της.';

function columnsWhy(f: TypeFacts): string {
  const most = f.time && f.cols === 1 ? MAX_DAY_ROWS : MAX_COLUMN_ROWS;
  if (f.negative) return 'Οι στήλες δεν δείχνουν αρνητικούς αριθμούς.';
  return f.rows > most ? 'Οι στήλες χωράνε ως ' + most + ' γραμμές. Διάλεξε λιγότερες γραμμές.' : '';
}

function stackWhy(f: TypeFacts): string {
  if (!f.parts) {
    if (f.cols < 2) return 'Θέλει δύο στήλες με αριθμούς ή τη Δύναμη με τα κομμάτια της.';
    if (!f.summable) return 'Ποσοστά και μέσοι όροι δεν μπαίνουν σε κομμάτια.';
    if (f.overlap) return OVERLAP;
  }
  if (f.negative) return 'Αρνητικοί αριθμοί δεν μπαίνουν σε κομμάτια.';
  return f.rows > MAX_DAY_ROWS ? 'Χωράνε ως ' + MAX_DAY_ROWS + ' γραμμές. Διάλεξε λιγότερες γραμμές.' : '';
}

/** A pie of the columns (of one row, or of the total) when two or more are chosen; else of the rows of one column. */
function pieWhy(f: TypeFacts): string {
  if (!f.summable || f.negative) return 'Η πίτα δεν δείχνει ποσοστά, μέσους όρους ή διαφορές.';
  const byColumn = f.cols > 1 || (f.parts && f.rows === 1);
  if (byColumn) {
    if (f.overlap) return OVERLAP;
    if (f.time && f.rows > 1) return 'Οι μέρες δεν αθροίζονται. Διάλεξε μία γραμμή.';
  } else {
    if (f.time) return 'Οι μέρες δεν είναι κομμάτια ενός συνόλου.';
    if (f.rows > PIE_LIMIT) return PIE_PARTS + 'Διάλεξε λιγότερες γραμμές.';
    if (f.rows < 2) return PIE_PARTS + 'Διάλεξε περισσότερες γραμμές.';
  }
  return f.slices < 2 ? 'Η πίτα θέλει 2 κομμάτια πάνω από το 0.' : '';
}

/** Why `type` does not fit, or '' when it does. */
export function whyNot(type: ChartType, f: TypeFacts): string {
  if (type === 'columns') return columnsWhy(f);
  if (type === 'line') return f.time ? '' : 'Η γραμμή θέλει μέρες στις γραμμές του πίνακα.';
  if (type === 'stack') return stackWhy(f);
  if (type === 'pie') return pieWhy(f);
  if (type === 'count') return f.countable && f.cols === 1 ? '' : 'Δείχνει μία στήλη με ολόκληρους αριθμούς.';
  return '';
}

/** One button of «Τύπος». */
export interface TypeChoice {
  type: ChartType;
  label: string;
  /** Why it is grey, or ''. */
  why: string;
}

/** The five types, and «Πόσοι έκαναν» only where it exists. */
export const typesOf = (f: TypeFacts): TypeChoice[] =>
  (Object.keys(TYPE_LABELS) as ChartType[])
    .filter((t) => t !== 'count' || f.countable)
    .map((type) => ({ type, label: TYPE_LABELS[type], why: whyNot(type, f) }));

/** Soldiers above this number open on «Πόσοι έκαναν». */
const COUNT_FROM = 30;
/** Up to this many rows that are neither time nor soldiers (offices, rooms) open as «Στήλες». */
const FEW_ROWS = 8;

/** The type a chart nobody changed has. */
export function proposedType(f: TypeFacts): ChartType {
  if (f.time) return 'line';
  if (!f.men && !f.countable && f.rows >= 2 && f.rows <= FEW_ROWS && !whyNot('columns', f)) return 'columns';
  return f.countable && f.cols === 1 && f.rows > COUNT_FROM ? 'count' : 'bars';
}
