// The moment of a table question, checked.
//
// Purpose: `readWhen` = the `When` the screen sent, or an error the handler turns into its Greek message.
// Does NOT: read any clock (the screen sends the app clock).
// Owner layer: main, `features/tableview`.
// Covering test: test/tableview-ipc.test.ts.
import type { When } from '../../../core/tableview';

/** Throws when `x` is not `{ today: 'yyyy-mm-dd', now: minutes of the day }`. */
export function readWhen(x: unknown): When {
  const w = (x ?? {}) as Partial<When>;
  if (typeof w.today !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(w.today)) throw new Error('Λείπει η σημερινή μέρα');
  const now = Number(w.now);
  if (!Number.isFinite(now) || now < 0 || now >= 24 * 60) throw new Error('Λείπει η ώρα');
  const skip = Array.isArray(w.skip) ? w.skip.filter((k) => typeof k === 'string') : [];
  return { today: w.today, now, ...(skip.length && { skip }) };
}
