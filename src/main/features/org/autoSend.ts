// The automatic send of the poll round.
//
// Purpose: `autoSendRound` (sends when `autoDue` says so, with the send of the button), `dropCovered`.
// Does NOT: write a package itself, run a timer (poll.ts) or know Electron.
// Owner layer: main (architecture), `features/org`.
// Why: the new package is written first; only then an older unread one of this office goes, and only when the new one
//   holds all of it. Not sure = the file stays.
// Covering test: test/levels-auto-send.test.ts.
import fs from 'fs';
import path from 'path';
import { autoDue, covers, mainOnly, type OrgFile, type PackHolds } from '../../../core/org';
import { loadOrg } from './orgDisk';
import { readAnyPack } from './packWire';
import { sendsHeld } from './sendLane';
import { packFilesIn } from './service';

function holdsOf(file: string): PackHolds | null {
  try {
    const p = readAnyPack(fs.readFileSync(file));
    if (!p.ok) return null;
    return {
      meta: p.meta,
      relay: p.relay,
      sums: p.sums.map((s) => s.id + '|' + JSON.stringify(s.file)),
      pics: p.pics.map((x) => x.id),
    };
  } catch {
    return null;
  }
}

/** Removes the older packages of this office to the office above that `written` covers. */
export function dropCovered(folder: string, org: OrgFile, written: string): void {
  const next = holdsOf(written);
  if (!next) return;
  for (const file of packFilesIn(folder)) {
    if (path.basename(file) === path.basename(written)) continue;
    const old = holdsOf(file);
    if (!old || old.meta.from.id !== org.self.id || old.meta.to.id !== org.parent?.id || !covers(next, old)) continue;
    try {
      fs.rmSync(file, { force: true });
    } catch (e) {
      console.error('org: παλιό πακέτο', e);
    }
  }
}

export interface AutoEnv {
  dataDir: string;
  folder: string;
  /** Local 'YYYY-MM-DDTHH:MM:SS'. */
  now: string;
  head: () => Promise<{ base: string; next: number }>;
  /** The send of the button, into the shared folder. */
  send: () => Promise<{ ok: true; file: string } | { ok: false; error: string; code?: string } | null>;
}

/** One automatic send when it is due. Null = nothing was due. */
export async function autoSendRound(env: AutoEnv): Promise<{ ok: boolean; code?: string } | null> {
  const org = loadOrg(env.dataDir);
  if (sendsHeld() || mainOnly(org, '') || !(await autoDue(org, env.now, env.head))) return null;
  const r = await env.send();
  if (!r) return null;
  if (!r.ok) {
    console.error('org: αυτόματη αποστολή', r.error);
    return { ok: false, code: 'code' in r ? r.code : undefined };
  }
  dropCovered(env.folder, org, r.file);
  return { ok: true };
}
