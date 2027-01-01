// «Αναλύσεις», the day numbers of vehicles, materials, στελέχη and «Λήξεις»: they equal their pages.
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, runTable } from '../src/core/tableview';
import { registry, assetCfgOf } from '../src/core/assets/assets';
import { vehKpis } from '../src/core/assets/vehicleKpis';
import { vehicleRows } from '../src/core/assets/vehicles';
import { cadrePageOf } from '../src/core/cadre/cadrePage';
import { cadreStatusOf } from '../src/core/cadre/cadre';
import { endsOf, endsWithin } from '../src/core/ends/ends';
import { addDays } from '../src/core/lib/dates';
import { openEnds } from '../src/renderer/shared/lib/openSide';
import { cadreRows } from '../src/renderer/pages/statuses/model/whoView';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, thingsWorld } from './support/tableview-things-world';

let s: AppState;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  const w = thingsWorld();
  s = {
    ...w,
    assets: [
      ...(w.assets || []),
      ...(['ok', 'repair', 'immobile'] as const).map((state, i) => ({
        id: 'veh' + i,
        cat: 'troxofora',
        type: 'STEYR',
        no: 'E' + i,
        state,
        maint: { every: 6, next: addDays(TODAY, i * 40 - 10) },
      })),
      { id: 'mat1', cat: 'asyrm', type: 'ΚΡΑΝΟΣ', no: '', qty: 5, state: 'ok' as const },
      {
        id: 'mat2',
        cat: 'asyrm',
        type: 'ΚΡΑΝΟΣ',
        no: '',
        qty: 2,
        holder: { k: 'person' as const, id: w.people[0].id },
        state: 'ok' as const,
      },
    ],
  } as AppState;
}, 60_000);

/** The cells of one day. */
function cells(cols: string[], day = TODAY): (number | null)[] {
  const r = runTable(s, { v: 1, row: { by: 'day' }, cols, period: { k: 'range', from: day, to: day } }, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r.rows[0].cells as (number | null)[];
}
const idsWith = (prefix: string): string[] =>
  catalogueOf(s)
    .filter((c) => c.day && c.id.startsWith(prefix))
    .map((c) => c.id);
const sum = (l: (number | null)[]): number => l.reduce<number>((t, v) => t + (v || 0), 0);

describe('vehicles', () => {
  it('equal the strip of «Οχήματα»', () => {
    const rows = vehicleRows(s);
    const k = vehKpis(rows, s.assetLog, TODAY, assetCfgOf(s.settings, s).warnDays);
    expect(k.total).toBeGreaterThan(0);
    const [all, due, ok, repair, immobile] = cells(['veh.all', 'veh.due', 'veh.ok', 'veh.repair', 'veh.immobile']);
    expect([all, due, ok, repair, immobile]).toEqual([k.total, k.due, k.avail, k.repair, k.immobile]);
    expect(cells(['veh.overdue'])[0]).toBeGreaterThan(0);
    expect(sum(cells(idsWith('veh.k:')))).toBe(k.total);
    expect(cells(['veh.all'], addDays(TODAY, -1))).toEqual([null]);
  });
});

describe('materials', () => {
  it('count the pieces of the register', () => {
    const mats = registry(s).filter((r) => r.cat?.kind === 'material' && !r.a.gone);
    const pieces = mats.reduce((t, r) => t + (r.a.qty || 1), 0);
    expect(pieces).toBeGreaterThanOrEqual(7);
    const [all, held, free] = cells(['mat.all', 'mat.held', 'mat.free']);
    expect(all).toBe(pieces);
    expect(held).toBeGreaterThanOrEqual(2);
    expect(free).toBeGreaterThanOrEqual(5);
    expect(sum(cells(idsWith('mat.k:')))).toBe(pieces);
  });
});

describe('στελέχη', () => {
  it('equal the lists of «Άδειες» and «Ποινές» with «Στελέχη»', () => {
    for (let i = -6; i <= 6; i += 2) {
      const day = addDays(TODAY, i);
      const people = (page: 'leave' | 'pun') => new Set(cadreRows(s, page, day, '').map((r) => r.cid)).size;
      expect([day, ...cells(['cadre.leave', 'cadre.punished'], day)]).toEqual([day, people('leave'), people('pun')]);
      const onPage = (s.cadreAbs || []).filter((a) => a.from <= day && day <= a.to).map((a) => a.cid);
      expect(sum(cells(idsWith('cadre.on:'), day))).toBeGreaterThanOrEqual(new Set(onPage).size);
    }
  });

  it('count each rank of the strength once', () => {
    const active = (s.cadreList || []).filter((m) => m.active);
    expect(sum(cells(idsWith('cadre.rk:')))).toBe(active.length);
  });

  it('show a ready kind of leave only once a record uses it', () => {
    const none = catalogueOf({ settings: s.settings }).filter((c) => c.id.startsWith('cadre.on:'));
    const used = idsWith('cadre.on:');
    expect(none.length).toBeLessThanOrEqual(used.length);
    expect(cadrePageOf(cadreStatusOf((s.cadreAbs || [])[0], s.settings.lists).col)).toBeTruthy();
  });
});

describe('«Λήξεις»', () => {
  it('equals the button «Ως 7 μέρες» and the rows of each kind', () => {
    const rows = endsWithin(openEnds(s, endsOf(s, TODAY, 30)), 7);
    expect(rows.length).toBeGreaterThan(0);
    expect(cells(['ends.week'])).toEqual([rows.length]);
    const kinds = idsWith('ends.k:');
    expect(cells(kinds)).toEqual(kinds.map((id) => rows.filter((r) => 'ends.k:' + r.kind === id).length));
  });

  it('counts the rows of one day, and no past day', () => {
    const all = endsOf(s, TODAY, 60);
    for (const i of [0, 1, 3, 10, 45]) {
      const day = addDays(TODAY, i);
      expect([i, ...cells(['ends.day'], day)]).toEqual([i, all.filter((r) => r.day === day && !r.late).length]);
    }
    expect(cells(['ends.day'], addDays(TODAY, -1))).toEqual([null]);
  });
});
