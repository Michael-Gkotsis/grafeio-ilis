// PR 2.23: the screen and behaviour parts: the line that says why the ΗΚΑΙ numbers differ, the vehicle switch rule, the
// search for the switches, each rank once in «Νέα γραμμή», and the paper that changed its name ΗΚΑΙ → ΗΚΑΛ. Only made-up names.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiGapText } from '../src/core/hkai/hkaiGap';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { isLeavesClosedWarning, leavesClosedText } from '../src/core/hkai/hkaiText';
import { vehSwitchShown } from '../src/renderer/features/hk-veh-switch';
import { eachOnce } from '../src/renderer/features/hk-rows/model/useHkRows';
import { ROUTES, searchSettings, isTabWhere } from '../src/renderer/pages/settings/model/settingsIndex';
import { followRename, kindRenamed, retireFile, retireRenamed } from '../src/main/features/exports/renamedKind';
import type { OutRec } from '../src/main/app/types';
import { fakeState } from './fixtures';

const D = '2026-11-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;

describe('«Δύναμη» και «Σήμερα» λένε γιατί διαφέρουν από την ΗΚΑΙ (P-055 P-081 P-242 d)', () => {
  it('η γραμμή παίρνει τους αριθμούς από το ίδιο hkaiCounts με το χαρτί', () => {
    let s = fakeState(12);
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑΣ', first: 'ΠΡΩΤΟΣ' } });
    s = run(s, { t: 'declare', cmd: { type: 'EY', pids: [2, 3], from: D, to: D } as never });
    const h = hkaiCounts(s, D);
    expect(h.kol).toBe(2);
    expect(hkaiGapText(s, D)).toBe('Η ΗΚΑΙ μετρά 2 κωλυόμενους (υπηρεσία, ΕΥ, ποινές) και ' + h.cadreN + ' στελέχη.');
  });
  it('χωρίς κωλυόμενους και στελέχη δεν γράφει τίποτα', () => {
    expect(hkaiGapText(fakeState(5), D)).toBe('');
  });
  it('οι Διαθέσιμοι της ΗΚΑΙ είναι ήδη Δύναμη − Απόντες, όπως ο τύπος του εντύπου (AA = E − Z)', () => {
    const h = hkaiCounts(fakeState(12), D);
    expect(h.avail).toBe(h.total - h.apo);
  });
});

describe('τα οχήματα και η ΗΚΑΙ (P-051 P-065)', () => {
  const withVeh = (off: boolean) => {
    let s = fakeState(6);
    s = run(s, {
      t: 'saveAsset',
      asset: { cat: 'troxofora', type: 'ΜΑΝ', no: '1', plate: 'ΕΣ 1', state: 'ok' },
      date: D,
    });
    return off ? run(s, { t: 'setSettings', settings: { hkai: { off: ['veh'] } }, text: 'x' }) : s;
  };
  it('η γραμμή φαίνεται μόνο με οχήματα και κλειστή την ενότητα', () => {
    expect(vehSwitchShown(withVeh(true))).toBe(true);
    expect(vehSwitchShown(withVeh(false))).toBe(false);
    expect(vehSwitchShown(fakeState(6))).toBe(false);
  });
});

describe('η αναζήτηση ρυθμίσεων βρίσκει τους διακόπτες και ανοίγει εκεί που είναι', () => {
  it('«οχήματα» και «άδειες στο 3» ανοίγουν το Στήσιμο της ΗΚΑΙ στην ίδια οθόνη (hkset)', () => {
    for (const q of ['οχήματα', 'Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ', 'άδειες στο 3. Άδειες']) {
      const w = searchSettings(q).find((e) => e.where === ROUTES.hkai)?.where;
      expect(w, q).toBe(ROUTES.hkai);
    }
    expect(ROUTES.hkai.params).toEqual({ hkset: 'back' });   // PC.6a: `hkset` is the tab of the page «ΗΚΑΙ › Στήσιμο»; «Ενότητες» is «Πίσω σελίδα»
  });
  it('«Υπογραφές στη σελίδα 2 των Εξοδούχων» ανοίγει τις υπογραφές των Εξοδούχων (P-045)', () => {
    const w = searchSettings('σελίδα 2 των Εξοδούχων')[0]?.where;
    expect(w && isTabWhere(w) && [w.tab, w.form]).toEqual(['sigs', 'outs']);
  });
});

describe('«Νέα γραμμή»: κάθε βαθμός μία φορά (P-043)', () => {
  it('eachOnce κρατά το πρώτο και δεν μετρά διαφορά στην τελεία ή στους τόνους', () => {
    expect(eachOnce(['ΛΧΙΑΣ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ', 'ΔΝΕΑΣ', 'ΣΤΡ', 'ΣΤΡ.'])).toEqual(['ΛΧΙΑΣ', 'ΔΝΕΑΣ', 'ΣΤΡ']);
  });
});

describe('η προειδοποίηση για τις άδειες έχει κουμπιά στο αποτέλεσμα (P-219)', () => {
  it('το αναγνωρίζει από την πρόταση του ελέγχου, όχι από άλλη προειδοποίηση', () => {
    expect(isLeavesClosedWarning(leavesClosedText(1))).toBe(true);
    expect(isLeavesClosedWarning(leavesClosedText(3))).toBe(true);
    expect(isLeavesClosedWarning('Ο χάρτης δεν είναι έτοιμος')).toBe(false);
  });
});

describe('ΗΚΑΙ → ΗΚΑΛ: το παλιό αρχείο της μέρας πάει στα «_προηγούμενα» (P-216 a)', () => {
  it('kindRenamed: μόνο η πρώτη λέξη αλλάζει', () => {
    expect(kindRenamed('ΗΚΑΙ 18-01-2027.xlsx', 'ΗΚΑΛ 18-01-2027.xlsx')).toBe(true);
    expect(kindRenamed('ΗΚΑΛ 18-01-2027.xlsx', 'ΗΚΑΙ 18-01-2027.xlsx')).toBe(true);
    expect(kindRenamed('ΗΚΑΙ 18-01-2027.xlsx', 'ΗΚΑΙ 18-01-2027.xlsx')).toBe(false);
    expect(kindRenamed('ΗΚΑΙ 18-01-2027.xlsx', 'ΗΚΑΛ 19-01-2027.xlsx')).toBe(false);
    expect(kindRenamed('ΦΡΟΥΡΑ 18-01-2027.xlsx', 'ΗΚΑΛ 18-01-2027.xlsx')).toBe(false);
  });
  it('retireRenamed: το παλιό αρχείο μετακινείται, η εγγραφή φεύγει, οι άλλες μένουν', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr223-'));
    const old = path.join(dir, 'ΗΚΑΙ 18-01-2027.xlsx');
    const fresh = path.join(dir, 'ΗΚΑΛ 18-01-2027.xlsx');
    const other = path.join(dir, 'ΗΚΑΙ 19-01-2027.xlsx');
    for (const f of [old, fresh, other]) fs.writeFileSync(f, 'x');
    const rec = (file: string, date: string) => ({ kind: 'hkai', date, file }) as unknown as OutRec;
    const kept = retireRenamed([rec(old, '2027-01-18'), rec(other, '2027-01-19')], rec(fresh, '2027-01-18'));
    expect(kept.map((x) => x.file)).toEqual([other]);
    expect(fs.existsSync(old)).toBe(false);
    expect(fs.existsSync(fresh) && fs.existsSync(other)).toBe(true);
    const prev = fs.readdirSync(path.join(dir, '_προηγούμενα'));
    expect(prev).toHaveLength(1);
    expect(prev[0]).toMatch(/^ΗΚΑΙ 18-01-2027 @ \d{4}-\d{2}-\d{2} \d{6}\.xlsx$/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('followRename: η αυτόματη ενημέρωση γράφει με το νέο όνομα, και όταν το παλιό αρχείο λείπει', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr223-'));
    const old = path.join(dir, 'ΗΚΑΙ 18-01-2027.xlsx');
    fs.writeFileSync(old, 'x');
    const o = { kind: 'hkai', date: '2027-01-18', file: old, printedAt: '07:35' } as unknown as OutRec;
    followRename(o, 'ΗΚΑΛ 18-01-2027.xlsx');
    expect(o.file).toBe(path.join(dir, 'ΗΚΑΛ 18-01-2027.xlsx'));
    expect(o.printedAt).toBeUndefined();
    expect(fs.existsSync(old)).toBe(false);
    expect(fs.readdirSync(path.join(dir, '_προηγούμενα'))).toHaveLength(1);
    // the user deleted the old file: no error, the record still follows the new name
    const gone = {
      kind: 'hkai',
      date: '2027-01-18',
      file: path.join(dir, 'ΗΚΑΙ 19-01-2027.xlsx'),
    } as unknown as OutRec;
    expect(() => followRename(gone, 'ΗΚΑΛ 19-01-2027.xlsx')).not.toThrow();
    expect(path.basename(gone.file)).toBe('ΗΚΑΛ 19-01-2027.xlsx');
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('retireFile throws for a missing file (retireRenamed then keeps that record)', () => {
    expect(() => retireFile('/nonexistent-dir-pr223/ΗΚΑΙ 1.xlsx')).toThrow();
  });
});
