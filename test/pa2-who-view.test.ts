// PA.2: the numbers of «Στρατιώτες / Στελέχη / Όλοι» on the status pages: the items of a page, the tiles «Ενεργές τώρα», their
// 30-day series (from 0), the kind filter, the cadre rows and the inner tabs.
// Purpose: pins every number by hand on the fixture of test/support/pa2-fixture.ts, and the cost of the series on the bench data.
// Does NOT: render (test/pa2-who-screen.test.ts does).
// Covering: src/renderer/pages/statuses/model/whoView.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { benchState } from '../bench/state';
import * as H from './support/screens-harness';
import { pa2State } from './support/pa2-fixture';
import { addDays } from '../src/shared/dates';
import { personMap } from '../src/shared/rules';
import {
  SERIES_DAYS,
  activeKind,
  cadreRows,
  innerTabOf,
  nextKind,
  pageItems,
  tileLine,
  tilesOf,
  whoOf,
  type ActiveItem,
  type WhoPage,
} from '../src/renderer/pages/statuses/model/whoView';

const NOW = 9 * 60;
const T = H.TODAY;
let state: ReturnType<typeof pa2State>;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  await H.makeWorld();
  state = pa2State();
  H.primeGlobals(state);
});
const items = (page: WhoPage) => pageItems(state, personMap(state.people), page, T, NOW);
const tile = (page: WhoPage, who: 's' | 'c' | 'all', kind: string) =>
  tilesOf(items(page), who, T).find((t) => t.kind === kind);

describe('the route params', () => {
  it('whoOf: missing or unknown = soldiers', () => {
    expect(whoOf(undefined)).toBe('s');
    expect(whoOf('x')).toBe('s');
    expect(whoOf('c')).toBe('c');
    expect(whoOf('all')).toBe('all');
  });
  it('activeKind keeps a kind that has a tile, else clears it; nextKind toggles', () => {
    const tiles = tilesOf(items('med'), 's', T);
    expect(activeKind('ΕΥ', tiles)).toBe('ΕΥ');
    expect(activeKind('ΝΟΣ', tiles)).toBe('');
    expect(activeKind(undefined, tiles)).toBe('');
    expect(nextKind('', 'ΕΥ')).toBe('ΕΥ');
    expect(nextKind('ΕΥ', 'ΕΥ')).toBeUndefined();
    expect(nextKind('ΕΥ', '')).toBeUndefined();
  });
});

describe('the tiles of each page', () => {
  it('Ιατρικά, soldiers: «Όλα» 3, ΕΥ 2, ΕΟ 1; the ended record does not count', () => {
    const tiles = tilesOf(items('med'), 's', T);
    expect(tiles.map((t) => [t.kind, t.n])).toEqual([
      ['', 3],
      ['ΕΥ', 2],
      ['ΕΟ', 1],
    ]);
    expect(tiles[0].label).toBe('Όλα');
    expect(tiles[1].line).toBe('Στρ 2');
  });
  it('Ιατρικά, cadre: ey and nos are medical', () => {
    const tiles = tilesOf(items('med'), 'c', T);
    expect(tiles[0].n).toBe(2);
    expect(tiles[0].line).toBe('Στελ 2');
    expect(tiles.slice(1).map((t) => t.n)).toEqual([1, 1]);
  });
  it('Όλοι: the numbers of both, in the line «Στρ a · Στελ b»', () => {
    const tiles = tilesOf(items('med'), 'all', T);
    expect(tiles[0].n).toBe(5);
    expect(tiles[0].line).toBe('Στρ 3 · Στελ 2');
    expect(tiles.find((t) => t.kind === 'ΕΥ')?.line).toBe('Στρ 2 · Στελ 0');
  });
  it('Ποινές: one penalty, one cadre penalty', () => {
    expect(tilesOf(items('pun'), 's', T)[0].n).toBe(1);
    expect(tilesOf(items('pun'), 'c', T)[0].n).toBe(1);
    expect(tilesOf(items('pun'), 'all', T)[0].line).toBe('Στρ 1 · Στελ 1');
  });
  it('Άδειες: soldiers 3 (leave and sick), cadre 1 (the one that ended is not in force)', () => {
    expect(tilesOf(items('leave'), 's', T)[0].n).toBe(3);
    expect(tilesOf(items('leave'), 'c', T)[0].n).toBe(1);
    expect(tilesOf(items('leave'), 'all', T)[0].n).toBe(4);
  });
  it('Κινήσεις: the secondment and the cadre «Ο/Σ» (every other column)', () => {
    expect(tilesOf(items('kin'), 's', T).map((t) => [t.label, t.n])).toEqual([
      ['Όλα', 1],
      ['Απόσπαση', 1],
    ]);
    expect(tilesOf(items('kin'), 'c', T)[0].n).toBe(1);
  });
  it('a page with nothing in force has the tile «Όλα» with 0', () => {
    const tiles = tilesOf([], 'all', T);
    expect(tiles).toHaveLength(1);
    expect(tiles[0].n).toBe(0);
    expect(tiles[0].series).toEqual(Array(SERIES_DAYS).fill(0));
  });
  it('kinds are biggest first, then by name', () => {
    const mk = (kind: string): ActiveItem => ({ who: 's', kind, from: T, to: T, now: true });
    const kinds = tilesOf([mk('Β'), mk('Α'), mk('Α'), mk('Γ')], 's', T).map((t) => t.kind);
    expect(kinds).toEqual(['', 'Α', 'Β', 'Γ']);
  });
});

describe('the 30-day series', () => {
  it('has 30 values, today last, and the last value is the number of the tile', () => {
    for (const page of ['med', 'pun', 'leave', 'kin'] as const)
      for (const t of tilesOf(items(page), 'all', T)) {
        expect(t.series, page + t.kind).toHaveLength(SERIES_DAYS);
        expect(t.series[SERIES_DAYS - 1]).toBe(t.n);
      }
  });
  it('starts from 0: the days before a status are 0, not a copy of the first value', () => {
    const one: ActiveItem[] = [{ who: 's', kind: 'ΕΥ', from: addDays(T, -2), to: addDays(T, 2), now: true }];
    const s = tilesOf(one, 's', T)[0].series;
    expect(s.slice(0, SERIES_DAYS - 3)).toEqual(Array(SERIES_DAYS - 3).fill(0));
    expect(s.slice(-3)).toEqual([1, 1, 1]);
    expect(Math.min(...s)).toBe(0);
  });
  it('counts a status on the days between its dates, both days included', () => {
    const s = tile('med', 's', 'ΕΥ')?.series ?? [];
    // m1: -2…+3, m2: -1…+1, m4 (ended): -9…-5; today = last index
    const at = (back: number) => s[SERIES_DAYS - 1 - back];
    expect([at(0), at(1), at(2), at(3)]).toEqual([2, 2, 1, 0]);
    expect([at(5), at(7), at(9), at(10)]).toEqual([1, 1, 1, 0]);
  });
  it('the cadre part follows the dates of the cadre status', () => {
    const s = tile('leave', 'c', '')?.series ?? [];
    const at = (back: number) => s[SERIES_DAYS - 1 - back];
    // ka -1…+6 in force, the other ka -9…-3
    expect([at(0), at(1), at(2), at(3), at(4), at(9)]).toEqual([1, 1, 0, 1, 1, 1]);
  });
  it('a soldier row only counts for the soldiers switch, and a cadre row only for the cadre', () => {
    expect(tile('med', 's', '')?.series[SERIES_DAYS - 1]).toBe(3);
    expect(tile('med', 'c', '')?.series[SERIES_DAYS - 1]).toBe(2);
  });
  it('costs little on the bench data (180 soldiers, 120 days)', () => {
    const big = benchState({ n: 180, days: 120, fut: 7, end: T });
    H.primeGlobals(big);
    const pm = personMap(big.people);
    const pages = ['med', 'pun', 'leave', 'kin'] as const;
    const cold = pages.map((page) => {
      const a = performance.now();
      tilesOf(pageItems(big, pm, page, T, NOW), 'all', T);
      return performance.now() - a;
    });
    const warm = pages.map((page) => {
      const a = performance.now();
      const its = pageItems(big, pm, page, T, NOW);
      const b = performance.now();
      tilesOf(its, 'all', T);
      return [b - a, performance.now() - b];
    });
    console.log(
      'PA.2 on bench data, ms: first run (items+tiles) ' +
        cold.map((x) => x.toFixed(2)).join(' / ') +
        ' · warm items ' +
        warm.map((x) => x[0].toFixed(2)).join(' / ') +
        ' · warm tiles+series ' +
        warm.map((x) => x[1].toFixed(2)).join(' / '),
    );
    expect(Math.max(...cold)).toBeLessThan(50);
  });
});

describe('the cadre rows', () => {
  it('list the statuses of the page in force today, soonest end first, with a short name', () => {
    const rows = cadreRows(state, 'leave', T, '');
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toMatch(/\S+ ΑΛΧΙΑΣ|ΕΠΧΙΑΣ|ΛΧΙΑΣ|ΑΝΘΛΓΟΣ|ΙΛΧΟΣ|ΛΓΟΣ/);
    expect(rows[0].name).toMatch(/ [Α-Ω]\.$/);
    expect(rows[0].kind).toBe('Κανονική άδεια');
    expect(rows[0].range).toMatch(/^\d\d\/\d\d – \d\d\/\d\d$/);
    expect(rows[0].left).toMatch(/λήγει/);
  });
  it('Ιατρικά has two, sorted by the end day', () => {
    const rows = cadreRows(state, 'med', T, '');
    expect(rows.map((r) => r.kind)).toEqual(['Ελεύθερος υπηρεσίας', 'Νοσοκομείο']);
  });
  it('a one-day status has one date; the kind filter keeps only that kind', () => {
    const rows = cadreRows(state, 'kin', T, '');
    expect(rows).toHaveLength(1);
    expect(rows[0].range).toMatch(/^\d\d\/\d\d$/);
    expect(cadreRows(state, 'med', T, 'Νοσοκομείο')).toHaveLength(1);
    expect(cadreRows(state, 'med', T, 'Άλλο')).toHaveLength(0);
  });
  it('a member out of the strength has no row', () => {
    const gone = { ...state, cadreList: state.cadreList.map((c, i) => (i === 0 ? { ...c, active: false } : c)) };
    expect(cadreRows(gone, 'med', T, '').map((r) => r.kind)).toEqual(['Νοσοκομείο']);
    expect(tilesOf(pageItems(gone, personMap(gone.people), 'med', T, NOW), 'c', T)[0].n).toBe(1);
  });
});

describe('tileLine and the inner tab', () => {
  it('shows only the parts the switch shows', () => {
    expect(tileLine('s', 4, 1)).toBe('Στρ 4');
    expect(tileLine('c', 4, 1)).toBe('Στελ 1');
    expect(tileLine('all', 4, 1)).toBe('Στρ 4 · Στελ 1');
  });
  it('innerTabOf reads the param each widget keeps; an unknown value is «now»', () => {
    expect(innerTabOf('med', {}, 'lists')).toBe('now');
    expect(innerTabOf('med', { recTab: 'zzz' }, 'lists')).toBe('now');
    expect(innerTabOf('med', { recTab: 'expired' }, 'lists')).toBe('other');
    expect(innerTabOf('med', { recTab: 'lists' }, 'lists')).toBe('lists');
    expect(innerTabOf('pun', { punTab: 'allpun' }, 'lists')).toBe('other');
    expect(innerTabOf('leave', { leaveTab: 'back' }, 'lists')).toBe('other');
    expect(innerTabOf('kin', { movePhase: 'next' }, 'lists')).toBe('other');
    expect(innerTabOf('kin', { movePhase: 'now' }, 'lists')).toBe('now');
  });
});
