// Αυτόματοι εξοδούχοι (Michael, 4/12, μόνο Λειτουργία μονάδας): υπολογίζονται, δεν αποθηκεύονται. Κανόνες, εντολές, Excel, και ότι οι υπηρεσίες δεν επηρεάζονται.
// Μόνο ψεύτικα ονόματα. Οι αριθμοί των γραμμών του σχεδίου (§5) είναι στα ονόματα των τεστ.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status, TypeKey } from '../src/shared/domain';
import { autoDayState, autoOn, autoOutWhy, autoOutsOn, withAutoOuts } from '../src/core/outs/autoOut';
import { outsAndStay } from '../src/shared/outsStay';
import { fillDay, hkaiCounts, strengthOf, outMinOn } from '../src/shared/rules';
import { returnsOn } from '../src/shared/returns';
import { outsChecks } from '../src/shared/preflight';
import { fillFroura, fillHkai, fillOuts } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { Store } from '../src/main/db';
import { checkSheet } from '../src/renderer/sheets';
import { fakeState } from './fixtures';

const D = '2026-12-03',
  PREV = '2026-12-02',
  SAT = '2026-12-05',
  SUN = '2026-12-06',
  FROM = '2026-12-01';
let seq = 0;
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const exec = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'ao' + ++seq });
const run = (s: AppState, c: Command) => exec(s, c).state;
// μονάδα, setting από FROM, 12 στρατιώτες (θάλαμοι 1–8), χωρίς πόστο· extra: ό,τι αλλάζει στην κατάσταση
const mk = (extra: Partial<AppState> = {}, on = true, mode: 'unit' | 'centre' = 'unit'): AppState => {
  const s = fakeState(12);
  return {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null })),
    settings: { ...s.settings, mode, ...(on ? { autoOut: { from: FROM } } : {}) },
    ...extra,
  };
};
let q = 0;
const st = (pid: number, type: TypeKey, from: string, extra: Partial<Status> = {}): Status => ({
  id: 's' + ++q,
  pid,
  type,
  from,
  to: extra.to || from,
  ...extra,
});
const withSt = (s: AppState, ...x: Status[]): AppState => ({ ...s, statuses: [...s.statuses, ...x] });
const duty = (extra: Partial<AppState> = {}) => mk({ guards: { [D]: { th1: 1 } }, ...extra });
const ids = (s: AppState, d = D) =>
  outsAndStay(withAutoOuts(s, d), d)
    .outs.map((x) => x.p.id)
    .sort((a, b) => a - b);
const stays = (s: AppState, d = D) =>
  outsAndStay(withAutoOuts(s, d), d)
    .stay.map((x) => x.p.id)
    .sort((a, b) => a - b);
const ALL_BUT_1 = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

describe('αυτόματοι εξοδούχοι: κανόνες', () => {
  it('1. χωρίς setting ή σε κέντρο: ίδια κατάσταση, κανένας αυτόματος', () => {
    const off = duty();
    const off2 = mk({ guards: { [D]: { th1: 1 } } }, false);
    expect(autoOn(off2)).toBe(false);
    expect(withAutoOuts(off2, D)).toBe(off2);
    expect(ids(off2)).toEqual([]);
    const centre = mk({ guards: { [D]: { th1: 1 } } }, true, 'centre');
    expect(autoOn(centre)).toBe(false);
    expect(withAutoOuts(centre, D)).toBe(centre);
    expect(ids(centre)).toEqual([]);
    expect(autoOn(off)).toBe(true);
  });
  it('2. μέρα με υπηρεσίες: όλοι εκτός από όποιον έχει υπηρεσία είναι εξοδούχοι· ο παραμένων με την υπηρεσία του', () => {
    const s = duty();
    const r = outsAndStay(withAutoOuts(s, D), D);
    expect(ids(s)).toEqual(ALL_BUT_1);
    expect(r.stay.map((x) => x.p.id)).toEqual([1]);
    expect(r.stay[0].note).toMatch(/ΘΑΛΑΜΟΦΥΛΑΚΑΣ/);
    expect(r.outs.every((x) => x.st.type === 'OUT' && x.st.auto)).toBe(true);
    // δεν γράφτηκε τίποτα: η πραγματική κατάσταση δεν έχει καμία έξοδο
    expect(s.statuses).toHaveLength(0);
  });
  it('3. μέρα χωρίς υπηρεσίες: κανένας αυτόματος· ό,τι είναι αποθηκευμένο μένει', () => {
    const s = withSt(mk(), st(3, 'OUT', D));
    expect(autoDayState(s, D)).toBe('empty');
    expect(ids(s)).toEqual([3]);
    expect(withAutoOuts(mk(), D)).toEqual(mk());
  });
  it('4. μέρα πριν το «από»: κανένας αυτόματος', () => {
    const s = mk({ guards: { [PREV]: { th1: 1 }, [D]: { th1: 1 } } });
    s.settings.autoOut = { from: D };
    expect(ids(s, PREV)).toEqual([]);
    expect(ids(s, D)).toEqual(ALL_BUT_1);
  });
  it('5. θέση ή υπηρεσία χωρίς θέση (Excel): δεν είναι αυτόματος· μια μέρα μόνο με υπηρεσία από Excel μετρά ως γεμάτη (E5)', () => {
    const s = duty({ dutyLog: { [D]: [{ pid: 5, kind: 'th' }] } });
    expect(ids(s)).toEqual(ALL_BUT_1.filter((x) => x !== 5));
    expect(stays(s)).toEqual([1, 5]);
    const only = mk({ dutyLog: { [D]: [{ pid: 5, kind: 'th' }] } });
    expect(autoDayState(only, D)).toBe('on');
    expect(ids(only)).toHaveLength(11);
    // μία μόνο θέση γεμάτη από πολλές: αρκεί (E5a)
    expect(autoOutsOn(duty(), D).state).toBe('on');
  });
  it('6/7. η μέρα μετά από υπηρεσία: τον κρατά μέσα μόνο αν τελειώνει μετά την αρχή εξόδου', () => {
    // th4: 20:00 → 14:00 της επόμενης. Έξοδος 17:00: τελειώνει πριν, βγαίνει· έξοδος 13:00: τον κρατά
    const g = { [PREV]: { th4: 3, th1: 4 }, [D]: { th1: 1 } };
    let s = mk({ guards: g });
    expect(ids(s)).toEqual(ALL_BUT_1);
    s = { ...s, dayPlan: { [D]: { out: '13:00' } } };
    expect(outMinOn(s, D)).toBe(780);
    expect(ids(s)).toEqual(ALL_BUT_1.filter((x) => x !== 3));
    expect(autoOutWhy(s, D, 3)).toBe('Υπηρεσία από χθες ως 14:00');
    expect(ids(s)).toContain(4);
  });
  it('8/9. ΣΤΕΠ, ΕΥ, ποινή, κωλυόμενος «δεν βγαίνει» και ποινή που αιτείται μένουν μέσα· κωλυόμενος που βγαίνει, όχι', () => {
    const s = withSt(
      duty(),
      st(2, 'STEP', PREV, { to: SAT }),
      st(3, 'EY', D),
      st(4, 'PUN', PREV, { to: SAT, kind: 'Περιορισμός' }),
      st(5, 'KOL', D, { noOut: true, note: 'ΥΠΗΡΕΣΙΑ' }),
      st(6, 'PUN', D, { kind: 'Κράτηση', pending: true }),
      st(7, 'KOL', D, { note: 'ΥΠΗΡΕΣΙΑ' }),
    );
    expect(ids(s)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(autoOutWhy(s, D, 2)).toMatch(/^Μένει μέσα · ΣΤΕΠ/);
    for (const pid of [2, 3, 4, 5, 6]) expect(stays(s)).toContain(pid);
  });
  it('10. άδεια, νοσοκομείο, αναρρωτική, τιμητική, άγνοια, απόσπαση: ούτε εξοδούχοι ούτε παραμένοντες («Σε άδεια»)', () => {
    const s = withSt(
      duty(),
      st(2, 'LEAVE', PREV, { to: SAT }),
      st(3, 'NOS', D),
      st(4, 'SICK', D),
      st(5, 'HON', D),
      st(6, 'AGN', D),
      st(7, 'APS', D),
    );
    expect(ids(s)).toEqual([8, 9, 10, 11, 12]);
    expect(stays(s)).toEqual([1]);
  });
  it('11. άδεια που τελειώνει πριν την αρχή εξόδου: βγαίνει· μετά: σε άδεια', () => {
    const s = withSt(
      duty(),
      st(2, 'LEAVE', PREV, { to: D, toTime: '14:00' }),
      st(3, 'LEAVE', PREV, { to: D, toTime: '19:00' }),
    );
    expect(ids(s)).toContain(2);
    expect(ids(s)).not.toContain(3);
    expect(stays(s)).not.toContain(3);
  });
  it('12. άδεια που ξεκινά τη μέρα: δεν βγαίνει', () => {
    const s = withSt(duty(), st(2, 'LEAVE', D, { to: SAT, fromTime: '18:00' }), st(3, 'LEAVE', D, { to: SAT }));
    expect(ids(s)).not.toContain(2);
    expect(ids(s)).not.toContain(3);
  });
  it('13. άδεια που ξεκινά την επόμενη μέρα: βγαίνει την προηγούμενη', () => {
    expect(ids(withSt(duty(), st(2, 'LEAVE', '2026-12-04', { to: SAT })))).toContain(2);
  });
  it('14. αποθηκευμένη ΔΝ, ΔΝ ΣΚ ή έξοδος: φαίνεται η αποθηκευμένη, κανένας δεν μετρά δύο φορές', () => {
    const s = withSt(duty(), st(2, 'DN', D), st(3, 'OUT', D), st(4, 'DN', D, { kind: 'ΣΚ' }));
    const r = outsAndStay(withAutoOuts(s, D), D);
    const own = (pid: number) => r.outs.filter((x) => x.p.id === pid);
    for (const pid of [2, 3, 4]) expect(own(pid)).toHaveLength(1);
    expect(own(2)[0].st.type).toBe('DN');
    expect(own(3)[0].st.auto).toBeUndefined();
    expect(r.outs).toHaveLength(11);
  });
  it('15. «Μένει» από τους Εξοδούχους: μία εντολή, χωρίς κατάσταση· «Έξοδος» ξανά το σβήνει· αναίρεση = η προηγούμενη κατάσταση', () => {
    const s0 = duty();
    const a = exec(s0, { t: 'outs', date: D, auto: true, changes: [{ pid: 2, from: 'OUT', to: null }] });
    expect(a.state.outStay).toEqual({ [D]: [2] });
    expect(a.state.statuses).toHaveLength(0);
    expect(a.text).toContain('μένουν μέσα');
    expect(ids(a.state)).not.toContain(2);
    expect(stays(a.state)).toContain(2);
    expect(autoOutWhy(a.state, D, 2)).toBe('Μένει: το όρισες στους Εξοδούχους');
    const b = run(a.state, { t: 'outs', date: D, auto: true, changes: [{ pid: 2, from: null, to: 'OUT' }] });
    expect(b.outStay).toEqual({});
    expect(b.statuses).toHaveLength(0);
    expect(ids(b)).toEqual(ALL_BUT_1);
    // ΔΝ σε αυτόματο: αποθηκεύεται ΔΝ· και μετά «Μένει» σβήνει τη ΔΝ και βάζει «Μένει»
    const dn = run(s0, { t: 'outs', date: D, auto: true, changes: [{ pid: 3, from: 'OUT', to: 'DN' }] });
    expect(dn.statuses).toMatchObject([{ pid: 3, type: 'DN' }]);
    expect(dn.outStay).toBeUndefined();
    const back = run(dn, { t: 'outs', date: D, auto: true, changes: [{ pid: 3, from: 'DN', to: null }] });
    expect(back.statuses).toHaveLength(0);
    expect(back.outStay).toEqual({ [D]: [3] });
    // χωρίς auto: η εντολή δουλεύει όπως πάντα
    expect(run(s0, { t: 'outs', date: D, changes: [{ pid: 2, from: null, to: null }] }).outStay).toBeUndefined();
  });
  it('15β. το «Μένει» αναιρείται στη βάση (kv «outStay»), και παλιά βάση χωρίς αυτό ανοίγει', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    let store = new Store(dir, WASM);
    await store.open();
    expect(store.state.outStay).toBeUndefined();
    expect(store.state.settings.autoOut).toBeUndefined(); // 31. παλιά βάση: κλειστό
    const s0 = {
      ...store.state,
      people: duty().people,
      guards: { [D]: { th1: 1 } },
      settings: { ...store.state.settings, mode: 'unit' as const, autoOut: { from: FROM } },
    };
    store.commit(s0);
    const p = store.commit(
      run(store.state, { t: 'outs', date: D, auto: true, changes: [{ pid: 2, from: 'OUT', to: null }] }),
    );
    store.close();
    store = new Store(dir, WASM);
    await store.open();
    expect(store.state.outStay).toEqual({ [D]: [2] });
    expect(store.state.statuses).toHaveLength(0);
    store.revert(p);
    expect(store.state.outStay).toEqual({});
    expect(ids(store.state)).toEqual(ALL_BUT_1);
    store.close();
  });
  it("17. αλλαγή υπηρεσίας (ανταλλαγή, «Βγάλ' τον»): οι εξοδούχοι ακολουθούν αμέσως· η αναίρεση τους γυρίζει", () => {
    const s = duty({ guards: { [D]: { th1: 1, th2: 2 } } });
    expect(ids(s)).toEqual(ALL_BUT_1.filter((x) => x !== 2));
    const sw = run(s, { t: 'swapDuties', a: { pid: 1, date: D, k: 'th1' }, b: { pid: 5, date: D } });
    expect(ids(sw)).toEqual([1, 3, 4, 6, 7, 8, 9, 10, 11, 12]);
    const off = run(s, { t: 'assign', date: D, k: 'th2', pid: null });
    expect(ids(off)).toEqual(ALL_BUT_1);
    expect(ids(s)).toEqual(ALL_BUT_1.filter((x) => x !== 2)); // η προηγούμενη κατάσταση δίνει τους παλιούς
    const empty = run(off, { t: 'assign', date: D, k: 'th1', pid: null });
    expect(ids(empty)).toEqual([]); // καμία θέση: δεν υπάρχουν αυτόματοι
  });
  it('18. νέα άδεια ή ΣΤΕΠ πάνω σε αυτόματο: σταματά να είναι εξοδούχος χωρίς κανένα ξεκάρφωμα', () => {
    const s = duty();
    expect(ids(s)).toContain(6);
    const n = run(s, { t: 'declare', cmd: { type: 'STEP', pids: [6], from: D, to: SAT } });
    expect(ids(n)).not.toContain(6);
    expect(n.statuses.some((x) => x.type === 'OUT')).toBe(false);
    const l = run(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [7], from: PREV, to: SAT } });
    expect(ids(l)).not.toContain(7);
  });
  it('19. «Μένει» και μετά υπηρεσία: φαίνεται η υπηρεσία, το σημάδι δεν κάνει τίποτα', () => {
    const s = run(duty(), { t: 'outs', date: D, auto: true, changes: [{ pid: 2, from: 'OUT', to: null }] });
    const g = run(s, { t: 'assign', date: D, k: 'th2', pid: 2 });
    expect(stays(g)).toContain(2);
    expect(ids(g)).not.toContain(2);
    expect(outsChecks(g, D).filter((c) => /υπηρεσία και εξοδούχος|2/.test(c.text) && /εξοδούχος/.test(c.text))).toEqual(
      [],
    );
    expect(autoOutsOn(g, D).marked.has(2)).toBe(false);
  });
  it('20. αποθηκευμένη έξοδος και μετά υπηρεσία: ισχύει ό,τι και σήμερα (δεν αλλάζει τίποτα στην εντολή)', () => {
    const s = run(duty(), { t: 'outs', date: D, changes: [{ pid: 2, from: null, to: 'OUT' }] });
    const g = run(s, { t: 'assign', date: D, k: 'th2', pid: 2, force: 'δοκιμή' });
    expect(g.statuses).toMatchObject([{ pid: 2, type: 'OUT' }]);
  });
  it('21. εκτός δύναμης και νέος στρατιώτης: δεν είναι αυτόματοι ενώ είναι εκτός', () => {
    const s = duty();
    const out = {
      ...s,
      people: s.people.map((p) =>
        p.id === 2 ? { ...p, active: false, outOn: PREV } : p.id === 3 ? { ...p, inOn: '2026-12-10' } : p,
      ),
    };
    expect(ids(out)).not.toContain(2);
    expect(ids(out)).not.toContain(3);
  });
  it('22. «Διαγραφή…» στρατιώτη: φεύγουν τα «Μένει» του από όλες τις μέρες', () => {
    let s = duty({ guards: { [D]: { th1: 1 }, [SAT]: { th1: 1 } } });
    s = run(s, {
      t: 'outs',
      date: D,
      auto: true,
      changes: [
        { pid: 2, from: 'OUT', to: null },
        { pid: 3, from: 'OUT', to: null },
      ],
    });
    s = run(s, { t: 'outs', date: SAT, auto: true, changes: [{ pid: 2, from: 'OUT', to: null }] });
    expect(s.outStay).toEqual({ [D]: [2, 3], [SAT]: [2] });
    const d = run(s, { t: 'deletePerson', pid: 2 });
    expect(d.outStay).toEqual({ [D]: [3] });
  });
  it('23. Σαββατοκύριακο με κανόνα θαλάμων: μόνο οι θάλαμοι του κανόνα (Σάβ: 1–4)', () => {
    const s = mk({ guards: { [SAT]: { th1: 1 } } });
    const r = ids(s, SAT);
    expect(r).toEqual(
      s.people
        .filter((p) => p.id !== 1 && p.room != null && [1, 2, 3, 4].includes(p.room))
        .map((p) => p.id)
        .sort((a, b) => a - b),
    );
    expect(autoOutWhy(s, SAT, 6)).toContain('Σαββατοκύριακο');
    // χωρίς κανόνα την Κυριακή: όλοι όσοι μπορούν
    const free = { ...s, rules: { ...s.rules, outRooms: {} }, guards: { [SUN]: { th1: 1 } } };
    expect(ids(free, SUN)).toEqual(ALL_BUT_1);
  });
  it('24. βραδινή εκπαίδευση: κανείς αυτόματος εκείνη τη μέρα', () => {
    const s = run(duty(), { t: 'setNightTraining', date: D, on: true });
    expect(autoDayState(s, D)).toBe('night');
    expect(ids(s)).toEqual([]);
  });
  it('25. «Διόρθωση επιστροφής» σε αυτόματο: πρώτα αποθηκεύεται η έξοδος και μετά η διόρθωση, με μία εντολή', () => {
    const s = duty();
    const r = exec(s, { t: 'setBackFix', pid: 2, day: D, at: { day: '2026-12-04', time: '09:00' }, why: 'δοκιμή' });
    expect(r.state.statuses).toMatchObject([{ pid: 2, type: 'OUT', from: D, to: D }]);
    expect(r.state.statuses[0].auto).toBeUndefined();
    expect(r.state.backFix).toHaveLength(1);
    expect(() =>
      exec(duty({ guards: { [D]: { th1: 1 } } }), { t: 'setBackFix', pid: 1, day: D, stay: true, why: 'x' }),
    ).toThrow(); // ο 1 έχει υπηρεσία
  });
  it('26. στέλεχος ή ΕΠΟΠ/ΟΒΑ με σύνδεσμο στελέχους: ποτέ αυτόματος', () => {
    const s = duty();
    const c = { ...s, people: s.people.map((p) => (p.id === 2 ? { ...p, cid: 'x1' } : p)) };
    expect(ids(c)).not.toContain(2);
  });
});

describe('αυτόματοι εξοδούχοι: οι άλλες οθόνες και αρχεία', () => {
  it('28. Δύναμη / Σήμερα μετά την αρχή εξόδου: οι αυτόματοι είναι απόντες, μετά την επιστροφή παρόντες', () => {
    const s = duty();
    const v = withAutoOuts(s, D);
    const out = outMinOn(s, D);
    expect(strengthOf(v, D, out).present).toBe(strengthOf(s, D, out).present - 11);
    expect(strengthOf(v, D, 23 * 60).present).toBe(strengthOf(s, D, 23 * 60).present);
    expect(
      returnsOn(v, D)
        .map((b) => b.p.id)
        .sort((a, b) => a - b),
    ).toEqual(ALL_BUT_1);
    expect(returnsOn(s, D)).toEqual([]);
  });
  it('2β. στο Excel «Εξοδούχοι» (Τωρινή): οι αυτόματοι στους εξοδούχους, χωρίς αλλαγή όταν είναι κλειστό', async () => {
    const names = async (s: AppState) => {
      const wb = await Workbook.open((await fillOuts(T('exodouxoi.xlsx'), s, D)).data);
      const ws = await wb.sheet(wb.sheetNames()[0]);
      return JSON.stringify(ws.dump());
    };
    const on = duty(),
      off = duty();
    off.settings = { ...off.settings, autoOut: undefined };
    const saved = withSt(off, ...ALL_BUT_1.map((pid) => st(pid, 'OUT', D)));
    expect(await names(on)).toBe(await names(saved)); // το αυτόματο Excel = το Excel με όλους αποθηκευμένους
    expect(await names(on)).not.toBe(await names(off));
  });
  it('2γ. οι έλεγχοι πριν το Excel: με αυτόματους δεν λέει «Κανένας εξοδούχος»', () => {
    expect(outsChecks(duty(), D).some((c) => /Κανένας εξοδούχος/.test(c.text))).toBe(false);
    expect(
      outsChecks(mk({ guards: { [D]: { th1: 1 } } }, false), D).some((c) => /Κανένας εξοδούχος/.test(c.text)),
    ).toBe(true);
  });
  it('27. ΗΚΑΙ, ΦΡΟΥΡΑ, Έλεγχος: ίδια αρχεία με το setting ανοιχτό και κλειστό', async () => {
    const dump = async (data: Buffer) => {
      const wb = await Workbook.open(data);
      const o: Record<string, unknown> = {};
      for (const n of wb.sheetNames()) o[n] = (await wb.sheet(n)).dump();
      return JSON.stringify(o);
    };
    const busy = (on: boolean) => {
      let s = fakeState(90);
      s = { ...s, settings: { ...s.settings, mode: 'unit', ...(on ? { autoOut: { from: '2026-10-01' } } : {}) } };
      s = apply(s, { t: 'autofill', date: '2026-10-12' }, { today: '2026-10-12', newId: () => 'g' + ++seq }).state;
      return apply(
        s,
        { t: 'declare', cmd: { type: 'LEAVE', pids: [20, 21], from: '2026-10-10', to: '2026-10-14' } },
        { today: '2026-10-12', newId: () => 'g' + ++seq },
      ).state;
    };
    const a = busy(true),
      b = busy(false);
    expect(autoOutsOn(a, '2026-10-12').outs.size).toBeGreaterThan(30);
    expect(await dump((await fillFroura(T('froura-spen.xlsx'), a, '2026-10-12')).data)).toBe(
      await dump((await fillFroura(T('froura-spen.xlsx'), b, '2026-10-12')).data),
    );
    expect(await dump((await fillHkai(T('hkai.xlsx'), a, '2026-10-12')).data)).toBe(
      await dump((await fillHkai(T('hkai.xlsx'), b, '2026-10-12')).data),
    );
    expect(hkaiCounts(a, '2026-10-12')).toEqual(hkaiCounts(b, '2026-10-12'));
    expect(JSON.stringify(checkSheet(a, '2026-10'))).toBe(JSON.stringify(checkSheet(b, '2026-10')));
    expect(await dump((await fillOuts(T('exodouxoi.xlsx'), a, '2026-10-12')).data)).not.toBe(
      await dump((await fillOuts(T('exodouxoi.xlsx'), b, '2026-10-12')).data),
    );
  });
  it('29. οι κανόνες υπηρεσιών δεν βλέπουν τους αυτόματους: ίδια συμπλήρωση με setting ανοιχτό και κλειστό', () => {
    const mkp = (on: boolean) => {
      const s = fakeState(60);
      return {
        ...s,
        settings: { ...s.settings, mode: 'unit' as const, ...(on ? { autoOut: { from: '2026-10-01' } } : {}) },
      };
    };
    for (const d of ['2026-10-12', '2026-10-13', '2026-10-14']) {
      const a = mkp(true),
        b = mkp(false);
      const ra = fillDay(a, d),
        rb = fillDay(b, d);
      expect(ra.guards).toEqual(rb.guards);
      expect(ra.n).toBe(rb.n);
      a.guards = { ...a.guards, [d]: ra.guards[d] || {} };
      b.guards = a.guards;
    }
    // και η εντολή αυτόματης συμπλήρωσης δίνει τις ίδιες θέσεις
    const x = run(mkp(true), { t: 'autofill', date: '2026-10-12' }),
      y = run(mkp(false), { t: 'autofill', date: '2026-10-12' });
    expect(x.guards).toEqual(y.guards);
    expect(x.statuses).toEqual(y.statuses);
  });
  it('30. κέντρο και πάλι μονάδα: το setting και τα «Μένει» μένουν', () => {
    let s = run(duty(), { t: 'outs', date: D, auto: true, changes: [{ pid: 2, from: 'OUT', to: null }] });
    s = run(s, { t: 'setSettings', settings: { mode: 'centre' }, text: 'κέντρο' });
    expect(autoOn(s)).toBe(false);
    expect(ids(s)).toEqual([]);
    s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
    expect(s.settings.autoOut).toEqual({ from: FROM });
    expect(s.outStay).toEqual({ [D]: [2] });
    expect(ids(s)).not.toContain(2);
    expect(ids(s)).toContain(3);
  });
  it('32. καμία κατάσταση που αποθηκεύεται δεν είναι ποτέ αυτόματη, ό,τι εντολή κι αν τρέξει', () => {
    let s = duty({ guards: { [D]: { th1: 1, th2: 2 } } });
    const cmds: Command[] = [
      {
        t: 'outs',
        date: D,
        auto: true,
        changes: [
          { pid: 4, from: 'OUT', to: null },
          { pid: 5, from: 'OUT', to: 'DN' },
        ],
      },
      { t: 'outs', date: D, auto: true, changes: [{ pid: 6, from: 'OUT', to: 'OUT' }] },
      { t: 'setBackFix', pid: 7, day: D, stay: true, why: 'δοκιμή' },
      { t: 'declare', cmd: { type: 'STEP', pids: [8], from: D, to: SAT } },
      { t: 'swapDuties', a: { pid: 1, date: D, k: 'th1' }, b: { pid: 9, date: D } },
      { t: 'setNightTraining', date: D, on: true },
      { t: 'autofill', date: SAT },
    ];
    for (const c of cmds) {
      s = run(withAutoOuts(s, D) === s ? s : s, c);
      expect(s.statuses.some((x) => x.auto || String(x.id).startsWith('auto:'))).toBe(false);
    }
    // ακόμα κι αν μια εντολή πάρει κατά λάθος το αντίγραφο της οθόνης, οι εικονικές εξοδοι δεν είναι αποθηκευμένες στο αρχικό
    expect(duty().statuses).toHaveLength(0);
  });
});
