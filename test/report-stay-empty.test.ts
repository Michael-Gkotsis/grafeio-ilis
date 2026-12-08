// P-186 (sim Report 3, Q3 answered by Michael 7/12): on a form made from a file of the user, a column of the table that has a
// heading and is «— μένει κενή —» comes out empty: the example values of another unit do not stay under the new names.
import { describe, it, expect } from 'vitest';
import { Workbook } from '../src/main/xlsx';
import { fillReport, inspectTemplate } from '../src/main/reports';
import { rowsOf, type Report } from '../src/shared/reports';
import { fakeState } from './fixtures';

const D = '2026-10-19';
const BLOOD = ['Α+', '0-', 'Β+', 'ΑΒ+', '0+', 'Α-', 'Β-', 'ΑΒ-'];
/** 8 example rows of another unit: Α/Α, a name, a blood group, a remark, a formula in the 5th column. */
async function theirFile(mergeHead = false) {
  const wb = await Workbook.blank('Φ');
  const ws = await wb.sheet('Φ');
  ['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΟΜΑΔΑ ΑΙΜΑΤΟΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ', 'ΣΥΝΟΛΟ'].forEach((t, i) =>
    ws.set(String.fromCharCode(65 + i) + '1', t),
  );
  for (let i = 0; i < 8; i++) {
    const r = i + 2;
    ws.set('A' + r, i + 1);
    ws.set('B' + r, 'ΞΕΝΟΣ' + i);
    ws.set('C' + r, BLOOD[i]);
    ws.set('D' + r, 'παλιά' + i);
  }
  if (mergeHead) ws.addMerge('D1:D1');
  ws.set('A11', 'ΥΠΟΓΡΑΦΗ');
  return Buffer.from(await wb.save());
}
const report = (insp: Awaited<ReturnType<typeof inspectTemplate>>, keep: string[]): Report => ({
  id: 'r',
  name: 'Ομάδες',
  tpl: 't',
  kind: 'people',
  sheet: insp.sheet,
  head: insp.head,
  cells: [],
  cols: insp.headers.filter((h) => h.f && keep.includes(h.f)).map((h) => ({ c: h.c, f: h.f!, h: h.text })),
  pick: { from: 'all', mode: 'all' } as Report['pick'],
  sort: 'name',
  day: 'today',
  out: 'file',
});
async function run(buf: Buffer, keep: string[], n: number) {
  const insp = await inspectTemplate(buf, 'people');
  const s = fakeState(40);
  const rep = report(insp, keep);
  const ids = rowsOf(s, rep, D)
    .slice(0, n)
    .map((p) => p.id);
  const out = await fillReport(buf, s, rep, ids, D);
  const g = await (await Workbook.open(out.data)).values(insp.sheet, 40, 10);
  return { g, insp, out, col: (c: number, from = 2, to = 12) => g.slice(from - 1, to).map((r) => r[c] ?? null) };
}

describe('Έντυπα: «— μένει κενή —» αδειάζει τη στήλη του πίνακα (P-186)', () => {
  it('οι 8 παλιές ομάδες αίματος φεύγουν, και με λιγότερα άτομα από τις έτοιμες γραμμές', async () => {
    const { col, insp } = await run(await theirFile(), ['aa', 'name'], 3);
    expect(insp.headers.find((h) => h.text === 'ΟΜΑΔΑ ΑΙΜΑΤΟΣ')?.f).toBe('blood'); // the app knows the column; the user said «μένει κενή»
    expect(col(2).slice(0, 8)).toEqual(Array(8).fill(null));
  });
  it('η επικεφαλίδα, ο Α/Α και οι γραμμές κάτω από τον πίνακα μένουν· στήλη χωρίς κείμενο στην επικεφαλίδα μένει όπως είναι', async () => {
    const { g, col } = await run(await theirFile(), ['name'], 3);
    expect(g[0].slice(0, 4)).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΟΜΑΔΑ ΑΙΜΑΤΟΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ']);
    expect(col(0).slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // Α/Α not mapped here, but never emptied
    expect(g[10][0]).toBe('ΥΠΟΓΡΑΦΗ');
  });
  it('η στήλη που αντιστοίχισες μένει όπως πριν: γράφεται (και τα περισσευούμενα δείγματα αδειάζουν όπως πάντα)', async () => {
    const { col } = await run(await theirFile(), ['aa', 'name', 'blood'], 3);
    expect(
      col(2)
        .slice(0, 3)
        .some((v) => BLOOD.includes(String(v))),
    ).toBe(false);
    expect(col(2).slice(3, 8)).toEqual(Array(5).fill(null));
  });
  it('ΠΑΡΑΤΗΡΗΣΕΙΣ δεν αντιστοιχίστηκε: αδειάζει κι αυτή, όχι όμως ό,τι είναι έξω από τις στήλες του πίνακα', async () => {
    const { col } = await run(await theirFile(), ['aa', 'name'], 2);
    expect(col(3).slice(0, 8)).toEqual(Array(8).fill(null));
  });
  it('με περισσότερα άτομα από τις έτοιμες γραμμές: και οι γραμμές που μπήκαν είναι άδειες στη στήλη', async () => {
    const { col, g } = await run(await theirFile(), ['aa', 'name'], 10);
    expect(col(2, 2, 11)).toEqual(Array(10).fill(null));
    expect(g.some((r) => r[0] === 'ΥΠΟΓΡΑΦΗ')).toBe(true);
  });
});
