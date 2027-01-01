// The desk exchange on this PC: one round on a folder, the prune limit of the levels code and the full database of a desk (L3.3b).
//
// Purpose: `deskRound` (binds `deskRoundIn` to the open Store, the org file and the window event, then keeps `deskSeen` in
//   org.json), `clampPrune` (the levels prune never deletes rows a desk has not got), `deskState`.
// Does NOT: decide the rules (core/org/deskSync.ts), open dialogs (deskSyncIpc.ts, deskFull.ts) or run a timer (poll.ts).
// Owner layer: main (architecture), `features/org`. Imports app/*.
// Why: the round itself takes the Store and a folder as arguments (deskRound.ts) so a test runs it on temp folders; this file
//   only gives it the real ones. With no desks nothing here runs and no file is written.
// Covering test: test/levels-desk-sync.test.ts.
import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import {
  MAIN_DESK,
  desksOf,
  hasDesks,
  isMainDesk,
  mainOnly,
  pruneLimit,
  type Desk,
  type OrgFile,
} from '../../../core/org';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { mainPositions } from '../../shared/db/deskPos';
import { stampDeskDb } from '../../shared/db/deskInviteDb';
import { cachedPrint, printFile } from '../../shared/db/dataPrint';
import { journalHead } from '../../shared/db/journal';
import { SCHEMA_VERSION } from '../../shared/db/schema';
import { off } from '../../shared/worker';
import { applyFromDesk } from './deskApply';
import { makeDeskInviteBytes } from './deskInvite';
import { deskRoundIn, type RoundResult } from './deskRound';
import { deskStateOf } from './deskState';
import type { DeskStateRow } from '../../../shared/ipc/org';
import { loadOrg, saveOrg } from './orgDisk';
import { writeDeskPoolFile } from './deskPoolFile';
import { poolDay, poolsNow, setDeskPools } from './poolCache';
import { probeFolder } from './roundLog';
import { stamp } from './stamp';
import { syncJournal } from './journalOn';

const WASM = (): string => path.join(__dirname, 'sql-wasm.wasm');

/** The fingerprint of `data/ilh.db`, computed in the worker, once for each state of the data. */
const filePrint = cachedPrint(() => {
  store.flush();
  const file = path.join(DATA, 'ilh.db');
  return off('dataPrint', [WASM(), file], () => printFile(WASM(), file));
});

/** The bytes of a full database for `desk` (a `.gid` with the position of the main journal inside). */
async function fullFor(org: OrgFile, desk: Desk, id: string): Promise<Buffer> {
  store.flush(); // the invitation is the file on disk: write it first
  const db = await stampDeskDb(WASM(), fs.readFileSync(path.join(DATA, 'ilh.db')), id);
  return makeDeskInviteBytes(org, desk, stamp(), { schema: SCHEMA_VERSION, appVersion: app.getVersion() }, db);
}

/** Keeps the times and the «needs a full database» marks of a round in org.json (the file as it is now, so a user's change is not lost). */
function keepSeen(res: RoundResult): OrgFile {
  const org = loadOrg(DATA);
  const seen = { ...org.deskSeen };
  for (const [id, s] of Object.entries(res.seen)) {
    const { full: _full, old: wasOld, ...kept } = seen[id] ?? {};
    // a new verdict takes the place of the old one; with none this round the old one stays
    const { same, differ, stuck, ...others } = kept;
    const rest = s.data ? others : kept;
    const data = s.data && s.data !== 'none' ? s.data : {};
    // only a file that was read says which app the desk has
    const old = s.in ? s.old : wasOld;
    seen[id] = {
      ...rest,
      ...(s.in && { in: s.in }),
      ...(s.out && { out: s.out }),
      ...(s.full && { full: true as const }),
      ...(old && { old: true as const }),
      ...data,
    };
  }
  const next = { ...org, deskSeen: seen };
  if (JSON.stringify(next.deskSeen) !== JSON.stringify(org.deskSeen)) saveOrg(DATA, next);
  return next;
}

/** Saves the list of desks the main desk sent (own `desk`, `folder`, `deskSeen` stay), then the journal context and the guard follow. */
function adopt(desks: Desk[]): OrgFile {
  const next = { ...loadOrg(DATA), desks };
  saveOrg(DATA, next);
  syncJournal(next);
  return next;
}

/** One round on `dir`: reads the other desks' files, applies, prunes, writes the own file. Never throws; no desks = nothing. */
export async function deskRound(dir: string): Promise<RoundResult & { org: OrgFile }> {
  const org = loadOrg(DATA);
  if (!hasDesks(org))
    return { ok: false, lines: [], applied: 0, seen: {}, error: 'Αυτό το γραφείο έχει μόνο ένα γραφείο.', org };
  const res = await deskRoundIn(
    {
      store,
      org,
      apply: (rows, origin, opts) => applyFromDesk(rows, origin, opts),
      adopt,
      takePool: setDeskPools,
      print: filePrint,
      dataDir: DATA,
      at: stamp(),
      appVersion: app.getVersion(),
      schema: SCHEMA_VERSION,
      ...(isMainDesk(org) && {
        fullFor: (d: Desk, id: string) => fullFor(org, d, id),
        pools: () => ({ pools: poolsNow(), day: poolDay() }),
      }),
    },
    dir,
  );
  try {
    return { ...res, org: keepSeen(res) };
  } catch (e) {
    console.error('org: deskSeen', e);
    return { ...res, org };
  }
}

/**
 * The highest journal number the levels code (an answer from the office above) may delete: `n` on a PC with no desks or a desk
 * that is not the main one; on the main desk of an office with desks, not above what every desk confirmed (a desk with no
 * answer = 0). Never raises `n`.
 */
export function clampPrune(n: number): number {
  const org = loadOrg(DATA);
  if (!hasDesks(org) || mainOnly(org, '')) return n;
  const ids = desksOf(org)
    .filter((d) => d.id !== MAIN_DESK)
    .map((d) => d.id);
  const { head, ack } = store.withDb((db) => ({ head: journalHead(db), ack: mainPositions(db, ids).ack }), false);
  const limit = pruneLimit(head, ids, ack);
  return Math.min(n, limit);
}

/** The desks as the screen shows them (L3.3c). */
export const deskState = (): DeskStateRow[] => deskStateOf(store, loadOrg(DATA));

/** The main desk (L4.8): after the pools are loaded, puts them in the shared folder at once (not only at the next round). Never throws. */
export function writePoolsToFolder(): void {
  const org = loadOrg(DATA);
  if (org.folder && hasDesks(org) && isMainDesk(org) && !probeFolder(org.folder))
    writeDeskPoolFile(org.folder, org.self.id, poolsNow(), poolDay());
}
