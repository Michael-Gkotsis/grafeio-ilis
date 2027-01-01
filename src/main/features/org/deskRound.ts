// One round of the desk exchange on this PC: read the files of the other desks, apply, prune, write the own file (L3.3b).
//
// Purpose: `deskRoundIn` (the whole round on a folder, never throws), `RoundEnv` (what it needs from the app: the Store, the org
//   file, the apply, the time), `RoundResult`.
// Does NOT: know Electron, dialogs, the shared folder timer or org.json (the binder `deskSync.ts` does), decide the rules of the
//   positions (core/org/deskSync.ts) or write a row (`applyRemote` does, with the positions in the SAME transaction).
// Owner layer: main (architecture), `features/org`. Takes the Store and the folder as arguments, so a test uses temp ones.
// No clock: `meta.at` is never compared; an older copy of a file = same `base`, lower `next` (core `olderCopy`). A desk first adopts
//   the list of desks of the main desk's file (`adoptList`).
// Why (star topology): the main desk reads the file of each desk and writes ONE file for all; another desk reads only the file of
//   the main desk. Order: reads, apply, prune (rows go only when every reader has them), the full database for a desk that needs
//   it, and last the own file, so its `got` is fresh. A round that fails halfway leaves the positions as they were (they are
//   written with the rows), and the next round does it again.
// Covering test: test/levels-desk-sync.test.ts, test/levels-desk-sync-slow.test.ts, test/levels-desk-sync-perf.test.ts.
import {
  CAP_ONE,
  MAIN_DESK,
  ownRowsSince,
  deskLine,
  deskTake,
  differWords,
  desksDiffer,
  desksOf,
  isMainDesk,
  mainTake,
  olderCopy,
  packSeen,
  pruneLimit,
  selfDesk,
  waitingIds,
  type ChangeRow,
  type Desk,
  type DeskPack,
  type DeskPool,
  type OrgFile,
  type PoolOffice,
  type Seq,
} from '../../../core/org';
import { DESK_KEYS, getPos, mainPositions, setPos } from '../../shared/db/deskPos';
import { deskReview, mainReview } from '../../shared/db/deskReview';
import { getMeta, journalHead, journalSince, setMeta } from '../../shared/db/journal';
import type { Origin, RemoteOpts, RemoteResult } from '../../shared/db/remoteApply';
import type { Store } from '../../shared/db/store';
import { afterFull, differsHere, mainCompare, type DataSeen, type PrintEnv } from './deskCompare';
import { syncDeskFiles } from './deskFiles';
import { dropFull, fullFiles } from './deskFullFiles';
import { ownPack, sawOf } from './deskOwnPack';
import { deskPacksIn, writeDeskPack } from './deskPack';
import { readDeskPoolFile, writeDeskPoolFile } from './deskPoolFile';

/** What a round needs from the app. `fullFor` = the bytes of a full database for a desk (main desk only). */
export interface RoundEnv {
  store: Store;
  org: OrgFile;
  apply: (rows: readonly DeskPack['rows'][number][], origin: Origin, opts: RemoteOpts) => RemoteResult;
  at: string;
  appVersion: string;
  schema: number;
  fullFor?: (desk: Desk, id: string) => Promise<Buffer>;
  /**
   * A desk saves the list of desks the main desk sent (keeping its own `desk`, `folder`, `deskSeen`) and returns the org file as
   * it is now. Missing = the list is only taken in memory for this round.
   */
  adopt?: (desks: Desk[]) => OrgFile;
  /** Main desk (L4.8): the pools it has now and their day; written as `<officeId> pool.gdp` when they changed. */
  pools?: () => { pools: readonly PoolOffice[]; day: string };
  /** A desk (L4.8): takes the pool file of the main desk (null = there is none now: drop the pools). */
  takePool?: (pool: DeskPool | null) => void;
  /** The data folder: header pictures and own form files travel too (deskFiles.ts). Missing = they do not. */
  dataDir?: string;
  /** The fingerprint of the travelling data of the file on disk (deskCompare.ts). Missing = no data check. */
  print?: PrintEnv['print'];
}

/** The line of a desk that the main desk took out of its list. */
export const REMOVED_LINE = 'Αυτό το γραφείο δεν είναι πια στη λίστα του κύριου γραφείου.';

/**
 * What `lastIn`, `lastOut`, `needFull` and `old` (its file has no `caps` mark: an older app) of a desk are after the round
 * (the binder keeps them in org.json).
 */
export type RoundSeen = Record<string, { in?: string; out?: string; full?: boolean; old?: boolean; data?: DataSeen }>;

/** The result of a round. */
export interface RoundResult {
  ok: boolean;
  lines: string[];
  applied: number;
  /** Rows left out because their desk does not own the area (any more). */
  skipped?: number;
  needFull?: boolean;
  error?: string;
  /** The code of the file error that stopped the round (`ENOENT`, `ENOSPC`…). */
  code?: string;
  seen: RoundSeen;
}

const nameOf = (org: OrgFile, id: string): string => desksOf(org).find((d) => d.id === id)?.name ?? id;
/** The newest file wins for a confirmation (a desk restored from a copy reports a LOWER number, and the rows must come again). */
const differs = (cur: Seq | undefined, next: Seq): boolean => !cur || cur.base !== next.base || next.n !== cur.n;
const newer = (cur: Seq | undefined, next: Seq): boolean => !cur || cur.base !== next.base || next.n > cur.n;

type ReadResult = { applied: number; skipped: number; needFull: boolean; line: string; data?: DataSeen };
const IDLE: Pick<ReadResult, 'applied' | 'skipped' | 'needFull'> = { applied: 0, skipped: 0, needFull: false };

/** The main desk reads the file of desk D and then checks that both hold the same data. */
async function mainReadsAndChecks(env: RoundEnv, pack: DeskPack): Promise<ReadResult> {
  const r = mainReads(env, pack);
  const c = await mainCompare(env, pack, !r.applied && !r.skipped && !r.needFull);
  return {
    ...r,
    needFull: r.needFull || c.needFull,
    ...(c.seen && { data: c.seen }),
    ...(c.seen && c.seen !== 'none' && 'differ' in c.seen && { line: `${r.line}. ${dataLine(c.seen.differ)}` }),
  };
}

const dataLine = (areas: readonly string[]): string => 'Τα δεδομένα ' + differWords(areas);

/** The main desk reads the file of desk D. @returns what it applied and whether D needs a full database. */
function mainReads(env: RoundEnv, pack: DeskPack): ReadResult {
  const d = pack.meta.desk;
  const name = nameOf(env.org, d);
  const { head, got, full, fullId, lost, ack, seen } = env.store.withDb(
    (db) => ({
      head: journalHead(db),
      got: getPos(db, DESK_KEYS.got(d)),
      full: getPos(db, DESK_KEYS.full(d)),
      fullId: getMeta(db, DESK_KEYS.fid(d)) || undefined,
      lost: getMeta(db, DESK_KEYS.lost(d)) ?? '',
      ack: getPos(db, DESK_KEYS.ack(d)),
      seen: getPos(db, DESK_KEYS.at(d)),
    }),
    false,
  );
  if (olderCopy(seen, pack.meta, { kept: ack, file: pack.got[MAIN_DESK] }))
    return { ...IDLE, line: deskLine({ applied: 0 }, name) }; // an older copy of the same series
  const t = mainTake(pack, { got, full, fullId, lost }, head);
  const newAck: Seq | undefined = t.ack === undefined ? undefined : { base: head.base, n: t.ack };
  const writeAck = newAck && differs(ack, newAck) ? newAck : undefined;
  let applied = 0;
  let skipped = 0;
  if (t.rows.length > 0 || newer(got, t.newGot) || writeAck || (t.lost ?? '') !== lost || t.opened) {
    const inTx: RemoteOpts['inTx'] = (db) => {
      setPos(db, DESK_KEYS.got(d), t.newGot);
      if (writeAck) setPos(db, DESK_KEYS.ack(d), writeAck);
      setPos(db, DESK_KEYS.at(d), packSeen(pack.meta));
      setMeta(db, DESK_KEYS.lost(d), t.lost ?? '');
      if (t.opened) {
        afterFull(db, d);
        setMeta(db, DESK_KEYS.full(d), '');
        setMeta(db, DESK_KEYS.fid(d), '');
      }
    };
    const g = pack.got[MAIN_DESK];
    const review = mainReview({
      desk: d,
      got: g && g.base === head.base ? g.n : null,
      saw: pack.meta.saw ?? {},
      at: env.at.slice(0, 16),
    });
    ({ applied, skipped } = env.apply(t.rows, { desk: d, name }, { inTx, review }));
  }
  return { applied, skipped, needFull: t.needFull, line: deskLine({ applied, skipped, needFull: false }, name) };
}

/** A desk reads the file of the main desk. */
function deskReads(env: RoundEnv, pack: DeskPack): ReadResult {
  const self = selfDesk(env.org);
  const name = nameOf(env.org, MAIN_DESK);
  const { base, mgot, macked, seen, waiting, saw } = env.store.withDb((db) => {
    const head = journalHead(db);
    const confirmed = pack.got[self];
    const since = confirmed && confirmed.base === head.base ? confirmed.n : 0;
    return {
      base: head.base,
      mgot: getPos(db, DESK_KEYS.mgot),
      macked: getPos(db, DESK_KEYS.macked),
      seen: getPos(db, DESK_KEYS.mat),
      waiting: waitingIds(
        env.org,
        journalSince(db, since).filter((r) => r.desk === self),
      ),
      saw: sawOf(db),
    };
  }, false);
  if (olderCopy(seen, pack.meta, { kept: macked, file: pack.got[self] }))
    return { ...IDLE, line: deskLine({ applied: 0 }, name) };
  const t = deskTake(pack, { mgot, base }, self, waiting);
  const newAck: Seq | undefined = t.macked === undefined ? undefined : { base, n: t.macked };
  const writeAck = newAck && differs(macked, newAck) ? newAck : undefined;
  const gotMoves = !!t.newGot && newer(mgot, t.newGot);
  // a held record keeps its first position until no own row of it waits any more
  const next = Object.fromEntries(Object.entries(saw).filter(([id]) => waiting.has(id)));
  const held = (id: string, n: number): void => {
    next[id] = Math.min(next[id] ?? n - 1, n - 1);
  };
  for (const b of t.blocked) held(b.id, b.n);
  const rows = t.own.length ? [...t.rows, ...t.own].sort((a, b) => a.n - b.n) : t.rows;
  let applied = 0;
  let skipped = 0;
  if (rows.length || t.blocked.length || gotMoves || writeAck) {
    const inTx: RemoteOpts['inTx'] = (db) => {
      if (t.newGot) setPos(db, DESK_KEYS.mgot, t.newGot);
      if (writeAck) setPos(db, DESK_KEYS.macked, writeAck);
      setPos(db, DESK_KEYS.mat, packSeen(pack.meta));
      setMeta(db, DESK_KEYS.saw, JSON.stringify(next));
    };
    const review = deskReview({ self, waiting, mineAt: t.mineAt, held });
    ({ applied, skipped } = env.apply(rows, { desk: MAIN_DESK, name }, { perRow: true, inTx, review }));
  }
  const differ = env.store.withDb((db) => differsHere(db, pack, self), false);
  const needFull = t.needFull || !!differ;
  const line = deskLine({ applied, skipped, needFull }, name);
  return {
    applied,
    skipped,
    needFull,
    line: differ ? `${dataLine(differ)}. ${line}` : line,
    data: differ ? { differ } : 'none',
  };
}

/** Deletes the journal rows every reader has. The main desk waits for the office above and for every desk; a desk for the main desk. */
function prune(env: RoundEnv): void {
  const { store, org } = env;
  const ids = desksOf(org)
    .filter((d) => d.id !== MAIN_DESK)
    .map((d) => d.id);
  const cut = store.withDb((db) => {
    const head = journalHead(db);
    const n = isMainDesk(org)
      ? pruneLimit(head, ids, mainPositions(db, ids).ack, org.parent ? { acked: org.acked } : undefined)
      : (() => {
          const m = getPos(db, DESK_KEYS.macked);
          return m && m.base === head.base ? m.n : 0;
        })();
    return n >= head.first ? n : 0;
  }, false);
  if (cut > 0) store.pruneJournal(cut);
}

/**
 * A desk takes the list of desks of the main desk's file when it differs, unless the file is an older copy (its list may be
 * older too). @returns the env with the org file as it is now.
 */
function adoptList(env: RoundEnv, pack: DeskPack | undefined): RoundEnv {
  const sent = pack?.meta.desks;
  if (!pack || !sent) return env;
  const { seen, macked } = env.store.withDb(
    (db) => ({ seen: getPos(db, DESK_KEYS.mat), macked: getPos(db, DESK_KEYS.macked) }),
    false,
  );
  if (olderCopy(seen, pack.meta, { kept: macked, file: pack.got[selfDesk(env.org)] }) || !desksDiffer(env.org, sent))
    return env;
  return { ...env, org: env.adopt ? env.adopt(sent) : { ...env.org, desks: sent } };
}

/**
 * One round on `dir` (the shared folder or the USB exchange folder). Never throws: a failure is `ok: false` with the Greek
 * reason, and what was done before it stays done.
 */
export async function deskRoundIn(env0: RoundEnv, dir: string): Promise<RoundResult> {
  const res: RoundResult = { ok: true, lines: [], applied: 0, skipped: 0, seen: {} };
  try {
    let env = env0;
    const main = isMainDesk(env.org);
    const mine = selfDesk(env.org);
    const all = deskPacksIn(dir, env.org.self.id);
    if (!main) {
      // the list of desks of the main desk first: the ownership checks of THIS round use the new one
      env = adoptList(
        env,
        all.find((p) => p.meta.desk === MAIN_DESK),
      );
      if (!desksOf(env.org).some((d) => d.id === mine)) {
        env.takePool?.(null);
        return { ...res, lines: [REMOVED_LINE] };
      }
    }
    const { org } = env;
    const known = new Set(desksOf(org).map((d) => d.id));
    const packs = all.filter(
      (p) => p.meta.desk !== mine && (main ? known.has(p.meta.desk) : p.meta.desk === MAIN_DESK),
    );
    const need: string[] = [];
    for (const pack of packs) {
      const id = pack.meta.desk;
      const r = main ? await mainReadsAndChecks(env, pack) : deskReads(env, pack);
      res.lines.push(r.line);
      res.applied += r.applied;
      res.skipped = (res.skipped ?? 0) + r.skipped;
      const old = !pack.meta.caps?.includes(CAP_ONE);
      res.seen[id] = { in: env.at, full: r.needFull, old, ...(r.data && { data: r.data }) };
      if (r.needFull && main) need.push(id);
      else if (r.needFull) res.needFull = true;
      else if (main) dropFull(env, dir, id);
    }
    if (!main && !packs.length) res.lines.push(deskLine({ applied: 0 }, nameOf(org, MAIN_DESK)));
    prune(env);
    res.lines.push(...(main ? await fullFiles(env, dir, need) : []));
    if (main && env.pools) {
      const now = env.pools();
      writeDeskPoolFile(dir, org.self.id, now.pools, now.day);
    } else if (packs.some((p) => p.meta.desk === MAIN_DESK)) env.takePool?.(readDeskPoolFile(dir, org.self.id));
    // after the apply, so the files follow the data of this round
    if (env.dataDir)
      res.lines.push(
        ...syncDeskFiles({
          dataDir: env.dataDir,
          dir,
          office: org.self.id,
          settings: env.store.state.settings,
          main,
        }),
      );
    writeDeskPack(dir, await ownPack(env));
    for (const d of desksOf(org)) if (d.id !== mine) res.seen[d.id] = { ...res.seen[d.id], out: env.at };
    if (need.length) res.needFull = true;
    return res;
  } catch (e) {
    return {
      ...res,
      ok: false,
      code: (e as NodeJS.ErrnoException)?.code,
      error: 'Δεν έγινε η ανταλλαγή των γραφείων: ' + (e instanceof Error ? e.message : String(e)),
    };
  }
}

/** The own rows the main desk has not confirmed (`macked` of this series), as plain change rows: what a full database does not have. */
export function unconfirmedOwn(store: Store, self: string): ChangeRow[] {
  const { head, rows, macked } = store.withDb(
    (db) => ({ head: journalHead(db), rows: journalSince(db, 0), macked: getPos(db, DESK_KEYS.macked) }),
    false,
  );
  const from = macked && macked.base === head.base ? macked.n : 0;
  return ownRowsSince(rows, from, self).map(({ n, tbl, key, data }) => ({ n, tbl, key, data }));
}
