// Αυτόματοι εξοδούχοι στο Ημερολόγιο μήνα (Michael, 4/12, PR 2): κελιά, «Μένει μέσα»/«Σβήσε» (σχέδιο §5 γραμμή 16), Excel (E3a), ταχύτητα.
// Μόνο ψεύτικα ονόματα. Με το setting κλειστό ή σε κέντρο το μοντέλο και το Excel μένουν όπως πριν.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status, TypeKey } from '../src/shared/domain';
import { CAL_DN, CAL_OUT, calBook, calModel } from '../src/core/cadre/monthCal';
import { autoOutsOn } from '../src/core/outs/autoOut';
import { monthCalBook } from '../src/main/excel';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const YM = '2026-12',
  D = '2026-12-03',
  PREV = '2026-12-02',
  SAT = '2026-12-05',
  FROM = '2026-12-01';
const idx = (d: string) => +d.slice(8) - 1;
let seq = 0,
  q = 0;
const exec = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'ac' + ++seq });
const run = (s: AppState, c: Command) => exec(s, c).state;
const mk = (extra: Partial<AppState> = {}, on = true, mode: 'unit' | 'centre' = 'unit', n = 12): AppState => {
  const s = fakeState(n);
  return {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null })),
    settings: { ...s.settings, mode, ...(on ? { autoOut: { from: FROM } } : {}) },
    ...extra,
  };
};
const st = (pid: number, type: TypeKey, from: string, extra: Partial<Status> = {}): Status => ({
  id: 'k' + ++q,
  pid,
  type,
  from,
  to: extra.to || from,
  ...extra,
});
const withSt = (s: AppState, ...x: Status[]): AppState => ({ ...s, statuses: [...s.statuses, ...x] });
const duty = (extra: Partial<AppState> = {}) => mk({ guards: { [D]: { th1: 1 } }, ...extra });
const cell = (s: AppState, pid: number, d: string) =>
  calModel(s, YM, 'all').rows.find((r) => r.p.id === pid)!.cells[idx(d)];

describe('Ημερολόγιο μήνα: αυτόματοι εξοδούχοι, κελιά', () => {
  it('ελεύθερος σε μέρα με υπηρεσίες: «ΕΞ» αυτόματο· όποιος έχει υπηρεσία δεν είναι', () => {
    const s = duty();
    expect(cell(s, 2, D)).toEqual({ text: CAL_OUT, kind: 'out', auto: true });
    expect(cell(s, 1, D)).toMatchObject({ kind: 'duty' });
    expect(cell(s, 1, D).auto).toBeUndefined();
  });
  it('όποιος μένει: κενό κελί με τον λόγο· «Μένει» που όρισες: stay + λόγος', () => {
    let s = withSt(duty(), st(2, 'STEP', D, { to: SAT }));
    const c = cell(s, 2, D);
    expect(c).toMatchObject({ text: '', kind: '' });
    expect(c.tip).toMatch(/^Μένει μέσα · /);
    expect(c.auto).toBeUndefined();
    s = run(duty(), { t: 'outs', date: D, auto: true, changes: [{ pid: 3, from: 'OUT', to: null }] });
    expect(cell(s, 3, D)).toEqual({ text: '', kind: '', stay: true, tip: 'Μένει: το όρισες στους Εξοδούχους' });
    // η υπηρεσία της προηγούμενης μέρας που τελειώνει μετά την αρχή εξόδου
    s = mk({ guards: { [PREV]: { th4: 4 }, [D]: { th1: 1 } }, dayPlan: { [D]: { out: '13:00' } } });
    expect(cell(s, 4, D).tip).toMatch(/^Υπηρεσία από χθες ως /);
  });
  it('άδεια που τελειώνει πριν την αρχή εξόδου: κρατά τον κωδικό και το tip λέει «έξοδος απόψε (αυτόματα)»· άδεια που τελειώνει μετά: χωρίς tip', () => {
    const s = withSt(
      duty(),
      st(2, 'LEAVE', PREV, { to: D, toTime: '16:00' }),
      st(3, 'LEAVE', PREV, { to: D, toTime: '19:00' }),
    );
    const c = cell(s, 2, D);
    expect(c.kind).toBe('abs');
    expect(c.text).not.toBe('');
    expect(c.tip).toBe('έξοδος απόψε (αυτόματα)');
    expect(cell(s, 3, D)).toMatchObject({ kind: 'abs' });
    expect(cell(s, 3, D).tip).toBeUndefined();
  });
  it('αποθηκευμένη ΕΞ/ΔΝ κερδίζει του αυτόματου', () => {
    const s = withSt(duty(), st(2, 'DN', D), st(3, 'OUT', D));
    expect(cell(s, 2, D)).toEqual({ text: CAL_DN, kind: 'out' });
    expect(cell(s, 3, D)).toEqual({ text: CAL_OUT, kind: 'out' });
  });
  it('μέρα χωρίς υπηρεσίες, πριν το «από», βραδινή εκπαίδευση: κενά κελιά χωρίς tip', () => {
    const s = duty();
    expect(cell(s, 2, '2026-12-04')).toEqual({ text: '', kind: '' });
    const early = duty();
    early.settings.autoOut = { from: '2026-12-04' };
    expect(cell(early, 2, D)).toEqual({ text: '', kind: '' });
    const night = run(duty(), { t: 'setNightTraining', date: D, on: true });
    expect(cell(night, 2, D)).toEqual({ text: '', kind: '' });
  });
  it('Σαββατοκύριακο με θαλάμους: οι θάλαμοι του κανόνα βγαίνουν, οι άλλοι έχουν tip', () => {
    const s = mk({ guards: { [SAT]: { th1: 1 } } });
    const p5 = s.people.find((p) => p.id !== 1 && p.room != null && [1, 2, 3, 4].includes(p.room))!;
    const p6 = s.people.find((p) => p.room != null && p.room > 4)!;
    expect(cell(s, p5.id, SAT).auto).toBe(true);
    expect(cell(s, p6.id, SAT).tip).toContain('Σαββατοκύριακο');
  });
});

describe('Ημερολόγιο μήνα: «Μένει μέσα» και «Σβήσε»', () => {
  it('16. «Μένει μέσα» 3 μέρες: μία εντολή, μία αναίρεση· «Σβήσε»: πίσω στο αυτόματο', () => {
    const days = ['2026-12-03', '2026-12-04', '2026-12-07'];
    const s0 = mk({
      guards: Object.fromEntries([...days, '2026-12-05', '2026-12-06', '2026-12-07'].map((d) => [d, { th1: 1 }])),
    });
    const a = exec(s0, { t: 'calMark', pid: 2, from: '2026-12-03', to: '2026-12-05', kind: 'STAY' });
    expect(a.state.outStay).toEqual({ '2026-12-03': [2], '2026-12-04': [2], '2026-12-05': [2] });
    expect(a.state.statuses).toHaveLength(0);
    expect(a.text).toContain('μένει μέσα 3 μέρες');
    for (const d of ['2026-12-03', '2026-12-04', '2026-12-05'])
      expect(cell(a.state, 2, d)).toMatchObject({ text: '', stay: true });
    expect(cell(a.state, 2, '2026-12-07').auto).toBe(true);
    // η «αναίρεση» είναι η προηγούμενη κατάσταση: η εντολή δεν αλλάζει το s0
    expect(s0.outStay).toBeUndefined();
    const b = exec(a.state, { t: 'calMark', pid: 2, from: '2026-12-03', to: '2026-12-07', kind: 'clear' });
    expect(b.state.outStay).toEqual({});
    expect(b.text).toContain('3 «Μένει»');
    for (const d of ['2026-12-03', '2026-12-04', '2026-12-05'])
      expect(cell(b.state, 2, d)).toEqual({ text: CAL_OUT, kind: 'out', auto: true });
    expect(() => exec(b.state, { t: 'calMark', pid: 2, from: '2026-12-03', to: '2026-12-04', kind: 'clear' })).toThrow(
      /Δεν υπάρχει/,
    );
  });
  it('«Μένει μέσα» μόνο όπου θα έβγαινε· χωρίς τέτοια μέρα, σφάλμα· setting κλειστό, σφάλμα', () => {
    const s = withSt(duty({ guards: { [D]: { th1: 1 }, '2026-12-04': { th1: 1 } } }), st(2, 'STEP', D));
    const r = exec(s, { t: 'calMark', pid: 2, from: D, to: '2026-12-04', kind: 'STAY' });
    expect(r.state.outStay).toEqual({ '2026-12-04': [2] });
    expect(r.text).toContain('1 μέρες χωρίς αυτόματη έξοδο');
    expect(() => exec(s, { t: 'calMark', pid: 2, from: D, to: D, kind: 'STAY' })).toThrow();
    expect(() =>
      exec(mk({ guards: { [D]: { th1: 1 } } }, false), { t: 'calMark', pid: 2, from: D, to: D, kind: 'STAY' }),
    ).toThrow(/κλειστοί/);
  });
  it('«Έξοδος» πάνω σε «Μένει» το σβήνει χωρίς να γράψει κατάσταση· «Έξοδος» σε αυτόματο γράφει αποθηκευμένη', () => {
    const a = run(duty(), { t: 'calMark', pid: 2, from: D, to: D, kind: 'STAY' });
    const b = run(a, { t: 'calMark', pid: 2, from: D, to: D, kind: 'OUT' });
    expect(b.outStay).toEqual({});
    expect(b.statuses).toHaveLength(0);
    const c = run(duty(), { t: 'calMark', pid: 3, from: D, to: D, kind: 'OUT' });
    expect(c.statuses).toMatchObject([{ pid: 3, type: 'OUT' }]);
    expect(cell(c, 3, D)).toEqual({ text: CAL_OUT, kind: 'out' });
  });
});

describe('Ημερολόγιο μήνα: Excel και ίδια συμπεριφορά όταν είναι κλειστό', () => {
  const dump = async (data: Buffer | Uint8Array) => {
    const wb = await Workbook.open(data as Buffer);
    const o: unknown[] = [];
    for (const n of wb.sheetNames()) o.push(n, await wb.values(n, 80, 45));
    return JSON.stringify(o);
  };
  it('Excel με setting: «ΕΞ» στα αυτόματα κελιά και υπόμνημα «ΕΞΟΔΟΥΧΟΣ»', () => {
    const s = duty();
    const bk = calBook(s, YM);
    const row = bk.sheets
      .flatMap((x) => x.rows)
      .find((r) => r.name.includes(s.people.find((p) => p.id === 2)!.last.toUpperCase()))!;
    expect(row.cells[idx(D)]).toBe(CAL_OUT);
    expect(bk.legend).toContainEqual({ code: CAL_OUT, name: 'ΕΞΟΔΟΥΧΟΣ' });
  });
  it('Excel αρχείο με setting έχει «ΕΞ» στα κελιά και δεν έχει χωρίς setting', async () => {
    const on = duty();
    const off = mk({ guards: { [D]: { th1: 1 } } }, false);
    const a = await dump((await monthCalBook(on, YM, '2026-12-04')).data);
    const b = await dump((await monthCalBook(off, YM, '2026-12-04')).data);
    expect(a).not.toBe(b);
    expect((a.match(/"ΕΞ"/g) || []).length).toBeGreaterThanOrEqual(11);
    expect(b).not.toContain('"ΕΞ"');
  });
  it('1. κλειστό ή κέντρο: κελιά και Excel όπως χωρίς setting (κανένα auto/stay/tip)', async () => {
    const mkAll = (on: boolean, mode: 'unit' | 'centre') =>
      withSt(
        mk({ guards: { [D]: { th1: 1 } } }, on, mode),
        st(2, 'OUT', D),
        st(3, 'LEAVE', PREV, { to: D, toTime: '14:00' }),
      );
    const plain = mkAll(false, 'unit');
    const off = (() => {
      const x = mkAll(false, 'unit');
      return x;
    })();
    const centre = mkAll(true, 'centre');
    const jp = JSON.stringify(calModel(plain, YM, 'all'));
    expect(JSON.stringify(calModel(centre, YM, 'all'))).toBe(jp);
    expect(JSON.stringify(calModel(off, YM, 'all'))).toBe(jp);
    expect(jp).not.toMatch(/"(auto|stay|tip)"/);
    expect(JSON.stringify(calBook(centre, YM))).toBe(JSON.stringify(calBook(plain, YM)));
    expect(await dump((await monthCalBook(centre, YM, '2026-12-04')).data)).toBe(
      await dump((await monthCalBook(plain, YM, '2026-12-04')).data),
    );
    // το ίδιο το κελί με αποθηκευμένη ΕΞ μένει ίδιο και με setting
    expect(cell(duty({ statuses: [st(2, 'OUT', D)] }), 2, D)).toEqual({ text: CAL_OUT, kind: 'out' });
  });
});

describe('Ημερολόγιο μήνα: ταχύτητα με αυτόματους εξοδούχους', () => {
  it('150 στρατιώτες × 31 μέρες: το setting ανοιχτό δεν κοστίζει πάνω από 50 ms', () => {
    const guards: AppState['guards'] = {};
    for (let i = 1; i <= 31; i++)
      guards['2026-12-' + String(i).padStart(2, '0')] = { th1: (i % 150) + 1, th2: ((i + 7) % 150) + 1 };
    const sts: Status[] = [];
    for (let i = 0; i < 40; i++)
      sts.push(
        st(i * 3 + 1, i % 2 ? 'STEP' : 'LEAVE', '2026-12-' + String(1 + (i % 20)).padStart(2, '0'), {
          to: '2026-12-' + String(5 + (i % 20)).padStart(2, '0'),
        }),
      );
    const base = mk({ guards, statuses: sts }, false, 'unit', 150);
    const on = { ...base, settings: { ...base.settings, autoOut: { from: FROM } } };
    const time = (s: AppState) => {
      calModel(s, YM, 'all');
      let best = 1e9;
      for (let k = 0; k < 5; k++) {
        const t0 = performance.now();
        calModel({ ...s, statuses: [...s.statuses] }, YM, 'all');
        best = Math.min(best, performance.now() - t0);
      }
      return best;
    };
    const tOff = time(base),
      tOn = time(on);
    console.log(
      'calModel 150×31: κλειστό ' +
        tOff.toFixed(1) +
        ' ms, ανοιχτό ' +
        tOn.toFixed(1) +
        ' ms (διαφορά ' +
        (tOn - tOff).toFixed(1) +
        ' ms)',
    );
    expect(tOn - tOff).toBeLessThan(50);
    expect(autoOutsOn(on, D).outs.size).toBeGreaterThan(50);
  });
});
