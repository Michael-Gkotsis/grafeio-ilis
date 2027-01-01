// The IPC handlers of the desk exchange: `orgDeskSync`, `orgDeskState`, `orgDeskFullOpen` (L3.3b), `orgRoundState` (the stop of the shared folder).
//
// Purpose: `registerDeskSyncIpc`.
// Does NOT: decide the rules (core/org/deskSync.ts), run the round (deskRound.ts) or run a timer (poll.ts).
// Owner layer: main (architecture), `features/org`.
// Why: every answer is `{ ok: true, ... } | { ok: false, error }` with a Greek error, and `null` when the user closes a dialog.
//   The USB round asks for the stick like the other exchange does; the folder round needs the shared folder of org.json.
// Covering test: test/ipc-contract.test.ts (channels), test/levels-desk-sync.test.ts (the round).
import path from 'path';
import { hasDesks } from '../../../core/org';
import { DATA } from '../../app/paths';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { deskFullOpen } from './deskFull';
import { deskRound, deskState } from './deskSync';
import { SWAP_DIR } from './names';
import { loadOrg } from './orgDisk';
import { push } from './deskApply';
import { folderStop, loadRoundState, noteByHand } from './roundLog';
import { stamp } from './stamp';
import { pickUsb } from './usbPick';

const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Registers the three channels. */
export function registerDeskSyncIpc(): void {
  handle('orgDeskSync', async (_e, place: 'folder' | 'usb') => {
    try {
      const org = loadOrg(DATA);
      if (!hasDesks(org)) return fail('Αυτό το γραφείο έχει μόνο ένα γραφείο.');
      let dir: string;
      if (place === 'folder') {
        const stop = folderStop(org.folder);
        if (stop) return fail(stop);
        dir = org.folder as string;
      } else {
        const usb = await pickUsb();
        if (!usb) return null;
        dir = path.join(usb, SWAP_DIR);
      }
      const r = await deskRound(dir);
      // a round by hand that works ends the stop of the shared folder at once
      if (r.ok && place === 'folder' && noteByHand(DATA, dir, stamp())) push();
      return r.ok
        ? { ok: true as const, lines: r.lines, ...(r.needFull && { needFull: true as const }), org: r.org }
        : fail(r.error ?? 'Δεν έγινε η ανταλλαγή.');
    } catch (e) {
      return fail('Δεν έγινε η ανταλλαγή των γραφείων: ' + msg(e));
    }
  });
  handle('orgRoundState', () => ({ ok: true as const, state: loadRoundState(DATA) }));
  handle('orgDeskState', () => {
    try {
      return { ok: true as const, desks: deskState() };
    } catch (e) {
      return fail('Δεν διαβάστηκαν τα γραφεία: ' + msg(e));
    }
  });
  handle('orgDeskFullOpen', () => deskFullOpen());
}
