// L25.10: measures and tiles of «Αναλύσεις» «Μεγέθη»: the reader, the catalogue, the helpers, the three commands
// with their undo, and the database round trip.
//
// Purpose: junk in / clean out, every catalogue measure answers on a bench state (main and part), the days of the
//   month before, the words of a change, the limit, one undo per command, an old database with no `anaDefs` row.
// Does NOT: draw anything (a later PR).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { GROUP_IDS, readDefs, type AnaDef, type MeasureDef, type TileDef } from '../src/core/analytics/defs';
import { MEASURES } from '../src/core/analytics/measureCat';
import { changeWords, limitState, measureById, measureQuery, sameDaysBefore } from '../src/core/analytics/measureUse';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { QGROUPS } from '../src/core/analytics/questions';
import { fieldIn, SOURCES } from '../src/core/analytics/sources';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Command } from '../src/core/commands/types';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
let n = 0;
const ctx = { today: '2026-12-15', newId: () => 'u' + ++n };
const TODAY = '2026-12-15';
const R = { from: '2026-12-01', to: '2026-12-15' };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const meas = (o: Partial<MeasureDef> = {}): MeasureDef => ({
  id: 'd1',
  kind: 'measure',
  name: 'Δικό μου',
  group: 'mine',
  meaning: 'Μετράει τους στρατιώτες.',
  base: { source: 'people', measure: { kind: 'count' } },
  per: 'period',
  good: 'mid',
  ...o,
});
const tile = (o: Partial<TileDef> = {}): TileDef => ({
  id: 't1',
  kind: 'tile',
  measure: 'd1',
  colour: 'dark',
  under: ['change'],
  press: 'measure',
  where: ['analyses'],
  order: 1,
  ...o,
});

let state: AppState;
beforeAll(() => {
  state = benchState({ n: 40, days: 60, fut: 0, end: TODAY });
}, 120_000);

describe('the catalogue', () => {
  it('has stable unique ids, known groups and one sentence each', () => {
    const ids = MEASURES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((i) => /^cat:[a-z0-9-]+$/.test(i))).toBe(true);
    expect(MEASURES.length).toBeGreaterThanOrEqual(25);
    expect(GROUP_IDS).toEqual(QGROUPS.map((g) => g.id));
    for (const m of MEASURES) {
      expect(GROUP_IDS).toContain(m.group);
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.name.length).toBeLessThanOrEqual(80);
      expect(m.meaning).toMatch(/\.$/);
      expect(m.limit).toBeUndefined();
    }
    for (const need of [
      'total',
      'avail',
      'absent',
      'kol',
      'duties',
      'empty-seats',
      'exits',
      'leave-days',
      'weapons-out',
      'cadre-away',
    ])
      expect(ids).toContain('cat:' + need);
    expect(measureById('cat:avail', [])?.partOf).toBeDefined();
  });
  it('every measure answers ok, with a part when it has one, and its splits are fields', () => {
    for (const m of MEASURES) {
      const { main, part } = measureQuery(m, R);
      expect([m.id, checkQuery(main)]).toEqual([m.id, null]);
      const r = runQuery(state, main);
      expect([m.id, r.ok]).toEqual([m.id, true]);
      if (m.partOf) {
        expect(part).toBeDefined();
        expect([m.id, runQuery(state, part!).ok]).toEqual([m.id, true]);
      }
      for (const f of m.splits || []) {
        expect([m.id, f, !!fieldIn(SOURCES[m.base.source], f)]).toEqual([m.id, f, true]);
        const s = runQuery(state, measureQuery(m, R, { field: f }).main);
        expect([m.id, f, s.ok]).toEqual([m.id, f, true]);
      }
    }
  });
  it('the numbers of the force and the duty measures have values on the fake data', () => {
    for (const id of ['cat:total', 'cat:avail', 'cat:duties', 'cat:exits']) {
      const r = runQuery(state, measureQuery(measureById(id, [])!, R).main);
      expect(r.ok && r.total > 0, id).toBe(true);
    }
  });
});

describe('measureQuery and measureById', () => {
  it('per day groups by the day first, the split second; per period the split is alone', () => {
    const d = measureById('cat:exits', [])!;
    expect(measureQuery(d, R).main.by).toEqual([{ field: 'day', by: 'day' }]);
    expect(measureQuery(d, R, { field: 'room' }).main.by).toEqual([{ field: 'day', by: 'day' }, { field: 'room' }]);
    const p = measureById('cat:duties', [])!;
    expect(measureQuery(p, R).main.by).toBeUndefined();
    expect(measureQuery(p, R, { field: 'room' }).main.by).toEqual([{ field: 'room' }]);
    expect(measureQuery(p, R).main.range).toEqual(R);
    expect(measureQuery(p, R).part).toBeUndefined();
  });
  it('finds an own measure, and nothing for a tile or an unknown id', () => {
    const own: AnaDef[] = [meas(), tile()];
    expect(measureById('d1', own)).toEqual(meas());
    expect(measureById('t1', own)).toBeUndefined();
    expect(measureById('zz', own)).toBeUndefined();
  });
});

describe('sameDaysBefore', () => {
  it('the same days one month earlier, clamped', () => {
    expect(sameDaysBefore({ from: '2026-12-01', to: '2026-12-15' })).toEqual({ from: '2026-11-01', to: '2026-11-15' });
    expect(sameDaysBefore({ from: '2026-03-31', to: '2026-03-31' })).toEqual({ from: '2026-02-28', to: '2026-02-28' });
    expect(sameDaysBefore({ from: '2028-03-31', to: '2028-03-31' })).toEqual({ from: '2028-02-29', to: '2028-02-29' });
    expect(sameDaysBefore({ from: '2026-01-05', to: '2026-01-20' })).toEqual({ from: '2025-12-05', to: '2025-12-20' });
    expect(sameDaysBefore({ from: '2026-12-31', to: '2026-12-31' })).toEqual({ from: '2026-11-30', to: '2026-11-30' });
  });
});

describe('changeWords and limitState', () => {
  it('says the change', () => {
    expect(changeWords(20, 12, '01/12', '')).toBe('▼ 8 από 01/12');
    expect(changeWords(8, 12, '01/12', '')).toBe('▲ 4 από 01/12');
    expect(changeWords(8, 8, '01/12', '')).toBe('χωρίς αλλαγή');
    expect(changeWords(90, 92.5, '01/12', '%')).toBe('▲ 2,5 μονάδες από 01/12');
    expect(changeWords(91, 87, '01/12', '%')).toBe('▼ 4 μονάδες από 01/12');
    expect(changeWords(88, 87, '01/12', '%')).toBe('▼ 1 μονάδα από 01/12');
    expect(changeWords(1000, 2500, '01/12', 'χλμ')).toBe('▲ 1.500 χλμ από 01/12');
    expect(changeWords(1, 1.04, '01/12', '')).toBe('χωρίς αλλαγή');
  });
  it('judges the limit', () => {
    expect(limitState(5)).toBe('none');
    expect(limitState(5, { value: 5, side: 'max' })).toBe('inside');
    expect(limitState(6, { value: 5, side: 'max' })).toBe('outside');
    expect(limitState(5, { value: 5, side: 'min' })).toBe('inside');
    expect(limitState(4, { value: 5, side: 'min' })).toBe('outside');
  });
});

describe('readDefs', () => {
  it('junk in, clean out, never throws', () => {
    for (const x of [
      null,
      undefined,
      5,
      'x',
      {},
      [null, 3, 'a', [], { id: 1 }],
      [{ id: 'a', kind: 'measure' }],
      [{ id: 'a' }],
    ])
      expect(readDefs(x)).toEqual([]);
  });
  it('keeps good entries and drops unknown properties and kinds', () => {
    const m = { ...meas({ limit: { value: 3, side: 'max' }, splits: ['room'] }), extra: 1 };
    const wrong = [
      { ...meas({ id: 'd2' }), per: 'week' },
      { ...meas({ id: 'd3' }), good: 'x' },
      { ...meas({ id: 'd4' }), group: 'zzz' },
      { ...meas({ id: 'd5' }), base: { source: 'nope', measure: { kind: 'count' } } },
      { ...meas({ id: 'd6' }), name: '' },
      meas({ id: 'cat:fake' }),
      { id: 'f1', kind: 'field', name: 'x' },
      { ...tile({ id: 't9' }), measure: '' },
    ];
    const t = {
      ...tile({ colour: 'weird' as TileDef['colour'] }),
      under: ['spark', 'zz'],
      where: ['today', 'q'],
      hack: 2,
    };
    const out = readDefs([m, ...wrong, t]);
    expect(out).toEqual([
      meas({ limit: { value: 3, side: 'max' }, splits: ['room'] }),
      tile({ colour: 'dark', under: ['spark'], where: ['today'] }),
    ]);
  });
  it('the base has no range and no groups, a bad limit goes', () => {
    const m = {
      ...meas(),
      base: { source: 'people', measure: { kind: 'count' }, range: R, by: [{ field: 'room' }] },
      limit: { value: 'x', side: 'max' },
    };
    expect(readDefs([m])).toEqual([meas()]);
  });
});

describe('commands', () => {
  it('save adds a measure, then replaces it; a tile needs its measure', () => {
    const a = run(emptyState(), { t: 'saveDef', def: meas({ name: '  Δικό μου  ' }) });
    expect(a.state.anaDefs).toEqual([meas()]);
    expect(a.text).toBe('Αποθήκευση μεγέθους «Δικό μου»');
    expect(a.files).toEqual([]);
    const b = run(a.state, { t: 'saveDef', def: meas({ name: 'Άλλο', per: 'day' }) });
    expect(b.state.anaDefs).toEqual([meas({ name: 'Άλλο', per: 'day' })]);
    const c = run(b.state, { t: 'saveDef', def: tile({ order: 0, title: 'Τίτλος' }) });
    expect(c.text).toBe('Αποθήκευση πλακιδίου «Τίτλος»');
    expect(c.state.anaDefs![1]).toMatchObject({ id: 't1', order: 1 });
    expect(() => run(emptyState(), { t: 'saveDef', def: tile() })).toThrow(/δεν υπάρχει/);
    const cat = run(emptyState(), { t: 'saveDef', def: tile({ id: 't2', measure: 'cat:total' }) });
    expect(cat.state.anaDefs).toHaveLength(1);
  });
  it('refuses a bad name, a catalogue id, a bad shape and a changed kind', () => {
    expect(() => run(emptyState(), { t: 'saveDef', def: meas({ name: '  ' }) })).toThrow(/όνομα/);
    expect(() => run(emptyState(), { t: 'saveDef', def: meas({ name: 'x'.repeat(81) }) })).toThrow(/μεγάλο/);
    expect(() => run(emptyState(), { t: 'saveDef', def: meas({ id: 'cat:total' }) })).toThrow(/εφαρμογής/);
    const bad = meas({ base: { source: 'zzz', measure: { kind: 'count' } } as unknown as MeasureDef['base'] });
    expect(() => run(emptyState(), { t: 'saveDef', def: bad })).toThrow(/σωστή ερώτηση/);
    const s = run(emptyState(), { t: 'saveDef', def: meas() }).state;
    expect(() => run(s, { t: 'saveDef', def: tile({ id: 'd1' }) })).toThrow(/είδος/);
  });
  it('delete takes the tiles of an own measure with it, in one command', () => {
    let s = run(emptyState(), { t: 'saveDef', def: meas() }).state;
    s = run(s, { t: 'saveDef', def: meas({ id: 'd2', name: 'Δεύτερο' }) }).state;
    s = run(s, { t: 'saveDef', def: tile() }).state;
    s = run(s, { t: 'saveDef', def: tile({ id: 't2', order: 2 }) }).state;
    s = run(s, { t: 'saveDef', def: tile({ id: 't3', measure: 'd2', order: 3 }) }).state;
    const d = run(s, { t: 'deleteDef', id: 'd1' });
    expect(d.state.anaDefs!.map((x) => x.id)).toEqual(['d2', 't3']);
    expect(d.text).toBe('Διαγραφή μεγέθους «Δικό μου» και 2 πλακίδια');
    const t = run(s, { t: 'deleteDef', id: 't3' });
    expect(t.state.anaDefs!.map((x) => x.id)).toEqual(['d1', 'd2', 't1', 't2']);
    expect(() => run(s, { t: 'deleteDef', id: 'cat:total' })).toThrow(/εφαρμογής/);
    expect(() => run(s, { t: 'deleteDef', id: 'zz' })).toThrow(/Δεν βρέθηκε/);
  });
  it('move swaps a tile with its neighbour and refuses the ends', () => {
    let s = run(emptyState(), { t: 'saveDef', def: meas() }).state;
    for (const [id, order] of [
      ['t1', 1],
      ['t2', 2],
      ['t3', 3],
    ] as const)
      s = run(s, { t: 'saveDef', def: tile({ id, order }) }).state;
    const order = (x: AppState): string[] =>
      x
        .anaDefs!.filter((d): d is TileDef => d.kind === 'tile')
        .sort((a, b) => a.order - b.order)
        .map((d) => d.id);
    const up = run(s, { t: 'moveDef', id: 't3', dir: 'up' });
    expect(order(up.state)).toEqual(['t1', 't3', 't2']);
    expect(up.text).toBe('Μετακίνηση πλακιδίου «d1»');
    expect(order(run(up.state, { t: 'moveDef', id: 't1', dir: 'down' }).state)).toEqual(['t3', 't1', 't2']);
    expect(() => run(s, { t: 'moveDef', id: 't1', dir: 'up' })).toThrow(/πρώτο/);
    expect(() => run(s, { t: 'moveDef', id: 't3', dir: 'down' })).toThrow(/τελευταίο/);
    expect(() => run(s, { t: 'moveDef', id: 'd1', dir: 'up' })).toThrow(/πλακίδια/);
  });
});

describe('database', () => {
  it('round trip and one undo for each command', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gidf-'));
    let st = new Store(dir, WASM);
    await st.open();
    expect(st.state.anaDefs ?? []).toEqual([]); // a database with no `anaDefs` row
    const p1 = st.commit(run(st.state, { t: 'saveDef', def: meas() }).state);
    const p2 = st.commit(run(st.state, { t: 'saveDef', def: tile() }).state);
    const p3 = st.commit(run(st.state, { t: 'saveDef', def: tile({ id: 't2', order: 2 }) }).state);
    const p4 = st.commit(run(st.state, { t: 'moveDef', id: 't2', dir: 'up' }).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.anaDefs!.map((d) => d.id).sort()).toEqual(['d1', 't1', 't2']);
    st.revert(p4);
    expect(st.state.anaDefs!.filter((d) => d.kind === 'tile').map((d) => [d.id, (d as TileDef).order])).toEqual([
      ['t1', 1],
      ['t2', 2],
    ]);
    const p5 = st.commit(run(st.state, { t: 'deleteDef', id: 'd1' }).state);
    expect(st.state.anaDefs).toEqual([]);
    st.revert(p5);
    expect(st.state.anaDefs!.map((d) => d.id).sort()).toEqual(['d1', 't1', 't2']);
    st.revert(p3);
    st.revert(p2);
    st.revert(p1);
    expect(st.state.anaDefs ?? []).toEqual([]);
    st.close();
  });
});

describe('an own field keeps what the builder says (L25.13b)', () => {
  const f = { id: 'f1', kind: 'field', name: 'Ανά 10', per: 'person', expr: { t: 'num', v: 3 } };
  it('keeps show, decimals and good, and drops a bad one', () => {
    expect(readDefs([{ ...f, show: 'pct', dec: 2, good: 'mid', junk: 1 }])).toEqual([
      { ...f, show: 'pct', dec: 2, good: 'mid' },
    ]);
    expect(readDefs([{ ...f, show: 'x', dec: 5, good: 'y' }])).toEqual([f]);
    expect(readDefs([f])).toEqual([f]);
  });
});
describe('the commands stay small', () => {
  it('the definition commands do not bring the engine or the catalogue into the first chunk', async () => {
    const { build } = await import('esbuild');
    const r = await build({
      entryPoints: [path.join(__dirname, '../src/core/commands/handlers/anaDefs.ts')],
      bundle: true,
      write: false,
      metafile: true,
      platform: 'neutral',
      logLevel: 'silent',
    });
    const inputs = Object.keys(r.metafile.inputs).filter((f) => f.includes('core/analytics/'));
    expect(inputs.every((f) => /analytics\/(defs|saved|types|formulaShape|ruleDefs)\.ts$/.test(f))).toBe(true);
  });
});
