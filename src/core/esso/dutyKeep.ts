// «Νέα ΕΣΣΟ…»: the duty data that is stored by person number or by seat.
//
// Purpose: `dutyKeep` = «Ποιος κάνει τι», hand counts, duties without a seat, hour corrections of the seats that are
//   kept; `fixedKept` and `guestsKept` = the same for the two lists in the settings.
// Does NOT: keep the soldiers' records (stayers.ts) or the cadre and the register (esso.ts).
// Owner layer: core/esso (pure: no fs, no Electron, no React); imported by `esso.ts`.
// Why: the στελέχη always stay; the numbers of the soldiers who go are given again to new men, so nothing may keep them.
// Covering test: test/esso-stay-cadre.test.ts.
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';

/** Is this person number still in the new series: a soldier who stays, or a στέλεχος (negative number). */
type Alive = (pid: number) => boolean;

const only = <T>(rec: Record<number, T> | undefined, alive: Alive): Record<number, T> =>
  Object.fromEntries(Object.entries(rec || {}).filter(([k]) => alive(+k))) as Record<number, T>;

/** Entries of `rec` mapped by `keep`, without the keys left empty. */
const perKey = <T>(rec: Record<string, T> | undefined, keep: (v: T) => T): Record<string, T> =>
  Object.fromEntries(
    Object.entries(rec || {})
      .map(([k, v]): [string, T] => [k, keep(v)])
      .filter(([, v]) => Object.keys(v as object).length),
  );

/** @param guards the seats that the new series keeps */
export function dutyKeep(s: AppState, alive: Alive, guards: AppState['guards']): Partial<AppState> {
  return {
    caps: only(s.caps, alive),
    baseline: only(s.baseline, alive),
    dutyHand: perKey(s.dutyHand, (m) => only(m, alive)),
    dutyLog: Object.fromEntries(
      Object.entries(s.dutyLog || {})
        .map(([d, l]) => [d, l.filter((x) => alive(x.pid))] as const)
        .filter(([, l]) => l.length),
    ),
    // a correction of a seat, or of a duty without a seat («~kind:pid»)
    dutyFix: (s.dutyFix || []).filter((f) =>
      f.post.startsWith('~') ? alive(+f.post.split(':')[1]) : guards[f.day]?.[f.post] != null,
    ),
  };
}

/** The permanent posts of those who stay. */
export const fixedKept = (fixed: Settings['fixed'], alive: Alive): Settings['fixed'] =>
  Object.fromEntries(Object.entries(fixed || {}).filter(([, pid]) => pid != null && alive(pid)));

/** The hosted series without the numbers of the men who go (`stay` and `own` name soldiers). */
export const guestsKept = (guests: Settings['guests'], alive: Alive): Settings['guests'] =>
  guests?.map((g) => ({
    ...g,
    ...(g.stay ? { stay: g.stay.filter(alive) } : {}),
    ...(g.own ? { own: g.own.filter(alive) } : {}),
  }));
