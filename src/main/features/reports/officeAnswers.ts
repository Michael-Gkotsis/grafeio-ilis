// The numbers of the offices below for the tables of a form: main reads the copies, the paper gets plain data.
//
// Purpose: `withOffices` (the options of `fillReport` with the answers; the same object for a form with no such table),
//   `officeAnswers` (every question of `officeAsks`, run with the code of the page: `runTableJob`, the worker job
//   `tableRun`, one after the other), `officeList` (the offices of the tree with what each one has).
// Does NOT: compute a number, write a copy or change what `runTableJob` answers to the page.
// Owner layer: main (architecture), `features/reports`. Every export, preview and print window of a form asks here.
// Why: `resolveForm` is pure and sync (core/reports/officeTypes.ts); the copies can be read only here.
// Covering test: test/rec-offices.test.ts.
import path from 'path';
import {
  isMainDesk,
  ownRowLabel,
  scopeList,
  subtreeRows,
  type BelowOffice,
  type ChildOffice,
  type OrgFile,
} from '../../../core/org';
import { selfOffice, type OwnOffice } from '../../../core/org/ownLine';
import { officeLabel } from '../../../core/org/poolView';
import { officeAsks } from '../../../core/reports/officeAsks';
import type { OfficeAnswers, OfficeAsk, OfficeSeen } from '../../../core/reports/officeTypes';
import type { AppState } from '../../../shared/domain';
import { nowMin, today, type ISODate } from '../../../shared/dates';
import type { Report } from '../../../shared/reports';
import type { TableResult, When } from '../../../core/tableview';
import { DATA } from '../../app/paths';
import type { FillOpts } from '../../reports';
import { copySig } from '../../shared/db/copyStates';
import { runTableJob } from '../../shared/db/tableRun';
import { off } from '../../shared/worker';
import { loadOrg } from '../org/orgDisk';

const WASM = (): string => path.join(__dirname, 'sql-wasm.wasm');
const NO_ROWS = { ok: true, rows: [] } as unknown as TableResult;

/** The own office as an entry of a question, also when nothing is below it. */
const ownOffice = (org: OrgFile, s: AppState): OwnOffice | null =>
  selfOffice(org, s) ?? (org.children.length ? null : { ...org.self, self: true });

/** An entry of the tree as the paper knows it. */
function seen(org: OrgFile, c: ChildOffice, depth: number): OfficeSeen {
  const up = (c as Partial<BelowOffice>).up;
  const via = [...org.children, ...(org.below ?? [])].find((x) => x.id === up)?.name;
  const why = c.noApp ? ('noApp' as const) : copySig(DATA, c.id) ? null : ('noPack' as const);
  const at = c.last?.at.slice(0, 10);
  const time = c.last?.at.slice(11, 16);
  return {
    id: c.id,
    name: officeLabel({ name: c.name, via }),
    office: c,
    depth,
    ...(at ? { at } : {}),
    ...(time ? { time } : {}),
    ...(why ? { why } : {}),
  };
}

/** The offices of the tree in its order, the own office first. */
export function officeList(org: OrgFile, s: AppState): OfficeSeen[] {
  const self = ownOffice(org, s);
  const own: OfficeSeen[] = self
    ? [{ id: self.id, name: self.name || ownRowLabel(org), office: self, depth: 0, self: true }]
    : [];
  return [
    ...own,
    ...org.children.flatMap((c) => [
      seen(org, c, 1),
      ...subtreeRows(org, c.id).map((x) => seen(org, x.office, x.depth + 1)),
    ]),
  ];
}

/**
 * The offices one question runs on. A table of records (`rows`) takes the chosen offices whose rows can be read; a table
 * of «Αναλύσεις» takes the list the page takes, so its numbers are the page's.
 */
function childrenOf(org: OrgFile, s: AppState, q: OfficeAsk): ChildOffice[] {
  if (q.rows)
    return officeList(org, s)
      .filter((x) => !x.why && (!q.ids || q.ids.includes(x.id)))
      .map((x) => x.office);
  const mine = q.scope === 'ALL' ? selfOffice(org, s) : null;
  const below = scopeList(org, q.scope);
  return mine ? [mine, ...below] : below;
}

async function answer(org: OrgFile, s: AppState, q: OfficeAsk): Promise<TableResult> {
  const children = childrenOf(org, s, q);
  if (q.rows && !children.length) return NO_ROWS;
  try {
    const env = { dir: DATA, wasm: WASM(), children };
    const local = () => runTableJob(q.scope, env, s, q.def, q.when);
    return await off('tableRun', [q.scope, env.dir, env.wasm, children, q.def, q.when], local, s);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** The answers to the questions the form asks the offices; none for a form with no table of many offices. */
export async function officeAnswers(
  s: AppState,
  r: Report,
  d: ISODate,
  clock: When,
): Promise<OfficeAnswers | undefined> {
  const asks = officeAsks(s, r, d, clock);
  if (!asks.length) return undefined;
  const org = loadOrg(DATA);
  if (!isMainDesk(org)) return { offices: [], by: {}, away: true };
  const by: OfficeAnswers['by'] = {};
  // one after the other: each question reads the copies of the offices
  for (const q of asks) by[q.key] = await answer(org, s, q);
  return { offices: officeList(org, s), by };
}

/** `o` with the answers of the offices; `o` itself for a form that asks nothing. */
export async function withOffices(s: AppState, r: Report, d: ISODate, o: FillOpts): Promise<FillOpts> {
  const clock = o.clock || { today: today(), now: nowMin() };
  const answers = await officeAnswers(s, r, d, clock);
  return answers ? { ...o, clock, answers } : o;
}
