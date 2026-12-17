// biome-ignore-all format: dense test code, like the other cell-map tests
// PG.2 (Michael 17/12, mockup C5): the hours word of one seat becomes proposals for the other seats of the column.
import { describe, it, expect } from 'vitest';
import { hoursProps, hoursPropCount } from '../src/core/excel-in/cellMapHoursProps';
import { applySlots } from '../src/renderer/features/cell-map/model/draft';
import type { MapSlot } from '../src/core/excel-in/cellMap';

const seat = (ref: string, k: string): MapSlot => ({ ref, t: 'seat', k, part: 'who' });
const text = (ref: string, t: string, more: object = {}): MapSlot => ({ ref, t: 'text', text: t, ...more }) as MapSlot;
const hours = text('C4', '{hours}', { k: 'th1', hf: 'h2', hn: true });
const rows = [seat('B4', 'th1'), seat('B6', 'th2'), seat('B7', 'th3'), seat('B8', 'th4')];

describe('proposals for the hours column', () => {
  it('the other seat rows get the same form with their own seat', () => {
    const props = hoursProps([...rows, hours], [], [hours]);
    expect(props.map((p) => [p.ref, (p as { k?: string }).k])).toEqual([['C6', 'th2'], ['C7', 'th3'], ['C8', 'th4']]);
    expect(props[0]).toMatchObject({ t: 'text', text: '{hours}', hf: 'h2', hn: true });
    expect(hoursPropCount([...rows, hours], [], [hours])).toBe(3);
  });
  it('seat proposals of the app count as rows too; the number word works the same', () => {
    const num = text('A4', '{seatNo}', { k: 'th1' });
    const props = hoursProps([seat('B4', 'th1'), num], [seat('B6', 'th2')], [num]);
    expect(props.filter((p) => p.t === 'text').map((p) => p.ref)).toEqual(['A6']);
  });
  it('never over a cell with an answer, never over another text, never in another column', () => {
    const answered = text('C6', 'ΧΕΙΡΟΣ');
    const props = hoursProps([...rows, hours, answered], [], [hours], { C7: 'ΒΑΡΔΙΑ ΝΥΧΤΑΣ', C8: '13:00-15:00 / 19:00-21:00' });
    expect(props.map((p) => p.ref)).toEqual(['C8']);   // C6 answered, C7 holds another text
    const old = hoursProps([...rows, hours], [], [hours], { C6: '13-15', C7: '2ος', C8: '' });
    expect(old.map((p) => p.ref)).toEqual(['C6', 'C8']);   // «2ος» is not hours
    expect(hoursProps([...rows, hours], [], [hours]).every((p) => p.ref.startsWith('C'))).toBe(true);
    expect(hoursProps([text('A4', '{seatNo}', { k: 'th1' }), ...rows], [], [text('A4', '{seatNo}', { k: 'th1' })], { A6: '2ος', A7: '13-15', A8: 'Χ' }).map((p) => p.ref)).toEqual(['A6']);
  });
  it('no hours cell, no seat or the cadre: no proposals; the same array comes back', () => {
    const props: MapSlot[] = [];
    expect(hoursProps(rows, props, [seat('B9', 'th9')])).toBe(props);
    expect(hoursProps(rows, props, [text('C4', 'ΩΡΕΣ')])).toBe(props);
    expect(hoursProps(rows, props, [text('C4', '{hours}')])).toBe(props);   // no seat
    expect(hoursProps([seat('B6', 'cd:ayd'), hours], props, [hours])).toBe(props);   // only a cadre row
  });
  it('the draft action adds them to the open proposals; the user accepts', () => {
    const d = applySlots({ slots: rows, props: [seat('B9', 'th5')], skip: [] }, [hours], [], { C7: '13-15' });
    expect(d.props.filter((p) => p.t === 'text').map((p) => p.ref)).toEqual(['C6', 'C7', 'C8', 'C9']);   // B9 is a seat proposal: its row counts
    expect(d.props.find((p) => p.ref === 'B9')).toBeDefined();
    expect(d.slots.find((p) => p.ref === 'C4')).toBeDefined();
  });
});
