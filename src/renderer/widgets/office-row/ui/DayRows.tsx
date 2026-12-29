// The office buttons of the pages of one day: Δύναμη and ΗΚΑΙ.
//
// Purpose: `StrengthOfficeRow` and `HkaiOfficeRow`: `OfficeRow` with the count of that page for its day.
// Does NOT: count (model/counts.ts) or draw (OfficeRow.tsx).
// Owner layer: renderer/widgets/office-row. Why: the count must be stable between renders, so it is memoised here once.
// Covering test: test/office-row.test.ts.
import { useMemo } from 'react';
import type { ISODate } from '../../../../shared/dates';
import { hkaiTotals, strengthCounts } from '../model/counts';
import { OfficeRow } from './OfficeRow';

/** Δύναμη: `who` is the route param `svWho`. */
export function StrengthOfficeRow({ date, who }: { date: ISODate; who?: unknown }) {
  const count = useMemo(() => strengthCounts(date, who), [date, who]);
  return <OfficeRow count={count} />;
}

export function HkaiOfficeRow({ date }: { date: ISODate }) {
  const count = useMemo(() => hkaiTotals(date), [date]);
  return <OfficeRow count={count} />;
}
