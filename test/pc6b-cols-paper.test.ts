// PC.6b: the paper of the app's own ΗΚΑΙ with the new settings of «ΗΚΑΙ › Στήσιμο › Στήλες».
// (a) nothing set = the same bytes; (b) another heading of a base column; (c) a column with a value of the app after
// «Διαθέσιμοι» (heading, number, total formula, the totals and «Διαθέσιμοι» are not touched, the old column on its right moved);
// (d) a column that sums others (SUM formula on each row and each total row); (e) a form without «Διαθέσιμοι» takes none and says so.
// Only fake names.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fillHkai } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const D = '2026-10-12';
const tpl = () => fs.readFileSync(path.join(__dirname, '..', 'templates', 'hkai.xlsx'));
let seq = 0;
const go = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'p' + ++seq }).state;
const sheetOf = async (s: AppState) => {
  const r = await fillHkai(tpl(), s, D);
  const wb = await Workbook.open(r.data);
  return { fr: await wb.sheet(0), r };
};

describe('PC.6b: the paper', () => {
  it('nothing set (also empty lists) gives the same file', async () => {
    const base = fakeState(20);
    const a = await fillHkai(tpl(), base, D);
    const b = await fillHkai(tpl(), go(base, { t: 'setHkCols', cols: [], heads: {} }), D);
    expect(Buffer.compare(a.data, b.data)).toBe(0);
  });

  it('another heading of a base column goes into its heading cell, in capitals; the rest stays', async () => {
    const base = fakeState(20);
    const was = (await sheetOf(base)).fr;
    const { fr } = await sheetOf(go(base, { t: 'setHkCols', cols: [], heads: { mag: 'Καραντίνα', avail: 'Έτοιμοι' } }));
    expect(fr.get('K7')).toBe('ΚΑΡΑΝΤΙΝΑ');
    expect(fr.get('AA6')).toBe('ΕΤΟΙΜΟΙ');
    expect(fr.get('L7')).toBe(was.get('L7'));
    expect(fr.formula('AA17')).toBe(was.formula('AA17'));
  });

  it('a column with a value: after «Διαθέσιμοι», heading, number, total formula; totals and «Διαθέσιμοι» as before', async () => {
    const base = fakeState(20);
    const was = (await sheetOf(base)).fr;
    const s = go(base, { t: 'setHkCols', cols: [], info: [{ name: 'Κψμ', val: { k: 'post', v: 'ΚΨΜ' } }] });
    const { fr } = await sheetOf(s);
    expect(fr.get('AB6')).toBe('ΚΨΜ');
    expect(fr.get('AA6')).toBe(was.get('AA6'));
    expect(fr.formula('AA17')).toBe(was.formula('AA17'));
    expect(fr.formula('AA22')).toBe(was.formula('AA22'));
    expect(fr.get('AC6')).toBe(was.get('AB6')); // «Μισθοτροφοδοτηθέντες…» moved one column right
    expect(Number(fr.get('AB29'))).toBe(1); // the soldier with the post is in «Στρατιώτες»
    expect(fr.formula('AB30')).toBe('SUM(AB23:AB29)');
    expect(fr.formula('AB31')).toBe('SUM(AB22,AB30)');
  });

  it('a column that sums others: SUM of those cells on every rank row and total row', async () => {
    const s = go(fakeState(20), { t: 'setHkCols', cols: [], info: [{ name: 'Δυο μαζί', sum: ['yp', 'ey'] }] });
    const { fr } = await sheetOf(s);
    expect(fr.get('AB6')).toBe('ΔΥΟ ΜΑΖΙ');
    expect(fr.formula('AB17')).toBe('SUM(F17,G17)');
    expect(fr.formula('AB22')).toBe('SUM(F22,G22)');
    expect(fr.formula('AB31')).toBe('SUM(F31,G31)');
  });
});
