// What one office of a joined state is read by, with the joined soldier numbers and ids.
//
// Purpose: `homeOf` (`JoinedPart.home`: the office's duty posts, lists, hours, seats, statuses and exit records).
// Does NOT: join anything into the joined state (merge.ts) or change its input; rows and columns are not renamed.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: «Δύναμη» of a total counts each office by its own posts, lists and exit hours (core/outs/strengthJoined.ts); two
//   offices use the same seat keys and list keys for different things, so nothing of them can be merged.
// Covering test: test/levels-joined-strength.test.ts.
import type { JoinedHome } from '../model/joined';
import type { RoomPlan, WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';
import { DEFAULT_HK_TIME } from '../duty/statuses';
import { renumberOwn } from './joinOwn';

const map = <T, R>(r: Record<string, T> | undefined, f: (v: T) => R): Record<string, R> =>
  Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, f(v)]));

/** The plans with the soldiers of the places renumbered and the cadre ids prefixed, as the joined state has them. */
function joinedPlans(plans: RoomPlan[], pid: (id: number) => number, prefix: string): RoomPlan[] {
  const who = (w: WhoRef): WhoRef => (w.startsWith('p:') ? `p:${pid(Number(w.slice(2)))}` : `c:${prefix}${w.slice(2)}`);
  return plans.map((plan) => ({
    ...plan,
    items: plan.items.map((it) =>
      it.slots
        ? { ...it, slots: it.slots.map((x) => (x.who ? { ...x, who: x.who.map(who) } : x)) }
        : it,
    ),
  }));
}

/**
 * @param pid the joined number of a soldier number of the office (it keeps the sign of a cadre seat)
 * @param prefix the prefix of the joined status ids of the office
 */
export function homeOf(state: AppState, pid: (id: number) => number, prefix: string): JoinedHome {
  return {
    settings: state.settings,
    rules: { ...state.rules, hkTime: state.rules?.hkTime || DEFAULT_HK_TIME },
    hkCols: Object.fromEntries(
      state.statuses.flatMap((x) => (x.hkCol === undefined ? [] : [[prefix + x.id, x.hkCol]])),
    ),
    guards: map(state.guards, (g) => map(g, pid)),
    dutyLog: map(state.dutyLog, (l) => l.map((e) => ({ ...e, pid: pid(e.pid) }))),
    dayPlan: state.dayPlan,
    nightTraining: state.nightTraining,
    ...(state.backFix && { backFix: state.backFix.map((f) => ({ ...f, pid: pid(f.pid) })) }),
    ...(state.outNotes && {
      outNotes: map(state.outNotes, (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [pid(Number(k)), v]))),
    }),
    ...(state.outStay && { outStay: map(state.outStay, (l) => l.map(pid)) }),
    // for its «Λήξεις»: an office keeps its own fields and days of warning
    ...(state.ownFields?.some((f) => !f.hidden) && { ownFields: renumberOwn(state.ownFields, { pid, prefix }) }),
    ...(state.roomPlans?.length && { roomPlans: joinedPlans(state.roomPlans, pid, prefix) }),
  };
}
