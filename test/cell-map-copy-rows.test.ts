// Template map, «Γραμμές του εντύπου» for a new service (sim P-151, P-152, P-153): many copies in one change with one undo,
// seats and proposals for the service, the texts a copy brings along must be answered, the rows of a service that does not
// run are hidden, the totals count the new rows, and the export says when a seat of the day is not on the paper.
// Only invented names. The unit's file is never written.
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import React from 'react';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { stateOn } from '../src/core/duty/posts';
import { withBlocks } from '../src/core/model/settingsAccess';
import { blocksOf } from '../src/core/model/settingsAccess';
import type { AppState } from '../src/core/model/state';
import { asRowOps, copyAdds, MAX_GROW, type CellMap, type MapSlot, type RowOp } from '../src/core/excel-in/cellMap';
import { copyPlan } from '../src/core/excel-in/cellMapCopy';
import { backOp, mapServices, opsCount, shiftSlots } from '../src/core/excel-in/cellMapEdit';
import { oldCells, oldIndex } from '../src/core/excel-in/cellMapOld';
import { copiedRows, copyInfo } from '../src/core/excel-in/cellMapShift';
import { skippedOnDay, skipCountOf, skipWarning } from '../src/core/excel-in/cellMapSkip';
import { applySlots, seeSkip, skipSeats } from '../src/renderer/features/cell-map/model/draft';
import { cellMapsOf } from '../src/core/excel-in/cellMapRead';
import { fillWithMap } from '../src/main/shared/forms/cellFill';
import { applyRowOps, rowOpsRun } from '../src/main/shared/forms/cellEdit';
import { Workbook } from '../src/main/shared/excel/xlsx';
import { RowsBox, opsText, type RowsProps } from '../src/renderer/features/cell-map';
import { RealPreview } from '../src/renderer/widgets/real-preview';
import { pvLine } from '../src/renderer/pages/guard/ui/FrouraPv';
import type { FormPv } from '../src/shared/api';
import { afterRowOp, afterRowUndo, rowOpToast } from '../src/renderer/features/cell-map/model/rows';

const D1 = '2026-11-16';
let seq = 0;
const ctx: Ctx = { today: D1, newId: () => 'u' + ++seq };
/** The unit: phase ΣΠΕΝ, the day filled; the service «Μαγειρεία» (blk:mg) runs only from 2026-12-01. */
function unit(from?: string): AppState {
  let s = fakeState(60);
  s = { ...s, settings: { ...s.settings, phase: 'spen' } };
  s = apply(s, { t: 'autofill', date: D1 }, ctx).state;
  if (!from) return s;
  const blocks = (blocksOf(s.settings, 'spen') || []).map((b) => (b.id === 'mg' ? { ...b, from } : b));
  return { ...s, settings: withBlocks(s.settings, 'spen', blocks) };
}

/** A form: rows 4-8 are fixed lines, row 9 is the line of the driver (label, number, name, hours), row 10 the total. */
async function form(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('ΚΥ');
  ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ';
  for (let r = 4; r <= 8; r++) ws.getCell(r, 3).value = 'ΣΤΡ ΞΕΝΟΣ ' + r + 'Ο';
  ws.getCell('A9').value = 'ΟΔΗΓΟΣ ΥΠΗΡΕΣΙΑΣ';
  ws.getCell('B9').value = '1';
  ws.getCell('C9').value = 'ΣΤΡ ΛΑΜΠΡΟΥ Α.';
  ws.getCell('D9').value = '13:00 - 13:00';
  ws.getCell('A10').value = 'ΣΥΝΟΛΟ ΥΠΗΡΕΣΙΩΝ';
  ws.getCell('C10').value = { formula: 'COUNTA(C4:C9)', result: 6 };
  ws.getCell('E10').value = { formula: 'C9+1', result: 2 };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const copy5: RowOp = { t: 'copy', r: 9, n: 1, to: 9, times: 5, svc: 'blk:mg' };
const grid = async (buf: Buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet('ΚΥ')!;
  const v: Record<string, string> = {};
  const fx: Record<string, string> = {};
  ws.eachRow({ includeEmpty: false }, (row) =>
    row.eachCell({ includeEmpty: false }, (c) => {
      if (c.formula) fx[c.address] = c.formula;
      else if (c.value != null && c.value !== '') v[c.address] = String(c.value);
    }),
  );
  return { v, fx };
};
const sheetOf = (v: Record<string, string>) => ({ name: 'ΚΥ', texts: v, fx: [] as string[] });
const map = (ops: RowOp[], slots: MapSlot[], extra: Partial<CellMap> = {}): CellMap => ({
  id: 'm',
  kind: 'services',
  phase: 'spen',
  name: 'x',
  sheet: 'ΚΥ',
  hash: 'h',
  done: true,
  slots,
  ops,
  ...extra,
});

describe('2b: «Πόσες φορές» = ένα αντίγραφο, μία αναίρεση', () => {
  it('5 αντίγραφα μιας γραμμής κάτω από τον εαυτό της: 5 νέες γραμμές με τα κείμενα της γραμμής', async () => {
    const out = await rowOpsRun(await form(), 'ΚΥ', [copy5]);
    const a = await grid(out.buf);
    for (const r of [10, 11, 12, 13, 14])
      expect([a.v['A' + r], a.v['B' + r], a.v['D' + r]]).toEqual(['ΟΔΗΓΟΣ ΥΠΗΡΕΣΙΑΣ', '1', '13:00 - 13:00']);
    expect(a.v.A15).toBe('ΣΥΝΟΛΟ ΥΠΗΡΕΣΙΑΣ'.replace('ΥΠΗΡΕΣΙΑΣ', 'ΥΠΗΡΕΣΙΩΝ'));
    expect(opsText([copy5])).toBe('μπήκαν 5 γραμμές');
    expect(opsCount([copy5])).toEqual({ del: 0, add: 5 });
    expect(copyAdds(copy5)).toBe(5);
  });
  it('ένα μπλοκ 2 γραμμών 3 φορές: 6 νέες γραμμές, η τρίτη φορά είναι το block 2', () => {
    const op: RowOp = { t: 'copy', r: 4, n: 2, to: 9, times: 3 };
    expect(copyAdds(op)).toBe(6);
    const info = copyInfo([op]);
    expect([...info.keys()]).toEqual([10, 11, 12, 13, 14, 15]);
    expect(info.get(14)).toMatchObject({ src: 4, block: 2, ask: true });
    expect([...copiedRows([op])].sort((a, b) => a - b)).toEqual([10, 11, 12, 13, 14, 15]);
  });
  it('μία αναίρεση βγάζει και τις 5 γραμμές και τα κελιά τους', () => {
    const d = {
      slots: [{ ref: 'C9', t: 'seat', k: 'x', part: 'name' }] as MapSlot[],
      props: [],
      skip: ['mg1', 'mg2'],
      ops: [] as RowOp[],
    };
    const plan = {
      slots: [{ ref: 'C10', t: 'seat', k: 'mg1', part: 'name' }] as MapSlot[],
      props: [{ ref: 'A10', t: 'text', text: 'ΜΑΓΕΙΡΕΙΑ' }] as MapSlot[],
    };
    const done = afterRowOp(d, copy5, plan);
    expect(done.ops).toEqual([copy5]);
    expect(done.slots.map((x) => x.ref)).toEqual(['C9', 'C10']);
    expect(done.skip).toEqual(['mg2']);
    expect(backOp(copy5)).toEqual({ t: 'del', r: 10, n: 5 });
    const back = afterRowUndo(done, { slots: [], props: [], skip: d.skip });
    expect(back.ops).toEqual([]);
    expect(back.slots.map((x) => x.ref)).toEqual(['C9']);
    expect(back.props).toEqual([]);
    expect([...back.skip].sort()).toEqual(['mg1', 'mg2']);
    expect(rowOpToast(copy5 as never, 0)).toContain('Μπήκαν 5 αντίγραφα κάτω από τη γραμμή 9: οι γραμμές 10–14');
  });
  it('ένας χάρτης χωρίς τα νέα πεδία διαβάζεται όπως πριν· με τα πεδία, και λάθος τιμές τον κάνουν άχρηστο', () => {
    const old = [{ t: 'copy', r: 9, n: 2, to: 10 }];
    expect(asRowOps(old)).toEqual(old);
    expect(asRowOps([copy5])).toEqual([copy5]);
    expect(asRowOps([{ ...copy5, times: MAX_GROW + 1 }])).toBeNull();
    expect(asRowOps([{ ...copy5, times: 0 }])).toBeNull();
    expect(asRowOps([{ ...copy5, svc: '' }])).toBeNull();
    expect(asRowOps([{ t: 'copy', r: 9, n: 100, to: 9, times: 8 }])).toBeNull();
  });
});

describe('2b: θέσεις και προτάσεις για την υπηρεσία', () => {
  it('οι θέσεις 1…5 της υπηρεσίας μπαίνουν στα ονόματα των νέων γραμμών και τα κείμενα παίρνουν προτάσεις', async () => {
    const s = unit();
    const svcs = mapServices(s, 'spen');
    const out = await rowOpsRun(await form(), 'ΚΥ', [copy5]);
    const a = await grid(out.buf);
    const slots: MapSlot[] = shiftSlots([{ ref: 'C9', t: 'seat', k: 'th1', part: 'name' }], copy5);
    const plan = copyPlan(copy5, slots, a.v, svcs, (k) => '06:00 - 14:00' + k);
    expect(plan.slots.map((x) => [x.ref, x.t === 'seat' && x.k])).toEqual([
      ['C10', 'mg1'],
      ['C11', 'mg2'],
      ['C12', 'mg3'],
      ['C13', 'mg4'],
      ['C14', 'mg5'],
    ]);
    const prop = (ref: string) => plan.props.find((x) => x.ref === ref);
    expect(prop('A10')).toMatchObject({ t: 'text', text: 'ΜΑΓΕΙΡΕΙΑ' });
    expect(prop('B10')).toMatchObject({ text: '1' });
    expect(prop('B14')).toMatchObject({ text: '5' });
    expect(prop('D12')).toMatchObject({ text: '06:00 - 14:00mg3' });
    // the name cells have their seat cell: no proposal there
    expect(plan.props.some((x) => x.ref === 'C10')).toBe(false);
  });
  it('μια υπηρεσία με λιγότερες θέσεις από τις φορές: οι γραμμές χωρίς θέση δεν παίρνουν κελί ονόματος', async () => {
    const s = unit();
    const op: RowOp = { ...copy5, svc: 'blk:tae' };
    const a = await grid((await rowOpsRun(await form(), 'ΚΥ', [op])).buf);
    const plan = copyPlan(
      op,
      [{ ref: 'C9', t: 'seat', k: 'th1', part: 'name' }],
      a.v,
      mapServices(s, 'spen'),
      () => undefined,
    );
    expect(plan.slots.map((x) => x.ref)).toEqual(['C10']);
    // no hours known: the hours text gets no proposal and stays orange
    expect(plan.props.some((x) => x.ref === 'D10')).toBe(false);
  });
  it('κείμενο που αντιγράφηκε χωρίς απάντηση είναι πορτοκαλί, και με απάντηση (πρόταση, κελί, «Μένει») φεύγει', async () => {
    const s = unit();
    const a = await grid((await rowOpsRun(await form(), 'ΚΥ', [copy5])).buf);
    const base = { main: 'ΚΥ', slots: [] as MapSlot[], ops: [copy5] };
    const asked = oldCells([sheetOf(a.v)], base, oldIndex(s)).filter((c) => c.why === 'copy');
    expect(asked.map((c) => c.ref).slice(0, 4)).toEqual(['A10', 'B10', 'C10', 'D10']);
    expect(asked).toHaveLength(20);
    expect(asked[0].prop).toMatchObject({ t: 'text', text: '' });
    // the same copy without «Για την υπηρεσία» is asked too: `times` marks a new-style copy
    const plain: RowOp = { t: 'copy', r: 9, n: 1, to: 9, times: 1 };
    expect(
      oldCells(
        [sheetOf((await grid((await rowOpsRun(await form(), 'ΚΥ', [plain])).buf)).v)],
        { ...base, ops: [plain] },
        oldIndex(s),
      ).filter((c) => c.why === 'copy').length,
    ).toBeGreaterThan(0);
    // answers: a proposal (slot), «Άδειο κελί» (slot) and «Μένει όπως είναι» (keep)
    const slots: MapSlot[] = [
      { ref: 'A10', t: 'text', text: 'ΜΑΓΕΙΡΕΙΑ' },
      { ref: 'B10', t: 'text', text: '' },
      { ref: 'C10', t: 'seat', k: 'mg1', part: 'name' },
    ];
    const left = oldCells([sheetOf(a.v)], { ...base, slots, keep: ['D10'] }, oldIndex(s)).filter(
      (c) => c.why === 'copy' && c.ref.endsWith('10'),
    );
    expect(left).toEqual([]);
  });
  it('ένα αντίγραφο ενός παλιού χάρτη (χωρίς times και svc) δεν ρωτά για τα κείμενά του', async () => {
    const s = unit();
    const legacy: RowOp = { t: 'copy', r: 9, n: 1, to: 9 };
    const a = await grid((await rowOpsRun(await form(), 'ΚΥ', [legacy])).buf);
    expect(
      oldCells([sheetOf(a.v)], { main: 'ΚΥ', slots: [], ops: [legacy] }, oldIndex(s)).filter((c) => c.why === 'copy'),
    ).toEqual([]);
  });
  it('τα κουμπιά: «Πόσες φορές», «Για την υπηρεσία» και το αντίγραφο που περιμένει στο RowsBox', () => {
    const rows: RowsProps = {
      ops: [],
      clip: { r: 9, n: 1 },
      busy: false,
      onClip() {},
      onOp() {},
      onUndo() {},
      times: 5,
      onTimes() {},
      svc: 'blk:mg',
      onSvc() {},
      svcs: mapServices(unit(), 'spen'),
      onWant() {},
    };
    const html = renderToString(React.createElement(RowsBox, { refs: ['C9'], rows }));
    expect(html).toContain('Πόσες φορές');
    expect(html).toContain('Για την υπηρεσία');
    expect(html).toContain('Μαγειρεία');
    // the Εξοδούχοι file keeps the plain copy
    expect(renderToString(React.createElement(RowsBox, { refs: ['C9'], rows, outs: true }))).not.toContain(
      'Πόσες φορές',
    );
  });
});

describe('2b: οι γραμμές της υπηρεσίας κρύβονται τη μέρα που δεν λειτουργεί', () => {
  const slots: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ' }];
  it('χωρίς θέσεις εκείνη τη μέρα οι νέες γραμμές είναι κρυφές (δεν σβήνονται)· τη μέρα με θέσεις φαίνονται· οι παλιές γραμμές μένουν', async () => {
    const s = unit('2026-12-01');
    const m = map([copy5], slots);
    const day1 = await fillWithMap(await form(), stateOn(s, 'spen', '2026-11-16'), '2026-11-16', m);
    const w1 = await Workbook.open(day1.data);
    const ws1 = await w1.sheet('ΚΥ');
    expect([10, 11, 12, 13, 14].map((r) => ws1.rowHidden(r))).toEqual([true, true, true, true, true]);
    expect([4, 8, 9, 15].map((r) => ws1.rowHidden(r))).toEqual([false, false, false, false]);
    expect((await grid(day1.data)).v.A15).toBe('ΣΥΝΟΛΟ ΥΠΗΡΕΣΙΩΝ');
    const day2 = await fillWithMap(await form(), stateOn(s, 'spen', '2026-12-02'), '2026-12-02', m);
    const ws2 = await (await Workbook.open(day2.data)).sheet('ΚΥ');
    expect([10, 11, 12, 13, 14].map((r) => ws2.rowHidden(r))).toEqual([false, false, false, false, false]);
  });
  it('P-200: η αλλαγή «hide» κρύβει τις υπάρχουσες γραμμές της υπηρεσίας μόνο τη μέρα που δεν έχει θέσεις· δεν σβήνει τίποτα', async () => {
    const s = unit('2026-12-01');
    const hide: RowOp = { t: 'hide', r: 4, n: 2, svc: 'blk:mg' };
    const m = map([hide], slots);
    const idle = await fillWithMap(await form(), stateOn(s, 'spen', '2026-11-16'), '2026-11-16', m);
    const ws1 = await (await Workbook.open(idle.data)).sheet('ΚΥ');
    expect([4, 5].map((r) => ws1.rowHidden(r))).toEqual([true, true]);
    expect([3, 6, 9].map((r) => ws1.rowHidden(r))).toEqual([false, false, false]);
    expect((await grid(idle.data)).v.A10).toBe('ΣΥΝΟΛΟ ΥΠΗΡΕΣΙΩΝ');
    const busy = await fillWithMap(await form(), stateOn(s, 'spen', '2026-12-02'), '2026-12-02', m);
    const ws2 = await (await Workbook.open(busy.data)).sheet('ΚΥ');
    expect([4, 5].map((r) => ws2.rowHidden(r))).toEqual([false, false]);
  });
  it('ένα αντίγραφο χωρίς υπηρεσία δεν κρύβεται ποτέ', async () => {
    const s = unit('2026-12-01');
    const plain: RowOp = { t: 'copy', r: 9, n: 1, to: 9, times: 2 };
    const out = await fillWithMap(await form(), stateOn(s, 'spen', '2026-11-16'), '2026-11-16', map([plain], slots));
    const ws = await (await Workbook.open(out.data)).sheet('ΚΥ');
    expect([10, 11].map((r) => ws.rowHidden(r))).toEqual([false, false]);
  });
});

describe('2c: τα σύνολα μετρούν τις νέες γραμμές', () => {
  it('το COUNTA(C4:C9) που τελειώνει στη γραμμή του αντιγράφου μεγαλώνει· ό,τι άλλο μετρά τη γραμμή πάει στις σημειώσεις', async () => {
    const wb = await Workbook.open(await form());
    const notes = await applyRowOps(wb, 'ΚΥ', [copy5]);
    const a = await grid(await wb.save());
    expect(a.fx.C15).toBe('COUNTA(C4:C14)');
    // =C9+1 reads the row the copy went below: the app does not change it, the user sees it
    expect(notes).toEqual(['E15']);
    expect(a.fx.E15).toBe('C9+1');
  });
  it('μια περιοχή που περνά πάνω από τη γραμμή μεγαλώνει μόνη της και δεν γίνεται σημείωση· περιοχή που δεν τελειώνει εκεί μένει', async () => {
    const buf = await form();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.getWorksheet('ΚΥ')!;
    ws.getCell('G10').value = { formula: 'SUM(C4:C10)', result: 0 };
    ws.getCell('H10').value = { formula: 'COUNTA(C4:C8)', result: 0 };
    ws.getCell('I10').value = { formula: 'COUNTA(Άλλο!C4:C9)', result: 0 };
    const w = await Workbook.open(Buffer.from(await wb.xlsx.writeBuffer()));
    const notes = await applyRowOps(w, 'ΚΥ', [{ t: 'copy', r: 9, n: 1, to: 9, times: 2 }]);
    const a = await grid(await w.save());
    expect(a.fx.G12).toBe('SUM(C4:C12)');
    expect(a.fx.H12).toBe('COUNTA(C4:C8)');
    expect(a.fx.I12).toBe('COUNTA(Άλλο!C4:C9)');
    expect(notes).toEqual(['E12']);
  });
});

describe('2a: θέση της μέρας που δεν είναι στο χαρτί', () => {
  const skipMap = (skip: string[]) => map([], [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ' }], { skip });
  it('θέση με άτομο στο skip: προειδοποίηση με τις θέσεις και τη φράση του χάρτη', async () => {
    const s = unit();
    const seats = ['mg1', 'mg2', 'mg3', 'mg4', 'mg5'];
    const filled = seats.filter((k) => s.guards[D1]?.[k] != null);
    expect(filled.length).toBeGreaterThan(0);
    const out = await fillWithMap(await form(), s, D1, skipMap(seats));
    const line = out.warnings.find((w) => w.includes('δεν είναι στο χαρτί'))!;
    const n = filled.length;
    expect(
      line.startsWith((n === 1 ? '1 θέση της μέρας' : n + ' θέσεις της μέρας') + ' δεν είναι στο χαρτί: Μαγειρεία '),
    ).toBe(true);
    expect(
      line.endsWith(
        'Στον χάρτη είπες «Δεν μπαίνουν σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.',
      ),
    ).toBe(true);
    expect(skipCountOf(out.warnings)).toBe(n);
  });
  it('μία θέση: «1 θέση της μέρας…»· χωρίς άτομο στη θέση δεν υπάρχει προειδοποίηση', async () => {
    let s = unit();
    const { mg2: _gone, ...seats } = s.guards[D1] || {};
    s = { ...s, guards: { ...s.guards, [D1]: { ...seats, mg1: seats.mg1 ?? s.people[0].id } } };
    const one = skippedOnDay(s, D1, skipMap(['mg2']));
    expect(one).toEqual([]);
    expect(skipWarning(skippedOnDay(s, D1, skipMap(['mg1'])))).toBe(
      '1 θέση της μέρας δεν είναι στο χαρτί: Μαγειρεία 1ος. Στον χάρτη είπες «Δεν μπαίνουν σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.',
    );
    const none = await fillWithMap(await form(), s, D1, skipMap(['mg2']));
    expect(skipCountOf(none.warnings)).toBe(0);
    // a seat that has its own name cell is not «not on the paper»
    const withCell = map([], [{ ref: 'C4', t: 'seat', k: 'mg1', part: 'name' }], { skip: ['mg1'] });
    expect(skippedOnDay(s, D1, withCell)).toEqual([]);
  });
});

describe('2a: «Σωστό, δεν μπαίνουν ποτέ» (skipSeen)', () => {
  const seenMap = (skip: string[], skipSeen?: string[]) =>
    map([], [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ' }], { skip, ...(skipSeen ? { skipSeen } : {}) });
  it('θέση με άτομο που είναι στο skipSeen: καμία προειδοποίηση· η άλλη θέση προειδοποιεί ακόμα', async () => {
    const s = unit();
    const filled = ['mg1', 'mg2', 'mg3', 'mg4', 'mg5'].filter((k) => s.guards[D1]?.[k] != null);
    expect(filled.length).toBeGreaterThan(1);
    const all = await fillWithMap(await form(), s, D1, seenMap(filled, filled));
    expect(skipCountOf(all.warnings)).toBe(0);
    const part = await fillWithMap(await form(), s, D1, seenMap(filled, [filled[0]]));
    expect(skipCountOf(part.warnings)).toBe(filled.length - 1);
    expect(skippedOnDay(s, D1, seenMap(filled, []))).toHaveLength(1);
  });
  it('ο αναγνώστης: χωρίς skipSeen όπως πριν· κλειδί που δεν είναι στο skip φεύγει', () => {
    const base = { ...seenMap(['mg1', 'mg2']), done: true };
    const read = (extra: object) => cellMapsOf({ cellMaps: [{ ...base, ...extra }] })[0];
    expect(read({}).skipSeen).toBeUndefined();
    expect(read({ skipSeen: ['mg1'] }).skipSeen).toEqual(['mg1']);
    expect(read({ skipSeen: ['mg1', 'zz', 7] }).skipSeen).toEqual(['mg1']);
    expect(read({ skipSeen: ['zz'] }).skipSeen).toBeUndefined();
  });
  it('το προσχέδιο: «Σωστό, δεν μπαίνουν ποτέ» το βάζει· «Μπαίνει» ή κελί το βγάζει από skip και skipSeen', () => {
    const d = { slots: [], props: [], skip: ['mg1', 'mg2'] };
    const a = seeSkip(d, ['mg1', 'zz']);
    expect(a.skipSeen).toEqual(['mg1']);
    expect(skipSeats(a, ['mg1'], false)).toMatchObject({ skip: ['mg2'], skipSeen: [] });
    const b = applySlots(a, [{ ref: 'C4', t: 'seat', k: 'mg1', part: 'name' }]);
    expect(b).toMatchObject({ skip: ['mg2'], skipSeen: [] });
  });
});

describe('2a: «Δες το χαρτί» και η προεπισκόπηση', () => {
  it('η γραμμή πάνω από το χαρτί δεν λέει «Πλήρης» όταν θέσεις της μέρας δεν είναι στο χαρτί', () => {
    expect(pvLine([], 0)).toBe('✓ Πλήρης');
    expect(pvLine([], 5)).toBe('⚠ 5 θέσεις της μέρας δεν είναι στο χαρτί');
    expect(pvLine([], 1)).toBe('⚠ 1 θέση της μέρας δεν είναι στο χαρτί');
    expect(pvLine([{ label: 'Θ1α' }], 2)).toBe(
      '⚠ 1 κενή · Θ1α (ροζ στην οθόνη, κενές και στο Excel) · ⚠ 2 θέσεις της μέρας δεν είναι στο χαρτί',
    );
    expect(pvLine([{ label: 'Θ1α' }, { label: 'Θ2α' }], 0)).toContain('2 κενές');
  });
  it('η προεπισκόπηση δείχνει «Άνοιξε τον χάρτη…» μόνο όταν η απάντηση του main το δίνει', () => {
    const pv: FormPv = {
      css: '',
      warnings: ['5 θέσεις της μέρας δεν είναι στο χαρτί: Μαγειρεία 1ος.'],
      marks: [],
      ms: 1,
      sheets: [{ name: 'Φ', pages: 1, html: '<div class="pg"></div>' }],
    };
    const show = (x: FormPv) =>
      renderToString(React.createElement(RealPreview as never, { req: { kind: 'froura', date: D1 }, initial: x }));
    expect(show(pv)).not.toContain('Άνοιξε τον χάρτη');
    expect(show({ ...pv, offPaper: 5, mapOpen: { form: 'froura', file: 'x.xlsx' } })).toContain('Άνοιξε τον χάρτη…');
  });
});
