// «Αναλύσεις» L25.12c: the press on a ΗΚΑΙ tile (Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες) shows the people of today, and the
// people plus the hand count add up to the tile number of the engine and to `hkaiCounts`.
import { describe, expect, it } from 'vitest';
import { hkaiMeasureOf, hkaiPeople, type HkaiMeasure } from '../src/core/analytics/hkaiPeople';
import { MEASURES } from '../src/core/analytics/measureCat';
import type { MeasureDef } from '../src/core/analytics/defs';
import { measureQuery } from '../src/core/analytics/measureUse';
import { runQuery } from '../src/core/analytics/query';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { AppState } from '../src/shared/domain';
import { handText, hkaiPressView, isHkaiPress, pressView } from '../src/renderer/pages/analyses/model/tilePress';
import { benchState } from '../bench/state';

const TODAY = '2026-10-15';
const byId = (id: string): MeasureDef => MEASURES.find((m) => m.id === id) as MeasureDef;
const IDS: [string, HkaiMeasure][] = [
  ['cat:total', 'total'],
  ['cat:avail', 'avail'],
  ['cat:kol', 'kol'],
  ['cat:absent', 'apo'],
];

function stateWithAbsences(): AppState {
  const s = benchState({ n: 40, days: 10, end: TODAY });
  const [a, b, c] = s.people;
  const st = (id: string, pid: number, type: string, kind?: string) =>
    ({ id, pid, type, from: TODAY, to: TODAY, kind }) as unknown as AppState['statuses'][number];
  return {
    ...s,
    statuses: [
      ...(s.statuses ?? []),
      st('x1', a.id, 'LEAVE', 'ΤΑΚΤΙΚΗ'),
      st('x2', b.id, 'NOS'),
      st('x3', c.id, 'PUN', 'ΠΕΡΙΟΡΙΣΜΟΣ'),
    ],
    hkaiManual: { [TODAY]: { cells: { Στρατιώτες: { fyl: 2, ekp: 1 } }, text: {} } },
  } as AppState;
}

describe('the people behind the four ΗΚΑΙ tiles', () => {
  const s = stateWithAbsences();
  const range = { from: TODAY, to: TODAY };
  it('knows the four measures and no other', () => {
    expect(IDS.every(([id, m]) => hkaiMeasureOf(id) === m && isHkaiPress(byId(id)))).toBe(true);
    expect(hkaiMeasureOf('cat:duties')).toBeNull();
    expect(hkaiPressView(byId('cat:duties'), s, TODAY)).toBeNull();
  });
  it.each(IDS)('%s: the people and the hand count equal the number of hkaiCounts and of the engine', (id, m) => {
    const h = hkaiCounts(s, TODAY);
    const r = hkaiPeople(s, TODAY, m);
    const people = r.groups.reduce((a, g) => a + g.keys.length, 0);
    expect(people + r.hand).toBe(h[m]);
    const res = runQuery(s, measureQuery(byId(id), range).main);
    expect(res.ok && res.total).toBe(people + r.hand);
    const sizes = r.groups.map((g) => g.keys.length);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(new Set(r.groups.flatMap((g) => g.keys)).size).toBe(people);
    const v = hkaiPressView(byId(id), s, TODAY);
    expect(v?.kind === 'people' ? v.total : 0).toBe(people + r.hand);
  });
  it('Δύναμη has three groups, Απόντες go by column, the hand count has words', () => {
    const labels = (m: HkaiMeasure) => hkaiPeople(s, TODAY, m).groups.map((g) => g.label);
    expect(labels('total').every((l) => ['ΠΑΡΟΝΤΕΣ', 'ΚΩΛΥΟΜΕΝΟΙ', 'ΑΠΟΝΤΕΣ'].includes(l))).toBe(true);
    expect(labels('apo').length).toBeGreaterThan(0);
    expect(labels('avail')).toContain('ΠΑΡΟΝΤΕΣ');
    expect(hkaiPeople(s, TODAY, 'apo').hand).toBeGreaterThan(0);
    expect(handText(2)).toBe('+ 2 από κελιά που γράφτηκαν με το χέρι');
    expect(handText(-1)).toBe('− 1 από κελιά που γράφτηκαν με το χέρι');
    expect(handText(0)).toBeNull();
  });
  it('the scope «Όλη η Μονάδα» keeps the old words (no question answered here)', () => {
    expect(pressView(byId('cat:absent'), undefined, s, 3)).toEqual({ kind: 'wait' });
  });
});
