// «Τι άλλαξε» of the update window: the Greek lines of every version newer than the running one.
// Purpose: pure rules that pick and group the notes of the manifest (`log`, else `notes`).
// Does NOT: read the manifest or draw anything. Owner layer: renderer/features/update.
// Why: a clerk who skipped versions must see the lines of ALL of them, never the English developer titles.
// Covering test: test/upd-notes.test.ts.
import type { UpdAvail } from '../../../../shared/api';

/** The lines of one version, as the window shows them. */
export interface VersionLines {
  v: string;
  notes: string[];
}

/** Text shown when no version has a line. */
export const NO_LINES = 'Διορθώσεις και βελτιώσεις.';

const valid = (v: string) => /^\d{1,6}(\.\d{1,6}){1,3}$/.test(v);

/** Numeric compare of «1.0.9» and «1.0.412»: positive when `a` is newer. */
export function cmpVer(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}

/**
 * The versions newer than `running` (and not newer than the offered one), newest first, each with its lines.
 * Uses `avail.log` when it has entries; else the single `avail.notes` list counts as the offered version.
 * A version with no line is left out; an invalid version number is ignored.
 */
export function linesSince(avail: Pick<UpdAvail, 'version' | 'notes' | 'log'>, running: string): VersionLines[] {
  const fromLog = (avail.log || []).filter((e) => valid(e.v) && e.notes.length > 0);
  const all = fromLog.length ? fromLog : [{ v: avail.version, notes: avail.notes }];
  return all
    .filter((e) => e.notes.length > 0 && cmpVer(e.v, running) > 0 && cmpVer(e.v, avail.version) <= 0)
    .map((e) => ({ v: e.v, notes: e.notes }))
    .sort((p, q) => cmpVer(q.v, p.v));
}
