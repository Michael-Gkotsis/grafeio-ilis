// The state a cadre member's leaves and απαλλαγές are counted by: his own office's, also in a total.
//
// Purpose: `officeStates` (each office of a joined state with its own cadre records) and `cadreHome` (the one of a
//   member; any other state is returned as it is).
// Does NOT: count anything (balance.ts) or join states (core/org/merge.ts).
// Owner layer: core/cadre (no fs, no Electron, no React).
// Why: quotas, working days, the last day of last year's days, holidays and the rules of the απαλλαγές belong to an office.
//   The settings of the joined state are the higher office's, so a total would not show what the office itself shows.
// Covering test: test/cadre-total-balance.test.ts, test/levels-total-ends.test.ts.
import type { AppState } from '../model/state';
import { homeStates } from '../outs/homeStates';

const cache = new WeakMap<AppState, AppState[]>();

/** The index in `joined.parts` of the office of a joined cadre id: the other offices prefix it with «<office id>:». */
function partOf(joined: NonNullable<AppState['joined']>, cid: string): number {
  const below = joined.parts.findIndex((p) => !p.own && cid.startsWith(p.id + ':'));
  return below >= 0 ? below : joined.parts.findIndex((p) => p.own);
}

/** `homeStates` with the cadre records of the office; its duty services get their own ids back (its settings use them). */
export function officeStates(joined: AppState): AppState[] {
  let states = cache.get(joined);
  if (states) return states;
  const info = joined.joined!;
  states = homeStates(joined).map((home, i) => {
    const part = info.parts[i];
    const cut = part.own ? 0 : part.id.length + 1;
    const own = <T extends { cid: string }>(list: T[] | undefined) =>
      (list ?? []).filter((x) => partOf(info, x.cid) === i);
    return {
      ...home,
      cadreList: (joined.cadreList ?? []).filter((c) => partOf(info, c.id) === i),
      cadreAbs: own(joined.cadreAbs),
      cadreGrants: own(joined.cadreGrants),
      cadreDuties: own(joined.cadreDuties).map((d) => ({ ...d, svc: d.svc.slice(cut) })),
      cadreDutyOf: Object.fromEntries(
        Object.entries(joined.cadreDutyOf ?? {}).filter(([cid]) => partOf(info, cid) === i),
      ),
    };
  });
  cache.set(joined, states);
  return states;
}

/** A joined state of the own office alone is the live own state, so it is read as it is (as `officesOf` does). */
export function cadreHome<T extends { joined?: AppState['joined'] }>(s: T, cid: string): T {
  const parts = s.joined?.parts;
  if (!parts || (parts.length === 1 && parts[0].own)) return s;
  const i = partOf(s.joined!, cid);
  // a joined state is always a whole state: the callers that pass a part of one never have `joined`
  return i < 0 ? s : (officeStates(s as unknown as AppState)[i] as unknown as T);
}
