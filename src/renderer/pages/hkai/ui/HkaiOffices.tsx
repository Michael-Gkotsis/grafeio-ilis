// The table of the offices under the strip of «ΗΚΑΙ» of a total.
//
// Purpose: `HkaiOffices` gives `OfficeTable` the ΗΚΑΙ numbers of each office: its own lists, hour and typed cells.
// Does NOT: count by its own rule (`hkaiCounts` on each office's part of the joined state) or draw the table.
// Owner layer: renderer/pages/hkai. Why: the total line of the table is the strip above it.
// Covering test: test/office-table.test.ts.
import { useMemo } from 'react';
import { partStates } from '../../../../core/duty/hkaiJoined';
import type { ISODate } from '../../../../shared/dates';
import { hkaiCounts } from '../../../../shared/rules';
import { useStore } from '../../../shared/model';
import { OfficeTable, type OfficeValues } from '../../../widgets/office-table';

const HEADS = ['Δύναμη', 'Κωλυόμενοι', 'Απόντες', 'Διαθέσιμοι'];

/** @param total the four numbers of the strip */
export function HkaiOffices({ date, total }: { date: ISODate; total: number[] }) {
  const { state } = useStore();
  const values = useMemo<OfficeValues | undefined>(() => {
    const parts = state.joined?.parts;
    if (!parts) return undefined;
    return new Map(
      partStates(state).map((s, i) => {
        const h = hkaiCounts(s, date);
        return [parts[i].id, [h.total, h.kol, h.apo, h.avail]];
      }),
    );
  }, [state, date]);
  return values ? <OfficeTable heads={HEADS} values={values} total={total} /> : null;
}
