// The queue of the sample jobs: at most `limit` run at once.
//
// Purpose: `makeJobs`: add an office, ask if it is waiting or running, know when all are done.
// Does NOT: start processes (main.ts gives `run`).
// Owner layer: scripts (dev tool only).
// Why: each job takes seconds and memory; a new tree has several offices.
// Covering test: test/dev-offices-sample.test.ts.

export interface Jobs {
  /** Queues an office; false when it waits or runs already. */
  add(folder: string): boolean;
  busy(folder: string): boolean;
  count(): number;
}

export function makeJobs(limit: number, run: (folder: string) => Promise<void>, idle: () => void = () => {}): Jobs {
  const waiting: string[] = [];
  const running = new Set<string>();
  const next = (): void => {
    while (running.size < limit && waiting.length) {
      const folder = waiting.shift()!;
      running.add(folder);
      // `run` reports its own errors; the queue only goes on
      void run(folder)
        .catch((e) => console.error('sample job', folder, e))
        .finally(() => {
          running.delete(folder);
          next();
          if (!running.size) idle();
        });
    }
  };
  const busy = (folder: string) => running.has(folder) || waiting.includes(folder);
  return {
    busy,
    count: () => running.size + waiting.length,
    add(folder) {
      if (busy(folder)) return false;
      waiting.push(folder);
      next();
      return true;
    },
  };
}
