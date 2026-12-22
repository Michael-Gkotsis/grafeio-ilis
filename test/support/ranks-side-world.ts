// The state the «Μετρά ως» tests share: soldiers and cadre with a penalty, a leave and a hospital. Fake names only.
import { apply, type Command } from '../../src/shared/commands';
import type { AppState } from '../../src/shared/domain';
import { fakeState } from '../fixtures';

export const D = '2026-11-17';
let n = 0;
export const run = (s: AppState, c: Command): AppState => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;

/** Cadre: [rank, ΗΚΑΙ row, last name]. */
export const CADRE: [string, string, string][] = [
  ['ΙΛΧΟΣ', 'Ίλαρχοι', 'ΑΛΦΑ'],
  ['ΑΝΘΣΤΗΣ Α΄', 'Ανθυπασπιστές', 'ΒΗΤΑ'],
  ['ΑΝΘΣΤΗΣ Β΄', 'Ανθυπασπιστές', 'ΓΑΜΜΑ'],
  ['ΑΝΘΣΤΗΣ Β΄', 'Ανθυπασπιστές', 'ΔΕΛΤΑ'],
  ['ΛΧΙΑΣ', 'Λοχίες', 'ΕΨΙΛΟΝ'],
  ['ΑΛΧΙΑΣ', 'Αρχιλοχίες', 'ΖΗΤΑ'],
];
export const ALL_ANTH = ['ΑΝΘΣΤΗΣ Α΄', 'ΑΝΘΣΤΗΣ Β΄'];

/** 10 soldiers, the cadre above; ΒΗΤΑ on leave, ΓΑΜΜΑ in hospital. */
export function world(over: Record<string, unknown> = {}): AppState {
  let s = fakeState(10);
  s = { ...s, settings: { ...s.settings, ...over } as never };
  for (const [rank, hk, last] of CADRE) s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'ΔΟΚΙΜΗ' } });
  const [, b, c] = s.cadreList;
  s = run(s, { t: 'addCadreAbs', abs: { cid: b.id, kind: 'ka', from: D, to: D } });
  return run(s, { t: 'addCadreAbs', abs: { cid: c.id, kind: 'nos', from: D, to: D } });
}
export const moved = (s: AppState, ranks: string[], side: 'off' | 'nco' = 'nco'): AppState =>
  ranks.reduce((x, rank) => run(x, { t: 'setRankSide', rank, side }), s);
