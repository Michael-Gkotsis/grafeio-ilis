// The IPC handlers of the desks: the invitation of a new desk, opening it, and changing the list of desks (L3.1a).
//
// Purpose: `registerDeskIpc` registers `orgDeskInvite`, `orgDeskOpen` (two calls: the plan, then `confirm`) and `orgDeskSet`.
// Does NOT: decide the rules (core/org/desks.ts, deskInvite.ts) or swap the database itself (`swapDatabase` of
//   features/backups is the same code the restore runs).
// Owner layer: main (architecture), `features/org`. Imports app/*, `files`, `ipc/handle`, `features/backups`.
// Why: every answer is `{ ok: true, ... } | { ok: false, error }` with a Greek error, and `null` when the user closes a
//   dialog. Opening replaces the database like a restore (a copy of the current one is kept first), writes org.json of
//   the new desk and relaunches. No screen yet (L3.1b).
// Covering test: test/ipc-contract.test.ts (channels), test/levels-desks.test.ts (the pure part and the open on temp folders).
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { app, dialog } from 'electron';
import { NAME_FIRST, mainOnly, removeDesk, renameDesk, setDeskAreas, type OrgFile } from '../../../core/org';
import type { DeskOp } from '../../../shared/ipc/org';
import { DATA } from '../../app/paths';
import { store, win } from '../../app/state';
import { SCHEMA_VERSION } from '../../shared/db/schema';
import { stampDeskDb } from '../../shared/db/deskInviteDb';
import { writeDurable } from '../../files';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { swapDatabase } from '../backups/swap';
import {
  DESK_EXT,
  checkDeskOpen,
  deskInviteName,
  deskOrgOf,
  makeDeskInviteBytes,
  planDeskInvite,
  readDeskInvite,
} from './deskInvite';
import { syncJournal } from './journalOn';
import { stamp } from './stamp';
import { loadOrg, saveOrg } from './orgDisk';

const WASM = (): string => path.join(__dirname, 'sql-wasm.wasm');
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const FILTER = [{ name: 'Πρόσκληση γραφείου του Γραφείου Λοχία', extensions: [DESK_EXT.slice(1)] }];

/** The invitation file the user picked in the first call of `orgDeskOpen`, waiting for `confirm`. */
let picked: string | null = null;

/** Applies one change of the list of desks and saves it. */
function setDesk(org: OrgFile, op: DeskOp) {
  const r =
    op.op === 'rename'
      ? renameDesk(org, op.id, op.name)
      : op.op === 'areas'
        ? setDeskAreas(org, op.id, op.areas)
        : removeDesk(org, op.id);
  if (!r.ok) return fail(r.error);
  try {
    saveOrg(DATA, r.org);
    syncJournal(r.org);
    return r;
  } catch (e) {
    return fail('Δεν γράφτηκε το αρχείο του γραφείου: ' + msg(e));
  }
}

/** The new desk: add it, ask where to save, write the full database once, then save org.json. */
async function invite(name: string, areas: Parameters<typeof planDeskInvite>[2]) {
  const org = loadOrg(DATA);
  const gate = mainOnly(org, 'καλεί νέο γραφείο');
  if (gate) return fail(gate);
  if (!org.self.name) return fail(NAME_FIRST);
  const r = planDeskInvite(org, name, areas, randomUUID());
  if (!r.ok) return fail(r.error);
  const pick = await dialog.showSaveDialog((win ?? undefined)!, {
    title: 'Αποθήκευση πρόσκλησης γραφείου',
    defaultPath: deskInviteName(r.desk.name, org.self.name),
    filters: FILTER,
  });
  if (pick.canceled || !pick.filePath) return null;
  try {
    syncJournal(r.org); // L3.3b: the journal is on before the file is made, so the invitation holds the position of the main journal
    store.flush(); // the invitation is the file on disk: write it first
    const file = fs.readFileSync(path.join(DATA, 'ilh.db'));
    const db = await stampDeskDb(WASM(), file);
    const env = { schema: SCHEMA_VERSION, appVersion: app.getVersion() };
    writeDurable(pick.filePath, makeDeskInviteBytes(r.org, r.desk, stamp(), env, db));
    saveOrg(DATA, r.org);
    return { ok: true as const, org: r.org, desk: r.desk, file: pick.filePath };
  } catch (e) {
    syncJournal(org); // the desk did not come: the journal follows the org file as it was
    return fail('Δεν γράφτηκε η πρόσκληση: ' + msg(e));
  }
}

/** Reads and checks the invitation at `file` for this PC. */
function check(file: string) {
  const read = readDeskInvite(fs.readFileSync(file));
  if (!read.ok) return fail(read.error);
  const why = checkDeskOpen(loadOrg(DATA), read.meta, SCHEMA_VERSION);
  return why ? fail(why) : read;
}

/** Puts the invitation in place: org.json of the desk, then the database like a restore, then the relaunch. */
async function open(file: string) {
  const read = check(file);
  if (!read.ok) return read;
  const orgFile = path.join(DATA, 'org.json');
  const before = fs.existsSync(orgFile) ? fs.readFileSync(orgFile) : null;
  const tmp = path.join(DATA, 'ilh.desk.tmp.db');
  try {
    writeDurable(tmp, read.db);
    const bad = store.validate(tmp);
    if (bad) return fail('Η βάση της πρόσκλησης δεν είναι καλή: ' + bad);
    saveOrg(DATA, deskOrgOf(read.meta));
    const swapped = await swapDatabase(tmp, 'πριν-πρόσκληση-γραφείου');
    if (!swapped.ok) {
      if (before) writeDurable(orgFile, before);
      else fs.rmSync(orgFile, { force: true });
      return swapped;
    }
  } catch (e) {
    return fail('Δεν ανοίχτηκε η πρόσκληση: ' + msg(e));
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  app.relaunch();
  app.exit(0);
  return { ok: true as const, done: true as const };
}

/** Registers the three desk channels. */
export function registerDeskIpc(): void {
  handle('orgDeskInvite', async (_e, name: string, areas) => {
    try {
      return await invite(name, areas);
    } catch (e) {
      return fail('Δεν γράφτηκε η πρόσκληση: ' + msg(e));
    }
  });
  handle('orgDeskSet', (_e, op: DeskOp) => {
    const org = loadOrg(DATA);
    const gate = mainOnly(org, 'αλλάζει τα γραφεία');
    return gate ? fail(gate) : setDesk(org, op);
  });
  handle('orgDeskOpen', async (_e, confirm?: boolean) => {
    try {
      if (confirm) {
        if (!picked) return fail('Διάλεξε πρώτα το αρχείο της πρόσκλησης.');
        const file = picked;
        picked = null;
        return await open(file);
      }
      const pick = await dialog.showOpenDialog((win ?? undefined)!, {
        title: 'Άνοιξε πρόσκληση γραφείου',
        filters: FILTER,
        properties: ['openFile'],
      });
      if (pick.canceled || !pick.filePaths[0]) return null;
      const r = check(pick.filePaths[0]);
      if (!r.ok) return r;
      picked = pick.filePaths[0];
      return { ok: true as const, office: r.meta.office, desk: r.meta.desk, peopleHere: store.state.people.length };
    } catch (e) {
      return fail('Δεν ανοίχτηκε η πρόσκληση: ' + msg(e));
    }
  });
}
