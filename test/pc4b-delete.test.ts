// biome-ignore-all format: dense test code, one line per check
// PC.4b (mockup C9): deleting a service takes the rows the APP added out of the maps of its set and hides the rows of the unit's file.
// Pure map change (`dropServiceRows`) and the command `delBlock` with and without `rows: 'drop'`. Fake data only.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import type { Command, Ctx } from '../src/core/commands/types';
import { dropPapers, dropServiceRows, svcRefOf } from '../src/core/excel-in/cellMapDrop';
import { cellMapsOf } from '../src/core/excel-in/cellMap';
import type { StoredCellMap } from '../src/core/model/cellMapStore';
import { blocksOf } from '../src/core/model/settingsAccess';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let seq = 0; const ctx: Ctx = { today: '2026-12-15', newId: () => 'p' + ++seq };
const seat = (ref: string, k: string) => ({ ref, t: 'seat', k, part: 'who' });
const mapOf = (slots: unknown[], ops?: unknown[], more: Partial<StoredCellMap> = {}) => ({ id: 'm1', kind: 'services', phase: 'sven', name: 'ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ', sheet: 'ΚΥ', hash: 'h', done: true, slots, ...(ops ? { ops } : {}), ...more }) as StoredCellMap;
const withGate = () => {
  const s = apply(fakeState(30), { t: 'addBlock', phase: 'sven', name: 'Πύλη', kind: 'other', armed: false, n: 1, hrs: '24ωρη' } as Command, ctx).state;
  const b = blocksOf(s.settings, 'sven').find((x) => x.name === 'Πύλη')!;
  return { s, id: b.id, k: b.posts[0].k, svc: 'blk:' + b.id };
};

describe('PC.4b: οι γραμμές της υπηρεσίας φεύγουν από τον χάρτη', () => {
  it('το copy της υπηρεσίας βγαίνει, τα κελιά από κάτω ανεβαίνουν, τα δικά της κελιά φεύγουν', () => {
    const { s, id, k, svc } = withGate();
    const ref = svcRefOf(blocksOf(s.settings, 'sven'), id)!;
    const map = mapOf([seat('A5', 'th1'), seat('A14', k), seat('A20', 'th2')], [{ t: 'copy', r: 10, n: 1, to: 13, svc }]);
    const r = dropServiceRows(map, ref);
    expect(r.copied).toBe(1); expect(r.hidden).toEqual([]);
    expect(r.map.ops).toBeUndefined();
    expect(r.map.slots.map((x) => x.ref)).toEqual(['A5', 'A19']);
    expect(cellMapsOf({ cellMaps: [r.map] })).toHaveLength(1);
  });
  it('μια επόμενη αλλαγή στα νέα ραφάκια κρατά το copy (κρύβεται στο χαρτί) και δεν χαλάει τίποτα', () => {
    const { s, id, svc } = withGate();
    const ref = svcRefOf(blocksOf(s.settings, 'sven'), id)!;
    const ops = [{ t: 'copy', r: 10, n: 2, to: 13, svc }, { t: 'del', r: 14, n: 1 }];
    const r = dropServiceRows(mapOf([seat('A5', 'th1')], ops), ref);
    expect(r.copied).toBe(0); expect(r.kept).toBe(2); expect(r.map.ops).toEqual(ops);
  });
  it('οι γραμμές του αρχείου με θέσεις της υπηρεσίας κρύβονται (hide), τα κελιά μένουν, η κοινή γραμμή δεν κρύβεται', () => {
    const { s, id, k, svc } = withGate();
    const ref = svcRefOf(blocksOf(s.settings, 'sven'), id)!;
    const map = mapOf([seat('A7', k), seat('B8', k), seat('A9', k), seat('B9', 'th1')]);
    const r = dropServiceRows(map, ref);
    expect(r.hidden).toEqual([{ r: 7, n: 2 }]);
    expect(r.map.ops).toEqual([{ t: 'hide', r: 7, n: 2, svc }]);
    expect(r.map.slots).toHaveLength(4);
  });
  it('τίποτα να αλλάξει = το ίδιο αντικείμενο· χάρτης που δεν διαβάζεται μένει όπως είναι', () => {
    const { s, id } = withGate();
    const ref = svcRefOf(blocksOf(s.settings, 'sven'), id)!;
    const same = mapOf([seat('A5', 'th1')]);
    expect(dropServiceRows(same, ref).map).toBe(same);
    const bad = mapOf([{ ref: 'A1', t: 'nope' }]);
    expect(dropServiceRows(bad, ref).map).toBe(bad);
    expect(dropPapers([same, mapOf([seat('A7', ref.keys[0])], undefined, { id: 'm2', done: false })], 'sven', ref)).toEqual([]);
  });
  it('μια νέα έκδοση δεν είναι υπηρεσία που φεύγει', () => {
    const { s, id } = withGate();
    const s2 = apply(s, { t: 'blockVersion', phase: 'sven', id, from: '2026-12-20' }, ctx).state;
    const v = blocksOf(s2.settings, 'sven').find((x) => x.of === id)!;
    expect(svcRefOf(blocksOf(s2.settings, 'sven'), v.id)).toBeNull();
    expect(svcRefOf(blocksOf(s2.settings, 'sven'), id)!.values).toEqual(['blk:' + id, 'blk:' + v.id]);
  });
  it('η εντολή: με rows «drop» αλλάζει και οι χάρτες του σετ (μία αλλαγή), χωρίς το πεδίο όλα όπως πριν', () => {
    const { s, id, k, svc } = withGate();
    const map = mapOf([seat('A7', k), seat('A20', 'th1')], [{ t: 'copy', r: 10, n: 1, to: 13, svc }]);
    const s0: AppState = { ...s, settings: { ...s.settings, cellMaps: [map, mapOf([seat('A7', k)], undefined, { id: 'o', phase: 'spen' })] as never } };
    const plain = apply(s0, { t: 'delBlock', phase: 'sven', id }, ctx);
    expect(plain.state.settings.cellMaps).toBe(s0.settings.cellMaps); expect(plain.text).not.toContain('έντυπο μονάδας');
    const r = apply(s0, { t: 'delBlock', phase: 'sven', id, rows: 'drop' }, ctx);
    const maps = r.state.settings.cellMaps as StoredCellMap[];
    expect(maps[0].ops).toEqual([{ t: 'hide', r: 7, n: 1, svc }]); expect(maps[0].slots.map((x) => x.ref)).toEqual(['A7', 'A19']);
    expect(maps[1]).toBe((s0.settings.cellMaps as StoredCellMap[])[1]);
    expect(r.text).toContain('έντυπο μονάδας: 1 γραμμή βγήκε, 1 γραμμή κρύφτηκε');
    // the service is deleted exactly as without the field (same blocks, same guards): one `settings` value changes, so one undo
    expect(r.state.settings.blocks).toEqual(plain.state.settings.blocks); expect(r.state.guards).toEqual(plain.state.guards);
    expect(apply(s0, { t: 'delBlock', phase: 'sven', id, rows: 'drop' }, ctx).state).toEqual(r.state);
  });
  it('rows «drop» χωρίς χάρτη, ή με το Λ/Υ μόνο του, δεν αλλάζει τίποτα', () => {
    const { s, id } = withGate();
    const a = apply(s, { t: 'delBlock', phase: 'sven', id, rows: 'drop' }, ctx); const b = apply(s, { t: 'delBlock', phase: 'sven', id }, ctx);
    expect(a.state).toEqual(b.state); expect(a.text).toBe(b.text);
  });
});
