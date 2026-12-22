// What the added soldier columns share: the short spec and the lists behind a counted column.
//
// Purpose: `spec`, `dayLines`, `spans`, `listed`, `spanDays`.
// Does NOT: list a column (catalogueSoldierDuties.ts, catalogueSoldierPeriod.ts).
// Owner layer: core/tableview (pure).
// Covering test: test/tableview-catalogue-who.test.ts.
import { dm } from '../lib/dates';
import type { Person } from '../model/person';
import type { Status } from '../model/status';
import { daysOfStatuses } from '../leaves/service';
import { counted, type Spec } from './colHelpers';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { fmtDayName } from './fmt';
import { spanList } from './whoPer';
import type { Listed } from './whoCommon';

/** The short form of a column's words. */
export const spec = (
  id: string,
  name: string,
  section: string,
  means: string,
  how: string,
  page: Spec['page'],
  not?: string,
): Spec => ({
  id,
  name,
  section,
  means,
  how,
  page,
  ...(not ? { not } : {}),
});

/** One line for each day. */
export const dayLines = (l: string[]): Listed => ({
  heads: [],
  rows: l.map((d) => ({ name: fmtDayName(d), cells: [] })),
  n: l.length,
});
/** One line for each record, with its days. */
export const spans = (l: Status[], key: (x: Status) => string): Listed => ({
  heads: ['Από–Ως'],
  rows: [...l]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((x) => ({ name: key(x), cells: [x.from === x.to ? dm(x.from) : dm(x.from) + '–' + dm(x.to)] })),
  n: l.length,
});

/** A counted column whose cell is the number of its list. */
export const listed = (x: Spec, list: (c: Ctx, p: Person) => Listed): ColDef =>
  counted(x, (c, p) => list(c, p).n, list);

/** A counted column of the days of some records. */
export const spanDays = (x: Spec, pick: (c: Ctx, p: Person) => Status[]): ColDef =>
  counted(
    x,
    (c, p) => daysOfStatuses(pick(c, p), c.period.from, c.period.to),
    (c, p) => spanList(c, pick(c, p)),
  );
