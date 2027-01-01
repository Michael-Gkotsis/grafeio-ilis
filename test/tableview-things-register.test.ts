// «Αναλύσεις»: the register (weapons, material, vehicles) and its history lines.
import { describe, expect, it } from 'vitest';
import { vehKpis } from '../src/core/assets/vehicleKpis';
import { vehicleRows } from '../src/core/assets/vehicles';
import {
  mergeAnswers,
  officeDef,
  readDef,
  runTable,
  thingCols,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { skipKinds, thingShown } from '../src/renderer/pages/tableview/model/shownCols';
import { offeredThings } from '../src/renderer/pages/tableview/model/things';
import type { AppState } from '../src/shared/domain';
import { benchState } from '../bench/state';
import { thingDef, TODAY, WHEN } from './support/tableview-things-world';

const base = benchState({ n: 20, days: 5, fut: 2, end: TODAY, unit: true });
const [a, b] = base.people.filter((p) => p.active);
const CATS = [
  { id: 'tyf', name: 'Τυφέκια', kind: 'weapon' as const, types: ['G3A3'], fields: [{ id: 'f1', name: 'Σειρά' }] },
  { id: 'dio', name: 'Διόπτρες', kind: 'material' as const, types: [], fields: [{ id: 'f1', name: 'Σειρά' }] },
  { id: 'asy', name: 'Ασύρματοι', kind: 'material' as const, types: [], fields: [{ id: 'z9', name: 'ΣΕΙΡΑ' }] },
  { id: 'tro', name: 'Τροχοφόρα', kind: 'vehicle' as const, types: [], fields: [], everyKm: 5000 },
];

const s = {
  ...base,
  people: base.people.map((p) => ({ ...p, weapon: '', rack: '', wpos: '' })),
  cadreList: base.cadreList.map((c) => ({ ...c, weapon: '' })),
  weaponLog: [
    {
      id: 'w1',
      pid: a.id,
      weapon: '111',
      reason: 'Βολή',
      outDay: TODAY,
      outTime: '08:00',
      inDay: TODAY,
      inReason: 'Τέλος',
      note: 'ΟΚ',
    },
  ],
  settings: { ...base.settings, assets: { cats: CATS, warnDays: 30 } },
  assets: [
    {
      id: 'g1',
      cat: 'tyf',
      type: 'G3A3',
      no: '111',
      state: 'ok',
      holder: { k: 'person', pid: a.id },
      rack: '2',
      wpos: '5',
    },
    { id: 'lost', cat: 'deleted', type: 'X', no: '222', state: 'ok' },
    {
      id: 'm1',
      cat: 'dio',
      type: '4X',
      no: 'D1',
      qty: 3,
      state: 'repair',
      why: 'σπασμένη',
      warOnly: true,
      holder: { k: 'ext', name: 'ΝΙΚΟΥ' },
      maint: { last: '2026-06-01', next: '2026-12-01' },
      extra: { f1: '12/03/2026' },
      accs: [{ name: 'Θήκη', qty: 2 }],
    },
    { id: 'm2', cat: 'asy', type: 'PRC', no: '', state: 'ok', extra: { z9: 'Β' } },
    {
      id: 'v1',
      cat: 'tro',
      type: 'JEEP',
      no: '',
      plate: 'ΕΣ 1',
      state: 'ok',
      driver: { k: 'person', pid: b.id },
      km: 1400,
      kmOn: '2026-12-14',
      maint: { lastKm: 100, nextKm: 1500 },
    },
    { id: 'v2', cat: 'tro', type: 'MAN', no: '', plate: 'ΕΣ 2', state: 'immobile', why: 'μηχανή', gone: '2026-12-10' },
  ],
  assetLog: [
    { id: 'e0', aid: 'v1', date: '2026-11-20', what: 'km', km: 1000 },
    { id: 'e1', aid: 'v1', date: '2026-12-02', what: 'fuel', km: 1200, litres: 40 },
    { id: 'e2', aid: 'v1', date: '2026-12-14', what: 'fuel', km: 1400, litres: 20 },
    { id: 'e3', aid: 'v2', date: '2026-12-09', what: 'immobile', text: 'μηχανή' },
    { id: 'e4', aid: 'nothing', date: '2026-12-03', what: 'note', text: 'χαμένο' },
    { id: 'e5', aid: 'm1', date: '2026-12-05', what: 'repair' },
  ],
} as unknown as AppState;

const DEC: Partial<TableDef> = { period: { k: 'range', from: '2026-12-01', to: '2026-12-31' } };
const run = (def: TableDef, state = s, when: Parameters<typeof runTable>[2] = WHEN) => {
  const r = runTable(state, def, when);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const rows = (of: ThingKey, cols: string[], state = s, when = WHEN) =>
  run(thingDef(of, cols, DEC), state, when).rows.filter((r) => r.kind === 'row');
const cells = (of: ThingKey, key: string, cols: string[]) => rows(of, cols).find((r) => r.key === key)?.cells;

describe('«Υλικό»', () => {
  it('has every fact of a material item', () => {
    const cols = ['cat', 'type', 'no', 'qty', 'holder', 'holderKind', 'state', 'why', 'war'];
    expect(
      cells(
        'material',
        'm1',
        cols.map((c) => 'mat.' + c),
      ),
    ).toEqual(['Διόπτρες', '4X', 'D1', 3, 'ΝΙΚΟΥ', 'Φυσικό πρόσωπο', 'Προς επισκευή', 'σπασμένη', 1]);
    const more = ['lastMaint', 'nextMaint', 'left', 'overdue', 'accs', 'x.ΣΕΙΡΑ'];
    expect(
      cells(
        'material',
        'm1',
        more.map((c) => 'mat.' + c),
      ),
    ).toEqual(['2026-06-01', '2026-12-01', -14, 1, '2 Θήκη', '12/03/2026']);
    expect(cells('material', 'm2', ['mat.qty', 'mat.holderKind', 'mat.x.ΣΕΙΡΑ'])).toEqual([1, 'Αχρέωτο', 'Β']);
  });

  it('adds up the quantities and gives two categories with one field name one column', () => {
    const total = run(thingDef('material', ['mat.qty'], { ...DEC, ends: ['total'] })).ends[0];
    expect(total?.cells).toEqual([4]);
    expect(
      thingCols(s, 'material')
        .filter((c) => c.family)
        .map((c) => c.id),
    ).toEqual(['mat.x.ΣΕΙΡΑ']);
  });
});

describe('«Όπλο» and its moves', () => {
  it('counts an item of a deleted category as a weapon', () => {
    expect(rows('weapon', ['wpn.type']).map((r) => r.key)).toEqual(['g1', 'lost']);
    expect(rows('material', ['mat.type']).map((r) => r.key)).toEqual(['m1', 'm2']);
    const cols = ['cat', 'qty', 'place', 'wpos', 'holderKind'].map((c) => 'wpn.' + c);
    expect(cells('weapon', 'g1', cols)).toEqual(['Τυφέκια', 1, 'ΟΠΛΟΒΑΣΤΟ 2 5', '5', 'Στρατιώτης']);
  });

  it('has the entry reason, the note and the type of a move', () => {
    expect(cells('wmove', 'w1', ['wmove.inReason', 'wmove.note', 'wmove.type', 'wmove.rank'])?.slice(0, 3)).toEqual([
      'Τέλος',
      'ΟΚ',
      'G3A3',
    ]);
  });
});

describe('«Όχημα»', () => {
  it('has the facts of the vehicle and of the period', () => {
    const cols = ['no', 'holderKind', 'kmOn', 'lastKm', 'nextKm', 'kmLeft', 'needs', 'moved', 'litres', 'services'];
    expect(
      cells(
        'vehicle',
        'v1',
        cols.map((c) => 'veh.' + c),
      ),
    ).toEqual([null, 'Αχρέωτο', '2026-12-14', 100, 1500, 100, 1, 1, 60, 0]);
    expect(cells('vehicle', 'v1', ['veh.who'])?.[0]).toContain(b.last);
  });

  it('wants maintenance for as many vehicles as the strip of «Οχήματα»', () => {
    const live = vehicleRows(s).filter((r) => !r.a.gone);
    const due = vehKpis(live, s.assetLog, TODAY, 30).due;
    expect(due).toBe(1);
    expect(rows('vehicle', ['veh.needs']).filter((r) => r.cells[0] === 1)).toHaveLength(due);
  });
});

describe('«Συμβάν μητρώου»', () => {
  it('has the events of the period, also of a removed and of an unknown item', () => {
    const cols = ['aev.what', 'aev.kind', 'aev.km', 'aev.kmsince', 'aev.litres', 'aev.text', 'aev.no'];
    const all = rows('aev', cols);
    expect(all.map((r) => r.key)).toEqual(['aev:e1', 'aev:e4', 'aev:e5', 'aev:e3', 'aev:e2']);
    expect(all[0].cells).toEqual(['Καύσιμα', 'Όχημα', 1200, 200, 40, null, 'ΕΣ 1']);
    expect(all[1].cells).toEqual(['Αλλαγή', null, null, null, null, 'χαμένο', null]);
    expect(all[3].cells).toEqual(['Ακινησία', 'Όχημα', null, null, null, 'μηχανή', 'ΕΣ 2']);
  });

  it('leaves out the events of a closed function', () => {
    const closed = (hide: string[]) => {
      const st = { ...s.settings, hide };
      return rows('aev', ['aev.what'], { ...s, settings: st }, { ...WHEN, ...skipKinds(st) }).map((r) => r.key);
    };
    expect(closed(['vehicles'])).toEqual(['aev:e4', 'aev:e5']);
    expect(closed(['weapons'])).toEqual(['aev:e1', 'aev:e4', 'aev:e3', 'aev:e2']);
    const both = { ...s.settings, hide: ['vehicles', 'weapons'] };
    expect(thingShown(both, 'aev')).toBe(false);
    expect(thingShown({ ...s.settings, hide: ['vehicles'] }, 'aev')).toBe(true);
    expect(offeredThings(s)).toEqual(expect.arrayContaining(['material', 'aev']));
  });
});

describe('«Όλη η Μονάδα» and a saved table', () => {
  it('adds the material of two offices', () => {
    const def = thingDef('material', ['mat.qty'], { ...DEC, ends: ['total'] });
    const part = (id: string) => ({ id, name: id, day: TODAY, answer: run(officeDef(def, id)) });
    const joined = mergeAnswers(def, thingCols(s, 'material'), [part('A'), part('B')], {
      from: '2026-12-01',
      to: '2026-12-31',
      ref: TODAY,
    });
    expect(joined.ends[0]?.cells).toEqual([8]);
  });

  it('reads the two new kinds of rows', () => {
    for (const of of ['material', 'aev'] as const)
      expect(readDef(thingDef(of, []))).toMatchObject({ def: { row: { of } } });
  });
});
