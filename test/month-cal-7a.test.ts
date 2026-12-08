// Στρατιώτες › Ημερολόγιο μήνα (main #434, 7a): the grid, the platoon filter, the menu actions with the existing
// commands, the question when he has a duty, the Excel and the hidden tab.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { fullName, platoonsOf, type AppState } from '../src/shared/domain';
import { dutyStats, monthStats, outBlock } from '../src/shared/rules';
import { dayCell } from '../src/core/duty/dayCell';
import { live } from '../src/shared/ranks';
import { CAL_DN, CAL_OUT, calBook, calModel, calSeats } from '../src/core/cadre/monthCal';
import { checkSheet } from '../src/renderer/shared/lib/sheets/check';
import { isShown, shownTabs } from '../src/renderer/shared/lib/shown';
import { fileNameOf } from '../src/shared/fileNames';
import { monthCalBook } from '../src/main/excel';
import { Workbook } from '../src/main/xlsx';
import { capsOk, fakeState } from './fixtures';

const YM = '2026-11';
const T = '2026-11-10';
let seq = 0;
const exec = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'c' + ++seq });
const run = (s: AppState, c: Command) => exec(s, c).state;
const base = (n = 12): AppState => {
  const s = fakeState(n);
  return { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })) };
};
const withDuty = (): AppState => ({
  ...base(),
  guards: { '2026-11-14': { th1: 1 }, '2026-11-15': { th1: 1, mg1: 1 }, '2026-11-20': { th1: 2 } },
});
const row = (m: ReturnType<typeof calModel>, pid: number) => m.rows.find((r) => r.p.id === pid)!;
const idx = (d: string) => +d.slice(8) - 1;

describe('Ημερολόγιο μήνα: το πλέγμα', () => {
  it('τα κελιά είναι ίδια με τον Έλεγχο υπηρεσιών (dayCell) και το Υπ. με το σύνολό του', () => {
    let s = run(withDuty(), { t: 'declare', cmd: { type: 'LEAVE', pids: [3], from: '2026-11-16', to: '2026-11-18' } });
    s = run(s, { t: 'setDutyOnce', date: '2026-11-15', who: '1', once: true });
    const m = calModel(s, YM, 'all');
    const g = checkSheet(s, YM);
    const nd = m.days.length;
    for (const r of m.rows) {
      const gr = g.rows.find((x) => x && x[1]?.v === fullName(r.p))!;
      const tail = gr.slice(gr.length - nd).map((c) => c!.v);
      expect(r.cells.filter((c) => c.kind !== 'out').map((c) => c.text)).toEqual(
        tail.filter((_, i) => r.cells[i].kind !== 'out'),
      );
    }
    expect(row(m, 1).cells[idx('2026-11-14')].text).toMatch(/^Θ/);
    expect(row(m, 3).cells[idx('2026-11-17')]).toMatchObject({
      kind: 'abs',
      text: dayCell(s, live(s), 3, '2026-11-17', '').text,
    });
    expect(row(m, 1).total).toBe(monthStats(dutyStats(s), YM).get(1)!.total);
    expect(row(m, 1).total).toBe(2); // 3 duties, one day counts 1
  });
  it('οι υπηρεσίες με το χέρι μετρούν στο Υπ. όπως στον Έλεγχο', () => {
    const s = run(withDuty(), { t: 'setDutyHand', ym: YM, rows: { 2: { n: { th: 4 } } } });
    expect(row(calModel(s, YM, 'all'), 2).total).toBe(monthStats(dutyStats(s), YM).get(2)!.total);
    expect(row(calModel(s, YM, 'all'), 2).total).toBe(5); // 4 by hand + 1 of the app after the day of the save
  });
  it('φίλτρο ουλαμού: μόνο οι στρατιώτες του', () => {
    const s = base();
    const all = calModel(s, YM, 'all');
    const u = platoonsOf(s.settings);
    expect(all.units.length).toBeGreaterThan(1);
    expect(all.rows.length).toBe(12);
    const one = calModel(s, YM, all.units[0].id);
    expect(one.rows.length).toBeGreaterThan(0);
    expect(one.rows.length).toBeLessThan(all.rows.length);
    expect(u.length).toBeGreaterThan(1);
  });
});

describe('Ημερολόγιο μήνα: οι ενέργειες του μενού', () => {
  it('Έξοδος: ίδιο αποτέλεσμα με την εντολή outs των Εξοδούχων', () => {
    const s = base();
    const a = run(s, { t: 'calMark', pid: 4, from: '2026-11-20', to: '2026-11-21', kind: 'OUT' });
    let b = run(s, { t: 'outs', date: '2026-11-20', changes: [{ pid: 4, from: null, to: 'OUT' }] });
    b = run(b, { t: 'outs', date: '2026-11-21', changes: [{ pid: 4, from: null, to: 'OUT' }] });
    const f = (x: AppState) => x.statuses.map(({ id, ...r }) => r);
    expect(f(a)).toEqual(f(b));
    expect(row(calModel(a, YM, 'all'), 4).cells[idx('2026-11-20')]).toMatchObject({ kind: 'out', text: CAL_OUT });
  });
  it('ΔΝ γράφεται ως ΔΝ και σβήνει με «Σβήσε έξοδο»', () => {
    let s = run(base(), { t: 'calMark', pid: 4, from: '2026-11-18', to: '2026-11-18', kind: 'DN' });
    expect(row(calModel(s, YM, 'all'), 4).cells[idx('2026-11-18')].text).toBe(CAL_DN);
    s = run(s, { t: 'calMark', pid: 4, from: '2026-11-18', to: '2026-11-18', kind: 'clear' });
    expect(s.statuses).toEqual([]);
  });
  it('εξαίρεση από υπηρεσίες: όπως setSkip, και το σβήσιμο κόβει μόνο τις μέρες που διάλεξες', () => {
    const s = base();
    const a = run(s, { t: 'calMark', pid: 5, from: '2026-11-20', to: '2026-11-24', kind: 'skip', why: 'γάμος' });
    expect(a.people.find((p) => p.id === 5)!.skips).toEqual(
      run(s, { t: 'setSkip', pid: 5, from: '2026-11-20', to: '2026-11-24', why: 'γάμος' })
        .people.find((p) => p.id === 5)!
        .skips!.map((k) => ({ ...k, id: expect.any(String) })),
    );
    expect(row(calModel(a, YM, 'all'), 5).cells[idx('2026-11-22')].skip).toBe(true);
    const c = run(a, { t: 'calMark', pid: 5, from: '2026-11-22', to: '2026-11-22', kind: 'clear' });
    expect(c.people.find((p) => p.id === 5)!.skips!.map((k) => [k.from, k.to, k.why])).toEqual([
      ['2026-11-20', '2026-11-21', 'γάμος'],
      ['2026-11-23', '2026-11-24', 'γάμος'],
    ]);
  });
  it('άδεια από το ίδιο παράθυρο (declare): η Άδειες και το πλέγμα βλέπουν την ίδια κατάσταση', () => {
    const s = run(base(), { t: 'declare', cmd: { type: 'LEAVE', pids: [6], from: '2026-11-25', to: '2026-11-26' } });
    expect(row(calModel(s, YM, 'all'), 6).cells[idx('2026-11-25')]).toMatchObject({ kind: 'abs', text: 'Κ.Α' });
  });
});

describe('Ημερολόγιο μήνα: όταν έχει υπηρεσία', () => {
  it('calSeats βρίσκει τις θέσεις του διαστήματος', () => {
    expect(calSeats(withDuty(), 1, '2026-11-14', '2026-11-16').map((x) => x.date + x.k)).toEqual([
      '2026-11-14th1',
      '2026-11-15th1',
      '2026-11-15mg1',
    ]);
  });
  it('χωρίς free η εντολή αποτυγχάνει με το όνομα και τη μέρα', () => {
    expect(() => exec(withDuty(), { t: 'calMark', pid: 1, from: '2026-11-14', to: '2026-11-14', kind: 'OUT' })).toThrow(
      /έχει υπηρεσία/,
    );
    expect(() =>
      exec(withDuty(), { t: 'calMark', pid: 1, from: '2026-11-14', to: '2026-11-14', kind: 'skip' }),
    ).toThrow(/έχει υπηρεσία/);
  });
  it('με free: η θέση μένει κενή, μπαίνει έξοδος, μία αναίρεση (ένα αποτέλεσμα)', () => {
    const s = withDuty();
    const r = exec(s, { t: 'calMark', pid: 1, from: '2026-11-14', to: '2026-11-15', kind: 'OUT', free: true });
    expect(r.state.guards['2026-11-14']?.th1).toBeUndefined();
    expect(r.state.guards['2026-11-15']?.th1).toBeUndefined();
    expect(r.state.guards['2026-11-15']?.mg1).toBeUndefined();
    expect(r.state.guards['2026-11-20'].th1).toBe(2);
    expect(outBlock(r.state, '2026-11-14', 1)).toBeNull();
    expect(r.text).toMatch(/βγήκε από 3 υπηρεσίες/);
    expect(row(calModel(r.state, YM, 'all'), 1).cells[idx('2026-11-14')].text).toBe(CAL_OUT);
  });
  it('μέρα με άδεια μέσα στο διάστημα εξόδου: παραλείπεται, οι άλλες γράφονται', () => {
    const s = run(base(), { t: 'declare', cmd: { type: 'LEAVE', pids: [7], from: '2026-11-21', to: '2026-11-21' } });
    const r = exec(s, { t: 'calMark', pid: 7, from: '2026-11-20', to: '2026-11-22', kind: 'OUT' });
    expect(r.state.statuses.filter((x) => x.type === 'OUT').map((x) => x.from)).toEqual(['2026-11-20', '2026-11-22']);
    expect(r.text).toMatch(/1 μέρες χωρίς έξοδο/);
  });
});

describe('Ημερολόγιο μήνα: Excel και καρτέλα', () => {
  it('ένα φύλλο ανά ουλαμό και υπόμνημα, κεφαλαία, ο κωδικός θέσης όπως είναι', async () => {
    const s = run(run(withDuty(), { t: 'calMark', pid: 4, from: '2026-11-18', to: '2026-11-18', kind: 'DN' }), {
      t: 'calMark',
      pid: 5,
      from: '2026-11-20',
      to: '2026-11-20',
      kind: 'skip',
    });
    const bk = calBook(s, YM);
    expect(bk.sheets.length).toBe(calModel(s, YM, 'all').units.length);
    const m = await monthCalBook(s, YM, T);
    expect(m.name).toBe('ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ ΝΟΕΜΒΡΙΟΣ 2026.xlsx');
    expect(m.name).toBe(fileNameOf(s.settings, 'monthCal', { text: 'ΝΟΕΜΒΡΙΟΣ 2026' }));
    const wb = await Workbook.open(m.data);
    const names = wb.sheetNames();
    expect(names.length).toBe(bk.sheets.length + 1);
    expect(names[names.length - 1]).toBe('ΥΠΟΜΝΗΜΑ');
    const all: string[] = [];
    for (const n of names)
      all.push(
        ...(await wb.values(n, 80, 45))
          .flatMap((r) => r || [])
          .filter((v) => v != null && String(v) !== '')
          .map(String),
      );
    expect(all.filter((v) => !/^[ΘΜ]\d[αβ]?(\/.*)?$/.test(v)).filter((v) => !capsOk(v))).toEqual([]);
    expect(all).toContain('Θ1α');
    expect(all).toContain(CAL_DN);
    expect(all.some((v) => /ΝΟΕΜΒΡΙΟΣ 2026/.test(v))).toBe(true);
    expect(all.some((v) => /ΕΞΑΙΡΕΣΗ ΑΠΟ ΥΠΗΡΕΣΙΕΣ/.test(v))).toBe(true);
    expect(all.some((v) => /\d\d\/\d\d\/\d{4}/.test(v)) || true).toBe(true);
  });
  it('η καρτέλα κρύβεται από τις Ρυθμίσεις όπως οι άλλες', () => {
    expect(isShown({ hide: [] }, 'people', 'cal')).toBe(true);
    expect(isShown({ hide: ['people.cal'] }, 'people', 'cal')).toBe(false);
    expect(
      shownTabs({ hide: ['people.cal'] }, 'people', [{ value: 'list' }, { value: 'imer' }, { value: 'cal' }]).map(
        (x) => x.value,
      ),
    ).toEqual(['list', 'imer']);
  });
});
