// The eight ready views of the page.
//
// Purpose: `READY_VIEWS` (id, name, table) and `readyViews(hasOffices)` (the «Όλη η Μονάδα» view only with offices below).
// Does NOT: save anything.
// Owner layer: core/tableview (pure). The names are the approved ones (Michael).
// Why: each view is a plain `TableDef`, so the user can change it like any table.
// Covering test: test/tableview-who.test.ts.
import type { TableDef } from './types';

/** A ready view. */
export interface ReadyView {
  id: string;
  name: string;
  def: TableDef;
}

const def = (row: TableDef['row'], cols: string[], period: TableDef['period'], more?: Partial<TableDef>): TableDef => ({
  v: 1,
  row,
  cols,
  period,
  ...more,
});
const MONTH: TableDef['period'] = { k: 'month' };
const TODAY: TableDef['period'] = { k: 'today' };

/** The ready views; the first one opens first. */
export const READY_VIEWS: ReadyView[] = [
  {
    id: 'month-days',
    name: 'Ο μήνας μέρα με τη μέρα',
    def: def(
      { by: 'day' },
      ['str.present', 'str.away', 'str.free', 'duty.men', 'duty.empty', 'cat.abs', 'look.out', 'look.back', 'st.APS'],
      MONTH,
    ),
  },
  {
    id: 'today-rooms',
    name: 'Σήμερα ανά θάλαμο',
    def: def(
      { by: 'group', key: 'room' },
      ['str.total', 'str.present', 'str.kol', 'str.away', 'str.free', 'duty.men'],
      TODAY,
    ),
  },
  {
    id: 'month-duty-people',
    name: 'Υπηρεσίες του μήνα ανά στρατιώτη',
    def: def(
      { by: 'person', under: 'room' },
      ['f.rank', 'f.esso', 'pd.duty', 'pd.hol', 'pd.diff', 'pd.can', 'dt.last'],
      MONTH,
    ),
  },
  {
    id: 'month-duty-rooms',
    name: 'Υπηρεσίες του μήνα ανά θάλαμο',
    def: def({ by: 'group', key: 'room' }, ['pd.men', 'pd.duty', 'pd.per', 'pd.hol'], MONTH),
  },
  {
    id: 'month-absence-people',
    name: 'Απουσίες του μήνα ανά στρατιώτη',
    def: def({ by: 'person' }, ['pd.away', 'pd.leave', 'pd.med', 'pd.pun', 'lv.kan', 'dt.disch'], MONTH),
  },
  {
    id: 'next-14',
    name: 'Οι επόμενες 14 μέρες',
    def: def({ by: 'day' }, ['look.out', 'look.back', 'look.disch', 'look.away', 'duty.empty'], {
      k: 'ahead',
      days: 14,
    }),
  },
  {
    id: 'unit-today',
    name: 'Όλη η Μονάδα σήμερα',
    def: def({ by: 'office' }, ['hk.total', 'hk.kol', 'hk.apo', 'hk.avail', 'str.present', 'str.free'], TODAY),
  },
  {
    id: 'gaps',
    name: 'Κενά στοιχεία',
    def: def({ by: 'office' }, ['miss.room', 'miss.weapon', 'miss.asm', 'miss.phone', 'miss.iban'], TODAY, {
      turned: true,
    }),
  },
];

/**
 * The ready views for this office; the view of every office only with offices below.
 *
 * @param all - the words of this office's level («Όλη η Ταξιαρχία»); missing = «Όλη η Μονάδα»
 */
export function readyViews(hasOffices: boolean, all?: string): ReadyView[] {
  if (!hasOffices) return READY_VIEWS.filter((v) => v.id !== 'unit-today');
  if (!all) return READY_VIEWS;
  return READY_VIEWS.map((v) => (v.id === 'unit-today' ? { ...v, name: all + ' σήμερα' } : v));
}
