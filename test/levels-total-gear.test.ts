// «Οπλισμός» and «Οχήματα» of a total (step 5b): the counts of the joined state are those of each office's own screens,
// and types with the same name in two offices are one type.
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { assetCfgOf, registry } from '../src/core/assets/assets';
import { gearOf, mergeVehicles, mergeWeapons } from '../src/core/assets/gear';
import { today } from '../src/core/lib/dates';
import type { Asset } from '../src/core/model/assets';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org';
import { typeStats } from '../src/renderer/pages/weapons/model/typeRegister';
import { vehKpis } from '../src/renderer/pages/vehicles/model/view';
import { VehiclesTotal } from '../src/renderer/pages/vehicles/ui/VehiclesTotal';
import { WeaponsTotal } from '../src/renderer/pages/weapons/ui/WeaponsTotal';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { gearCounts } from '../src/renderer/widgets/office-row';
import { fakePeople } from './fixtures';

const DAY = today();
const asset = (id: string, cat: string, type: string, more: Partial<Asset> = {}): Asset => ({
  id,
  cat,
  type,
  no: id,
  state: 'ok',
  ...more,
});

/** Three offices with different types; the second writes «g3a3» in small letters. */
function officeState(n: number): AppState {
  const s = emptyState();
  s.people = fakePeople(12).map((p, i) => ({ ...p, weapon: i < 3 + n ? 'W' + n + i : '', wtype: 'G3A3' }));
  s.assets = [
    asset('a' + n, 'tyfekia', n === 2 ? 'g3a3' : 'G3A3', { state: 'repair' }),
    asset('b' + n, 'pistolia', 'Μ1911 Α1', { holder: { k: 'person', pid: 1 } }),
    ...(n === 3 ? [asset('c3', 'polyvola', 'MG3A1')] : [asset('d' + n, 'tyfekia', 'FN')]),
    asset('v' + n, 'troxofora', 'HUMMER', { plate: 'ΕΣ' + n, state: n === 1 ? 'immobile' : 'ok' }),
    ...(n === 2 ? [asset('w2', 'erpystr', 'M113', { state: 'repair', maint: { next: DAY } })] : []),
  ];
  return s;
}

const states = [officeState(1), officeState(2), officeState(3)];
const offices = states.map((state, i) => ({
  office: { id: 'c' + (i + 1), level: 'company' as const, name: i + 1 + 'ος Λόχος' },
  state,
}));
const joined = mergeStates(offices, emptyState().settings, { today: DAY });

describe('the counts of each office', () => {
  it('are those of its own screens', () => {
    for (const [i, s] of states.entries()) {
      const gear = joined.joined!.parts[i].gear!;
      expect(gear).toEqual(gearOf(s, DAY));
      const rows = registry(s);
      const weapons = typeStats(rows.filter((r) => !r.cat || r.cat.kind === 'weapon'));
      expect(gear.weapons.map((l) => [l.name, l.total, l.held, l.free, l.repair])).toEqual(
        weapons.map((t) => [t.title, t.total, t.held, t.free, t.repair]),
      );
      const warn = assetCfgOf(s.settings).warnDays;
      const all = vehKpis(
        rows.filter((r) => r.cat?.kind === 'vehicle'),
        s.assetLog,
        DAY,
        warn,
      );
      const sum = (k: 'total' | 'avail' | 'repair' | 'immobile' | 'due') => gear.vehicles.reduce((n, l) => n + l[k], 0);
      for (const k of ['total', 'avail', 'repair', 'immobile', 'due'] as const) expect(sum(k)).toBe(all[k]);
    }
  });

  it('add up by name: the same type in two offices is one type', () => {
    const parts = joined.joined!.parts;
    const weapons = mergeWeapons(parts.map((p) => p.gear!.weapons));
    expect(weapons.filter((l) => l.name.toUpperCase() === 'G3A3')).toHaveLength(1);
    const count = (k: 'total' | 'held' | 'free' | 'repair') => weapons.reduce((n, l) => n + l[k], 0);
    for (const k of ['total', 'held', 'free', 'repair'] as const)
      expect(count(k)).toBe(states.reduce((n, s) => n + gearOf(s, DAY).weapons.reduce((a, l) => a + l[k], 0), 0));
    const vehicles = mergeVehicles(parts.map((p) => p.gear!.vehicles));
    expect(vehicles.map((l) => [l.name, l.total, l.immobile, l.repair, l.due])).toEqual([
      ['Τροχοφόρα', 3, 1, 0, 0],
      ['Ερπυστριοφόρα', 1, 0, 1, 1],
    ]);
  });

  it('the office buttons count the items; an office with no register is 0', () => {
    const empty = { office: offices[0].office, state: emptyState() };
    const j = mergeStates([empty, offices[2]], emptyState().settings, { today: DAY });
    const gear = gearOf(states[2], DAY);
    expect([...gearCounts('weapons')(j).values()]).toEqual([0, gear.weapons.reduce((n, l) => n + l.total, 0)]);
    expect([...gearCounts('vehicles')(j).values()]).toEqual([0, 1]);
  });
});

const draw = (page: () => ReactNode, state: AppState, all: boolean) => {
  const scope = {
    office: all ? null : offices[0].office,
    all: all ? offices.map((o) => o.office) : null,
    loading: false,
  } as unknown as ScopeValue;
  const store = { state, today: DAY } as unknown as StoreValue;
  return renderToStaticMarkup(
    createElement(
      ScopeCtx.Provider,
      { value: scope },
      createElement(StoreCtx.Provider, { value: store }, createElement(page)),
    ),
  );
};

describe('the pages of a total and of one office below', () => {
  it('show counts and no button that writes', () => {
    for (const [page, title, type] of [
      [WeaponsTotal, 'Οπλισμός', 'Μ1911 Α1'],
      [VehiclesTotal, 'Οχήματα', 'Τροχοφόρα'],
    ] as const)
      for (const [state, all] of [
        [joined, true],
        [states[0], false],
      ] as const) {
        const h = draw(page, state, all);
        expect(h).toContain(title);
        expect(h).toContain(type);
        expect(h).not.toContain('<button');
      }
  });
  it('an empty register says so', () => {
    expect(draw(WeaponsTotal, emptyState(), false)).toContain('Δεν υπάρχουν όπλα στο μητρώο.');
  });
});
