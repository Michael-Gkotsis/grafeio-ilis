// biome-ignore-all format: dense test code, one line per check
// PR 2.19 (M-06): the picker has three boxes with a fixed title line, «Δείξε» at the right end of it, a room filter.
// Μόνο ψεύτικα ονόματα.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Person } from '../src/shared/domain';
import { roomsOfPeople } from '../src/renderer/pages/guard/model/useSeatPick';
import { seatPickRows } from '../src/renderer/pages/guard/model/seatPick';
import { PickBox } from '../src/renderer/pages/guard/ui/SeatPickBox';

const person = (id: number, last: string, room: number | null): Person => ({ id, last, first: 'Α', active: true, room } as Person);
const people = [person(1, 'ΑΛΦΑΣ', 1), person(2, 'ΒΗΤΑΣ', 2), person(3, 'ΓΑΜΜΑΣ', 2), person(4, 'ΔΕΛΤΑΣ', null)];

describe('φίλτρο θαλάμου και σειρά εξόδων', () => {
  it('ο θάλαμος κόβει όλες τις ομάδες· χωρίς θάλαμο φαίνονται όλοι', () => {
    const no = (p: Person) => (p.id === 3 ? 'Εξοδούχος' : null);
    const all = seatPickRows({ people, order: [1, 2], unavailable: no, q: '', exitOnly: (p) => p.id === 3 });
    expect(all.can.map((p) => p.id)).toEqual([1, 2, 4]);
    expect(all.exit.map((p) => p.id)).toEqual([3]);
    const r2 = seatPickRows({ people, order: [1, 2], unavailable: no, q: '', exitOnly: (p) => p.id === 3, room: 2 });
    expect(r2.can.map((p) => p.id)).toEqual([2]);
    expect(r2.exit.map((p) => p.id)).toEqual([3]);
    expect(seatPickRows({ people, order: [1], unavailable: no, q: '', room: 1 }).cannot).toEqual([]);
  });
  it('οι «Έχουν έξοδο» ακολουθούν τη σειρά χωρίς εξόδους', () => {
    const exits = [person(5, 'ΕΤΑ', 1), person(6, 'ΖΗΤΑ', 1)];
    const r = seatPickRows({ people: [...people, ...exits], order: [], unavailable: (p) => (p.id >= 5 ? 'Εξοδούχος' : null), q: '', exitOnly: (p) => p.id >= 5, orderExit: [6, 5] });
    expect(r.exit.map((p) => p.id)).toEqual([6, 5]);
  });
  it('οι θάλαμοι της λίστας: μοναδικοί, κατά αριθμό, χωρίς στελέχη', () => {
    expect(roomsOfPeople([...people, { ...person(9, 'ΣΤΕΛΕΧΟΣ', 7), cid: 'c1' } as Person])).toEqual([1, 2]);
    expect(roomsOfPeople([person(1, 'Α', null)])).toEqual([]);
  });
});

describe('το κουτί: σταθερός τίτλος, «Δείξε» στο δεξί άκρο, η λίστα κυλά μέσα', () => {
  it('το «Δείξε» είναι μέσα στη γραμμή τίτλου και η λίστα στο σώμα', () => {
    const html = renderToStaticMarkup(createElement(PickBox, { area: 'no', title: 'Δεν μπορούν', count: '· 3', toggle: { label: 'Δείξε ▾', onClick: () => {} } }, createElement('p', null, 'x')));
    const hd = html.slice(html.indexOf('<h3'), html.indexOf('</h3>'));
    expect(hd).toContain('Δεν μπορούν');
    expect(hd).toContain('Δείξε ▾');
    expect(html.indexOf('seat-pick__body')).toBeGreaterThan(html.indexOf('</h3>'));
  });
  it('το CSS δίνει σταθερό ύψος στο παράθυρο και κύλιση μόνο στη λίστα του κουτιού', () => {
    const css = readFileSync('src/renderer/pages/guard/ui/seatPick.css', 'utf8');
    expect(css).toMatch(/\.seat-pick \{[^}]*height: clamp\(/);
    expect(css).toMatch(/\.seat-pick__body \{[^}]*overflow: auto/);
    expect(css).toMatch(/\.seat-pick__hd \.ui-btn \{[^}]*margin-left: auto/);
    expect(css).not.toContain('!important');
  });
});
