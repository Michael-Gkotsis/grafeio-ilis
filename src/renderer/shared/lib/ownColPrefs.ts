// The own fields shown as columns in the two lists, kept per PC: the pure rule of the pref.
//
// Purpose: how the saved ids are read (`ownColsOf`) and written (`withOwnCols`), and the limit `OWN_COLS_MAX`.
// Does NOT: touch localStorage or React (features/own-find does).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so `ownCols` is an OPTIONAL key; ids of
//   fields that are not here (another office, a hidden field) are kept and ignored.
// Covering test: test/own-fields-find.test.ts.

/** At most this many own columns in a list. */
export const OWN_COLS_MAX = 3;
const KEPT = 12;

/** The saved ids of one list: 'p' = Στρατιώτες, 'c' = Στελέχη. */
export interface OwnColsPref {
  p?: string[];
  c?: string[];
}

const saved = (pref: unknown, who: 'p' | 'c'): string[] => {
  const list = (pref as OwnColsPref | undefined)?.[who];
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
};

/** The ids to show: the saved ones among `here`, in the order of `here`, at most `OWN_COLS_MAX`. */
export const ownColsOf = (pref: unknown, who: 'p' | 'c', here: readonly string[]): string[] => {
  const ids = new Set(saved(pref, who));
  return here.filter((id) => ids.has(id)).slice(0, OWN_COLS_MAX);
};

/** The pref after a choice among `here`; the ids of other offices' fields stay. */
export const withOwnCols = (
  pref: OwnColsPref | undefined,
  who: 'p' | 'c',
  chosen: readonly string[],
  here: readonly string[],
): OwnColsPref => {
  const other = saved(pref, who).filter((id) => !here.includes(id));
  return { ...pref, [who]: [...chosen, ...other].slice(0, KEPT) };
};
