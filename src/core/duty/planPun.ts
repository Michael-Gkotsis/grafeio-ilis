// «Τι θα αλλάξει» for a penalty that follows άρθρα 25–26: the plan with the real days of each man.
//
// Purpose: `planDeclare`: `planStatusChange`, except for a penalty with `punOrder`, which is planned man by man.
// Does NOT: apply the change (core/commands/handlers/punDeclare.ts).
// Owner layer: core/duty (no fs, no Electron, no React).
// Why: with another penalty or a hospital stay each man has his own days, and the window already asked what to do about
//   the other penalty, so it is not an overlap warning here.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-window.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { punPlace, punWeight } from '../statuses/punServe';
import { planStatusChange, type PlanFile, type StatusCmd, type StatusPlan } from './planChange';

/** The plan of one declaration; see `planStatusChange`. */
export function planDeclare(s: AppState, cmd: StatusCmd, today?: ISODate): StatusPlan {
  const order = cmd.type === 'PUN' && punWeight(cmd) ? cmd.punOrder : undefined;
  if (!order || cmd.to < cmd.from) return planStatusChange(s, cmd, today);
  const plans = cmd.pids.map((pid) => {
    const at = punPlace(s, cmd, pid, order);
    return planStatusChange(s, { ...cmd, pids: [pid], from: at.from, to: at.to }, today);
  });
  const all = <K extends keyof StatusPlan>(k: K) => plans.flatMap((p): StatusPlan[K][number][] => p[k]);
  const files = new Map(all('files').map((f: PlanFile) => [f.fn + f.desc, f] as const));
  return {
    files: [...files.values()],
    overlaps: all('overlaps').filter((o) => !punWeight(o.status)),
    conflicts: all('conflicts'),
    past: all('past'),
    blocked: all('blocked'),
    cancels: all('cancels'),
    alongside: all('alongside'),
    outs: all('outs'),
  };
}
