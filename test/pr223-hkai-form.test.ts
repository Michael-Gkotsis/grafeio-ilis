// PR 2.23: ΗΚΑΙ με το έντυπο της εφαρμογής: μία γραμμή οχημάτων ανά είδος, ο υπαξιωματικός της μέρας στα όργανα υπηρεσίας,
// ο πολιτικός εκτός «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ». Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiVehLines, vehicleKinds } from '../src/core/assets/vehicleLines';
import { dutyNcos } from '../src/core/cadre/dutyNcos';
import { hkRowsOf } from '../src/core/people/hkRows';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { vehHkai } from '../src/core/assets/vehicles';
import { fillHkai } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;
const add = (s: AppState, cat: string, type: string, plate: string) =>
  run(s, { t: 'saveAsset', asset: { cat, type, no: plate, plate, state: 'ok' }, date: D });
const withReg = (s: AppState) => run(s, { t: 'setSettings', settings: { hkai: { vehReg: true } }, text: 'x' });
function vehicles() {
  let s = fakeState(12);
  s = add(s, 'troxofora', 'ΜΑΝ 6t', 'ΕΣ 1');
  s = add(s, 'troxofora', 'HUMMER', 'ΕΣ 2');
  s = add(s, 'erpystr', 'M113', 'ΕΣ 3');
  s = add(s, 'politikou', 'Nissan', 'ΕΣ 4');
  return withReg(s);
}
const back = async (s: AppState) => {
  const wb = await Workbook.open((await fillHkai(T('hkai.xlsx'), s, D)).data);
  return wb.sheet(1);
};

describe('ΗΚΑΙ πίσω σελίδα: μία γραμμή για κάθε είδος οχήματος', () => {
  it('τρία είδη = τρεις γραμμές, κάθε μία με τους δικούς της αριθμούς, και τα σύνολα ίδια με πριν', () => {
    const s = vehicles();
    expect(vehicleKinds(s)).toHaveLength(3);
    const lines = hkaiVehLines(s, D);
    expect(lines.map((l) => l.type)).toEqual(['ΤΡΟΧΟΦΟΡΑ', 'ΕΡΠΥΣΤΡΙΟΦΟΡΑ', 'ΠΟΛΙΤΙΚΟΥ ΤΥΠΟΥ']);
    expect(lines.map((l) => l.prov)).toEqual([2, 1, 1]);
    expect(lines.reduce((a, l) => a + (l.prov || 0), 0)).toBe(vehHkai(s, D)!.prov);
  });
  it('με το μητρώο κλειστό μένει η μία γραμμή που έγραψε ο χρήστης', () => {
    const typed = { type: '1/4 τόνων', prov: 2 };
    const s = run(vehicles(), { t: 'setSettings', settings: { hkai: { vehReg: false, veh: typed } }, text: 'x' });
    expect(hkaiVehLines(s, D)).toEqual([typed]);
  });
  it('στο έντυπο: οι γραμμές μπαίνουν η μία κάτω από την άλλη και τα υπόλοιπα κατεβαίνουν', async () => {
    const bk = await back(vehicles());
    expect([bk.get('F5'), bk.get('F6'), bk.get('F7')]).toEqual(['ΤΡΟΧΟΦΟΡΑ', 'ΕΡΠΥΣΤΡΙΟΦΟΡΑ', 'ΠΟΛΙΤΙΚΟΥ ΤΥΠΟΥ']);
    expect([bk.get('G5'), bk.get('G6'), bk.get('G7')]).toEqual(['2', '1', '1']);
    // «1. ΕΓΓΡΑΦΕΣ» was on row 8 and goes two rows down; the guards table (left) has its totals with the same move
    expect(bk.get('F10')).toMatch(/^1\. ΕΓΓΡΑΦΕΣ/);
    expect(bk.get('A10')).toBe('24ώρες');
    expect(bk.formula('E10')).toBe('D10+C10+B10');
    expect(bk.formula('B17')).toBe('B5+B10+B13');
  });
});

describe('ΗΚΑΙ πίσω σελίδα: ο υπαξιωματικός της μέρας', () => {
  const CFG = {
    groups: [
      {
        id: 'g1',
        name: 'ΑΥΔΜ',
        services: [{ id: 's1', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: 'yp' }],
      },
    ],
    limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
    rest: 1,
    carry: true,
    fairHol: true,
  };
  function withNco() {
    let s = run(fakeState(12), { t: 'setSettings', settings: { cadreDuty: CFG as never }, text: 'x' });
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑΣ', first: 'ΠΡΩΤΟΣ' } });
    return run(s, { t: 'saveCadreDuty', duty: { date: D, svc: 's1', cid: s.cadreList[0].id } });
  }
  it('dutyNcos: ο Λοχίας με υπηρεσία εντός στρατοπέδου, όχι όποιος δεν έχει', () => {
    expect(dutyNcos(withNco(), D)).toBe('ΛΧΙΑΣ ΑΛΦΑΣ ΠΡΩΤΟΣ');
    expect(dutyNcos(withNco(), '2026-11-18')).toBe('');
    expect(dutyNcos(fakeState(3), D)).toBe('');
  });
  it('στο έντυπο: γράφεται κάτω από το Δ/Υ στα «Υπαξιωματικοί»', async () => {
    const bk = await back(withNco());
    expect(bk.get('A21')).toBe('Υπαξιωματικοί:');
    expect(bk.get('A24')).toBe('ΛΧΙΑΣ ΑΛΦΑΣ ΠΡΩΤΟΣ');
  });
});

describe('ΗΚΑΙ μπροστινή σελίδα: ο πολιτικός δεν είναι στο «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ»', () => {
  function civil() {
    let s = fakeState(12);
    s = run(s, { t: 'setHkRows', rows: [{ name: 'Πολιτικοί', grp: 'civ', ranks: ['Μ.Υ.'] }], text: 'x' } as never);
    return run(s, { t: 'saveCadre', cadre: { rank: 'Μ.Υ.', hk: 'Πολιτικοί', last: 'ΒΗΤΑΣ', first: 'ΔΕΥΤΕΡΟΣ' } });
  }
  it('η γραμμή είναι μετά το άθροισμα των οπλιτών, όχι μέσα σε αυτό', () => {
    const R = hkRowsOf(civil().settings.lists);
    expect(R.civ).toEqual(['Πολιτικοί']);
    expect(R.nco).not.toContain('Πολιτικοί');
    expect(hkaiCounts(civil(), D).rank['Πολιτικοί'].n).toBe(1);
  });
  it('στο έντυπο: τα ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ δεν έχουν τη γραμμή, το ΓΕΝΙΚΟ ΣΥΝΟΛΟ την έχει', async () => {
    const wb = await Workbook.open((await fillHkai(T('hkai.xlsx'), civil(), D)).data);
    const { cells } = (await wb.sheet(0)).dump();
    const rowOf = (t: string) =>
      Number(
        Object.keys(cells)
          .find((k) => /^A\d+$/.test(k) && cells[k] === t)!
          .slice(1),
      );
    const [opl, civ, gen] = [rowOf('ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ'), rowOf('ΠΟΛΙΤΙΚΟΙ'), rowOf('ΓΕΝΙΚΟ ΣΥΝΟΛΟ')];
    expect([civ, gen]).toEqual([opl + 1, opl + 2]);
    const col = Object.keys(cells).find(
      (k) => new RegExp('^[B-Z]' + gen + '$').test(k) && /^=SUM/.test(String(cells[k])),
    )!;
    const L = col.replace(/\d+$/, '');
    expect(cells[L + opl]).not.toContain(L + civ);
    expect(cells[col]).toContain(L + civ);
  });
});
