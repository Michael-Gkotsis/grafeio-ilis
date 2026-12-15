// biome-ignore-all format: dense test code, one line per check
// PE.2 (Michael 15/12): the markup of the shared bar and of the grid box (today frame, fixed head, dock inside the box).
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FindBar, MonthGrid, todayNOf } from '../src/renderer/shared/ui';
import { CalFindBar, calTitle } from '../src/renderer/pages/people/ui/CalFindBar';
import { cadreTitle } from '../src/renderer/pages/cadre/ui/CadreFindBar';
import type { CalFinder } from '../src/renderer/pages/people/model/useCalFind';

const html = (el: React.ReactElement) => renderToStaticMarkup(el);
const finder = (over: Partial<CalFinder['find']> = {}, rooms = [{ value: '3', label: 'Θ3' }]): CalFinder =>
  ({ find: { q: '', room: '', rank: '', st: '', ...over }, rows: [], counts: { '': 11, present: 8 }, rooms, ranks: [{ value: 'ΣΤΡ', label: 'ΣΤΡ' }], refDate: '2026-12-15', set: () => {}, clear: () => {} }) as unknown as CalFinder;

describe('η μπάρα αναζήτησης', () => {
  it('έχει αναζήτηση και τα επιλεγμένα φίλτρα ως ετικέτες με ×', () => {
    const h = html(React.createElement(FindBar, { label: 'Μπάρα', q: 'ΑΛ', onQ: () => {}, placeholder: 'Γράψε επώνυμο…', selects: [{ id: 'a', label: 'Βαθμός', value: '', options: [{ value: '', label: 'όλοι' }], onChange: () => {} }], chips: [{ key: 'r', text: 'Θάλαμος: Θ3', onClear: () => {} }] }));
    expect(h).toContain('type="search"'); expect(h).toContain('placeholder="Γράψε επώνυμο…"'); expect(h).toContain('Θάλαμος: Θ3 ×');
    expect(h).toContain('Βαθμός:');
  });
  it('στρατιώτες: «Θάλαμος» μόνο όταν η μονάδα έχει θαλάμους· «Κατάσταση στις dd/mm» με τον αριθμό', () => {
    const units = [{ id: '1ος Ουλ.', label: '1ος Ουλ.' }];
    const withRooms = html(React.createElement(CalFindBar, { F: finder({ room: '3' }), units, unit: 'all', onUnit: () => {} }));
    expect(withRooms).toContain('Θάλαμος:'); expect(withRooms).toContain('Θάλαμος: Θ3 ×'); expect(withRooms).toContain('Κατάσταση στις 15/12:'); expect(withRooms).toContain('Γράψε επώνυμο, ΑΣΜ ή θέση…');
    const noRooms = html(React.createElement(CalFindBar, { F: finder({}, []), units, unit: 'all', onUnit: () => {} }));
    expect(noRooms).not.toContain('Θάλαμος:'); expect(noRooms).toContain('Ουλαμός:');
  });
  it('οι τίτλοι του πίνακα', () => {
    expect(calTitle({ q: '', room: '', rank: '', st: '' }, 142)).toBe('Στρατιώτης');
    expect(calTitle({ q: '', room: '3', rank: '', st: '' }, 11)).toBe('Θ3 · 11 στρατιώτες');
    expect(cadreTitle('Στελέχη', { q: '', rank: 'nco', grp: '', sex: '' }, 18, 24)).toBe('Υπαξιωματικοί · 18 από 24');
    expect(cadreTitle('Στελέχη', { q: '', rank: '', grp: '', sex: '' }, 24, 24)).toBe('Στελέχη');
  });
});

describe('το πλέγμα μήνα', () => {
  const days = [1, 2, 3].map((n) => ({ n, dow: 'Τρι', we: false }));
  const rows = [{ id: 'a', head: 'Α', cells: [{ text: 'Θ1α' }, {}, {}] }];
  const grid = (extra = {}) => html(React.createElement(MonthGrid, { days, rows, headLabel: 'Στρατιώτης', ...extra }));
  it('το κουτί έχει σταθερό ύψος (mg--fit) με τη γραμμή ημερών μέσα του και το dock μέσα στο κουτί', () => {
    const h = grid();
    expect(h).toContain('class="mg mg--fit"'); expect(h).toContain('<thead>');
    expect(h.indexOf('mg__scroll')).toBeGreaterThan(h.indexOf('mg--fit'));
  });
  it('η σημερινή μέρα έχει πλαίσιο μόνο όταν ο μήνας την έχει', () => {
    expect(todayNOf('2026-12', '2026-12-02')).toBe(2); expect(todayNOf('2026-11', '2026-12-02')).toBe(0);
    const h = grid({ todayN: 2 });
    expect((h.match(/is-today/g) || []).length).toBe(2);   // the heading and the cell of the day
    expect(grid()).not.toContain('is-today');
  });
});

describe('το ύψος του κουτιού του πίνακα (useFitBox)', () => {
  it('παίρνει όσο χώρο αφήνει το παράθυρο, ποτέ κάτω από FIT_MIN', async () => {
    const { fitHeight, FIT_MIN } = await import('../src/renderer/shared/ui/useFitBox');
    expect(fitHeight(600, 920, 768)).toBe(448); expect(fitHeight(300, 768, 768)).toBe(300); expect(fitHeight(250, 1400, 768)).toBe(FIT_MIN);
  });
});
