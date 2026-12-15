// PR 2.25 (P-187): an old name under a signature of the user's own Excel: found, asked, cleared, warned once.
import { describe, expect, it } from 'vitest';
import { oldSigPlan, oldSigWarning, oldSigners, sigNameKey } from '../src/core/reports/oldSigners';
import { oldSigRows, setOldSig } from '../src/renderer/pages/reports/model/oldSig';
import { fillReport } from '../src/main/reports';
import { Workbook, colName } from '../src/main/xlsx';
import { defaultPick, type Report } from '../src/shared/reports';
import { fakeState } from './fixtures';

const OLD = 'ΙΛΧΟΣ (ΤΘ) ΜΠΑΡΜΠΑΣ ΝΙΚΟΛΑΟΣ';
const NEW = 'ΙΛΧΟΣ (ΤΘ) ΔΕΛΗΣ ΑΛΕΞΑΝΔΡΟΣ';
const grid = [[], ['Ο ΔΙΟΙΚΗΤΗΣ ΤΗΣ ΥΠΟΜΟΝΑΔΑΣ'], [OLD], [], [NEW]];

describe('finding the old names', () => {
  it('a person under a signature title that is not the signer now', () => {
    const f = oldSigners(grid, [NEW]);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ row: 2, col: 0, text: OLD, key: sigNameKey(OLD) });
  });
  it('the signer of now is not old; a column heading «ΥΠΟΓΡΑΦΗ» is no title', () => {
    expect(oldSigners([[], ['Ο ΔΙΟΙΚΗΤΗΣ'], [NEW]], [NEW])).toEqual([]);
    expect(oldSigners([['ΥΠΟΓΡΑΦΗ'], [OLD]], [])).toEqual([]);
  });
  it('a name far under the title or under the next title is not taken', () => {
    expect(oldSigners([['Ο ΔΙΟΙΚΗΤΗΣ'], [], [], [], [], [], [OLD]], [])).toEqual([]);
    expect(oldSigners([['Ο ΔΙΟΙΚΗΤΗΣ'], ['Ο ΛΟΧΙΑΣ'], [OLD]], []).map((x) => x.row)).toEqual([2]);
  });
  it('the plan clears the answered «empty» and counts the ones with no answer', () => {
    const f = oldSigners(grid, [NEW]);
    expect(oldSigPlan(f, undefined)).toMatchObject({ clear: [], waiting: f });
    expect(oldSigPlan(f, { [f[0].key]: 'empty' })).toMatchObject({ clear: f, waiting: [] });
    expect(oldSigPlan(f, { [f[0].key]: 'keep' })).toMatchObject({ clear: [], waiting: [] });
    expect(oldSigWarning(1)).toMatch(/παλιό όνομα/);
  });
});

describe('the page', () => {
  const st = fakeState(3).settings;
  const insp = {
    sigNames: [
      { text: OLD, key: sigNameKey(OLD) },
      { text: NEW, key: sigNameKey(NEW) },
    ],
  };
  it('lists the names the form does not write now and keeps the answer', () => {
    const rows = oldSigRows(insp, { oldSig: { [sigNameKey(OLD)]: 'empty' } }, st, { sergeant: '', commander: NEW });
    expect(rows).toEqual([{ text: OLD, key: sigNameKey(OLD), answer: 'empty' }]);
  });
  it('setOldSig adds, changes and takes back an answer (the field goes when empty)', () => {
    const a = setOldSig({}, 'K', 'empty');
    expect(a).toEqual({ K: 'empty' });
    expect(setOldSig({ oldSig: a }, 'K', 'keep')).toEqual({ K: 'keep' });
    expect(setOldSig({ oldSig: a }, 'K', null)).toBeUndefined();
  });
});

describe('the export', () => {
  async function tpl(): Promise<Buffer> {
    const wb = await Workbook.blank('Λ');
    const ws = await wb.sheet(0);
    for (const [i, h] of ['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].entries()) ws.set(colName(i + 1) + 2, h);
    ws.set('A3', '{Α/Α}');
    ws.set('C8', 'Ο ΔΙΟΙΚΗΤΗΣ');
    ws.set('C9', OLD);
    return wb.save();
  }
  const rep = (x: Partial<Report>): Report => ({
    id: 'r',
    name: 'Χ',
    tpl: 't',
    kind: 'people',
    sheet: 'Λ',
    head: 2,
    cols: [
      { c: 1, f: 'aa', h: 'Α/Α' },
      { c: 2, f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' },
    ],
    cells: [],
    pick: defaultPick(),
    sort: 'name',
    day: 'today',
    out: 'file',
    ...x,
  });
  const texts = async (data: Buffer) => {
    const wb = await Workbook.open(data);
    return (await wb.values(wb.sheetNames()[0], 200, 20)).flatMap((r) =>
      (r || []).filter((v) => typeof v === 'string'),
    ) as string[];
  };
  const s = fakeState(8);
  const ids = s.people.slice(0, 6).map((p) => p.id);

  it('no answer: the name stays and ONE warning says so', async () => {
    const out = await fillReport(await tpl(), s, rep({}), ids, '2026-12-10');
    expect(await texts(out.data)).toContain(OLD);
    expect(out.warnings.filter((w) => /παλιό όνομα/.test(w))).toHaveLength(1);
  });
  it('«Άδειο κελί»: the old name goes out, with no warning; the rest of the paper stays', async () => {
    const out = await fillReport(await tpl(), s, rep({ oldSig: { [sigNameKey(OLD)]: 'empty' } }), ids, '2026-12-10');
    const t = await texts(out.data);
    expect(t).not.toContain(OLD);
    expect(t).toContain('Ο ΔΙΟΙΚΗΤΗΣ');
    expect(out.warnings.filter((w) => /παλιό όνομα/.test(w))).toHaveLength(0);
  });
  it('«Μένει»: the name stays, no warning', async () => {
    const out = await fillReport(await tpl(), s, rep({ oldSig: { [sigNameKey(OLD)]: 'keep' } }), ids, '2026-12-10');
    expect(await texts(out.data)).toContain(OLD);
    expect(out.warnings.filter((w) => /παλιό όνομα/.test(w))).toHaveLength(0);
  });
});
