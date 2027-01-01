// Wishes for duties and «Όχι μαζί» pairs.
//
// Purpose: `Wish` (kv «wishes») and `Apart` (kv «apart»): soldiers of the unit only.
// Does NOT: contain logic (core/duty/wishes.ts) or import anything, so `AppState` can name them with no import cycle.
// Owner layer: core/model (pure data).
// Covering test: test/wishes-data.test.ts.

/** «I want» / «I do not want» a duty from `from` to `to` ('YYYY-MM-DD', both included). `pid` = soldier id. */
export interface Wish {
  id: string;
  pid: number;
  from: string;
  to: string;
  want: 'no' | 'yes';
  text?: string;
}

/**
 * Two soldiers who do not go together: 'svc' = not both in the same service on the same day, 'day' = not both on duty the
 * same day. `to` = the last day it holds; missing = no end.
 */
export interface Apart {
  id: string;
  a: number;
  b: number;
  how: 'svc' | 'day';
  to?: string;
  text?: string;
}
