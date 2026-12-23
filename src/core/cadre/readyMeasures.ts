// The ready «Ευεργετικά Μέτρα» of the ΦΕΚ: measures the app has without the user writing them.
//
// Purpose: `READY_MEASURES`, `allMeasures` (ready ones, a stored version winning, then the own ones), `isReadyId`,
//   `sameAsReady` and the numbers of the law (`NIGHT_FROM`, `NIGHT_TO`, `IVF_MAX_DAYS`).
// Does NOT: store anything (a ready measure is stored only when the user changes it) or decide who may do a duty
//   (measures.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: ready items are not stored (like core/people/readyItems.ts), so an update can correct them. Some are health data:
//   duty screens say only `PRIVATE_MEASURE` for an id that starts with `f:`.
// @decision Michael 23/12 (proposal 14). ΦΕΚ Β΄ 6388/2025, άρθρο 2.
// Covering test: test/fek-measures.test.ts.
import type { Measure, MeasureStops } from '../model/measures';
import { cleanStops, MEASURE_WARN, readMeasures } from './measureRead';

/** The night of the law: 22:00 to 06:00 (ΦΕΚ Β΄ 6388/2025, άρθρο 2). */
export const NIGHT_FROM = '22:00';
export const NIGHT_TO = '06:00';
/** A service of a single parent ends by this hour: «morning duties» (ΦΕΚ Β΄ 6388/2025, άρθρο 2). */
export const SINGLE_END = '15:00';
/** The night duties a month of a parent (ΦΕΚ Β΄ 6388/2025, άρθρο 2). */
export const PARENT_NIGHTS = 2;
/** The longest time of «Εξωσωματική», in days (ΦΕΚ Β΄ 6388/2025, άρθρο 2). Longer only warns. */
export const IVF_MAX_DAYS = 20;

/** The only words a duty screen says about a ready measure. */
export const PRIVATE_MEASURE = 'Ευεργετικό μέτρο';

const ready = (id: string, name: string, stops: MeasureStops, t: 'none' | 'until' = 'none'): Measure => ({
  id: 'f:' + id,
  name,
  stops,
  length: { t },
});

/** The ready measures, in the order of the list. */
export const READY_MEASURES: readonly Measure[] = [
  ready('single', 'Μονογονέας', { h24: true, endsAfter: SINGLE_END, night: true }),
  ready('mother', 'Μητέρα παιδιού ως 2 ετών', { night: true }, 'until'),
  ready('custody', 'Αποκλειστική επιμέλεια τέκνου', { night: true }),
  ready('spouse', 'Σύζυγος με αναπηρία ή σε νοσοκομείο', { night: true }),
  ready('preg', 'Εγκυμοσύνη', { all: true }, 'until'),
  ready('ivf', 'Εξωσωματική', { all: true }, 'until'),
  ready('parent', 'Γονέας, ως 2 νυχτερινές τον μήνα', { nightMax: PARENT_NIGHTS }),
  ready('couple', 'Ζευγάρι γονέων που υπηρετούν', { pairNight: true }),
];

const IDS = new Set(READY_MEASURES.map((m) => m.id));
/** Is this the id of a ready measure? */
export const isReadyId = (id: string): boolean => IDS.has(id);

const key = (m: Measure): string =>
  JSON.stringify([m.name, cleanStops(m.stops), m.length, m.warn ?? MEASURE_WARN, !!m.ask]);

/** Does a stored version of a ready measure say the same as the ready one? (Hidden or not does not count.) */
export function sameAsReady(m: Measure): boolean {
  const r = READY_MEASURES.find((x) => x.id === m.id);
  return !!r && key(r) === key(m);
}

const idx = new WeakMap<Measure[], Measure[]>();
/**
 * Every measure that is not built in: the ready ones (a stored one with the same id wins), then the own ones.
 * @param raw - `settings.measures` (any shape)
 */
export function allMeasures(raw: unknown): Measure[] {
  const own = readMeasures(raw);
  let all = idx.get(own);
  if (!all) {
    all = [...READY_MEASURES.map((r) => own.find((x) => x.id === r.id) ?? r), ...own.filter((x) => !IDS.has(x.id))];
    idx.set(own, all);
  }
  return all;
}
