// The queue of questions: ONE answer at a time, in order, stopping when the page closes.
//
// Purpose: pure `runQueue` (asks each item through `ops.run`, one at a time, and stops before the next item when
//   `stopped()`), `FIRST_PIC_MS` (the wait before the first item).
// Does NOT: ask the worker, keep the answers or draw (the callers do: useMeasureData.ts, useReady.ts).
// Owner layer: renderer/pages/analyses. Why: a question costs a real query, and the Atom PC is 6–10× slower than a
//   development PC, so the order, the stop and the one-at-a-time rule must be testable without a render.
// Covering test: test/analyses-queue.test.ts.

/** What the queue needs: who is done, how to make one, and when to stop. */
export interface QueueOps<T> {
  /** True when the answer is already kept: it is skipped. */
  done: (item: T) => boolean;
  run: (item: T) => Promise<void>;
  /** True after the page closed: nothing more is asked. */
  stopped: () => boolean;
  /**
   * Waited before each item that is asked (`first` = the first one). An answer that is ready at once (the browser
   * mock, a kept state) would otherwise chain every question in one task, before the page is even painted.
   */
  pause?: (first: boolean) => Promise<void>;
}
/** Runs `run` for each item, in order, ONE at a time; stops before the next item when `stopped()`. */
export async function runQueue<T>(items: T[], ops: QueueOps<T>): Promise<void> {
  let first = true;
  for (const item of items) {
    if (ops.stopped() || ops.done(item)) {
      if (ops.stopped()) return;
      continue;
    }
    if (ops.pause) await ops.pause(first);
    first = false;
    if (ops.stopped()) return;
    await ops.run(item);
  }
}
/** Wait before the first question: the screen paints first (the same 250 ms the module preload waits). */
export const FIRST_PIC_MS = 250;
