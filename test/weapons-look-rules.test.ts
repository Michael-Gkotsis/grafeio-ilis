// New look of «Όπλα ανά άτομο», step 1: the pure rules (one number for «Εκτός», the reasons, the line under the box).
import { describe, expect, it } from 'vitest';
import { barWord, countTone, hitLine, outHere, reasonChips } from '../src/renderer/pages/weapons/model/look';
import { weaponInfo, weaponsOut } from '../src/core/weapons/weaponInfo';
import type { Person } from '../src/core/model/person';

const man = (id: number, last: string, weapon = ''): Person =>
  ({ id, last, first: 'Α', active: true, weapon, rank: 'ΣΤΡ' }) as Person;
const people = [man(1, 'ΑΛΦΑ', '100'), man(2, 'ΒΗΤΑ', '200'), man(3, 'ΓΑΜΑ')];

function infoWithTwoOut() {
  const info = weaponInfo({ people, settings: { blocks: [] } as never });
  info.out.set(1, 'ΣΚΟΠΟΣ');
  info.out.set(2, 'ΣΚΟΠΟΣ');
  info.out.set(3, 'ΣΚΟΠΟΣ'); // armed duty, no weapon number: not a weapon out
  return info;
}

describe('the numbers of «Εκτός»', () => {
  it('filter, reasons and the weapons out are the same number', () => {
    const info = infoWithTwoOut();
    const n = weaponsOut(people, info).length;
    expect(n).toBe(2);
    expect(outHere(people, info)).toBe(n);
    expect(reasonChips(people, info).reduce((a, [, c]) => a + c, 0)).toBe(n);
  });
  it('colours: grey for 0, amber for «Εκτός», red only for a fault', () => {
    expect(countTone('out', 0)).toBe('zero');
    expect(countTone('out', 2)).toBe('warn');
    expect(countTone('dup', 1)).toBe('bad');
    expect(countTone('all', 5)).toBe('');
  });
});

describe('the line under the search box', () => {
  it('names the man, and says why Enter does not tick him', () => {
    const info = infoWithTwoOut();
    const free = weaponInfo({ people, settings: { blocks: [] } as never });
    expect(hitLine([people[0]], free, new Set())).toMatchObject({ weapon: '100', note: '', more: 0 });
    expect(hitLine([people[0]], free, new Set([1]))?.note).toBe('ήδη επιλεγμένος');
    expect(hitLine([people[0]], info, new Set())?.note).toBe('ήδη εκτός');
    expect(hitLine([people[2]], free, new Set())?.note).toBe('χωρίς αριθμό όπλου');
    expect(hitLine([], free, new Set())).toBeNull();
  });
  it('the ticked bar says how many can go', () => {
    expect(barWord(4, 4)).toBe('4 όπλα για');
    expect(barWord(3, 4)).toBe('3 από 4 όπλα για');
    expect(barWord(1, 1)).toBe('1 όπλο για');
  });
});
