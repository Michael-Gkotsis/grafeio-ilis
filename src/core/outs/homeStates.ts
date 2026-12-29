// A joined state («Όλη η Μονάδα») as each of its offices reads its own presence.
//
// Purpose: `homeStates` (one state for each office, from `JoinedPart.home`; made once per joined state).
// Does NOT: count (strengthView.ts does) or join (core/org).
// Owner layer: core/outs (no fs, no Electron, no React).
// Why: duty posts, lists, exit hours and automatic exit holders belong to one office; the same seat key or list name
//   means different things in two offices.
// Covering test: test/levels-joined-strength.test.ts.
import type { AppState } from '../model/state';

const cache = new WeakMap<AppState, AppState[]>();
const slotOfPid = (pid: number): number => Math.floor(Math.abs(pid) / 1_000_000) - 1;

/** @returns one state per office, in the order of `joined.parts`; its people are the ones `s` has of that office */
export function homeStates(s: AppState): AppState[] {
  let v = cache.get(s);
  if (!v) {
    v = s.joined!.parts.map(({ home: { hkCols, ...home }, slot }) => ({
      ...s,
      ...home,
      joined: undefined,
      statuses: s.statuses
        .filter((x) => slotOfPid(x.pid) === slot)
        .map((x) => (hkCols[x.id] ? { ...x, hkCol: hkCols[x.id] } : x)),
      people: s.people.filter((p) => slotOfPid(p.id) === slot),
      gone: s.gone?.filter((p) => slotOfPid(p.id) === slot),
    }));
    cache.set(s, v);
  }
  return v;
}
