// biome-ignore-all format: dense test code, one line per check
// PB.2b (Michael 15/12, Q3): the third kind of unit «Πυροβολαρχία / Μοίρα», report ΗΚΑΠ. The words, the rows, the switch and
// the stop of the export that has no form of the app. Fake names only. ΙΛΗ and ΛΟΧΟΣ keep their words byte for byte
// (the golden hashes and test/unit.test.ts, test/pr224-unit-kind.test.ts prove the rest).
import os from 'os';
import { describe, expect, it, vi } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { fakeState } from './fixtures';
import {
  HK,
  UNIT,
  UNIT_KINDS,
  formText,
  hasAppForm,
  hkRowName,
  hkRowLabel,
  reportOf,
  setUnitKind,
  unitKindOf,
  unitSettingsFor,
  unitText,
} from '../src/core/model/unit';
import { kindText } from '../src/core/model/unitWords';
import { unitSwap } from '../src/core/model/unitSwap';

vi.mock('electron', () => ({
  app: { getVersion: () => '0.0.0', isPackaged: false, getPath: () => os.tmpdir(), setPath: () => undefined, getAppPath: () => os.tmpdir() },
  BrowserWindow: class {},
  dialog: {},
  shell: {},
}));

let n = 0;
const ctx: Ctx = { today: '2026-12-15', newId: () => 'id' + ++n };

describe('the kind pyr', () => {
  it('is in the list with its label and report; unitKindOf reads it; an unknown value stays ili', () => {
    expect(UNIT_KINDS.map((k) => k.id)).toEqual(['ili', 'lochos', 'pyr']);
    expect(UNIT_KINDS[2]).toEqual({ id: 'pyr', label: 'Πυροβολαρχία / Μοίρα', report: 'ΗΚΑΠ' });
    expect(unitKindOf({ unitKind: 'pyr' })).toBe('pyr');
    expect(unitKindOf({ unitKind: 'xyz' as never })).toBe('ili');
    expect(unitKindOf(null)).toBe('ili');
  });
  it('reportOf, HK() and UNIT() say ΗΚΑΠ and Πυροβολαρχία', () => {
    expect(reportOf({ unitKind: 'pyr' })).toBe('ΗΚΑΠ');
    expect(reportOf({ unitKind: 'lochos' })).toBe('ΗΚΑΛ');
    expect(reportOf({})).toBe('ΗΚΑΙ');
    setUnitKind({ unitKind: 'pyr', lists: {} as never });
    expect(HK()).toBe('ΗΚΑΠ');
    expect(UNIT()).toEqual({ nom: 'Πυροβολαρχία', gen: 'Πυροβολαρχίας', all: 'Όλη η Πυροβολαρχία' });
    setUnitKind(null);
    expect(HK()).toBe('ΗΚΑΙ');
    expect(UNIT().nom).toBe('Ίλη');
  });
  it('the officer rows are the army ones, like a Λόχος', () => {
    expect(hkRowName('Ίλαρχοι', 'pyr')).toBe('Λοχαγοί');
    expect(hkRowName('Επίλαρχοι', 'pyr')).toBe('Ταγματάρχες');
    expect(hkRowName('Ανθυπίλαρχοι-Ανθλγοι', 'pyr')).toBe('Υπολοχαγοί-Ανθυπολοχαγοί');
    expect(hkRowName('Ίλαρχοι', 'ili')).toBe('Ίλαρχοι');
    expect(hkRowLabel('Ίλαρχοι', 'pyr')).toBe('Λοχαγοί');
  });
  it('only ΗΚΑΠ has no form of the app', () => {
    expect(hasAppForm({ unitKind: 'pyr' })).toBe(false);
    expect(hasAppForm({ unitKind: 'lochos' })).toBe(true);
    expect(hasAppForm({})).toBe(true);
  });
});

describe('the words', () => {
  it('ίλη → πυροβολαρχία with the gender of the ordinal', () => {
    expect(unitText('2η ΙΛΗ', 'pyr', 'ili')).toBe('2η ΠΥΡΟΒΟΛΑΡΧΙΑ');
    expect(unitText('4ης ΙΛΗΣ', 'pyr', 'ili')).toBe('4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(unitText('2η ΕΠΧΙΑ Ν/Σ', 'pyr', 'ili')).toBe('2η ΜΟΙΡΑ Ν/Σ');
    expect(unitText('ΔΚΤΗΣ ΕΠΧΙΑΣ', 'pyr')).toBe('ΔΚΤΗΣ ΜΟΙΡΑΣ');
    expect(unitText('Ίλης Επιλαρχία', 'pyr')).toBe('Πυροβολαρχίας Μοίρα');
    expect(unitText('ΗΚΑΙ', 'pyr')).toBe('ΗΚΑΠ');
  });
  it('λόχος → πυροβολαρχία: ΤΑΓΜΑ is ΜΟΙΡΑ', () => {
    expect(unitText('4ου ΛΟΧΟΥ', 'pyr', 'lochos')).toBe('4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(unitText('2ος ΛΟΧΟΣ', 'pyr')).toBe('2η ΠΥΡΟΒΟΛΑΡΧΙΑ');
    expect(unitText('1ο ΤΑΓΜΑ', 'pyr', 'lochos')).toBe('1η ΜΟΙΡΑ');
    expect(unitText('Τάγματος', 'pyr')).toBe('Μοίρας');
    expect(unitText('ΗΚΑΛ', 'pyr', 'lochos')).toBe('ΗΚΑΠ');
  });
  it('πυροβολαρχία → ίλη and λόχος (the caller says `from`)', () => {
    expect(unitText('2η ΠΥΡΟΒΟΛΑΡΧΙΑ', 'ili', 'pyr')).toBe('2η ΙΛΗ');
    expect(unitText('4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ', 'lochos', 'pyr')).toBe('4ου ΛΟΧΟΥ');
    expect(unitText('2η ΜΟΙΡΑ', 'lochos', 'pyr')).toBe('2ο ΤΑΓΜΑ');
    expect(unitText('2η ΜΟΙΡΑ', 'ili', 'pyr')).toBe('2η ΕΠΧΙΑ');
    expect(unitText('Πυροβολαρχία', 'ili', 'pyr')).toBe('Ίλη');
    expect(unitText('ΗΚΑΠ', 'ili', 'pyr')).toBe('ΗΚΑΙ');
  });
  it('ίλη ↔ λόχος is as before, with or without `from`; a unit of ίλη or λόχος never reads ΜΟΙΡΑ', () => {
    expect(unitText('4ης ΙΛΗΣ', 'lochos')).toBe('4ου ΛΟΧΟΥ');
    expect(unitText('4ης ΙΛΗΣ', 'lochos', 'ili')).toBe('4ου ΛΟΧΟΥ');
    expect(unitText('2ο ΤΑΓΜΑ Ν/Σ', 'ili')).toBe('2η ΕΠΧΙΑ Ν/Σ');
    expect(unitText('ΜΟΙΡΑ ΑΝΑΠΑΥΣΗΣ', 'lochos')).toBe('ΜΟΙΡΑ ΑΝΑΠΑΥΣΗΣ');
    expect(unitText('ΜΟΙΡΑ ΑΝΑΠΑΥΣΗΣ', 'ili')).toBe('ΜΟΙΡΑ ΑΝΑΠΑΥΣΗΣ');
    expect(unitText('ΠΥΡΟΒΟΛΑΡΧΙΑ', 'ili')).toBe('ΠΥΡΟΒΟΛΑΡΧΙΑ');
  });
  it('formText: ίλη = the text itself; λόχος and πυροβολαρχία convert the template words', () => {
    expect(formText({}, '2η ΕΠΧΙΑ')).toBe('2η ΕΠΧΙΑ');
    expect(formText({ unitKind: 'lochos' }, '2η ΕΠΧΙΑ')).toBe('2ο ΤΑΓΜΑ');
    expect(formText({ unitKind: 'pyr' }, '2η ΕΠΧΙΑ')).toBe('2η ΜΟΙΡΑ');
    expect(formText({ unitKind: 'pyr' }, 'ΓΡΑΜΜΗ ΗΚΑΙ')).toBe('ΓΡΑΜΜΗ ΗΚΑΠ');
    expect(formText({ unitKind: 'pyr' }, 'ΑΛΧΙΑΣ ΙΛΗΣ')).toBe('ΑΛΧΙΑΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
  });
  it('unitSettingsFor from λόχος to πυροβολαρχία, and back', () => {
    const st = { unit: ['ΚΕΝ', '2ο ΤΑΓΜΑ', '4ος ΛΟΧΟΣ'] as [string, string, string], unitName: '4ου ΛΟΧΟΥ' };
    const p = unitSettingsFor(st, 'pyr', 'lochos');
    expect(p).toEqual({ unit: ['ΚΕΝ', '2η ΜΟΙΡΑ', '4η ΠΥΡΟΒΟΛΑΡΧΙΑ'], unitName: '4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ' });
    expect(unitSettingsFor(p, 'ili', 'pyr')).toEqual({ unit: ['ΚΕΝ', '2η ΕΠΧΙΑ', '4η ΙΛΗ'], unitName: '4ης ΙΛΗΣ' });
  });
});

describe('kindText (titles and words)', () => {
  it('ίλη titles go to the army ones for πυροβολαρχία and back', () => {
    expect(kindText('Ο ΙΛΑΡΧΟΣ ΙΛΗΣ', 'pyr', 'ili')).toBe('Ο ΛΟΧΑΓΟΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(kindText('Υπίλαρχοι', 'pyr')).toBe('Υπολοχαγοί');
    expect(kindText('Ο ΛΟΧΑΓΟΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ', 'ili', 'pyr')).toBe('Ο ΙΛΑΡΧΟΣ ΙΛΗΣ');
    expect(kindText('ΛΟΧΑΓΟΥ', 'ili', 'pyr')).toBe('ΙΛΑΡΧΟΥ');
  });
  it('λόχος ↔ πυροβολαρχία keeps the titles and changes only the unit words', () => {
    expect(kindText('Ο ΛΟΧΑΓΟΣ ΛΟΧΟΥ', 'pyr', 'lochos')).toBe('Ο ΛΟΧΑΓΟΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(kindText('Ο ΛΟΧΑΓΟΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ', 'lochos', 'pyr')).toBe('Ο ΛΟΧΑΓΟΣ ΛΟΧΟΥ');
    expect(kindText('ΤΑΓΜΑΤΑΡΧΗΣ ΤΑΓΜΑ', 'pyr', 'lochos')).toBe('ΤΑΓΜΑΤΑΡΧΗΣ ΜΟΙΡΑ');
  });
  it('ίλη ↔ λόχος keeps the results of before', () => {
    expect(kindText('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', 'lochos')).toBe('Ο ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ');
    expect(kindText('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', 'lochos', 'ili')).toBe('Ο ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ');
    expect(kindText('ΥΠΟΛΟΧΑΓΟΣ', 'ili')).toBe('ΥΠΙΛΑΡΧΟΣ');
  });
});

const withOld = () => {
  const s = fakeState();
  s.settings = {
    ...s.settings,
    unit: ['ΚΕΤΘ', '2η ΕΠΧΙΑ', '4η ΙΛΗ'],
    unitName: '4ης ΙΛΗΣ',
    sigs: { froura: [{ art: 'Ο', title: 'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', name: 'ΤΕΣΤ' }] },
  };
  s.cadreList = [{ id: 'c1', rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΤΕΣΤ', first: 'ΔΟΚΙΜΗ', role: 'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', active: true }];
  return s;
};

describe('the switch to and from pyr', () => {
  it('unitSwap lists «old → new» for ίλη → πυροβολαρχία', () => {
    const s = withOld();
    const pairs = unitSwap(s.settings, s.cadreList, 'pyr', 'ili').changes.map((c) => c.from + ' → ' + c.to);
    expect(pairs).toEqual(
      expect.arrayContaining(['2η ΕΠΧΙΑ → 2η ΜΟΙΡΑ', '4η ΙΛΗ → 4η ΠΥΡΟΒΟΛΑΡΧΙΑ', 'ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ → ΔΙΟΙΚΗΤΗΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ']),
    );
  });
  it('«Άλλαξέ τα όλα» to pyr is ONE command with ONE undo, and back to ίλη gives the texts back', () => {
    const s = withOld();
    const r = apply(s, { t: 'switchUnitKind', kind: 'pyr', all: true }, ctx);
    expect(r.state.settings.unitKind).toBe('pyr');
    expect(r.state.settings.unit).toEqual(['ΚΕΤΘ', '2η ΜΟΙΡΑ', '4η ΠΥΡΟΒΟΛΑΡΧΙΑ']);
    expect(r.state.settings.unitName).toBe('4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(r.state.settings.sigs?.froura?.[0].title).toBe('ΔΙΟΙΚΗΤΗΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(r.state.cadreList[0].role).toBe('ΔΙΟΙΚΗΤΗΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
    expect(r.text).toContain('Πυροβολαρχία / Μοίρα');
    const back = apply(r.state, { t: 'switchUnitKind', kind: 'ili', all: true }, ctx);
    expect(back.state.settings.unitKind).toBe('ili');
    expect(back.state.settings.unit).toEqual(['ΚΕΤΘ', '2η ΕΠΧΙΑ', '4η ΙΛΗ']);
    expect(back.state.settings.unitName).toBe('4ης ΙΛΗΣ');
    expect(back.state.cadreList[0].role).toBe('ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ');
  });
  it('λόχος → πυροβολαρχία keeps the officer titles', () => {
    const s0 = withOld();
    const l = apply(s0, { t: 'switchUnitKind', kind: 'lochos', all: true }, ctx).state;
    const p = apply(l, { t: 'switchUnitKind', kind: 'pyr', all: true }, ctx).state;
    expect(p.settings.unit[1]).toBe('2η ΜΟΙΡΑ');
    expect(p.settings.unitName).toBe('4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ');
  });
});

describe('ΗΚΑΠ with no file of the unit: a stop, nothing written', () => {
  const pyr = () => {
    const s = fakeState();
    return { ...s, settings: { ...s.settings, unitKind: 'pyr' as const } };
  };
  it('ownOnlyStop only for ΗΚΑΙ/ΗΚΑΠ of a pyr with no file', async () => {
    const { ownOnlyStop } = await import('../src/main/features/exports/forms');
    expect(ownOnlyStop('hkai', pyr())).toEqual({ form: 'hkai', file: '', ownOnly: true });
    expect(ownOnlyStop('froura', pyr())).toBeUndefined();
    expect(ownOnlyStop('hkai', fakeState())).toBeUndefined();
    const own = { ...pyr(), settings: { ...pyr().settings, forms: { hkai: { file: '/x/ΗΚΑΠ.xlsx' } } } };
    expect(ownOnlyStop('hkai', own as never)).toBeUndefined();
  });
  it('OwnOnlyError is a TemplateError and tplStopOf says ownOnly', async () => {
    const { OwnOnlyError, OWN_ONLY_TEXT, tplStopOf } = await import('../src/main/features/exports/forms');
    const { TemplateError } = await import('../src/main/exports');
    const e = new OwnOnlyError();
    expect(e).toBeInstanceOf(TemplateError);
    expect(e.message).toBe('Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας. Διάλεξέ το στον Οδηγό ΗΚΑΠ.');
    expect(OWN_ONLY_TEXT).toBe(e.message);
    expect(tplStopOf('hkai', pyr(), e)).toEqual({ form: 'hkai', file: '', ownOnly: true });
  });
  it('produce for hkai stops with OwnOnlyError, also with appTpl, and writes nothing', async () => {
    const { setStore } = await import('../src/main/app/state');
    setStore({ state: pyr() } as never);
    const { produce } = await import('../src/main/features/exports/build');
    const { OwnOnlyError } = await import('../src/main/features/exports/forms');
    await expect(produce('hkai', '2026-12-15', pyr())).rejects.toBeInstanceOf(OwnOnlyError);
    await expect(produce('hkai', '2026-12-15', pyr(), null, undefined, true)).rejects.toBeInstanceOf(OwnOnlyError);
  });
});
