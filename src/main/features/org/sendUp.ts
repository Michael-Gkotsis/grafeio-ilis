// The one send up: the button «Στείλε…» and the automatic round both come here.
//
// Purpose: `send` (the folder of the place, then the package and the mark in `org.json`).
// Does NOT: decide when to send (autoSend.ts) or register a channel (ipc.ts).
// Owner layer: main (architecture), `features/org`. Moved out of ipc.ts, which is at its size limit.
// Why: one function, one at a time (sendLane.ts), so the two never differ and never write together.
// Covering test: test/levels-auto-send.test.ts.
import fs from 'fs';
import path from 'path';
import { app, dialog } from 'electron';
import { NAME_FIRST, mainOnly, parentAt, type OrgFile } from '../../../core/org';
import type { PackPlace } from '../../../shared/ipc/org';
import { DATA } from '../../app/paths';
import { store, win } from '../../app/state';
import { READ_SCHEMA } from '../../shared/db/schema';
import { fail } from '../commands';
import { push } from './deskApply';
import { peekSend } from './envs';
import { SWAP_DIR } from './names';
import { loadOrg, saveOrg } from './orgDisk';
import { buildRelay, picsOut } from './relayUp';
import { folderStop, noteByHand } from './roundLog';
import { inLane, sendsHeld } from './sendLane';
import { sendPackage, withSend } from './sendPack';
import { stamp } from './stamp';
import { pickUsb } from './usbPick';
import { asExcelPack } from './xlSend';

/** The one send: the button and the automatic round (`auto`) both come here. */
export async function send(org: OrgFile, place: PackPlace, asExcel = false, auto = false) {
  // a full package says the lowest app that opens it (old card 8); a package of changes says SCHEMA_VERSION itself
  const env = { schema: READ_SCHEMA, appVersion: app.getVersion() };
  const gate = mainOnly(org, 'στέλνει πακέτα ' + parentAt(org.parent)); // L3.1a: before any dialog
  if (gate) return fail(gate);
  if (!org.parent) return fail('Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.');
  if (!org.self.name) return fail(NAME_FIRST);
  let dir: string;
  if (place === 'folder') {
    const stop = folderStop(org.folder);
    if (stop) return fail(stop);
    dir = org.folder as string;
  } else if (place === 'usb') {
    const usb = await pickUsb();
    if (!usb) return null;
    dir = path.join(usb, SWAP_DIR);
  } else {
    const r = await dialog.showOpenDialog(win!, {
      title: 'Διάλεξε φάκελο για το πακέτο',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    dir = r.filePaths[0];
  }
  const r = await inLane(() => writeUp(dir, asExcel, auto, env));
  if (r.ok && place === 'folder' && !auto && noteByHand(DATA, dir, stamp(), 'packs')) push();
  return r;
}

/** The part of a send after the folder is known: one at a time, never while the database is swapped. */
async function writeUp(dir: string, asExcel: boolean, auto: boolean, env: { schema: number; appVersion: string }) {
  if (sendsHeld()) return fail('Η βάση αλλάζει τώρα. Δοκίμασε ξανά σε λίγο.');
  const org = loadOrg(DATA); // read in the lane: another send may just have written it
  store.flush(); // the package is the file on disk: write it first
  const at = stamp();
  const file = path.join(DATA, 'ilh.db');
  const { peek, print } = await peekSend(file, org.acked);
  if (sendsHeld()) return fail('Η βάση αλλάζει τώρα. Δοκίμασε ξανά σε λίγο.');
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
      print,
      (full, base) => picsOut(DATA, org, store.state.settings, full, base),
    );
  const r = asExcel ? await asExcelPack(dir, org, at, make) : make(dir); // L6.2: the same package inside an .xlsx
  // the time is what «Σήμερα» and «Ανταλλαγή» show; a failed save of it must not hide a package that was written
  if (r.ok) {
    try {
      const sent = auto && r.org.sent ? { ...r.org.sent, auto: true as const } : r.org.sent;
      saveOrg(DATA, withSend(loadOrg(DATA), { ...r.org, sent }));
    } catch (e) {
      console.error('org: sent', e);
    }
  }
  return r.ok ? { ok: true as const, file: r.file } : r;
}
