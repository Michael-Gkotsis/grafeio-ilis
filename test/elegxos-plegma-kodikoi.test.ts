// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Έλεγχος υπηρεσιών (Michael, 1/12): ο κωδικός της μέρας (dayCell) είναι ένας για την οθόνη και το Excel, και οι δύο επιλογές
// στηλών (checkCols). Με τις προεπιλογές δεν αλλάζει τίποτα: το Excel βγαίνει όπως πριν (τα κελιά και η σύνοψη του αρχείου).
import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { DEFAULT_BLOCKS, type AppState, type BlockDef, type Status } from '../src/shared/domain';
import { dayCell } from '../src/core/duty/dayCell';
import { checkColsOf, checkOwnCols, checkFormsOf } from '../src/core/duty/checkCols';
import { live } from '../src/shared/ranks';
import { PRE_CODE } from '../src/shared/hours';
import { dutyCheck } from '../src/main/excel';
import { Workbook } from '../src/main/xlsx';
import { checkSheet } from '../src/renderer/shared/lib/sheets/check';
import { fakeState } from './fixtures';

const YM = '2026-10';
const own = (id: string, name: string): BlockDef => ({ id, kind: 'other', name, armed: false, custom: true, posts: [{ k: id + 'a', label: name + ' 1', short: '1' }] });
const st = (o: Partial<Status> & Pick<Status, 'id' | 'pid' | 'type' | 'from' | 'to'>): Status => o as Status;
// 6 άτομα: Θ και δική υπηρεσία «ΠΥΛΗ» (έντυπο ΣΒΕΝ), δική υπηρεσία «ΚΟΥΖΙΝΑ» μόνο στο ΣΠΕΝ (ανενεργό έντυπο), άδεια, ιατρικό, προαναχώρηση
function fixture(): AppState {
  const s = fakeState(6);
  const th = DEFAULT_BLOCKS.find(b => b.id === 'th')!;
  const settings = { ...s.settings, phase: 'sven' as const, blocks: [th, own('c1', 'Πύλη')], blocksSpen: [...(s.settings.blocksSpen || []), own('c2', 'Κουζίνα')] };
  return {
    ...s, settings,
    guards: { '2026-10-02': { th1: 1, c1a: 2 }, '2026-10-05': { th2: 1 } },
    statuses: [
      st({ id: 'l1', pid: 3, type: 'LEAVE', from: '2026-10-10', to: '2026-10-12', kind: 'Κανονική' }),
      st({ id: 'e1', pid: 4, type: 'EY', from: '2026-10-07', to: '2026-10-08' }),
      st({ id: 'p1', pid: 5, type: 'LEAVE', from: '2026-10-19', to: '2026-10-25', leaveFrom: '2026-10-20', kind: 'Κανονική' })
    ]
  };
}
const withCols = (s: AppState, checkCols: AppState['settings']['checkCols']): AppState => ({ ...s, settings: { ...s.settings, checkCols } });
const xl = async (s: AppState) => { const wb = await Workbook.open((await dutyCheck(s, YM)).data); return wb.values(wb.sheetNames()[0]); };
// τα κελιά της γραμμής 3 (επικεφαλίδες) με το ExcelJS: ο Workbook.values κόβει τις τελευταίες στήλες
const head = async (s: AppState, ym = YM): Promise<string[]> => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await dutyCheck(s, ym)).data); const v = wb.worksheets[0].getRow(3).values as unknown[]; return v.slice(1).map(String); };
const tail = async (s: AppState, ym = YM) => { const h = await head(s, ym); return h.slice(h.indexOf('ΘΑΛ.')); };
const sha = async (buf: Buffer) => { const z = await JSZip.loadAsync(buf); const h = crypto.createHash('sha256'); for (const n of Object.keys(z.files).sort()) h.update(n).update(await z.files[n].async('string')); return h.digest('hex'); };

describe('Έλεγχος υπηρεσιών: dayCell', () => {
  const s = fixture(); const ls = live(s);
  it('υπηρεσία πρώτη, μετά ο λόγος απουσίας, αλλιώς κενό', () => {
    expect(dayCell(s, ls, 3, '2026-10-10', 'Θ1α')).toEqual({ text: 'Θ1α', abs: false });
    expect(dayCell(s, ls, 3, '2026-10-10', undefined)).toEqual({ text: 'Κ.Α', abs: true });
    expect(dayCell(s, ls, 4, '2026-10-07', '')).toEqual({ text: 'Ε.Υ', abs: true });
    expect(dayCell(s, ls, 3, '2026-10-13', undefined)).toEqual({ text: '', abs: false });
  });
  it('μέρα προαναχώρησης: ΠΡΟΑΝ. αντί για Κ.Α', () => {
    expect(dayCell(s, ls, 5, '2026-10-19', undefined).text).toBe(PRE_CODE);
    expect(dayCell(s, ls, 5, '2026-10-21', undefined).text).toBe('Κ.Α');
  });
});

describe('Έλεγχος υπηρεσιών: οθόνη = Excel', () => {
  it('κάθε κελί μέρας της οθόνης είναι ίδιο με του Excel', async () => {
    const s = fixture(); const rows = await xl(s); const g = checkSheet(s, YM); const h = rows[2];
    for (const p of s.people) {
      const r = rows.find(x => x[2] === p.last)!; const gr = g.rows.find(x => String(x[1]?.v).includes(p.last))!;
      for (let d = 1; d <= 31; d++) expect(gr[g.rows[1].length - 31 + d - 1]?.v, p.last + ' ' + d).toBe(String(r[h.indexOf(String(d))] ?? ''));
    }
  });
});

describe('Έλεγχος υπηρεσιών: προεπιλογές = όπως πριν', () => {
  it('Excel: τα κελιά όπως σήμερα (απουσίες, ΠΡΟΑΝ., δική υπηρεσία και των δύο εντύπων)', async () => {
    const rows = await xl(fixture()); const h = rows[2]; const L = (i: number) => fixture().people[i - 1].last;
    const at = (pid: number, d: number) => rows.find(x => x[2] === L(pid))![h.indexOf(String(d))];
    expect([at(1, 2), at(2, 2), at(1, 5), at(3, 10), at(3, 12), at(4, 7), at(5, 19), at(5, 20), at(5, 21)]).toEqual(['Θ1α', 'Υ', 'Θ2α', 'Κ.Α', 'Κ.Α', 'Ε.Υ', PRE_CODE, 'Κ.Α', 'Κ.Α']);
    expect(await tail(fixture())).toEqual(['ΘΑΛ.', 'ΣΥΝ.', 'ΑΡΓ.', 'Θ', 'Μ', 'ΛΥ', 'ΠΥΛΗ', 'ΚΟΥΖΙΝΑ']);
  });
  it('Excel: ίδιο αρχείο με τη ρύθμιση χωρίς τιμές και με τις προεπιλογές γραμμένες', async () => {
    const a = await sha((await dutyCheck(fixture(), YM)).data);
    expect(a).toBe('64174c01f588fc07b51fbe89d9de12108c6e17c9f692f277b5b4d25474c1b4c6');   // το αρχείο όπως βγαινε πριν από το dayCell και το checkCols
    expect(await sha((await dutyCheck(withCols(fixture(), {}), YM)).data)).toBe(a);
    expect(await sha((await dutyCheck(withCols(fixture(), { onlyUsed: false, forms: 'all' }), YM)).data)).toBe(a);
  });
  it('οθόνη: προεπιλεγμένες στήλες Θ, Μ, ΛΥ μόνο', () => {
    const g = checkSheet(fixture(), YM);
    expect(g.rows[1].slice(0, 8).map(c => c?.v)).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛ.', 'ΑΡΓ.', 'ΣΥΝ.', 'Θ', 'Μ', 'ΛΥ']);
    expect(g.rows[1].length).toBe(8 + 31);
  });
});

describe('Έλεγχος υπηρεσιών: στήλες υπηρεσιών (checkCols)', () => {
  it('προεπιλογές ανά θέση', () => {
    const s = fixture();
    expect(checkColsOf(s.settings)).toEqual({ onlyUsed: false, forms: undefined });
    expect([checkFormsOf(s.settings, 'list'), checkFormsOf(s.settings, 'grid'), checkFormsOf(s.settings, 'excel')]).toEqual(['active', 'none', 'all']);
    const t = withCols(s, { forms: 'active' }).settings;
    expect([checkFormsOf(t, 'list'), checkFormsOf(t, 'grid'), checkFormsOf(t, 'excel')]).toEqual(['active', 'active', 'active']);
  });
  it('δικές υπηρεσίες: ενεργό έντυπο ή όλα', () => {
    const s = fixture();
    expect(checkOwnCols(s.settings, 'active').map(c => c.name)).toEqual(['ΠΥΛΗ']);
    expect(checkOwnCols(s.settings, 'all').map(c => c.name)).toEqual(['ΠΥΛΗ', 'ΚΟΥΖΙΝΑ']);
    expect(checkOwnCols(s.settings, 'none')).toEqual([]);
  });
  it('Excel: «ενεργό έντυπο» κόβει τη στήλη του άλλου εντύπου', async () => {
    expect(await tail(withCols(fixture(), { forms: 'active' }))).toEqual(['ΘΑΛ.', 'ΣΥΝ.', 'ΑΡΓ.', 'Θ', 'Μ', 'ΛΥ', 'ΠΥΛΗ']);
  });
  it('Excel: «μόνο όσες έχουν υπηρεσίες» κόβει Μ, ΛΥ και ΚΟΥΖΙΝΑ (0 υπηρεσίες τον μήνα)', async () => {
    const s = withCols(fixture(), { onlyUsed: true }); const rows = await xl(s); const h = rows[2];
    expect(await tail(s)).toEqual(['ΘΑΛ.', 'ΣΥΝ.', 'ΑΡΓ.', 'Θ', 'ΠΥΛΗ']);
    const r = rows.find(x => x[2] === fixture().people[0].last)!; expect(r[h.indexOf('Θ')]).toBe(2);
  });
  it('Excel: άλλος μήνας χωρίς υπηρεσίες: μένουν μόνο ΘΑΛ., ΣΥΝ., ΑΡΓ.', async () => {
    expect(await tail(withCols(fixture(), { onlyUsed: true }), '2026-11')).toEqual(['ΘΑΛ.', 'ΣΥΝ.', 'ΑΡΓ.']);
  });
  it('οθόνη: με επιλογή εντύπου προστίθενται οι δικές υπηρεσίες· με «μόνο όσες» φεύγουν οι άδειες', () => {
    const hd = (s: AppState) => checkSheet(s, YM).rows[1].slice(0, 12).map(c => c?.v).filter(v => typeof v === 'string' && !/^\d+$/.test(v as string));
    expect(hd(withCols(fixture(), { forms: 'all' }))).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛ.', 'ΑΡΓ.', 'ΣΥΝ.', 'Θ', 'Μ', 'ΛΥ', 'ΠΥΛΗ', 'ΚΟΥΖΙΝΑ']);
    expect(hd(withCols(fixture(), { forms: 'active', onlyUsed: true }))).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛ.', 'ΑΡΓ.', 'ΣΥΝ.', 'Θ', 'ΠΥΛΗ']);
  });
  it('οθόνη: το κελί μέρας δείχνει τον λόγο απουσίας με πλάγια (ab)', () => {
    const s = fixture(); const g = checkSheet(s, YM);
    const r = g.rows.find(x => String(x[1]?.v).includes(s.people[2].last))!; const c = r[8 + 9]!;
    expect(c.v).toBe('Κ.Α'); expect(c.s).toContain('ab');
  });
});
