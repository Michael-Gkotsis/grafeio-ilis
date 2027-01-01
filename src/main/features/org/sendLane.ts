// One send at a time, and none while the database is swapped.
//
// Purpose: `inLane` (runs a send after the one before it), `holdDuring` / `sendsHeld` (a restore holds every send).
// Does NOT: send anything or know Electron.
// Owner layer: main (architecture), `features/org`. Why: the button and the automatic round must never write together.
// Covering test: test/levels-auto-send.test.ts.

const lane = { last: Promise.resolve() as Promise<unknown>, held: 0 };

export function inLane<T>(job: () => Promise<T>): Promise<T> {
  const run = lane.last.then(job, job);
  lane.last = run.catch(() => undefined);
  return run;
}

export const sendsHeld = (): boolean => lane.held > 0;

/** Holds the sends while `swap` runs; after a good one they stay held (the app starts again). */
export async function holdDuring<T extends { ok: boolean }>(swap: () => Promise<T>): Promise<T> {
  lane.held++;
  let good = false;
  try {
    const r = await swap();
    good = r.ok;
    return r;
  } finally {
    if (!good) lane.held--;
  }
}
