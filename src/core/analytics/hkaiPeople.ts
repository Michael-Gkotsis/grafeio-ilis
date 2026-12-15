// The people of today behind the four ΗΚΑΙ numbers of the tiles (Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες).
//
// Purpose: `hkaiMeasureOf` (which of the four a measure id is), `hkaiPeople` (the people of a day grouped by reason, as keys
//   `p:<id>` / `c:<id>`, plus the signed number `hand` that has no person), so the people and `hand` add up to the number of
//   `hkaiCounts` and of the tile.
// Does NOT: count by its own rules (it reads `hkaiClassify`, the one classification of the ΗΚΑΙ), find names or draw.
// Owner layer: core/analytics (pure; no fs, no React). Why: a press on «ΑΠΟΝΤΕΣ» must show exactly the men the ΗΚΑΙ counts.
//   Run it only on a press (one `hkaiClassify` is about 1-2 ms), never while the home draws.
// Covering test: test/analyses-tiles-hkai.test.ts.
import { hkaiClassify, type HkWho } from '../duty/hkaiCount';
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import { hkColLabel, isAbsCol, isKolCol } from '../people/hkRows';

/** The four numbers of the ΗΚΑΙ a tile can show. */
export type HkaiMeasure = 'total' | 'avail' | 'kol' | 'apo';
const BY_ID: Record<string, HkaiMeasure> = {
  'cat:total': 'total',
  'cat:avail': 'avail',
  'cat:kol': 'kol',
  'cat:absent': 'apo',
};
/** The ΗΚΑΙ number of the catalogue measure `id`, or null for any other measure. */
export const hkaiMeasureOf = (id: string): HkaiMeasure | null => BY_ID[id] ?? null;

/** One group of people, `label` in CAPITALS. */
export interface HkaiGroup {
  key: string;
  label: string;
  keys: string[];
}
/** The people of a number: groups (biggest first) and the `hand` count with no person (negative: hand-written absent cells take it away). */
export interface HkaiPeople {
  groups: HkaiGroup[];
  hand: number;
}

const keyOf = (w: HkWho): string => (w.kind === 'cadre' ? 'c:' + w.c!.id : 'p:' + w.p!.id);
/** A cadre member in a column that is not prevented counts absent, like `hkaiCounts`. */
const isKol = (w: HkWho, s: AppState): boolean => !!w.col && isKolCol(w.col, s.settings.lists);

/**
 * The people behind `measure` on `date`, grouped: Απόντες and Κωλυόμενοι by the column of the ΗΚΑΙ, Διαθέσιμοι = ΠΑΡΟΝΤΕΣ +
 * the prevented columns, Δύναμη = ΠΑΡΟΝΤΕΣ, ΚΩΛΥΟΜΕΝΟΙ, ΑΠΟΝΤΕΣ. `hand` = the cadre numbers of the settings (when the unit
 * has no cadre list) and the cells written by hand, so that people + `hand` = the number of `hkaiCounts`.
 * @see test/analyses-tiles-hkai.test.ts
 */
export function hkaiPeople(s: AppState, date: ISODate, measure: HkaiMeasure): HkaiPeople {
  const cls = hkaiClassify(s, date);
  const lists = s.settings.lists;
  const cells = cls.rows.flatMap((r) => Object.entries(cls.manual[r] ?? {}));
  const sumOf = (pick: (col: string) => boolean): number => cells.reduce((a, [k, v]) => a + (pick(k) ? v || 0 : 0), 0);
  const manualKol = sumOf((k) => isKolCol(k, lists));
  const manualApo = sumOf((k) => !isKolCol(k, lists) && isAbsCol(k, lists));
  const fixed = Object.values(cls.fixed).reduce((a, n) => a + n, 0);
  const kind = (w: HkWho): 'present' | 'kol' | 'apo' => (!w.col ? 'present' : isKol(w, s) ? 'kol' : 'apo');
  const WORD = { present: 'Παρόντες', kol: 'Κωλυόμενοι', apo: 'Απόντες' };
  /** The group of `w` for this measure as [key, label], or null when `w` is not in the number. */
  const groupOf = (w: HkWho): [string, string] | null => {
    const k = kind(w);
    if (measure === 'total') return [k, WORD[k]];
    if (k === 'present') return measure === 'avail' ? [k, WORD[k]] : null;
    const inIt = measure === k || (measure === 'avail' && k === 'kol');
    return inIt ? [w.col!, hkColLabel(w.col!, lists)] : null;
  };
  const groups = cls.who.reduce((m, w) => {
    const at = groupOf(w);
    if (!at) return m;
    const g = m.get(at[0]) ?? { key: at[0], label: upper(at[1]), keys: [] };
    g.keys.push(keyOf(w));
    return m.set(at[0], g);
  }, new Map<string, HkaiGroup>());
  const hand = { total: fixed, avail: fixed - manualApo, kol: manualKol, apo: manualApo }[measure];
  return { groups: [...groups.values()].sort((a, b) => b.keys.length - a.keys.length), hand };
}
