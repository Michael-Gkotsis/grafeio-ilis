// PA.6a: the pure words of «Σ.Ι. και καταστάσεις» (sentences, counts, the view). Fake names only.
import { describe, expect, it } from 'vitest';
import {
  cadreSiView,
  memberCount,
  rowSentence,
  siViewOf,
  withSiLine,
  wordLines,
} from '../src/renderer/pages/cadre/model/cadreSi';
import { setCell } from '../src/core/cadre/cadreWhoRules';
import type { AppState, CadreService } from '../src/shared/domain';

const S = (id: string, short: string): CadreService =>
  ({ id, name: short + ' name', short, perDay: 1, h24: false, hkCol: '' }) as CadreService;
const five = ['ΑΥ', 'ΕΠΟΠΤΗΣ', 'Δ/Υ', 'Β', 'Γ'].map((x, i) => S('s' + i, x));

describe('rowSentence', () => {
  it('all, none, only, and «Δεν κάνει» with the others counted', () => {
    expect(rowSentence([true, true, true, true, true], five)).toBe('Κάνει όλες τις υπηρεσίες.');
    expect(rowSentence([false, false, false, false, false], five)).toBe('Καμία υπηρεσία.');
    expect(rowSentence([false, false, true, false, false], five)).toBe('Μόνο: Δ/Υ.');
    expect(rowSentence([false, false, true, true, true], five)).toBe('Δεν κάνει: ΑΥ, ΕΠΟΠΤΗΣ. Κάνει τις άλλες 3.');
    expect(rowSentence([false, true], five.slice(0, 2))).toBe('Μόνο: ΕΠΟΠΤΗΣ.'); // a tie: the shorter «Μόνο»
    expect(rowSentence([], [])).toBe('');
  });
});

describe('the view', () => {
  const state = {
    settings: {
      cadreDuty: { groups: [{ id: 'g', name: 'Α', services: five }] },
      cadreWho: setCell(undefined, 'si', 'Ι1', 's0', false),
    },
    cadreList: [
      { id: '1', active: true, si: 'Ι1' },
      { id: '2', active: true, si: 'Ι1' },
      { id: '3', active: false, si: 'Ι2' },
      { id: '4', active: true },
    ],
  } as unknown as AppState;
  it('counts the active members of each Σ.Ι. and the cells', () => {
    const v = cadreSiView(state);
    expect(v.withSi).toBe(2);
    expect(v.si.find((r) => r.key === 'Ι1')).toMatchObject({ members: 2, does: [false, true, true, true, true] });
    expect(v.si.find((r) => r.key === 'Ι2')?.members).toBe(0);
    expect(v.siStored).toBe(true);
    expect(v.stStored).toBe(false);
    expect(v.st.find((r) => r.key === 'ey')?.does).toEqual([false, false, false, false, false]);
  });
  it('rows with the same sentence are one line', () => {
    const v = cadreSiView(state);
    const lines = wordLines(v.si, v.services);
    expect(lines[0]).toEqual({ labels: 'Ι1', text: 'Δεν κάνει: ΑΥ. Κάνει τις άλλες 4.' });
    expect(lines[1].text).toBe('Κάνει όλες τις υπηρεσίες.');
    expect(lines[1].labels.startsWith('Ι2, Ι3')).toBe(true);
  });
  it('the words', () => {
    expect(memberCount(1)).toBe('1 στέλεχος');
    expect(memberCount(3)).toBe('3 στελέχη');
    expect(withSiLine(0)).toBe('Κανένα στέλεχος δεν έχει Σ.Ι. Γράψε το στην καρτέλα του στελέχους.');
    expect(withSiLine(1)).toBe('1 στέλεχος έχει Σ.Ι.');
    expect(withSiLine(4)).toBe('4 στελέχη έχουν Σ.Ι.');
    expect(siViewOf('words')).toBe('words');
    expect(siViewOf('zz')).toBe('grid');
  });
});
