// biome-ignore-all format: dense test code, like the other cell-map tests
// PC.3 (Michael 15/12, mockup C6): ONE list of a unit's form fed by MANY states («ΝΟΣΟΚΟΜΕΙΟ-ΕΥ»). Fake names only.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { growLists } from '../src/main/shared/forms/cellListGrow';
import { mapModelOf } from '../src/main/cellMapModel';
import { cellMapsOf, listCells, listRank, mapValues, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { isListState, keyStates, listKey, listLabel, listRows } from '../src/core/excel-in/cellMapLists';
import { headStates, moveState, multiPlan, pickStates, readSource, sourceFields, storedMulti } from '../src/core/excel-in/cellMapMulti';
import { storedMap } from '../src/core/excel-in/cellMapCombo';
import { listSlots, listSums, liveGrow } from '../src/core/excel-in/cellMapEdit';
import { handleSetCellMap } from '../src/core/commands/handlers/cellMap';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';

const D = '2026-11-16';
const st = (pid: number, type: Status['type'], from = D, to = D, open?: boolean): Status => ({ id: 's' + pid + type, pid, type, from, to, ...(open ? { open: true } : {}) } as Status);
// people 5 (nos), 2 (nos + ey is impossible: nos is an absence that hides the ey), 9 (ey), 3 (ey + ea: in both), 7 (ea). `s.people` order = id order.
const world = (): AppState => ({ ...fakeState(40), statuses: [st(5, 'NOS', '2026-11-10', '2026-11-20'), st(9, 'EY', '2026-11-14', '2026-11-18'), st(3, 'EY', '2026-11-15', '2026-11-16'), st(3, 'EA', '2026-11-15', '2026-11-30'), st(7, 'EA', '2026-11-12', '2026-11-22'), st(2, 'NOS', '2026-11-16', '2026-11-16')] });
const cell = (ref: string, i: number, part: string, more: object = {}): MapSlot => ({ ref, t: 'list', state: 'st:NOS', i, part, ...more }) as MapSlot;
const MULTI = { more: ['st:EY'] };
const map = (slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots, ...more });
const names = (s: AppState, key: string) => listRows(s, D, key).map((r) => r.p.id);

describe('storage: one state is the map of today, many states are refused by an older version', () => {
  const one = map([cell('B19', 0, 'name'), cell('C19', 0, 'from')]);
  it('ONE state ticked: the saved map is the very same map (no new field, no change of the state)', () => {
    expect(storedMulti(one)).toBe(one);
    expect(sourceFields(['st:NOS'], true, true)).toEqual({ state: 'st:NOS' });   // mix and tag mean nothing for one state
    expect(listSlots([], ['B19'], 'st:NOS', 'name', sourceFields(['st:NOS'], false, false))).toEqual([cell('B19', 0, 'name')]);
    const s = { ...fakeState(5), settings: { ...fakeState(5).settings, cellMaps: [] } };
    const done = handleSetCellMap(s, { t: 'setCellMap', map: one as never, text: 'x' } as never).state.settings.cellMaps![0];
    expect(done).toEqual(storedMap(cellMapsOf({ cellMaps: [one as never] })[0]));
    expect(JSON.stringify(done)).not.toContain('multi:');
  });
  it('two states: the cell keeps `state` = the first and `more`; the SAVED cell has an unknown source, so an older reader refuses the map', () => {
    const m = map([cell('B19', 0, 'name', { ...MULTI, mix: true, tag: true })]);
    const stored = storedMulti(m);
    const raw = stored.slots[0] as unknown as { state: string; more: string[] };
    expect(raw.state).toBe('multi:st:NOS'); expect(raw.more).toEqual(['st:EY']);
    expect(isListState(raw.state)).toBe(false);   // what a version before PC.3 checks: it drops the whole map
    expect(cellMapsOf({ cellMaps: [stored as never] })[0].slots).toEqual(m.slots);   // this version reads it back to the plain first state
    expect(cellMapsOf({ cellMaps: [m as never] })[0].slots).toEqual(m.slots);   // and the in-memory form too
    const s = fakeState(5); const done = handleSetCellMap(s, { t: 'setCellMap', map: m as never, text: 'x' } as never).state.settings.cellMaps![0] as unknown as CellMap;
    expect((done.slots[0] as { state: string }).state).toBe('multi:st:NOS');
  });
  it('the reader: a stored many-state cell with no list, a source it does not know, a repeat or too many = the map is not used', () => {
    const bad = (x: Record<string, unknown>) => readSource({ state: 'st:NOS', ...x });
    expect(bad({ state: 'multi:st:NOS' })).toBeNull(); expect(bad({ more: [] })).toBeNull(); expect(bad({ more: ['st:XX'] })).toBeNull();
    expect(bad({ more: ['st:NOS'] })).toBeNull(); expect(bad({ more: 'st:EY' })).toBeNull();
    expect(bad({ more: ['st:EY', 'st:EA', 'st:EO', 'st:STEP', 'st:PUN', 'st:SICK'] })).toBeNull();
    expect(bad({ more: ['st:EY'], mix: 'yes', tag: 1 })).toEqual({ state: 'st:NOS', fields: { more: ['st:EY'] } });   // a flag that is not `true` is off
    expect(bad({})).toEqual({ state: 'st:NOS', fields: {} });
    expect(cellMapsOf({ cellMaps: [map([cell('B1', 0, 'name', { more: ['st:ZZ'] })]) as never] })).toEqual([]);
  });
});

describe('who goes in, in which order', () => {
  const s = world();
  it('state by state (default): the first state, then the second; a man once, in his first state', () => {
    // NOS = 5, 2; EY = 9, 3; EA = 7, 3
    expect(names(s, 'st:NOS+st:EY')).toEqual(names(s, 'st:NOS').concat(names(s, 'st:EY')));
    const ey = names(s, 'st:EY+st:EA'), ea = names(s, 'st:EA');
    expect(ey.filter((id) => id === 3)).toHaveLength(1);   // 3 is in EY and EA: once
    expect(ey).toEqual([...names(s, 'st:EY'), ...ea.filter((id) => id !== 3)]);
    // the first state wins: with the order turned round he is in EA
    const rows = listRows(s, D, 'st:EA+st:EY'); expect(rows.find((r) => r.p.id === 3)!.src).toBe('st:EA');
    expect(listRows(s, D, 'st:EY+st:EA').find((r) => r.p.id === 3)!.src).toBe('st:EY');
  });
  it('«σειρά Δυναμολογίου» (`~mix`): all together in the order of the people list', () => {
    const mixed = names(s, 'st:EY+st:EA~mix'); expect(mixed).toEqual([3, 7, 9]);
    expect(names(s, 'st:EY+st:EA')).toEqual([9, 3, 7]);   // by state: EY (by last name), then EA
    expect(names(s, 'st:NOS+st:EY~mix')).toEqual([2, 3, 5, 9]);
  });
  it('«Από» and «Έως» are the days of the state each man came from, the tag is the code of that status', () => {
    const rows = listRows(s, D, 'st:NOS+st:EY+st:EA');
    const row = (id: number) => rows.find((r) => r.p.id === id)!;
    expect(row(5)).toMatchObject({ from: '10/11/2026', to: '20/11/2026', code: 'ΝΟΣ', src: 'st:NOS' });
    expect(row(9)).toMatchObject({ from: '14/11/2026', to: '18/11/2026', code: 'Ε.Υ', src: 'st:EY' });
    expect(row(3)).toMatchObject({ from: '15/11/2026', to: '16/11/2026', code: 'Ε.Υ' });   // his EY, not his EA that ends later
    expect(row(7)).toMatchObject({ to: '22/11/2026', code: 'Ε.Α', src: 'st:EA' });
  });
  it('a list of ONE state is as before (no code, no source)', () => {
    expect(listRows(s, D, 'st:NOS').every((r) => r.code === undefined && r.src === undefined)).toBe(true);
    expect(listLabel('st:NOS+st:EY~mix')).toBe('Νοσοκομείο + Ε.Υ (ελεύθεροι υπηρεσίας)'); expect(keyStates('st:NOS+st:EY~mix')).toEqual(['st:NOS', 'st:EY']);
  });
  it('mapValues: the cells take the people of the list in order; the tag follows the name; «Από» comes from the right status', () => {
    const slots = [0, 1, 2, 3].flatMap((i) => [cell('B' + (19 + i), i, 'last', { ...MULTI, tag: true }), cell('C' + (19 + i), i, 'from', MULTI)]);
    const got = mapValues(s, D, map(slots)); const by = (ref: string) => got.find((x) => x.ref === ref)!.value;
    const who = listRows(s, D, 'st:NOS+st:EY');
    expect(who).toHaveLength(4);
    who.forEach((row, i) => { expect(by('B' + (19 + i))).toBe(row.p.last + ' (' + row.code + ')'); expect(by('C' + (19 + i))).toBe(row.from); });
    expect(by('B19')).toMatch(/\(ΝΟΣ\)$/); expect(by('B22')).toMatch(/\(Ε\.Υ\)$/);
    const noTag = mapValues(s, D, map([cell('B19', 0, 'last', MULTI)]));
    expect(noTag[0].value).toBe(who[0].p.last);
  });
  it('the sample: people, cells, lines with the state and its end, and the note of a man in two states', () => {
    const key = listKey(sourceFields(['st:EY', 'st:EA'], false, false) as { state: string; more?: string[] });
    const plan = multiPlan(s, D, listRows(s, D, key), ['st:EY', 'st:EA'], 4);
    expect(plan).toMatchObject({ people: 3, cells: 4 }); expect(plan.rows.map((r) => r.text)).toEqual(['Ε.Υ ως 18/11', 'Ε.Υ ως 16/11', 'Ε.Α ως 22/11']);
    expect(plan.notes).toHaveLength(1); expect(plan.notes[0]).toMatch(/^Ο ΣΤΡ .* έχει και Ε\.Α: μπαίνει μία φορά, στο Ε\.Υ\.$/);
  });
});

describe('the cells of a many-state list are ONE list', () => {
  const slots = [cell('B19', 0, 'name', MULTI), cell('B20', 1, 'name', MULTI), cell('C19', 0, 'from', MULTI), cell('B30', 0, 'name'), cell('B31', 1, 'name')];
  it('`listKey`, `listCells` and `listRank` keep the many-state list apart from a plain list of the same first state', () => {
    expect(listKey(slots[0] as never)).toBe('st:NOS+st:EY'); expect(listKey(slots[3] as never)).toBe('st:NOS');
    expect([...listCells(slots)].map(([k, v]) => [k, v.size])).toEqual([['st:NOS+st:EY', 2], ['st:NOS', 2]]);
    const rank = listRank([cell('B19', 0, 'name', MULTI), cell('B21', 2, 'name', MULTI), cell('B30', 0, 'name')]);
    expect(rank(cell('B21', 2, 'name', MULTI) as never)).toBe(1); expect(rank(cell('B30', 0, 'name') as never)).toBe(0);
  });
  it('new cells go on after the cells of THIS list, and carry the fields; `listSums` and `liveGrow` say one list', () => {
    const add = listSlots(slots, ['B21'], 'st:NOS', 'name', { more: ['st:EY'] });
    expect(add).toEqual([cell('B21', 2, 'name', MULTI)]);
    expect(listSlots(slots, ['B32'], 'st:NOS', 'name')).toEqual([cell('B32', 2, 'name')]);
    expect(listSums(slots).map((x) => [x.state, x.label, x.rows])).toEqual([['st:NOS+st:EY', 'Νοσοκομείο + Ε.Υ (ελεύθεροι υπηρεσίας)', 2], ['st:NOS', 'Νοσοκομείο', 2]]);
    expect(liveGrow(['st:NOS+st:EY', 'st:ZZ'], slots)).toEqual(['st:NOS+st:EY']);
  });
  it('toggling and moving the ticks: a state goes in at the end, the last one cannot be taken off, ▲ ▼ swap', () => {
    expect(pickStates(['st:NOS'], 'st:EY')).toEqual(['st:NOS', 'st:EY']); expect(pickStates(['st:NOS', 'st:EY'], 'st:NOS')).toEqual(['st:EY']); expect(pickStates(['st:NOS'], 'st:NOS')).toEqual(['st:NOS']);
    expect(moveState(['st:NOS', 'st:EY'], 'st:EY', -1)).toEqual(['st:EY', 'st:NOS']); expect(moveState(['st:NOS', 'st:EY'], 'st:NOS', -1)).toEqual(['st:NOS', 'st:EY']);
  });
});

describe('the heading «Α-Β» or «Α/Β»', () => {
  it('two known state words give the two states in the order of the heading; anything else gives nothing', () => {
    expect(headStates('ΝΟΣΟΚΟΜΕΙΟ-ΕΥ')).toEqual(['st:NOS', 'st:EY']); expect(headStates('ΕΥ/ΕΑ')).toEqual(['st:EY', 'st:EA']); expect(headStates('Ε.Υ - Ε.Α - Ε.Ο')).toEqual(['st:EY', 'st:EA', 'st:EO']);
    expect(headStates('ΝΟΣΟΚΟΜΕΙΟ')).toBeNull(); expect(headStates('ΘΑΛΑΜΟΦΥΛΑΚΕΣ-ΕΥ')).toBeNull(); expect(headStates('ΕΥ-ΕΥ')).toBeNull(); expect(headStates('Λ/Υ')).toBeNull();
  });
  it('the old list detection of a unit form: the block «ΝΟΣΟΚΟΜΕΙΟ-ΕΥ» is proposed as ONE list of two states', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
    ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((t, j) => { ws.getCell(3, 1 + j).value = t; });
    ws.getCell('A4').value = 'ΘΑΛΑΜΟΦΥΛΑΚΕΣ'; ws.getCell('B4').value = '1ο'; ws.getCell('B5').value = '2ο'; ws.getCell('B6').value = '3ο';
    ws.getCell('A7').value = 'ΝΟΣΟΚΟΜΕΙΟ-ΕΥ'; ws.getCell('B7').value = '1ο'; ws.getCell('B8').value = '2ο'; ws.getCell('C11').value = 'Ο ΔΙΟΙΚΗΤΗΣ';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc3-')); const file = path.join(dir, 'f.xlsx'); fs.writeFileSync(file, Buffer.from(await wb.xlsx.writeBuffer()));
    const { model } = await mapModelOf(file, world(), 'sven');
    const lists = model.props.filter((slot) => slot.t === 'list');
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.every((slot) => slot.t === 'list' && slot.state === 'st:NOS' && slot.more?.join() === 'st:EY')).toBe(true);
  });
});

describe('the export, the trial and grow lists', () => {
  async function form(): Promise<Buffer> {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ');
    ws.getCell('A18').value = 'ΚΑΤΑΣΤΑΣΗ'; ws.getCell('B18').value = 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'; ws.getCell('C18').value = 'ΑΠΟ'; ws.getCell('D18').value = 'ΕΩΣ';
    ws.getCell('A19').value = 'ΝΟΣΟΚΟΜΕΙΟ-ΕΥ'; ws.getCell('A24').value = 'ΤΙΜΩΡΗΜΕΝΟΙ'; ws.getCell('B24').value = 'ΠΑΛΙΟ ΟΝΟΜΑ';
    return Buffer.from(await wb.xlsx.writeBuffer());
  }
  const cells = (n: number, more: object = MULTI) => Array.from({ length: n }, (_, i) => [cell('B' + (19 + i), i, 'name', { ...more, tag: true }), cell('C' + (19 + i), i, 'from', more), cell('D' + (19 + i), i, 'to', more)]).flat();
  it('fillWithMap writes the people of both states in order, with the tag, «Από» and «Έως» of the right status', async () => {
    const buf = await form(); const s = world(); const who = listRows(s, D, 'st:NOS+st:EY');
    const m = map(cells(5), { hash: tplHash(buf) }); const want = mapValues(s, D, m).filter((x) => x.ref.startsWith('B'));
    const r = await fillWithMap(buf, s, D, m);
    const out = new ExcelJS.Workbook(); await out.xlsx.load(r.data as unknown as ArrayBuffer); const ws = out.getWorksheet('Φ')!;
    who.forEach((row, i) => {
      expect(String(ws.getCell('B' + (19 + i)).value)).toBe(String(want[i].value).toUpperCase());
      expect(String(ws.getCell('B' + (19 + i)).value)).toMatch(new RegExp('\\(' + row.code!.replace('.', '\\.') + '\\)$'));
      expect(String(ws.getCell('C' + (19 + i)).value)).toBe(row.from); expect(String(ws.getCell('D' + (19 + i)).value)).toBe(row.to);
    });
    expect(ws.getCell('B23').value ?? null).toBeNull();   // the 5th cell has no person: the cell goes out empty
    expect(String(ws.getCell('B24').value)).toBe('ΠΑΛΙΟ ΟΝΟΜΑ');   // outside the map nothing changes
  });
  it('a list of many states that has more people than cells gets the rows it lacks (one list, keyed by its states)', async () => {
    const buf = await form(); const s = world(); const m = map(cells(2), { hash: tplHash(buf), grow: ['st:NOS+st:EY'] });
    const wb = (await import('../src/main/shared/excel/xlsx')).Workbook;
    const book = await wb.open(buf); const need = listRows(s, D, 'st:NOS+st:EY').length;
    const grown = await growLists(book, s, D, m, (id) => listRows(s, D, id).length);
    expect(need).toBe(4); expect(grown.map.slots.filter((x) => x.t === 'list' && x.part === 'name').length).toBe(4);
    expect(grown.map.slots.every((x) => x.t === 'list' && x.more?.join() === 'st:EY')).toBe(true);   // the new cells keep the fields of the list
  });
});
