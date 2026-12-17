// The queue that keeps the facts copies (day numbers of the offices below) fresh.
//
// Purpose: `refreshFacts` asks which facts are stale and makes them one office at a time in the worker.
// Does NOT: throw, run two rounds at once, block a screen (callers do not wait for it) or touch the copies.
// Owner layer: main (architecture), `features/org`. Imports `shared/facts`, `shared/worker`.
// Why: the facts are made after a new package, at start and after «Όλη η Μονάδα» asked for the rows, so the next
//   open reads a small file and opens no database. One at a time: a copy in memory costs ~10 MB on a 2 GB PC.
// Covering test: test/levels-facts.test.ts (the files); the queue is covered by the Electron run in the PR.
import path from 'path';
import { today } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { makeFacts, staleFacts } from '../../shared/facts';
import { off } from '../../shared/worker';
import { loadOrg } from './orgDisk';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
let running: Promise<void> | null = null;
let again = false;

async function round(): Promise<void> {
  const org = loadOrg(DATA);
  // L5.4: the offices two or more steps below have a copy too (relay), so their facts are made like the children's
  const children = [...org.children, ...(org.below ?? [])].filter((o) => !o.noApp); // L6.4: no copy, no facts
  const day = today();
  const ids = await off('staleFacts', [DATA, children, day], async () => staleFacts(DATA, children, day));
  for (const id of ids) {
    const r = await off('makeFacts', [DATA, WASM(), id, day], () => makeFacts(DATA, WASM(), id, day));
    if (!r.ok) console.error('org: αντίγραφο αριθμών', id, r.error);
  }
}

/** Brings every stale facts copy up to date. One round at a time (a call during a round asks for one more). Never throws. */
export function refreshFacts(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await round();
      } while (again);
    } catch (e) {
      console.error('org: αντίγραφο αριθμών', e);
    } finally {
      running = null;
    }
  })();
  return running;
}
