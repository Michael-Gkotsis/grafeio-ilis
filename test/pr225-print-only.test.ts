// PR 2.25: «Μόνο εκτύπωση» leaves no file; a second «Βγάλε» has a free name; the lists and the window of the day.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { nextFree, numbered } from '../src/main/features/reports/dupName';
import { isPrintOnly, writeTempPrint } from '../src/main/features/reports/printOnly';
import { unitNominative } from '../src/core/reports/unitNom';
import { cellValue } from '../src/core/reports/cellValue';
import { tagKey } from '../src/core/reports/cells';
import { broughtTpls } from '../src/renderer/pages/reports/model/listView';
import { OUT_CHOICES } from '../src/renderer/pages/reports/model/pageRows';
import { dayItems, hdCheck, itemChecks, startTicks } from '../src/renderer/features/day-forms/model/items';
import { fakeState } from './fixtures';

describe('«Μόνο εκτύπωση» (P-161)', () => {
  it('only a form with out print and a print run leaves no file', () => {
    expect(isPrintOnly({ out: 'print' }, true)).toBe(true);
    expect(isPrintOnly({ out: 'file' }, true)).toBe(false);
    expect(isPrintOnly({ out: 'print' }, false)).toBe(false);
  });
  it('the temp file is written outside the papers folder and drop removes it with its folder', async () => {
    const papers = fs.mkdtempSync(path.join(os.tmpdir(), 'papers-'));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tmp-'));
    const t = await writeTempPrint(tmp, 'abc', 'ΑΓΓΑΡΕΙΑ 05-01-2027.xlsx', Buffer.from('x'));
    expect(fs.existsSync(t.file)).toBe(true);
    expect(path.basename(t.file)).toBe('ΑΓΓΑΡΕΙΑ 05-01-2027.xlsx');
    expect(t.file.startsWith(papers)).toBe(false);
    t.drop();
    t.drop(); // twice is fine
    expect(fs.existsSync(t.file)).toBe(false);
    expect(fs.existsSync(path.dirname(t.file))).toBe(false);
    expect(fs.readdirSync(papers)).toEqual([]);
    fs.rmSync(papers, { recursive: true, force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  it('the words of the choice no longer say that the file stays', () => {
    expect(OUT_CHOICES.find((x) => x.v === 'print')!.h).toContain('Δεν μένει αρχείο');
  });
});

describe('a second «Βγάλε» on the same day (P-140)', () => {
  it('numbered puts (n) before the extension', () => {
    expect(numbered('ΑΓΓΑΡΕΙΑ 05-01-2027.xlsx', 1)).toBe('ΑΓΓΑΡΕΙΑ 05-01-2027.xlsx');
    expect(numbered('ΑΓΓΑΡΕΙΑ 05-01-2027.xlsx', 2)).toBe('ΑΓΓΑΡΕΙΑ 05-01-2027 (2).xlsx');
  });
  it('nextFree gives the first free name', () => {
    const taken = new Set(['A.xlsx', 'A (2).xlsx']);
    expect(nextFree('A.xlsx', (n) => taken.has(n))).toBe('A (3).xlsx');
    expect(nextFree('B.xlsx', (n) => taken.has(n))).toBe('B.xlsx');
  });
});

describe('«Τα Excel που έφερα» (P-141 a)', () => {
  it('lists only the files the user brought', () => {
    const t = [
      { id: 'a', name: 'Δικό μου', file: 'a.xlsx' },
      {
        id: 'b',
        name: 'Έφτιαξε η εφαρμογή',
        file: 'b.xlsx',
        built: { title: '', cols: [], head: true, date: true, sig: 'none', land: false, sz: 11, fill: 'none' } as never,
      },
    ];
    expect(broughtTpls(t).map((x) => x.id)).toEqual(['a']);
  });
});

describe('«Όνομα μονάδας» in the nominative (P-190 a)', () => {
  it('turns the genitive into the nominative', () => {
    expect(unitNominative('4ης ΙΛΗΣ')).toBe('4η ΙΛΗ');
    expect(unitNominative('2ου ΛΟΧΟΥ')).toBe('2ος ΛΟΧΟΣ');
    expect(unitNominative('ΕΠΙΛΑΡΧΙΑΣ ΤΗΣ')).toBe('ΕΠΙΛΑΡΧΙΑ ΤΗΣ');
    expect(unitNominative('')).toBe('');
  });
  it('is a choice of the cell next to «4ης ΙΛΗΣ»', () => {
    const s = fakeState(3);
    const st = { ...s, settings: { ...s.settings, unitName: '4ης ΙΛΗΣ' } };
    const r = { title: '', name: 'Χ' };
    expect(cellValue(st, 'unitName', '2026-12-10', r, 0)).toBe('4ης ΙΛΗΣ');
    expect(cellValue(st, 'unitNom', '2026-12-10', r, 0)).toBe('4η ΙΛΗ');
    expect(tagKey('ΜΟΝΑΔΑ ΟΝΟΜΑΣΤΙΚΗ')).toBe('unitNom');
    expect(tagKey('ΜΟΝΑΔΑ')).toBe('unitName');
  });
});

describe('«Βγάλε όσα είναι έτοιμα…» (P-092 a, b)', () => {
  it('a paper that needs a look or cannot come out starts not ticked; «Για ενημέρωση» alone does not stop it', () => {
    const ok: { level: 'warn'; text: string }[] = [];
    const must = [{ level: 'warn' as const, text: 'x' }];
    const info = [{ level: 'warn' as const, text: 'y', info: true }];
    const err = [{ level: 'err' as const, text: 'z' }];
    expect(startTicks([ok, must, info, err])).toEqual([true, false, true, false]);
  });
  it('the Ημερήσια Διαταγή is a line of the window, with its missing fields as points to see', () => {
    const s = fakeState(5);
    const items = dayItems(s, '2026-12-10', '2026-12-11');
    const hd = items.find((x) => x.kind === 'hd');
    expect(hd).toBeTruthy();
    expect(items.map((x) => x.kind)).toEqual(['froura', 'hkai', 'hd', 'outs']);
    expect(itemChecks(s, hd!)).toEqual(hdCheck(s, hd!.date));
    for (const c of hdCheck(s, hd!.date)) expect(c.text).toMatch(/^Λείπει: /);
  });
});
