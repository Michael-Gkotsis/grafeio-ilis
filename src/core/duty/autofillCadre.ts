// The auto-fill of a day and the «Μόνο στελέχη» services.
//
// Purpose: `fillCadreOnly` (asks the cadre filler for the cadre-only posts of the day, puts them into the day, gives them a
//   seat number when they have none, and says what stays empty or went in as «+1»).
// Does NOT: choose the members (core/cadre/dutyFill.ts does, with the rules of the cadre schedule) or fill posts of
//   soldiers (autofill.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 24/11: the posts «Μόνο στελέχη» are never taken by the soldiers' fill; they are filled in the same
//   run from the cadre schedule, with the same fairness, limits and rest. A separate file because autofill.ts is at its
//   size limit.
// Covering test: test/cadre-service.test.ts.
import { dm, type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { type CadreFiller, type CadreSeatFill, cadreOnlyOn } from './cadreOnly';
import { nextCadrePid } from './indexes';

/** What the cadre-only step did: posts filled, posts empty, the warnings, and the new cadre list when a member got a seat number. */
export interface CadreOnlyResult {
  n: number;
  empty: string[];
  warn: string[];
  cadreList?: Cadre[];
}

const NOTHING: CadreOnlyResult = { n: 0, empty: [], warn: [] };

/**
 * Fills the cadre-only posts of `date` in `g` (the day being filled). Without a filler (or for a fill of some rooms only) the
 * posts stay as they are, empty ones are reported. `s` has the day as it is now.
 */
export function fillCadreOnly(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  rooms: readonly number[] | null | undefined,
  filler?: CadreFiller,
): CadreOnlyResult {
  // a «Μόνο στελέχη» duty out of its days (BlockDef.from/to) is not filled that day
  const co = cadreOnlyOn(s.settings, date);
  if (!co.size || rooms?.length) return NOTHING;
  const r: CadreSeatFill = filler
    ? filler({ ...s, guards: { ...s.guards, [date]: g } }, date)
    : { put: [], empty: [...co].filter(([k]) => !g[k]).map(([k, v]) => ({ k, group: v.group })), extra: [] };
  let cl = s.cadreList || [];
  let changed = false;
  let n = 0;
  for (const x of r.put.filter((y) => co.has(y.k))) {
    let c = cl.find((y) => y.id === x.cid);
    if (!c) continue;
    if (c.pid == null) {
      const c0 = c;
      c = { ...c0, pid: nextCadrePid(cl) };
      cl = cl.map((y) => (y === c0 ? c! : y));
      changed = true;
    }
    g[x.k] = c.pid!;
    n++;
  }
  const nm = (cid: string) => {
    const c = cl.find((y) => y.id === cid);
    return c ? [c.last, c.first].filter(Boolean).join(' ') : '?';
  };
  const warn = [
    ...r.extra
      .filter((y) => co.has(y.k))
      .map(
        (x) =>
          dm(date) +
          ': ' +
          co.get(x.k)!.label +
          ': ' +
          nm(x.cid) +
          ' μπήκε πάνω από το όριο (μέσα στο έξτρα «αν χρειαστεί»)',
      ),
    ...r.empty
      .filter((y) => co.has(y.k))
      .map(
        (x) =>
          dm(date) +
          ': ' +
          co.get(x.k)!.label +
          ': κανένα στέλεχος ' +
          (x.group ? 'της ομάδας ' + (x.need ? 'με ' + x.need + ' ' : '') + 'δεν μπορεί' : 'δεν έχει οριστεί ομάδα'),
      ),
    ...(r.loose || [])
      .filter((y) => co.has(y.k))
      .map((x) => dm(date) + ': ' + co.get(x.k)!.label + ': ' + nm(x.cid) + ': ' + x.text),
  ];
  return { n, empty: r.empty.filter((y) => co.has(y.k)).map((x) => x.k), warn, ...(changed ? { cadreList: cl } : {}) };
}
