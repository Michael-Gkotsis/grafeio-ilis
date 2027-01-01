// The questions the tables of a form ask the offices.
//
// Purpose: `officeAsks(s, r, d, clock)`: one entry for each table to run on the offices (none for a form with no such
//   table). It is the code of the paper itself with a source that only records, so the key of each answer is the same.
// Does NOT: run a question (main does) or compute the other tables.
// Owner layer: core/reports (pure). Why: see officeTypes.ts.
// Covering test: test/rec-offices.test.ts.
import type { ISODate } from '../lib/dates';
import type { Report, RepTable } from '../model/reportTypes';
import type { AppState } from '../model/state';
import type { When } from '../tableview/types';
import { readAna } from '../analytics/anaTable';
import { resolveAna } from './anaResolve';
import { askKey, type OfficeAsk, type OfficeSource } from './officeTypes';
import { readRec } from './recShape';
import { hasOffices, resolveRec } from './recResolve';

const asksOffices = (t: Pick<RepTable, 'kind' | 'rec' | 'ana'>): boolean =>
  t.kind === 'blank' && (t.ana ? readAna(t.ana)?.what.t === 'offices' : hasOffices(t));

/** True when the first table of records with offices wants one sheet for each office. */
export const eachOffices = (r: Report): boolean =>
  !![r as RepTable, ...(r.more || [])]
    .map((t) => (t.kind === 'blank' && !t.ana ? readRec(t.rec)?.offices : null))
    .find(Boolean)?.each;

export function officeAsks(s: AppState, r: Report, d: ISODate, clock: When): OfficeAsk[] {
  const tables = [r as RepTable, ...(r.more || [])].filter(asksOffices);
  if (!tables.length) return [];
  const asked = new Map<string, OfficeAsk>();
  const src: OfficeSource = {
    offices: [],
    recording: true,
    table: (q) => {
      asked.set(askKey(q), { ...q, key: askKey(q) });
      return { ok: true, rows: [] } as unknown as ReturnType<OfficeSource['table']>;
    },
  };
  for (const t of tables) {
    const one = { ...r, ...t, more: [] } as Report;
    if (t.ana) resolveAna(s, one, d, clock, src);
    else resolveRec(s, one, d, clock, src);
  }
  return [...asked.values()];
}
