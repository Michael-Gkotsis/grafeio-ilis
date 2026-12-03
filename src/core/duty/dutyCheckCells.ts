// The cells of the monthly «Έλεγχος υπηρεσιών» Excel: the duty code(s) of every person on every day.
//
// Purpose: `dutyCheckCells` (per person and day the duties, in post order) and `OwnCols` (the user's own duties that
//   get a column of their own at the end).
// Does NOT: write the Excel (src/main/excel.ts `dutyCheck`) or read the duty check back (core/excel-in).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: moved out of src/main/excel.ts (which may only shrink) when unit mode added two duties per cell. Two duties of
//   one day are both written in the cell («Θ3/Μ2», @decision Michael 13/11), in post order; also in a centre
//   (@decision Michael 26/11). The screen grid (renderer checkSheet) reads the same cells.
// Covering tests: test/unit-duties.test.ts, test/duty-once-2611.test.ts, test/golden-outputs.test.ts.
import type { ISODate } from '../lib/dates';
import { norm } from '../lib/text';
import type { DutyKind } from '../model/duty';
import { everyBlock } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { bareOf, codeOf } from './dutyCodes';
import { allPosts, postBy } from './posts';

/** One duty in a cell: its code, its kind (for the totals) and the name of the user's own duty, if it is one. */
export type CheckCell = { code: string; kind: DutyKind; own?: string };

const BASE_KINDS: DutyKind[] = ['th', 'mg', 'ly'];

/**
 * The duties of every person on the given days. The code of the post (Θ1α, Μ2…) and its kind; a duty without a post
 * (from Excel): the bare letter. `own`: the user's own duties that count in none of the columns Θ, Μ, ΛΥ (e.g.
 * «Πύλη») get a column with their name at the end (same name in two forms = one column), the hidden ones too, so that
 * the duties done are not lost.
 * @param seatCode the code of a post when it is not the post code: a «Μόνο στελέχη» post shows the cadre schedule
 *   service it counts as («ΑΥΔΜ», not «Υ1»; check 26/11). core/cadre gives it (`linkedSvc`): core/duty never imports
 *   core/cadre.
 * @see test/elegxos-2611-p1-codes.test.ts
 */
export function dutyCheckCells(
  s: AppState,
  days: ISODate[],
  seatCode?: (k: string) => string | undefined,
): { per: Map<number, Map<ISODate, CheckCell[]>>; own: string[] } {
  const ownOf = new Map<string, string>();
  for (const b of everyBlock(s.settings)) if (b.custom && !BASE_KINDS.includes(b.kind)) ownOf.set(b.id, norm(b.name));
  const order = new Map(allPosts(s.settings).map((p, i) => [p.k, i]));
  const per = new Map<number, Map<ISODate, CheckCell[]>>();
  const set = (pid: number, d: ISODate, v: CheckCell) => {
    if (!per.has(pid)) per.set(pid, new Map());
    const m = per.get(pid)!;
    const l = m.get(d);
    if (l) l.push(v);
    else m.set(d, [v]);
  };
  for (const d of days) {
    for (const e of s.dutyLog?.[d] || []) set(e.pid, d, { code: bareOf(undefined, e.kind), kind: e.kind });
    const g = s.guards[d] || {};
    for (const k of Object.keys(g).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))) {
      const p = postBy(s, k);
      if (p)
        set(g[k], d, { code: seatCode?.(k) || codeOf(s.settings, k, p.kind), kind: p.kind, own: ownOf.get(p.block) });
    }
  }
  return { per, own: [...new Set(ownOf.values())] };
}
