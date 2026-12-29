// The state of the sample while it is built: the app's commands, the history lines and the skipped commands.
//
// Purpose: `makeWorld` and `run`: every change goes through `apply`, so the data is what the screens would write.
// Does NOT: decide what happens on which day (sampleDays.ts) or write files (sample.ts).
// Owner layer: scripts (dev tool only).
// Why: a command that fails must be seen, not hidden: its reason is kept in `skipped`.
// Covering test: test/dev-offices-sample.test.ts.
import crypto from 'crypto';
import { apply, type Command } from '../../src/core/commands';
import type { ISODate } from '../../src/core/lib/dates';
import type { AppState } from '../../src/core/model/state';
import type { UnitKind } from '../../src/core/model/settings';
import type { Random } from './sampleNames';

/** One line of the history. */
export interface Audit {
  day: ISODate;
  at: string;
  text: string;
  source: string;
}

export interface World {
  s: AppState;
  today: ISODate;
  /** The first day of the history: the Monday at least six weeks before today. */
  start: ISODate;
  slot: number;
  kind: UnitKind;
  lines: [string, string, string];
  rnd: Random;
  audits: Audit[];
  skipped: string[];
  clock: number;
}

export type WorldInput = Pick<World, 's' | 'today' | 'start' | 'slot' | 'kind' | 'lines' | 'rnd'>;

export const makeWorld = (input: WorldInput): World => ({
  ...input,
  audits: [],
  skipped: [],
  clock: 0,
});

/**
 * Runs a command on day `day` (the app's today for it) and keeps its history line under `shown`. A refusal is
 * noted in `skipped` and false comes back.
 */
export function run(w: World, c: Command, day: ISODate, shown: ISODate = day): boolean {
  try {
    const r = apply(w.s, c, { today: day, newId: () => crypto.randomUUID() });
    w.s = r.state;
    if (r.text) {
      w.clock = (w.clock + 7) % 600;
      const m = 7 * 60 + 30 + w.clock;
      const at = [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':');
      w.audits.push({ day: shown, at, text: r.text, source: r.source || 'app' });
    }
    return true;
  } catch (e) {
    w.skipped.push(`${c.t} ${day}: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}
