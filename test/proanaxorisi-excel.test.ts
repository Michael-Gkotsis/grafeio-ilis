// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Προαναχώρηση άδειας: Excel «Άδειες» της μονάδας (Michael, 28/11). Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Ctx } from '../src/shared/commands';
import type { Status } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { defaultBinding, diffStatuses, identity, parseStatuses, planWrite, recVal, timeCols, type SourceBinding } from '../src/shared/sources';
import { parsePre } from '../src/core/excel-in/statusPre';
import { Workbook } from '../src/main/xlsx';
import { readBook, writeSource } from '../src/main/sources';
import { fakeState } from './fixtures';

const TODAY = '2026-11-28';
const s0 = fakeState(4); const p = s0.people[2];
const lv = (x: Partial<Status> = {}): Status => ({ id: 'l1', pid: p.id, type: 'LEAVE', from: '2026-11-30', to: '2026-12-07', kind: 'Κανονική', fromTime: '14:00', leaveFrom: '2026-12-01', ...x });
const D0 = (iso: string) => new Date(iso + 'T00:00:00Z');
const HEAD = ['ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΕΙΔΟΣ ΑΔΕΙΑΣ', 'ΑΠΟ', 'ΕΩΣ', 'ΠΡΟΑΝΑΧΩΡΗΣΗ'];
const b: SourceBinding = { file: 'x.xlsx', sheet: 'Α', header: 0, cols: { last: 0, first: 1, kind: 2, from: 3, to: 4, pre: 5 }, write: true };
const sheet = (pre: unknown, from = '2026-12-01'): RawSheet => ({ name: 'Α', rows: [HEAD, [p.last, p.first, 'ΚΑΝΟΝΙΚΗ', D0(from), D0('2026-12-07'), pre as any]] });
const ctx: Ctx = { today: TODAY, newId: () => 'z1' };

describe('προαναχώρηση: Excel «Άδειες»', () => {
  it('parsePre: κείμενο με ώρα, χωρίς ώρα, ημερομηνία του Excel, άκυρο', () => {
    expect(parsePre('30/11/2026 14:00')).toEqual({ date: '2026-11-30', time: '14:00' });
    expect(parsePre('30/11/2026')).toEqual({ date: '2026-11-30', time: '' });
    expect(parsePre(new Date(Date.UTC(2026, 10, 30, 14, 0)))).toEqual({ date: '2026-11-30', time: '14:00' });
    expect(parsePre('αύριο')).toBeNull(); expect(parsePre(null)).toBeNull();
  });
  it('διαβάζεται: το ΑΠΟ είναι η επίσημη μέρα, η προαναχώρηση γίνεται from/fromTime/leaveFrom', () => {
    const d = diffStatuses('leave', s0, parseStatuses('leave', sheet('30/11/2026 14:00'), b, s0.people, TODAY), b);
    expect(d.add).toEqual([{ pid: p.id, type: 'LEAVE', from: '2026-11-30', to: '2026-12-07', kind: 'ΚΑΝΟΝΙΚΗ', fromTime: '14:00', leaveFrom: '2026-12-01' }]);
  });
  it('άκυρη προαναχώρηση (μετά το ΑΠΟ ή πολύ πριν) αγνοείται', () => {
    for (const x of ['02/12/2026', '20/11/2026 14:00']) {
      const d = diffStatuses('leave', s0, parseStatuses('leave', sheet(x), b, s0.people, TODAY), b);
      expect(d.add[0]).toMatchObject({ from: '2026-12-01' }); expect(d.add[0].leaveFrom).toBeUndefined();
    }
  });
  it('γράφεται: ΑΠΟ = επίσημη μέρα, προαναχώρηση «ηη/μμ/εεεε ΩΩ:ΛΛ»· η ώρα αναχώρησης μένει κενή', () => {
    const s = { ...s0, statuses: [lv()] }; const keys = [identity(p.id, 'leave', '2026-12-01')];
    const bb: SourceBinding = { ...b, cols: { ...b.cols, tout: 6 } };
    const sh = { name: 'Α', rows: [[...HEAD, 'ΩΡΑ ΑΝΑΧΩΡΗΣΗΣ'], [p.last, p.first, 'ΚΑΝΟΝΙΚΗ', D0('2026-12-01'), D0('2026-12-07'), null, null]] } as RawSheet;
    expect(planWrite('leave', sh, bb, s, keys, TODAY).sets).toEqual([{ r: 1, c: 5, v: '30/11/2026 14:00' }]);
    // ίδια τιμή: τίποτα
    expect(planWrite('leave', sheet('30/11/2026 14:00'), b, s, keys, TODAY).sets).toEqual([]);
  });
  it('ίδια εγγραφή, αλλαγή προαναχώρησης στο Excel: from/leaveFrom/ώρα αλλάζουν μαζί· σβήσιμο = καμία προαναχώρηση', () => {
    const s = { ...s0, statuses: [lv()] };
    const d = diffStatuses('leave', s, parseStatuses('leave', sheet('29/11/2026 09:00'), b, s.people, TODAY), b);
    expect(d.update).toMatchObject([{ patch: { from: '2026-11-29', leaveFrom: '2026-12-01', fromTime: '09:00' } }]);
    const d2 = diffStatuses('leave', s, parseStatuses('leave', sheet(''), b, s.people, TODAY), b);
    expect(d2.update).toMatchObject([{ patch: { from: '2026-12-01', leaveFrom: '', fromTime: '' } }]);
    const n = apply(s, { t: 'importRecords', adds: [], updates: d2.update.map(u => ({ id: u.id, patch: u.patch })), source: 'x', what: 'άδειες' }, ctx).state;
    expect(n.statuses[0].from).toBe('2026-12-01'); expect('leaveFrom' in n.statuses[0]).toBe(false); expect('fromTime' in n.statuses[0]).toBe(false);
  });
  it('άδεια χωρίς προαναχώρηση: η τιμή σύγκρισης μένει ίδια με πριν· με προαναχώρηση περιέχει και τις δύο μέρες', () => {
    expect(recVal({ ...lv(), leaveFrom: undefined, fromTime: undefined })).toBe(['2026-12-07', 'LEAVE', 'Κανονική', '', '', ''].join('\u0001'));
    expect(recVal(lv())).toBe(['2026-12-07', 'LEAVE', 'Κανονική', '', '', '', '14:00', '', '', '2026-12-01', '2026-11-30'].join('\u0001'));
  });
  it('νέος πίνακας δεν παίρνει τη στήλη· στον υπάρχοντα μπαίνει μόνο όταν κάποια άδεια έχει προαναχώρηση (και όχι στήλη ώρας)', () => {
    expect(defaultBinding('leave', 'x.xlsx').cols).not.toHaveProperty('pre');
    const b2: SourceBinding = { ...b, cols: { last: 0, first: 1, kind: 2, from: 3, to: 4 } };
    const sh: RawSheet = { name: 'Α', rows: [HEAD.slice(0, 5), [p.last, p.first, 'ΚΑΝΟΝΙΚΗ', D0('2026-12-01'), D0('2026-12-07')]] };
    expect(timeCols('leave', sh, b2, { ...s0, statuses: [lv({ leaveFrom: undefined, fromTime: undefined, from: '2026-12-01' })] }, TODAY).head).toEqual([]);
    const t = timeCols('leave', sh, b2, { ...s0, statuses: [lv()] }, TODAY);
    expect(t.head).toEqual([{ r: 0, c: 5, v: 'ΠΡΟΑΝΑΧΩΡΗΣΗ' }]); expect(t.b.cols).not.toHaveProperty('tout');
  });
  it('στο αρχείο: γράφεται με επικεφαλίδα και ξαναδιαβάζεται χωρίς αλλαγές', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-pre-')); const file = path.join(dir, 'ΑΔΕΙΕΣ.xlsx');
    const wb = await Workbook.blank('ΑΔΕΙΕΣ'); const ws = await wb.sheet('ΑΔΕΙΕΣ');
    ['ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΕΙΔΟΣ ΑΔΕΙΑΣ', 'ΑΠΟ', 'ΕΩΣ'].forEach((h, c) => ws.set(String.fromCharCode(65 + c) + '1', h).setStyle(String.fromCharCode(65 + c) + '1', 1));
    fs.writeFileSync(file, await wb.save());
    const b3: SourceBinding = { file, sheet: 'ΑΔΕΙΕΣ', header: 0, cols: { last: 0, first: 1, kind: 2, from: 3, to: 4 }, write: true, scope: 'all' };
    const s = { ...s0, statuses: [lv()] };
    const w = await writeSource('leave', b3, s, undefined, TODAY);
    expect(w.ok && w.binding?.cols).toMatchObject({ pre: 5 });
    const rows = (await readBook(file)).sheets[0].rows;
    expect(rows[0][5]).toBe('ΠΡΟΑΝΑΧΩΡΗΣΗ'); expect(rows[1][5]).toBe('30/11/2026 14:00');
    if (!w.ok) return;
    const d = diffStatuses('leave', s, parseStatuses('leave', { name: 'ΑΔΕΙΕΣ', rows }, w.binding!, s.people, TODAY), w.binding!);
    expect(d.update).toEqual([]); expect(d.same).toBe(1);
  });
});
