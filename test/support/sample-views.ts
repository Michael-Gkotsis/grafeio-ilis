// Eight tables the tests of «Αναλύσεις» read as samples (the app ships none). The screen tests keep them as saved views.
import type { TableDef } from '../../src/core/tableview';
import type { SavedView } from '../../src/core/tableview/savedView';

export interface SampleView {
  id: string;
  name: string;
  def: TableDef;
  every?: true;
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

/** The eight tables; `every` = asks every office below. */
export const SAMPLE_VIEWS: SampleView[] = [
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
    every: true,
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

/** The samples an office can ask: the one of every office only with offices below. */
export const sampleViews = (hasOffices: boolean): SampleView[] => SAMPLE_VIEWS.filter((v) => hasOffices || !v.every);

export const sampleView = (id: string): SampleView => SAMPLE_VIEWS.find((v) => v.id === id)!;

/** The samples as the user's own saved views, with the same ids. */
export const savedSamples = (hasOffices = false): SavedView[] =>
  sampleViews(hasOffices).map((v) => ({ ...v, at: '2026-12-01', share: 'mine' }));

/** Keeps the sample views in the state as views of the user, before the ones the state has. */
export function withSamples<S extends { tableViews?: SavedView[] }>(state: S, hasOffices = false): S {
  const own = state.tableViews ?? [];
  state.tableViews = [...savedSamples(hasOffices).filter((s) => !own.some((v) => v.id === s.id)), ...own];
  return state;
}
