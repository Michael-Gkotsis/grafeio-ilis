// biome-ignore-all format: dense test code, like the other cell-map tests
// PG.2 (Michael 17/12, mockup C4): «Έντονα γράμματα» of a combination cell. Values by hand, fake names only.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { cellMapsOf, mapValues, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { asComboFields, comboProps, storedMap } from '../src/core/excel-in/cellMapCombo';
import { comboOfSlot, comboSlot } from '../src/renderer/features/cell-map/model/combo';
import type { AppState } from '../src/core/model/state';

const D = '2026-11-16';
const s: AppState = fakeState(40);
const map = (slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots, ...more });
const seat = (ref: string, k: string, more: object = {}): MapSlot => ({ ref, t: 'seat', k, part: 'who', ...more }) as MapSlot;
const combo = { parts: ['rank', 'last'], fmt: '{1} {2}' };

describe('bold: stored, read, kept', () => {
  it('asComboFields reads bold only as true; storedMap keeps it with part combo', () => {
    expect(asComboFields({ parts: ['rank'], bold: true })).toEqual({ parts: ['rank'], bold: true });
    expect(asComboFields({ parts: ['rank'], bold: 'yes' })).toEqual({ parts: ['rank'] });
    expect(storedMap(map([seat('B5', 'th1', { ...combo, bold: true })])).slots[0]).toMatchObject({ part: 'combo', bold: true });
  });
  it('the reader keeps bold on seat and list cells; an older version refuses a map with it (part combo)', () => {
    const read = (slots: object[]) => cellMapsOf({ cellMaps: [{ ...map([]), slots: storedMap(map(slots as MapSlot[])).slots }] })[0].slots;
    expect(read([seat('B5', 'th1', { ...combo, bold: true })])[0]).toMatchObject({ parts: ['rank', 'last'], bold: true });
    expect(read([{ ref: 'B6', t: 'list', state: 'st:NOS', i: 0, part: 'who', ...combo, bold: true }])[0]).toMatchObject({ bold: true });
    expect(storedMap(map([seat('B5', 'th1', { ...combo, bold: true })])).slots[0]).toMatchObject({ part: 'combo' });   // a part the old reader does not know
    expect(read([seat('B5', 'th1')])[0]).not.toHaveProperty('bold');
  });
  it('the panel: a combination keeps bold in the cell and comes back from it', () => {
    const cell = comboSlot(seat('B5', 'th1'), { parts: ['rank', 'last'], init: false, bold: true });
    expect(cell).toMatchObject({ bold: true }); expect(comboOfSlot(cell)).toMatchObject({ bold: true });
    expect(comboOfSlot(comboSlot(seat('B5', 'th1'), { parts: ['rank'], init: false }))).not.toHaveProperty('bold');
  });
  it('the proposals of the column take bold', () => {
    const put = seat('B5', 'th1', { ...combo, bold: true });
    expect(comboProps([seat('B6', 'th2')], [put])[0]).toMatchObject({ ref: 'B6', bold: true });
  });
  it('mapValues marks bold only for a cell with a value', () => {
    const v = mapValues({ ...s, guards: { [D]: { th1: s.people[0].id } } }, D, map([seat('B5', 'th1', { ...combo, bold: true }), seat('B6', 'th2', { ...combo, bold: true }), seat('B7', 'th1', combo)]));
    expect(v[0]).toMatchObject({ bold: true }); expect(v[1].value).toBeNull(); expect(v[1]).not.toHaveProperty('bold'); expect(v[2]).not.toHaveProperty('bold');
  });
});

describe('bold: the export', () => {
  it('only the bold cell changes its font; every other font property and cell stays', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getColumn(2).width = 60;   // wide: the writer shrinks letters of a text that does not fit, bold or not
    for (const ref of ['B5', 'B6', 'B7']) ws.getCell(ref).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF1F4E79' } };
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const st: AppState = { ...s, guards: { [D]: { th1: s.people[0].id, th2: s.people[1].id } } };
    const slots = [seat('B5', 'th1', { ...combo, bold: true }), seat('B6', 'th2', combo), seat('B7', 'th1', {})];
    const r = await fillWithMap(buf, st, D, map(slots, { hash: tplHash(buf) }));
    const out = new ExcelJS.Workbook(); await out.xlsx.load(r.data as unknown as ArrayBuffer); const o = out.getWorksheet('Φ')!;
    expect(o.getCell('B5').font).toMatchObject({ bold: true, name: 'Arial', size: 9, italic: true, color: { argb: 'FF1F4E79' } });
    for (const ref of ['B6', 'B7']) { expect(o.getCell(ref).font.bold).toBeFalsy(); expect(o.getCell(ref).font).toMatchObject({ name: 'Arial', size: 9, italic: true }); }
    expect(String(o.getCell('B5').value)).not.toBe('');
  });
  it('a map without bold gives the same cells and the same fonts as the plain seat cell', async () => {
    const wb = new ExcelJS.Workbook(); wb.addWorksheet('Φ').getCell('B5').font = { name: 'Arial', size: 9 };
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const st: AppState = { ...s, guards: { [D]: { th1: s.people[0].id } } };
    const a = await fillWithMap(buf, st, D, map([seat('B5', 'th1', combo)], { hash: tplHash(buf) }));
    const b = await fillWithMap(buf, st, D, map([seat('B5', 'th1', { ...combo, bold: undefined })], { hash: tplHash(buf) }));
    expect(Buffer.compare(a.data, b.data)).toBe(0);
    const out = new ExcelJS.Workbook(); await out.xlsx.load(a.data as unknown as ArrayBuffer);
    expect(out.getWorksheet('Φ')!.getCell('B5').font.bold).toBeFalsy();
  });
});
