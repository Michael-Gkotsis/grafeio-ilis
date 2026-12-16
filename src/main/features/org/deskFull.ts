// A desk takes the full database from the main desk, and puts its own unconfirmed rows back on top at the next start (L3.3b).
//
// Purpose: `deskFullOpen` (reads `<office> <desk> πλήρης.gid`, saves the own rows the main desk did not confirm to
//   `data/desk-replay.json`, swaps the database like a restore, writes org.json from the invitation, relaunches) and
//   `replayPending` (at start, after the journal is on: `replayOwnRows`, then the file goes).
// Does NOT: decide when a desk needs a full database (core/org/deskSync.ts: `needFull`), make the file (deskSync.ts `fullFor`) or
//   swap by itself (`swapDatabase` of features/backups).
// Owner layer: main (architecture), `features/org`.
// Why: a desk that lost the thread (the main desk was restored, its series changed, rows between are gone) cannot go on with
//   rows. The full database is the main desk's state with the position of the main journal inside (`mgot`), so the first round
//   after it asks only for what came later. What this desk did and the main desk never confirmed is not in that database, so it
//   is saved first and applied again as OWN changes (new numbers) after the start; a failed replay keeps the file and logs.
// Covering test: test/levels-desk-sync.test.ts (the pure parts and the replay on temp folders).
import fs from 'fs';
import path from 'path';
import { app, dialog } from 'electron';
import { hasDesks, isMainDesk, selfDesk, type ChangeRow } from '../../../core/org';
import { DATA } from '../../app/paths';
import { store, win } from '../../app/state';
import { SCHEMA_VERSION } from '../../shared/db/schema';
import { writeDurable } from '../../files';
import { fail } from '../commands';
import { swapDatabase } from '../backups/swap';
import { deskOrg } from '../../app/deskGuard';
import { replayOwnRows } from './deskApply';
import { deskFullName } from './deskPack';
import { unconfirmedOwn } from './deskRound';
import { DESK_EXT, deskOrgOf, readDeskInvite } from './deskInvite';
import { loadOrg, saveOrg } from './orgDisk';

/** The file of the own rows to put back after the swap, inside the data folder. */
export const REPLAY_FILE = 'desk-replay.json';
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The file to open: the one in the shared folder, else the one the user picks. `null` = the dialog was closed. */
async function fullFile(folder: string | undefined, name: string): Promise<string | null> {
  const there = folder ? path.join(folder, name) : '';
  if (there && fs.existsSync(there)) return there;
  const pick = await dialog.showOpenDialog((win ?? undefined)!, {
    title: 'Άνοιξε την πλήρη βάση από το κύριο γραφείο',
    filters: [{ name: 'Πλήρης βάση γραφείου', extensions: [DESK_EXT.slice(1)] }],
    properties: ['openFile'],
  });
  return pick.canceled || !pick.filePaths[0] ? null : pick.filePaths[0];
}

/** Adds `rows` to the replay file (the rows of an earlier, failed replay stay first). */
function saveReplay(rows: readonly ChangeRow[]): void {
  const file = path.join(DATA, REPLAY_FILE);
  let old: ChangeRow[] = [];
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    old = Array.isArray(parsed) ? (parsed as ChangeRow[]) : [];
  } catch {
    /* no file, or a broken one: nothing to keep */
  }
  writeDurable(file, JSON.stringify([...old, ...rows]));
}

/**
 * This desk takes the full database the main desk wrote for it. `null` = the dialog was closed. Like a restore: a copy of the
 * current database is kept first, and the app restarts.
 */
export async function deskFullOpen() {
  try {
    const org = loadOrg(DATA);
    if (!hasDesks(org) || isMainDesk(org))
      return fail('Μόνο ένα γραφείο που δεν είναι το κύριο παίρνει πλήρη βάση από το κύριο γραφείο.');
    const self = selfDesk(org);
    const file = await fullFile(org.folder, deskFullName(org.self.id, self));
    if (!file) return null;
    const read = readDeskInvite(fs.readFileSync(file));
    if (!read.ok) return fail(read.error);
    if (read.meta.office.id !== org.self.id || read.meta.desk.id !== self)
      return fail('Αυτή η βάση δεν είναι για αυτό το γραφείο.');
    if (read.meta.schema > SCHEMA_VERSION)
      return fail('Η βάση είναι από νεότερη έκδοση της εφαρμογής. Βάλε πρώτα την τελευταία έκδοση.');
    const tmp = path.join(DATA, 'ilh.desk.tmp.db');
    const orgFile = path.join(DATA, 'org.json');
    const before = fs.readFileSync(orgFile);
    const replayFile = path.join(DATA, REPLAY_FILE);
    const hadReplay = fs.existsSync(replayFile) ? fs.readFileSync(replayFile) : null;
    try {
      writeDurable(tmp, read.db);
      const bad = store.validate(tmp);
      if (bad) return fail('Η βάση δεν είναι καλή: ' + bad);
      saveReplay(unconfirmedOwn(store, self));
      saveOrg(DATA, {
        ...deskOrgOf(read.meta),
        ...(org.folder && { folder: org.folder }),
        ...(org.deskSeen && { deskSeen: org.deskSeen }),
      });
      const swapped = await swapDatabase(tmp, 'πριν-πλήρης-βάση-γραφείου');
      if (!swapped.ok) {
        writeDurable(orgFile, before);
        if (hadReplay) writeDurable(replayFile, hadReplay);
        else fs.rmSync(replayFile, { force: true });
        return swapped;
      }
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    try {
      fs.rmSync(file, { force: true }); // the main desk writes a new one when it is needed again
    } catch {
      /* a file on a share that is locked: harmless */
    }
    app.relaunch();
    app.exit(0);
    return { ok: true as const, done: true as const };
  } catch (e) {
    return fail('Δεν ανοίχτηκε η πλήρης βάση: ' + msg(e));
  }
}

/** At start, after the journal is on: the saved own rows go on top of the new database as own changes; the file goes only after a good replay. */
export function replayPending(): void {
  const file = path.join(DATA, REPLAY_FILE);
  if (!fs.existsSync(file) || !deskOrg()) return; // no desks (yet): the file waits, it is never dropped unused
  try {
    const rows: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(rows) && rows.length) replayOwnRows(rows as ChangeRow[]);
    fs.rmSync(file, { force: true });
  } catch (e) {
    console.error('org: δικές αλλαγές μετά την πλήρη βάση', e);
  }
}
