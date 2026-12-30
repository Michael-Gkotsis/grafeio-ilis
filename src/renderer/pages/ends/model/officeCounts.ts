// The number on each office button of «Λήξεις»: its rows in the range and for the chosen side.
// Purpose: `endsCounts` (the count function of widgets/office-row).
// Does NOT: find the rows (core/ends) or draw.
// Owner layer: renderer/pages/ends. Why: a button must say what the page shows when it is pressed: the number of the chip «Όλα».
// Covering test: test/levels-total-ends.test.ts.
import { endsWithin } from '../../../../core/ends/ends';
import { joinedEnds } from '../../../../core/ends/officeEnds';
import type { EndRow } from '../../../../core/ends/types';
import type { ISODate } from '../../../../core/lib/dates';
import { openEnds } from '../../../shared/lib/openSide';
import type { CountOffices } from '../../../widgets/office-row';
import { scopeRows, type EndScope } from './view';

const rowsIn = (rows: readonly EndRow[], scope: EndScope, range: number): number =>
  endsWithin(scopeRows(rows, scope), range).length;

/**
 * @param own - the own office's rows while its own screen is shown (they may be newer than the joined state), else undefined
 */
export const endsCounts =
  (today: ISODate, range: number, scope: EndScope, own?: EndRow[]): CountOffices =>
  (joined) => {
    const parts = joined.joined?.parts ?? [];
    // why: with only the own office and its live rows there is nothing to find again
    const rows = own && parts.every((p) => p.own) ? [] : openEnds(joined, joinedEnds(joined, today, 30));
    return new Map(
      parts.map((p) => [p.id, rowsIn(p.own && own ? own : rows.filter((r) => r.office?.id === p.id), scope, range)]),
    );
  };
