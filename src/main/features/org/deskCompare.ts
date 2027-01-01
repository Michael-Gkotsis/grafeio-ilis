// The data check of one round of the desk exchange: the marks in the desk files and what the main desk does with them.
//
// Purpose: `mainCompare` (the main desk compares the file of desk D with its own data), `mainPrint` / `deskPrint` (the mark
//   each side writes in its file), `differsFor` (the main desk tells a desk that a full database is there), `afterFull`
//   (a desk opened it), `DataSeen` (for the screen).
// Does NOT: compute a fingerprint (the env's `print`), compare marks (core/org/dataPrint.ts) or decide (core/org/deskData.ts).
// Owner layer: main (architecture), `features/org`.
// Why: two marks mean something only when both sides stand on the same data: the desk has no waiting own row, main has
//   confirmed them all, and the desk stands on the head of main's journal. Anything else is no verdict.
// Covering test: test/levels-data-desk.test.ts.
import type { Database } from 'sql.js';
import {
  MAIN_DESK,
  comparePrints,
  judgeData,
  type AreaId,
  type DataPrint,
  type DataState,
  type DeskPack,
  type DeskPackMeta,
  type Seq,
} from '../../../core/org';
import type { FilePrint } from '../../shared/db/dataPrint';
import { DESK_KEYS } from '../../shared/db/deskPos';
import { getMeta, journalHead, setMeta, type JournalHead } from '../../shared/db/journal';
import type { Store } from '../../shared/db/store';

/** The fingerprint of the Store's file as it is now; `key` changes whenever the data does (the binder caches by it). */
export type PrintEnv = { store: Store; print?: (key: string) => Promise<FilePrint> };

/** What the screen keeps of a check. */
export type DataSeen = { same: string } | { differ: AreaId[]; stuck?: true } | 'none';

const stateOf = (db: Database, desk: string): DataState | null =>
  JSON.parse(getMeta(db, DESK_KEYS.data(desk)) || 'null') as DataState | null;
const write = (db: Database, desk: string, s: DataState | null): void =>
  setMeta(db, DESK_KEYS.data(desk), s ? JSON.stringify(s) : '');

/** The mark at `head`, or null when the file does not stand there. */
async function printAt(env: PrintEnv, head: Pick<JournalHead, 'base' | 'next'>, extra = ''): Promise<DataPrint | null> {
  if (!env.print) return null;
  const p = await env.print(`${head.base}:${head.next}:${extra}`);
  return p.base === head.base && p.next === head.next ? p.mark : null;
}

const headOf = (env: PrintEnv): JournalHead => env.store.withDb((db) => journalHead(db), false);

/** The mark the main desk writes in its file. */
export const mainPrint = (env: PrintEnv, head: Pick<JournalHead, 'base' | 'next'>): Promise<DataPrint | null> =>
  printAt(env, head);

/** The mark a desk writes: `mgot` = the position of main it stands on. */
export async function deskPrint(
  env: PrintEnv,
  head: Pick<JournalHead, 'base' | 'next'>,
  mgot: Seq | undefined,
): Promise<DeskPackMeta['print'] | null> {
  if (!mgot) return null;
  const mark = await printAt(env, head, `${mgot.base}:${mgot.n}`);
  return mark && { ...mark, main: mgot };
}

/** What the main desk found for desk D: `needFull` = its data differs and a full database is to be written. */
export interface MainFound {
  seen?: DataSeen;
  needFull: boolean;
}

/**
 * The main desk compares the file of desk D (`settled` = it brought no row and asks for no full database). The state of the
 * check is kept in the `meta` table; asking is the existing way of a desk that started a new series (`lost`).
 */
export async function mainCompare(env: PrintEnv, pack: DeskPack, settled: boolean): Promise<MainFound> {
  const d = pack.meta.desk;
  const theirs = pack.meta.print;
  const at = env.store.withDb((db) => stateOf(db, d), false);
  const asked = at?.k === 'asked' ? { seen: { differ: at.areas }, needFull: true } : null;
  if (asked) return asked;
  if (!theirs?.main) return { ...(!theirs && !pack.rows.length && { seen: 'none' as const }), needFull: false };
  if (!settled || pack.rows.length || pack.meta.saw) return { needFull: false };
  const head = headOf(env);
  if (theirs.main.base !== head.base || theirs.main.n !== head.next - 1) return { needFull: false };
  const mine = await printAt(env, head);
  const areas = mine && comparePrints(mine, theirs);
  if (!areas) return { ...(mine && { seen: 'none' as const }), needFull: false };
  const pos = `${head.base}:${head.next - 1}|${pack.meta.base}:${pack.meta.next - 1}`;
  const v = judgeData(at, areas, pos, pack.meta.at);
  env.store.withDb((db) => {
    write(db, d, v.state);
    if (v.ask) setMeta(db, DESK_KEYS.lost(d), pack.meta.base);
  }, false);
  env.store.flush();
  const seen: DataSeen | undefined =
    v.show === 'same'
      ? { same: pack.meta.at }
      : v.show === 'differ'
        ? { differ: areas }
        : v.show === 'stuck'
          ? { differ: areas, stuck: true }
          : undefined;
  return { ...(seen && { seen }), needFull: v.ask };
}

/** The desk opened the full database written for it: inside the transaction of its rows. */
export function afterFull(db: Database, desk: string): void {
  write(db, desk, stateOf(db, desk)?.k === 'asked' ? { k: 'after' } : null);
}

/** For the file of the main desk: the desks whose data differs, with the id of the full database written for each. */
export function differsFor(db: Database, desks: readonly string[]): DeskPackMeta['differ'] {
  const out = desks.flatMap((d) => {
    if (d === MAIN_DESK) return [];
    const s = stateOf(db, d);
    const id = getMeta(db, DESK_KEYS.fid(d));
    return s?.k === 'asked' && id ? [[d, { areas: s.areas, id }] as const] : [];
  });
  return out.length ? Object.fromEntries(out) : undefined;
}

/** A desk reads the main desk's file: the areas that differ, while it has not opened the full database written for that. */
export function differsHere(db: Database, pack: DeskPack, self: string): AreaId[] | null {
  const d = pack.meta.differ?.[self];
  return d && (getMeta(db, DESK_KEYS.mfull) ?? '').split('@')[0] !== d.id ? d.areas : null;
}
