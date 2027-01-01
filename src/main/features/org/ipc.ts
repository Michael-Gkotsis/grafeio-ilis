// The IPC handlers of the office levels: org file, invitations, packages and the read-only copies.
//
// Purpose: `registerOrgIpc` registers `orgRead`, `orgSet`, `orgPickFolder`, `orgInvite`, `orgOpenInvite`, `orgSend`, `orgTake`,
//   `orgAnswer` (L2.7), `orgNext` (L2.8), `orgMirror`, `orgRows`, `orgMerged`.
// Does NOT: decide the rules (orgDisk.ts, invite.ts, packs.ts, service.ts) or open a copy here (the worker does:
//   shared/db/mirror.ts).
// Owner layer: main (architecture), `features/org`. Imports app/*, `shared/db`, `shared/worker`, `files`.
// Why: no screen yet (PR 1.3); every answer is `{ ok: true, ... } | { ok: false, error }` with a Greek error, and
//   `null` when the user closes a dialog. The USB folder is a folder the user picks (as the USB copy does); the
//   package goes into `Γραφείο Λοχία - Ανταλλαγή` inside it.
// Covering test: test/ipc-contract.test.ts (channels); the dialogs are covered by the Electron run in the PR.
import fs from 'fs';
import path from 'path';
import { app, dialog } from 'electron';
import { NAME_FIRST, extSig, mainOnly, markAnswered, mergeList, ownCounts, rootLines, parentAt, type ClashOffice, type OrgFile } from '../../../core/org';
import { inStrength } from '../../../core/cadre/calDuty';
import type { PackPlace } from '../../../shared/ipc/org';
import { DATA } from '../../app/paths';
import { store, win } from '../../app/state';
import { READ_SCHEMA, SCHEMA_VERSION } from '../../shared/db/schema';
import { off } from '../../shared/worker';
import { handle } from '../../ipc/handle';
import { clashesOf, loadMirror, mergedOf, officeRowsOf } from '../../shared/db/mirror';
import { fail } from '../commands';
import { registerUnitSumIpc } from './unitSumIpc';
import { registerListsIpc } from './listsIpc';
import { registerDeskIpc } from './deskIpc';
import { registerNoAppIpc } from './noAppIpc';
import { heldViews, takeViewsFor, viewsDown } from './sharedViews';
import { extFor, takeExtFor } from './extSeatsMain';
import { sharedSig } from '../../../core/org/viewsShared';
import { ownRows } from '../../../core/org/ownLine';
import { doneOf, registerOrderIpc, takeOrdersFor } from './orderIpc';
import { registerDeskSyncIpc } from './deskSyncIpc';
import { registerPoolIpc } from './poolIpc';
import { clampPrune } from './deskSync';
import { pickUsb } from './usbPick';
import { stamp } from './stamp';
import { loadOrg, patchOrg, saveOrg, saveTaken } from './orgDisk';
import { syncJournal } from './journalOn';
import { refreshFacts } from './facts';
import { belowChanged, reloadPools } from './poolCache';
import { inviteName, makeInvite, openInvite } from './invite';
import { ANSWER_EXT, PACK_EXT, SWAP_DIR } from './names';
import { carrierFilesIn, packFilesIn, takeFilesAsync } from './service';
import { asExcelPack } from './xlSend';
import { answerFilesIn, writeAnswer, type AnswerEnv } from './receipts';
import { sendPackage } from './sendPack';
import { buildRelay, queuePrune } from './relayUp';
import { nextPack } from './nextPack';
import type { ApplyJob, TakeEnv } from './packs';
import { peekJournal } from '../../shared/db/journalPeek';
import { applyChangesFile } from '../../shared/db/applyChanges';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
/** What `takePack` needs: this data folder, the newest schema this app reads, and the check of `Store`. */
/** Puts the rows of a package of changes into a copy, in the worker (the window thread never opens a copy). */
export const applyJob = (job: ApplyJob): Promise<string | null> =>
  off('applyChanges', [WASM(), job.live, job.rows], () => applyChangesFile(WASM(), job.live, job.rows));

export const takeEnv = (): TakeEnv => ({
  dataDir: DATA,
  schema: SCHEMA_VERSION,
  validate: (f) => store.validate(f),
  doneOf, // L3.5a
});
/** What the company needs to read an answer: the head of its journal (from the flushed file, read in the worker) and the prune. */
export const answerEnv = (): AnswerEnv => ({
  head: async () => {
    store.flush();
    const file = path.join(DATA, 'ilh.db');
    return (await off('journalPeek', [WASM(), file, undefined], () => peekJournal(WASM(), file, undefined))).head;
  },
  prune: (n) => store.pruneJournal(clampPrune(n)), // L3.3b: never rows a desk has not got
  orders: takeOrdersFor, // L3.5a
  ext: takeExtFor, // L4.4
  views: takeViewsFor, // L3.9
  heldViews,
  pruneQueue: (id, seq) => queuePrune(DATA, id, seq), // L5.3
});
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const parentWin = () => win ?? undefined;
export { stamp };

async function send(org: OrgFile, place: PackPlace, asExcel = false) {
  // a full package says the lowest app that opens it (old card 8); a package of changes says SCHEMA_VERSION itself
  const env = { schema: READ_SCHEMA, appVersion: app.getVersion() };
  const gate = mainOnly(org, 'στέλνει πακέτα ' + parentAt(org.parent)); // L3.1a: before any dialog
  if (gate) return fail(gate);
  if (!org.parent) return fail('Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.');
  if (!org.self.name) return fail(NAME_FIRST);
  let dir: string;
  if (place === 'folder') {
    if (!org.folder) return fail('Δεν έχεις βάλει κοινό φάκελο.');
    dir = org.folder;
  } else if (place === 'usb') {
    const usb = await pickUsb();
    if (!usb) return null;
    dir = path.join(usb, SWAP_DIR);
  } else {
    const r = await dialog.showOpenDialog(parentWin()!, {
      title: 'Διάλεξε φάκελο για το πακέτο',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    dir = r.filePaths[0];
  }
  store.flush(); // the package is the file on disk: write it first
  const at = stamp();
  const file = path.join(DATA, 'ilh.db');
  const peek = await off('journalPeek', [WASM(), file, org.acked], () => peekJournal(WASM(), file, org.acked));
  const make = (to: string) =>
    sendPackage(
      to,
      org,
      at,
      env,
      peek,
      fs.statSync(file).size,
      () => fs.readFileSync(file),
      () => JSON.stringify(store.state.settings),
      buildRelay(DATA, org, at, env.schema, env.appVersion), // L5.3: the packages of the offices below, when the office above takes them
    );
  const r = asExcel ? await asExcelPack(dir, org, at, make) : make(dir); // L6.2: the same package inside an .xlsx
  // the time is what «Σήμερα» and «Ανταλλαγή» show; a failed save of it must not hide a package that was written
  if (r.ok) {
    try {
      saveOrg(DATA, r.org);
    } catch (e) {
      console.error('org: sent', e);
    }
  }
  return r.ok ? { ok: true as const, file: r.file } : r;
}

/** The folder an answer goes to: the USB folder, or a folder the user picks. `null` = the dialog was closed. */
async function answerDir(place: 'usb' | 'file'): Promise<string | null> {
  if (place === 'usb') {
    const usb = await pickUsb();
    return usb ? path.join(usb, SWAP_DIR) : null;
  }
  const r = await dialog.showOpenDialog(parentWin()!, {
    title: 'Διάλεξε φάκελο για την απάντηση',
    properties: ['openDirectory', 'createDirectory'],
  });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
}

async function filesFor(org: OrgFile, place: PackPlace): Promise<string[] | null | { error: string }> {
  if (place === 'folder')
    return org.folder
      ? [...packFilesIn(org.folder), ...carrierFilesIn(org.folder)]
      : { error: 'Δεν έχεις βάλει κοινό φάκελο.' };
  if (place === 'usb') {
    const usb = await pickUsb();
    if (!usb) return null;
    const dir = path.join(usb, SWAP_DIR);
    const from = fs.existsSync(dir) ? dir : usb;
    return [...packFilesIn(from), ...carrierFilesIn(from), ...answerFilesIn(from)];
  }
  const r = await dialog.showOpenDialog(parentWin()!, {
    title: 'Διάλεξε πακέτο (.gil), απάντηση (.gila) ή πακέτο Excel (.xlsx)',
    filters: [
      { name: 'Πακέτο, απάντηση ή πακέτο Excel', extensions: [PACK_EXT.slice(1), ANSWER_EXT.slice(1), 'xlsx'] },
    ],
    properties: ['openFile', 'multiSelections'],
  });
  return r.canceled || !r.filePaths.length ? null : r.filePaths;
}

/** Takes the packages (and answers) from a place; the gate comes before any dialog. */
async function takeFromPlace(place: PackPlace) {
  try {
    const org = loadOrg(DATA);
    const gate = mainOnly(org, 'παίρνει πακέτα από τα γραφεία κάτω από αυτό'); // L3.1a: before the dialog
    if (gate) return fail(gate);
    const files = await filesFor(org, place);
    if (!files) return null;
    if ('error' in files) return fail(files.error);
    const r = await takeFilesAsync(takeEnv(), org, files, applyJob, answerEnv());
    if (r.org !== org) syncJournal(saveTaken(DATA, org, r.org));
    if (r.lines.some((l) => l.status === 'new')) void refreshFacts();
    if (r.lines.some((l) => l.status === 'new') || belowChanged(org, r.org)) void reloadPools(); // L5.6: also a new tree
    return { ok: true, lines: r.lines, org: r.org };
  } catch (e) {
    return fail('Δεν διαβάστηκαν τα πακέτα: ' + msg(e));
  }
}

/** Registers the office channels. */
export function registerOrgIpc() {
  registerUnitSumIpc();
  registerListsIpc();
  registerOrgFileIpc();
  registerOrgPackIpc();
  registerPoolIpc();
  registerOrgNextIpc();
  registerDeskIpc();
  registerDeskSyncIpc();
  registerOrderIpc();
  registerNoAppIpc(); // L6.3
}

/** The org file and the invitations. */
function registerOrgFileIpc() {
  handle('orgRead', () => ({ ok: true, org: loadOrg(DATA) }));
  handle('orgSet', (_e, patch) => {
    const r = patchOrg(loadOrg(DATA), patch);
    if (!r.ok) return fail(r.error);
    try {
      saveOrg(DATA, r.org);
      syncJournal(r.org);
      return r;
    } catch (e) {
      return fail('Δεν γράφτηκε το αρχείο του γραφείου: ' + msg(e));
    }
  });
  handle('orgPickFolder', async () => {
    const org = loadOrg(DATA);
    const r = await dialog.showOpenDialog(parentWin()!, {
      title: 'Διάλεξε τον κοινό φάκελο',
      defaultPath: org.folder && fs.existsSync(org.folder) ? org.folder : undefined,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: true, org };
    const next = { ...org, folder: r.filePaths[0] };
    try {
      saveOrg(DATA, next);
      return { ok: true, org: next };
    } catch (e) {
      return fail('Δεν γράφτηκε το αρχείο του γραφείου: ' + msg(e));
    }
  });
  handle('orgInvite', async (_e, name: string, level, tier) => {
    const r = makeInvite(loadOrg(DATA), name, level, tier);
    if (!r.ok) return fail(r.error);
    const pick = await dialog.showSaveDialog(parentWin()!, {
      title: 'Αποθήκευση πρόσκλησης',
      defaultPath: inviteName(r.invite.to.name, r.invite.from.name),
      filters: [{ name: 'Πρόσκληση Γραφείου Λοχία', extensions: [PACK_EXT.slice(1)] }],
    });
    if (pick.canceled || !pick.filePath) return null;
    try {
      fs.writeFileSync(pick.filePath, JSON.stringify(r.invite));
      saveOrg(DATA, r.org);
      syncJournal(r.org);
      return { ok: true, org: r.org, file: pick.filePath };
    } catch (e) {
      return fail('Δεν γράφτηκε η πρόσκληση: ' + msg(e));
    }
  });
  handle('orgOpenInvite', async () => {
    const pick = await dialog.showOpenDialog(parentWin()!, {
      title: 'Άνοιξε πρόσκληση',
      filters: [{ name: 'Πρόσκληση Γραφείου Λοχία', extensions: [PACK_EXT.slice(1)] }],
      properties: ['openFile'],
    });
    if (pick.canceled || !pick.filePaths[0]) return null;
    try {
      const r = openInvite(loadOrg(DATA), fs.readFileSync(pick.filePaths[0], 'utf8'));
      if (!r.ok) return fail(r.error);
      saveOrg(DATA, r.org);
      syncJournal(r.org);
      return r;
    } catch (e) {
      return fail('Δεν ανοίχτηκε η πρόσκληση: ' + msg(e));
    }
  });
}

/** L2.8: what the next `orgSend` writes (the card of «Σήμερα» and the note of «Ανταλλαγή» read it). */
function registerOrgNextIpc() {
  handle('orgNext', async () => {
    try {
      const org = loadOrg(DATA);
      if (!org.parent || mainOnly(org, '')) return { ok: true as const, next: null }; // L3.1a: a desk sends nothing up
      // no flush: every action already wrote the file, and «Σήμερα» must not write 2 MB each time it opens
      const file = path.join(DATA, 'ilh.db');
      const peek = await off('journalPeek', [WASM(), file, org.acked], () => peekJournal(WASM(), file, org.acked));
      return { ok: true as const, next: nextPack(org, peek, fs.statSync(file).size) };
    } catch (e) {
      return fail('Δεν διαβάστηκε το επόμενο πακέτο: ' + msg(e));
    }
  });
}

/** Writes the answer for `childId` into `dir` with its orders, the shared views and the unit seats, and remembers it (L2.8). */
function writeAnswerNow(org: OrgFile, childId: string, place: 'usb' | 'file', dir: string) {
  const at = stamp();
  const views = viewsDown();
  const extOf = extFor(org);
  const r = writeAnswer(dir, org, childId, at, app.getVersion(), store.state.ordersOut ?? [], { views }, extOf); // L3.5a: with its orders; L3.9: and the shared views; L4.4: and the unit seats
  if (!r.ok) return r;
  // L2.8: remember the answer, so «Ανταλλαγή» says what the child still waits for; a failed save must not hide a written file
  try {
    saveOrg(DATA, markAnswered(org, childId, place, at, extSig(extOf(childId)?.rows ?? []), sharedSig(views)));
  } catch (e) {
    console.error('org: answered', e);
  }
  return r;
}

/** Packages and the read-only copies. */
// gap B3: the own soldiers in the strength take part in the ΑΣΜ check (read from the live state, not from the file)
function ownClashOffice(org: OrgFile, date: string): ClashOffice {
  const s = store.state;
  return { id: org.self.id, name: org.self.name, people: s.people.filter((p) => p.asm && inStrength(s, p, date)), own: true };
}

/** The lines of «Σήμερα» of all offices; with `root` that child alone and the offices one step under it (L5.5). */
async function rowsNow(date: string, root?: string) {
  const org = loadOrg(DATA);
  const { children, remindDays, below = [] } = org;
  const all = await off('officeRows', [DATA, WASM(), children, date, remindDays, below], () =>
    officeRowsOf(DATA, WASM(), children, date, remindDays, below),
  );
  // the total also counts the own people, from the live state
  const rows = root ? rootLines(all, root) : [...ownRows(org, store.state, date), ...all];
  void refreshFacts();
  return rows;
}

function registerOrgPackIpc() {
  handle('orgSend', async (_e, place: PackPlace, asExcel?: boolean) => {
    try {
      return await send(loadOrg(DATA), place, asExcel === true);
    } catch (e) {
      return fail('Δεν γράφτηκε το πακέτο: ' + msg(e));
    }
  });
  handle('orgAnswer', async (_e, childId: string, place: 'usb' | 'file') => {
    try {
      const org = loadOrg(DATA);
      const gate = mainOnly(org, 'γράφει απαντήσεις στα γραφεία κάτω από αυτό'); // L3.1a: before the dialog
      if (gate) return fail(gate);
      const dir = await answerDir(place);
      if (!dir) return null;
      const r = writeAnswerNow(org, childId, place, dir);
      if (!r.ok) return fail(r.error);
      return { ok: true as const, file: r.file };
    } catch (e) {
      return fail('Δεν γράφτηκε η απάντηση: ' + msg(e));
    }
  });
  handle('orgTake', (_e, place: PackPlace) => takeFromPlace(place));
  handle('orgMirror', async (_e, id: string) => {
    try {
      const state = await off('mirrorState', [DATA, WASM(), id], () => loadMirror(DATA, WASM(), id));
      return state ? { ok: true, state } : fail('Δεν υπάρχει αντίγραφο αυτού του γραφείου.');
    } catch (e) {
      return fail('Δεν ανοίχτηκε το αντίγραφο: ' + msg(e));
    }
  });
  handle('orgRows', async (_e, date: string, root?: string) => {
    try {
      return { ok: true, rows: await rowsNow(date, root) };
    } catch (e) {
      return fail('Δεν διαβάστηκαν τα γραφεία: ' + msg(e));
    }
  });
  handle('orgClashes', async (_e, date: string) => {
    try {
      const org = loadOrg(DATA);
      const { children, below = [] } = org;
      // a company has no children: nothing to read
      if (!children.length) return { ok: true, clashes: [] };
      const own = ownClashOffice(org, date);
      const clashes = await off('orgClashes', [DATA, WASM(), children, date, below, own], () =>
        clashesOf(DATA, WASM(), children, date, below, own),
      );
      return { ok: true, clashes };
    } catch (e) {
      return fail('Δεν ελέγχθηκαν οι συγκρούσεις: ' + msg(e));
    }
  });
  handle('orgMerged', async (_e, root?: string) => {
    try {
      const org = loadOrg(DATA);
      // L5.5: no `below` and no root = today's call (the children); a root = that child and the offices under it
      const children = mergeList(org, root);
      const s = store.state;
      // the own office counts only in the total of all offices, and only when it has people
      const counted = !root && ownCounts(s);
      const state = await off(
        'mergedState',
        [DATA, WASM(), children, org, counted],
        () => mergedOf(DATA, WASM(), children, s.settings, { org, rules: s.rules, ownFields: s.ownFields, ...(counted && { state: s }) }),
        s,
      );
      return { ok: true, state };
    } catch (e) {
      return fail('Δεν έγιναν οι συγκεντρωτικές λίστες: ' + msg(e));
    }
  });
}
