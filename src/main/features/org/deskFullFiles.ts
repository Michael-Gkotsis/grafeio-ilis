// The full database the main desk writes for one desk, and its removal when the desk is in step (L3.3b).
//
// Purpose: `fullFiles`, `dropFull`.
// Does NOT: decide which desk needs it (core/org/deskSync.ts, deskData.ts) or make the bytes (the env's `fullFor`).
// Owner layer: main (architecture), `features/org`.
// Why: moved out of deskRound.ts so that file stays small.
// Covering test: test/levels-desk-sync.test.ts, test/levels-data-desk.test.ts.
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { deskNoun, desksOf, type Desk, type OrgFile } from '../../../core/org';
import { writeDurable } from '../../files';
import { DESK_KEYS, setPos } from '../../shared/db/deskPos';
import { getMeta, journalHead, setMeta } from '../../shared/db/journal';
import type { Store } from '../../shared/db/store';
import { deskFullName } from './deskPack';

type FullEnv = { store: Store; org: OrgFile; fullFor?: (desk: Desk, id: string) => Promise<Buffer> };

/** The main desk writes `<office> <desk> πλήρης.gid` for a desk that needs it, when the file is not there yet. */
export async function fullFiles(env: FullEnv, dir: string, need: readonly string[]): Promise<string[]> {
  const notes: string[] = [];
  for (const id of need) {
    const desk = desksOf(env.org).find((d) => d.id === id);
    const file = path.join(dir, deskFullName(env.org.self.id, id));
    if (!desk || !env.fullFor || fs.existsSync(file)) continue;
    const head = env.store.withDb((db) => journalHead(db), false);
    // the same id until the desk has opened one: a desk may open an older file of this wait, which is as good (the id only
    // has to tell it apart from a copy it restored, and `full` is sent by the first series of an opened database only)
    const fid = env.store.withDb((db) => getMeta(db, DESK_KEYS.fid(id)), false) || randomUUID();
    writeDurable(file, await env.fullFor(desk, fid));
    // the main position inside the file: the desk has taken it when its own `got` reaches it
    env.store.withDb((db) => {
      setPos(db, DESK_KEYS.full(id), { base: head.base, n: head.next - 1 });
      setMeta(db, DESK_KEYS.fid(id), fid);
    }, false);
    env.store.flush();
    notes.push(`Γράφτηκε πλήρης βάση για το ${deskNoun(desk.name)}`);
  }
  return notes;
}

/** Removes the full database of a desk that is back in step (it opened it). Never throws. */
export function dropFull(env: FullEnv, dir: string, id: string): void {
  try {
    fs.rmSync(path.join(dir, deskFullName(env.org.self.id, id)), { force: true });
  } catch {
    /* a locked file: the next round tries again */
  }
}
