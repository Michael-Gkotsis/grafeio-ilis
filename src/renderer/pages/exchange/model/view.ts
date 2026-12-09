// The words and rows of «Ανταλλαγή» (the offices above and below, and when their packages came).
//
// Purpose: `exchangeLines` (one row per office), `gotText` (the «Ήρθε τελευταίο» cell), `hasTree`.
// Does NOT: call the api, draw anything or read the clock (the caller passes the lines of `orgRows`).
// Owner layer: renderer/pages/exchange. Why: the rules are testable without a render.
// Covering test: test/levels-screens.test.ts.
import { dm } from '../../../../core/lib/dates';
import type { OrgFile, OrgLevel } from '../../../../core/org';
import type { OrgRowLine } from '../../../../shared/ipc/org';

/** What the «Ήρθε τελευταίο» cell says: never, late, on time, or nothing (the office above sends nothing to us yet). */
export type Got =
  | { kind: 'none' }
  | { kind: 'never' }
  | { kind: 'ok'; date: string }
  | { kind: 'late'; date: string; late: number };

/** One row of the table. `up` = the office above (it gets our package); the others are below (they send to us). */
export interface ExLine {
  id: string;
  name: string;
  level: OrgLevel;
  up: boolean;
  got: Got;
}

/**
 * The rows: the office above first, then every office below. The state of a child comes from its line of `orgRows`
 * (`fresh`); a child with no line (the read failed) still shows its last package from the org file.
 */
export function exchangeLines(org: OrgFile, rows: OrgRowLine[]): ExLine[] {
  const byId = new Map(rows.map((r) => [r.office.id, r]));
  const up: ExLine[] = org.parent
    ? [{ id: org.parent.id, name: org.parent.name, level: org.parent.level, up: true, got: { kind: 'none' } }]
    : [];
  const down = org.children.map((c): ExLine => {
    const at = (byId.get(c.id)?.last ?? c.last)?.at;
    const fresh = byId.get(c.id)?.fresh;
    const got: Got = !at
      ? { kind: 'never' }
      : fresh && !fresh.ok
        ? { kind: 'late', date: at.slice(0, 10), late: fresh.late }
        : { kind: 'ok', date: at.slice(0, 10) };
    return { id: c.id, name: c.name, level: c.level, up: false, got };
  });
  return [...up, ...down];
}

/** «Ποτέ», «—», «✓ 09/12» or «⚠ 06/12 (3 μέρες πίσω)». */
export function gotText(g: Got): string {
  if (g.kind === 'none') return '—';
  if (g.kind === 'never') return 'Ποτέ';
  if (g.kind === 'ok') return '✓ ' + dm(g.date);
  return '⚠ ' + dm(g.date) + ' (' + g.late + (g.late === 1 ? ' μέρα' : ' μέρες') + ' πίσω)';
}

/** True when the office has a parent or children: then the screen «Ανταλλαγή» is in the menu. */
export const hasTree = (org: OrgFile | null): boolean => !!org && (!!org.parent || org.children.length > 0);
