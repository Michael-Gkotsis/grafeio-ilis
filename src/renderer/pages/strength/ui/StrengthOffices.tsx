// The table of the offices under the counters of «Δύναμη» of a total.
//
// Purpose: `StrengthOffices` gives `OfficeTable` the numbers of each office for the side the page shows.
// Does NOT: count (model/officeValues.ts) or draw the table (widgets/office-table).
// Owner layer: renderer/pages/strength. Why: nothing of it runs outside a total.
// Covering test: test/office-table.test.ts.
import { useMemo } from 'react';
import { cadreDay } from '../../../../core/cadre/cadreDay';
import type { ISODate } from '../../../../shared/dates';
import type { StrengthView } from '../../../../shared/strengthView';
import { useScope, useStore } from '../../../shared/model';
import { OfficeTable } from '../../../widgets/office-table';
import { officeTotal, officeValues } from '../model/officeValues';
import type { StrengthWho } from '../model/useCadreStrength';

const HEADS = ['Δύναμη', 'Παρόντες', 'Κωλυόμενοι', 'Απόντες'];

export function StrengthOffices({ date, v, who }: { date: ISODate; v: StrengthView; who: StrengthWho }) {
  const { state } = useStore();
  const all = !!useScope().all;
  const joined = all ? state.joined : undefined;
  const day = useMemo(() => (joined && who !== 'soldiers' ? cadreDay(state, date) : null), [state, date, who, joined]);
  const values = useMemo(() => joined && officeValues(joined, v, day, who), [joined, v, day, who]);
  if (!values) return null;
  return <OfficeTable heads={HEADS} values={values} total={officeTotal(v, day, who)} />;
}
