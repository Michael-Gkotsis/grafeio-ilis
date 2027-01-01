// «Αναλύσεις»: the tables of cadre absences, cadre duties and cadre measures.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  mergeAnswers,
  officeDef,
  readDef,
  runTable,
  thingCols,
  type TableAnswer,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { measureItems } from '../src/core/cadre/measureList';
import { cadreCheckTotal } from '../src/core/cadre/checkRoster';
import { skipKinds, thingShown } from '../src/renderer/pages/tableview/model/shownCols';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  s = thingsWorld();
}, 60_000);

const DEC: Partial<TableDef> = { period: { k: 'range', from: '2026-12-01', to: '2026-12-31' } };
const one = (d: string): Partial<TableDef> => ({ period: { k: 'range', from: d, to: d } });

const run = (def: TableDef, when = WHEN): TableAnswer => {
  const r = runTable(s, def, when);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const items = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const table = (of: ThingKey, cols: string[], more: Partial<TableDef> = DEC) => items(run(thingDef(of, cols, more)));
const row = (of: ThingKey, key: string, cols: string[]) => table(of, cols).find((r) => r.key === key)?.cells;
const active = () => new Set(s.cadreList.filter((c) => c.active).map((c) => c.id));

describe('«Απουσία στελέχους»', () => {
  it('has the records that overlap the period', () => {
    const over = (x: { cid: string; from: string; to: string }) =>
      active().has(x.cid) && x.from <= '2026-12-31' && x.to >= '2026-12-01';
    const want = [...s.cadreAbs.filter(over), ...(s.cadreNoDuty || []).filter(over)];
    expect(table('cabs', ['cabs.days']).length).toBe(want.length);
    expect(table('cabs', ['cabs.days'], one('2026-12-17')).some((r) => r.key === 'noduty:nd1')).toBe(false);
    expect(table('cabs', ['cabs.days'], one('2026-12-18')).some((r) => r.key === 'noduty:nd1')).toBe(true);
  });

  it('has the facts of a penalty and of «Δεν θέλει υπηρεσία»', () => {
    const cols = ['cabs.group', 'cabs.days', 'cabs.pun', 'cabs.by', 'cabs.level', 'cabs.reason', 'cabs.on'];
    expect(row('cabs', 'cabs:cp1', cols)).toEqual([
      'Ποινή',
      3,
      'Κράτηση',
      'ΔΚΤΗΣ',
      'Υπομονάδας',
      'ΑΡΓΟΠΟΡΙΑ',
      '2026-12-13',
    ]);
    expect(row('cabs', 'noduty:nd1', ['cabs.group', 'cabs.note', 'cabs.inside'])).toEqual([
      'Δεν θέλει υπηρεσία',
      'ΓΑΜΟΣ',
      2,
    ]);
  });

  it('leaves out the penalties when they are closed', () => {
    const def = thingDef('cabs', ['cabs.group'], DEC);
    const groups = (hide: string[]) =>
      new Set(items(run(def, { ...WHEN, ...skipKinds({ hide }) })).map((r) => r.cells[0]));
    expect(groups([]).has('Ποινή')).toBe(true);
    expect(groups(['records.pun']).has('Ποινή')).toBe(false);
    expect(thingShown({ hide: ['cadre'] }, 'cabs')).toBe(false);
  });
});

describe('«Υπηρεσία στελέχους»', () => {
  it('counts like «Υπηρεσίες» of the cadre for each member', () => {
    for (const [ym, last] of [
      ['2026-11', '2026-11-30'],
      ['2026-12', '2026-12-31'],
    ]) {
      const a = run(thingDef('cduty', ['cduty.count'], { period: { k: 'range', from: ym + '-01', to: last } }));
      const got = new Map<string, number>();
      for (const r of items(a)) got.set(r.cid!, (got.get(r.cid!) || 0) + Number(r.cells[0]));
      for (const c of s.cadreList.filter((x) => x.active))
        expect([c.id, got.get(c.id) || 0]).toEqual([c.id, cadreCheckTotal(s, c, ym)]);
      expect(got.size).toBeGreaterThan(0);
    }
  });

  it('has the day and the service of a duty of the schedule', () => {
    const d = s.cadreDuties!.find((x) => x.date >= '2026-12-01' && x.date <= '2026-12-31' && active().has(x.cid))!;
    const recs = table('cduty', ['cduty.day', 'cduty.source'], one(d.date)).filter((r) => r.cid === d.cid);
    expect(recs.map((r) => r.cells)).toContainEqual([d.date, 'Πρόγραμμα']);
    expect(thingShown({ hide: ['cadre.duty'] }, 'cduty')).toBe(false);
  });
});

describe('«Μέτρο στελέχους»', () => {
  it('has one record for each member of each measure that holds in the period', () => {
    const holding = (from: string, to: string) =>
      measureItems(s, TODAY)
        .flatMap((it) => it.members)
        .filter((m) => active().has(m.cid) && (!m.from || m.from <= to) && (!m.to || m.to >= from)).length;
    expect(table('cmeas', ['cmeas.state']).length).toBe(holding('2026-12-01', '2026-12-31'));
    expect(table('cmeas', ['cmeas.state'], one('2027-01-05')).length).toBe(holding('2027-01-05', '2027-01-05'));
    expect(holding('2027-01-05', '2027-01-05')).toBeLessThan(holding('2026-12-01', '2026-12-31'));
  });

  it('has the facts of an own measure and only «Ευεργετικό μέτρο» of a ready one', () => {
    const recs = table('cmeas', ['cmeas.name', 'cmeas.kind', 'cmeas.why', 'cmeas.stops', 'cmeas.left']);
    expect(recs.find((r) => r.cells[0] === 'ΕΛΑΦΡΙΑ')?.cells).toEqual([
      'ΕΛΑΦΡΙΑ',
      'Δικό μου',
      'ΓΟΝΙΚΗ',
      '24ωρες · Κυριακή',
      16,
    ]);
    expect(recs.find((r) => r.cells[0] === 'Ευεργετικό μέτρο')?.cells.slice(1, 4)).toEqual([null, null, null]);
    expect(JSON.stringify(recs)).not.toContain('Εγκυμοσύνη');
    expect(thingShown({ hide: ['cadre.measures'] }, 'cmeas')).toBe(false);
  });
});

describe('«Όλη η Μονάδα» and saved views', () => {
  const KINDS: [ThingKey, string][] = [
    ['cabs', 'cabs.days'],
    ['cduty', 'cduty.count'],
    ['cmeas', 'cmeas.live'],
  ];

  it.each(KINDS)('%s: each office is asked alone and the lists join', (of, col) => {
    const def = thingDef(of, [col], DEC);
    const answer = run(officeDef(def, 'a'));
    const parts = ['a', 'b'].map((id) => ({ id, name: id, day: TODAY, answer: run(officeDef(def, id)) }));
    const both = mergeAnswers(def, thingCols(s, of), parts, { from: TODAY, to: TODAY, ref: TODAY });
    expect(items(both).length).toBe(2 * items(answer).length);
    expect(items(answer).length).toBeGreaterThan(0);
    expect(readDef(def).ok).toBe(true);
  });
});
