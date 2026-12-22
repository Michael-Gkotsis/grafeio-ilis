// A made-up office with three months of duties, exits, leaves, medical and penalties (bench data), plus hand totals,
// a planned move out, a seconded man and empty private fields filled with marker values.
import { apply, type Command } from '../../src/shared/commands';
import type { AppState } from '../../src/shared/domain';
import { benchState } from '../../bench/state';

export const TODAY = '2026-12-15';
export const WHEN = { today: TODAY, now: 9 * 60 + 41 };

/** Marker values that must never appear in any answer. */
export const SECRETS = ['69999', 'GR1601101250000', 'AMKA-9988', 'AFM-7766', 'mail@secret', 'ΜΗΤΡΟΣ-ΜΑΡΚΕΡ'];

export function world(n = 60, days = 75): AppState {
  let s = benchState({ n, days, fut: 12, end: TODAY, unit: true });
  let id = 9000;
  const run = (c: Command) => {
    s = apply(s, c, { today: TODAY, newId: () => 'w' + ++id }).state;
  };
  run({ t: 'setDutyHand', ym: '2026-11', rows: { 2: { n: { th: 30 }, hol: 1 } } });
  s = {
    ...s,
    people: s.people.map((p) => ({
      ...p,
      phone: '69999' + p.id,
      iban: 'GR1601101250000' + p.id,
      amka: 'AMKA-9988' + p.id,
      afm: 'AFM-7766' + p.id,
      email: 'mail@secret' + p.id,
      father: 'ΜΗΤΡΟΣ-ΜΑΡΚΕΡ',
      mother: 'ΜΗΤΡΟΣ-ΜΑΡΚΕΡ',
      ...(p.id === 4 ? { attached: true } : {}),
      ...(p.id === 7 ? { room: null } : {}),
      ...(p.id === 8 ? { moves: [{ id: 'm8', dir: 'out' as const, on: '2026-12-18', why: 'ΜΕΤΑΘΕΣΗ' }] } : {}),
    })),
  };
  return s;
}
