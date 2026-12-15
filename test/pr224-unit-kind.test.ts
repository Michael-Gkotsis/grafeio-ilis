// PR 2.24 (P-208, P-217, P-239 c): the switch Ίλη ↔ Λόχος asks, lists the old words and changes them in one command.
// Fake names only.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { setUnitKind, UNIT, HK } from '../src/core/model/unit';
import { kindText } from '../src/core/model/unitWords';
import { unitSwap } from '../src/core/model/unitSwap';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2026-11-13', newId: () => 'x' };

describe('kindText', () => {
  it('unit words with the right case', () => {
    expect(kindText('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', 'lochos')).toBe('Ο ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ');
    expect(kindText('Ο ΑΛΧΙΑΣ ΙΛΗΣ', 'lochos')).toBe('Ο ΑΛΧΙΑΣ ΛΟΧΟΥ');
    expect(kindText('ΣΗΜΑ ΙΛΗΣ', 'lochos')).toBe('ΣΗΜΑ ΛΟΧΟΥ');
    expect(kindText('4η ΙΛΗ', 'lochos')).toBe('4ος ΛΟΧΟΣ');
    expect(kindText('Ο ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ', 'ili')).toBe('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ');
  });
  it('officer titles, both ways, whole words only', () => {
    expect(kindText('ΙΛΑΡΧΟΣ', 'lochos')).toBe('ΛΟΧΑΓΟΣ');
    expect(kindText('ΥΠΙΛΑΡΧΟΣ', 'lochos')).toBe('ΥΠΟΛΟΧΑΓΟΣ');
    expect(kindText('ΑΝΘΥΠΙΛΑΡΧΟΥ', 'lochos')).toBe('ΑΝΘΥΠΟΛΟΧΑΓΟΥ');
    expect(kindText('Υπίλαρχοι', 'lochos')).toBe('Υπολοχαγοί');
    expect(kindText('ΥΠΟΛΟΧΑΓΟΣ', 'ili')).toBe('ΥΠΙΛΑΡΧΟΣ');
    expect(kindText('ΛΟΧΑΓΟΥ', 'ili')).toBe('ΙΛΑΡΧΟΥ');
    expect(kindText('ΑΙΛΑΡΧΟΣ', 'lochos')).toBe('ΑΙΛΑΡΧΟΣ');
  });
  it('a text without the old words stays the same', () => {
    expect(kindText('Ο ΕΠΙΛΟΧΙΑΣ', 'lochos')).toBe('Ο ΕΠΙΛΟΧΙΑΣ');
    expect(kindText('', 'lochos')).toBe('');
  });
});

const withOldWords = () => {
  const s = fakeState();
  s.settings = {
    ...s.settings,
    unit: ['ΚΕΤΘ', '2η ΕΠΧΙΑ', ''],
    sigs: { froura: [{ art: 'Ο', title: 'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', name: 'ΤΕΣΤ' }], outs: [{ art: 'Ο', title: 'ΑΛΧΙΑΣ ΙΛΗΣ' }] },
    heads: [{ id: 'h1', name: 'Σήμα', z: [[{ k: 'text', t: 'ΣΗΜΑ ΙΛΗΣ' }, { k: 'gap' }], [], []] }],
  };
  s.cadreList = [
    { id: 'c1', rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΤΕΣΤ', first: 'ΔΟΚΙΜΗ', role: 'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', active: true },
  ];
  return s;
};

describe('unitSwap and the command', () => {
  it('lists every old text as «old → new»', () => {
    const s = withOldWords();
    const r = unitSwap(s.settings, s.cadreList, 'lochos');
    const pairs = r.changes.map((c) => c.from + ' → ' + c.to);
    expect(pairs).toEqual(
      expect.arrayContaining([
        '2η ΕΠΧΙΑ → 2ο ΤΑΓΜΑ',
        'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ → ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ',
        'ΑΛΧΙΑΣ ΙΛΗΣ → ΑΛΧΙΑΣ ΛΟΧΟΥ',
        'ΣΗΜΑ ΙΛΗΣ → ΣΗΜΑ ΛΟΧΟΥ',
      ]),
    );
    expect(r.changes.length).toBeGreaterThanOrEqual(5);
  });
  it('nothing to change: empty list and the same objects', () => {
    const s = fakeState();
    expect(unitSwap(s.settings, s.cadreList, 'ili').changes).toEqual([]);
  });
  it('«Άλλαξέ τα όλα» is one command: kind and texts together', () => {
    const s = withOldWords();
    const r = apply(s, { t: 'switchUnitKind', kind: 'lochos', all: true }, ctx).state;
    expect(r.settings.unitKind).toBe('lochos');
    expect(r.settings.sigs?.froura?.[0]?.title).toBe('ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ');
    expect(r.settings.sigs?.froura?.[0]?.name).toBe('ΤΕΣΤ');
    expect(r.settings.heads?.[0]?.z[0][0]).toEqual({ k: 'text', t: 'ΣΗΜΑ ΛΟΧΟΥ' });
    expect(r.cadreList[0]?.role).toBe('ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ');
  });
  it('kind only keeps the texts', () => {
    const s = withOldWords();
    const r = apply(s, { t: 'switchUnitKind', kind: 'lochos', all: false }, ctx).state;
    expect(r.settings.unitKind).toBe('lochos');
    expect(r.settings.sigs?.froura?.[0]?.title).toBe('ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ');
    expect(r.cadreList[0]?.role).toBe('ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ');
  });
});

describe('screen words follow the unit kind', () => {
  it('UNIT().all and HK()', () => {
    setUnitKind({ unitKind: 'lochos' });
    expect(UNIT().all).toBe('Όλος ο Λόχος');
    expect(HK()).toBe('ΗΚΑΛ');
    setUnitKind({ unitKind: 'ili' });
    expect(UNIT().all).toBe('Όλη η Ίλη');
  });
});
