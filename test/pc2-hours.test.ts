// biome-ignore-all format: dense test code, like the other cell-map tests
// PC.2 (Michael 15/12, mockup C5): a «Κείμενο» cell on a seat row that says the shifts of the seat, in the unit's own form.
// Values by hand, fake names only.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { cellMapsOf, mapValues, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { DEFAULT_HOURS, detectHoursForm, formatShifts, orderedForms, parseShift, type Shift } from '../src/core/excel-in/cellMapHours';
import { SEAT_WORDS, hasSeatWord, seatFacts, seatShifts, seatText } from '../src/core/excel-in/cellMapSeatWords';
import { TEXT_WORDS } from '../src/core/forms/textWords';
import type { AppState } from '../src/core/model/state';
import { startHours, hoursFields } from '../src/renderer/features/cell-map/model/useHours';

const D = '2026-11-16';
const S: Shift[] = [{ a: '13:00', b: '15:00' }, { a: '19:00', b: '21:00' }, { a: '01:00', b: '03:00' }, { a: '07:00', b: '09:00' }];
const map = (slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots, ...more });
const text = (ref: string, t: string, more: object = {}): MapSlot => ({ ref, t: 'text', text: t, ...more }) as MapSlot;

describe('the forms of the hours', () => {
  it('the 6 ready forms and an own form', () => {
    expect(formatShifts(S, 'h1')).toBe('13-15 / 19-21 / 01-03 / 07-09');
    expect(formatShifts(S, 'h2')).toBe('13:00-15:00 / 19:00-21:00 / 01:00-03:00 / 07:00-09:00');
    expect(formatShifts(S, 'h3')).toBe('13:00 - 15:00, 19:00 - 21:00, 01:00 - 03:00, 07:00 - 09:00');
    expect(formatShifts(S, 'h4')).toBe('1300-1500 / 1900-2100 / 0100-0300 / 0700-0900');
    expect(formatShifts(S.slice(0, 2), 'h5')).toBe('1η βάρδια 13:00-15:00 / 2η βάρδια 19:00-21:00');
    expect(formatShifts(S.slice(0, 3), 'h6')).toBe('Α΄ 13:00 - 15:00 / Β΄ 19:00 - 21:00 / Γ΄ 01:00 - 03:00');
    expect(formatShifts(S.slice(0, 2), '{αρχή}-{τέλος}', ' | ')).toBe('13:00-15:00 | 19:00-21:00');
    expect(formatShifts(S.slice(0, 2), 'από {αρχή} ως {τέλος}')).toBe('από 13:00 ως 15:00 / από 19:00 ως 21:00');   // the default text between two shifts is « / »
    expect(formatShifts(S, undefined)).toBe(formatShifts(S, DEFAULT_HOURS)); expect(formatShifts([], 'h2')).toBe('');
    expect(formatShifts([{ a: '13:30', b: '15:00' }], 'h1')).toBe('13:30-15');   // minutes are kept
  });
  it('a shift of a post becomes two times', () => {
    expect(parseShift('6:00 - 8:00')).toEqual({ a: '06:00', b: '08:00' }); expect(parseShift('14:00 → 14:00')).toEqual({ a: '14:00', b: '14:00' }); expect(parseShift('ημέρα')).toBeNull();
  });
  it('the form that looks like the old text of the cell: found, and first in the list', () => {
    const old: Record<string, string> = { h1: '13-15 / 19-21', h2: '13:00-15:00 / 19:00-21:00', h3: '13:00 - 15:00, 19:00 - 21:00', h4: '1300-1500 / 1900-2100', h5: '1η βάρδια 13:00-15:00', h6: 'Α΄ 13:00 - 15:00 / Β΄ 19:00 - 21:00' };
    for (const [id, t] of Object.entries(old)) { expect(detectHoursForm(t)).toBe(id); expect(orderedForms(t)[0]).toMatchObject({ id, same: true }); expect(orderedForms(t)).toHaveLength(6); }
    expect(detectHoursForm('ΩΡΕΣ')).toBeNull(); expect(detectHoursForm('')).toBeNull(); expect(orderedForms('ΩΡΕΣ').map((f) => f.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
    expect(orderedForms('13-15').filter((f) => f.same)).toHaveLength(1);
  });
});

describe('the seat words', () => {
  const s = fakeState(40);
  it('the facts of a seat: service, number, hours; an unknown seat has none', () => {
    const f = seatFacts(s.settings, 'sven', 'th2')!;
    expect(f).toMatchObject({ svc: 'Θαλαμοφύλακες (α΄ πίνακας)', no: '2ος', shift: '', slots: ['16:00-18:00', '00:00-02:00', '08:00-10:00'] });
    expect(seatFacts(s.settings, 'sven', 'nope')).toBeNull();
    expect(seatFacts(s.settings, 'sven', 'th6')!).toMatchObject({ svc: 'Θαλαμοφύλακες (β΄ πίνακας)', no: '2ος' });
  });
  it('the words of the text cell are filled for its seat: name, number, hours of the shifts, hours of the service', () => {
    const at = (t: string, more: object = {}) => seatText({ text: t, k: 'th2', ...more } as never, s.settings, 'sven');
    expect(at('{svc} {seatNo}')).toBe('Θαλαμοφύλακες (α΄ πίνακας) 2ος');
    expect(at('{hours}', { hf: 'h2' })).toBe('16:00-18:00 / 00:00-02:00 / 08:00-10:00');
    expect(at('{hours}')).toBe('16-18 / 00-02 / 08-10');   // no form: the default
    expect(at('ώρες: {hours}', { hf: 'h3' })).toBe('ώρες: 16:00 - 18:00, 00:00 - 02:00, 08:00 - 10:00');
    expect(at('{hours}', { hf: '{αρχή}→{τέλος}', hs: '; ' })).toBe('16:00→18:00; 00:00→02:00; 08:00→10:00');
    expect(at('{svcHours}')).toBe('16:00-10:00');
    expect(at('{shift}')).toBe('');   // a seat alone in its number has no letter
    // a seat with no shifts: the hours of the duty
    expect(seatText({ text: '{hours}|{svcHours}', k: 'mg1', hf: 'h2' }, s.settings, 'sven')).toBe('|ημέρα');
    // no seat, or a seat the form does not have: the text stays as typed
    expect(seatText({ text: '{hours}' }, s.settings, 'sven')).toBe('{hours}'); expect(seatText({ text: '{hours}', k: 'nope' }, s.settings, 'sven')).toBe('{hours}');
    expect(hasSeatWord('x {shift}')).toBe(true); expect(hasSeatWord('{date}')).toBe(false);
    expect(SEAT_WORDS.every((w) => !TEXT_WORDS.some((x) => x.w === w.w))).toBe(true);   // not in the general list
  });
  it('«only the shifts that start today until tomorrow 14:00»: a shift that starts at the change hour of the next day goes out', () => {
    const post = { slots: ['14:00-16:00', '22:00-00:00', '06:00-08:00', '14:00-16:00'], cyc: 840, armed: true } as never;
    const facts = { slots: (post as { slots: string[] }).slots, hours: '', post } as never;
    expect(seatShifts(facts, s.settings, false).map((x) => x.a)).toEqual(['14:00', '22:00', '06:00', '14:00']);
    expect(seatShifts(facts, s.settings, true).map((x) => x.a)).toEqual(['14:00', '22:00', '06:00']);
  });
});

describe('in the map', () => {
  const s: AppState = fakeState(40);
  it('mapValues: the seat words, then the day words; the hours follow the service when its shifts change', () => {
    const slots = [text('C5', '{svc} · {seatNo} · {hours} · {date}', { k: 'th1', hf: 'h2' }), text('C6', '{hours}', { k: 'th1' }), text('C7', 'ΩΡΕΣ {hours}')];
    expect(mapValues(s, D, map(slots)).map((x) => x.value)).toEqual(['Θαλαμοφύλακες (α΄ πίνακας) · 1ος · 14:00-16:00 / 22:00-00:00 / 06:00-08:00 · 16/11/2026', '14-16 / 22-00 / 06-08', 'ΩΡΕΣ {hours}']);
    // the shifts of the duty change in the settings: the paper changes, nothing is stored in the map
    const changed: AppState = { ...s, settings: { ...s.settings, blocks: s.settings.blocks.map((b) => (b.id === 'th' ? { ...b, shift: { every: 60 } } : b)) } as never };
    const v = mapValues(changed, D, map([slots[0]])).map((x) => String(x.value))[0];
    expect(v).not.toBe(String(mapValues(s, D, map([slots[0]]))[0].value)); expect(v).toContain('14:00-15:00');
  });
  it('the reader keeps the seat, the form, the separator and the day choice; junk is cleaned and the map stays', () => {
    const read = (x: object) => cellMapsOf({ cellMaps: [{ ...map([]), slots: [{ ref: 'C5', t: 'text', text: '{hours}', ...x }] }] })[0].slots[0];
    expect(read({ k: 'th1', hf: 'h3', hs: ' / ', hn: true })).toEqual({ ref: 'C5', t: 'text', text: '{hours}', k: 'th1', hf: 'h3', hs: ' / ', hn: true });
    expect(read({ k: 5, hf: 7, hs: 1, hn: 'yes' })).toEqual({ ref: 'C5', t: 'text', text: '{hours}' });
    expect(read({ k: 'th1', hf: 'x'.repeat(200) })).toEqual({ ref: 'C5', t: 'text', text: '{hours}', k: 'th1' });
  });
  it('the panel: the seat of the row, the form of the old text, and only the fields a text needs', () => {
    const slots: MapSlot[] = [{ ref: 'B5', t: 'seat', k: 'th2', part: 'who' }, { ref: 'B9', t: 'seat', k: 'cd:ayd', part: 'who' }];
    expect(startHours(undefined, slots, 'C5', '13:00 - 15:00, 19:00 - 21:00')).toMatchObject({ k: 'th2', hf: 'h3', hn: false });
    expect(startHours(undefined, slots, 'C9', '')).toMatchObject({ k: '', hf: 'h1' });   // a cadre cell is not the seat of the words
    expect(hoursFields('{hours}', { k: 'th2', hf: 'h3', hs: ' / ', hn: true })).toEqual({ k: 'th2', hf: 'h3', hn: true });
    expect(hoursFields('{svc}', { k: 'th2', hf: 'h3', hs: '', hn: true })).toEqual({ k: 'th2' });
    expect(hoursFields('{date}', { k: 'th2', hf: 'h3', hs: '', hn: false })).toEqual({});
    expect(hoursFields('{hours}', { k: '', hf: 'h3', hs: '', hn: false })).toEqual({});
    expect(startHours({ ref: 'C5', t: 'text', text: '{hours}', k: 'th1', hf: '{αρχή}-{τέλος}', hs: ' / ', hn: true }, [], 'C5', '')).toEqual({ k: 'th1', hf: '{αρχή}-{τέλος}', hs: ' / ', hn: true });
  });
  it('the export and the trial: the text cell of a unit form gets the hours of its seat', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('C5').value = '13-15 / 19-21'; const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const r = await fillWithMap(buf, s, D, map([text('C5', '{hours}', { k: 'th2', hf: 'h1' })], { hash: tplHash(buf) }));
    const out = new ExcelJS.Workbook(); await out.xlsx.load(r.data as unknown as ArrayBuffer);
    expect(out.getWorksheet('Φ')!.getCell('C5').value).toBe('16-18 / 00-02 / 08-10');
  });
});
