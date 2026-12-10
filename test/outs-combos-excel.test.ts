// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Εξοδούχοι / Παραμένοντες σε όλους τους συνδυασμούς (Michael, 30/10: «να δοκιμάσεις όσους περισσότερους συνδυασμούς γίνεται… να
// βεβαιωθούμε ότι πάντα βγαίνουν σωστά»). Τυχαίες αλλά επαναλήψιμες δύο εβδομάδες (με την αργία της 28/10 και δύο ΣΚ): υπηρεσίες,
// έξοδοι, ΔΝ, ΔΝ ΣΚ, άδειες με και χωρίς ώρες, χωρίς λήξη, νοσοκομείο, ΣΤΕΠ, κωλυόμενοι, ποινές (και στέρηση εξόδου), ιατρικά,
// αλλαγές μιας μέρας (ώρες, εκπαίδευση), διορθώσεις επιστροφής, παρατηρήσεις. Μία φορά όπως τα αφήνει η οθόνη (όποιος δεν βγαίνει
// έξοδο δεν παίρνει έξοδο) και μία με «παρά τους κανόνες». Πάνω τους ελέγχονται οι κανόνες που πρέπει να ισχύουν πάντα. Μόνο ψεύτικα ονόματα.
// One part of the outs-combos*.test.ts files (split so the parts run in parallel; same seeds, days and checks):
// the Excel and the fixes of 30/10. outs-gen numbers what it generates with one counter per module: idsFrom starts it where the single file
// had it before this part, so every generated state is the same as before the split.
import { beforeAll, describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fakeState } from './fixtures';
import { outsTables, returnsOn, type OutsTables } from '../src/shared/returns';
import { outsAndStay } from '../src/shared/outsStay';
import { fillOuts, outsNote } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { activePeople, strengthOf } from '../src/shared/rules';
import { dayBook } from '../src/shared/outsDay';
import { mins } from '../src/shared/hours';
import { upper } from '../src/shared/text';
import type { AppState, Status, TypeKey } from '../src/shared/domain';
import { genState, idsFrom, run } from './outs-gen';

beforeAll(() => idsFrom(32723));

let seq = 0;

const TABS = ['dn', 'out', 'tonight', 'tomorrow'] as const;

describe('Εξοδούχοι σε όλους τους συνδυασμούς', () => {
  it('το Excel («Τωρινή» και «Όλη η δύναμη»): γράφεται, και έχει όλους όσους λένε οι λίστες', async () => {
    const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'exodouxoi.xlsx'));
    const text = async (data: Buffer) => { const wb = await Workbook.open(data); const all: string[] = []; for (const n of wb.sheetNames()) for (const r of await wb.values(n, 400, 30)) all.push(r.map(v => String(v ?? '')).join('|')); return all.join('\n'); };
    for (let seed = 1; seed <= 24; seed++) {
      const s0 = genState(1000 + seed, seed % 2 === 0, 10);
      for (const d of ['2026-10-24', '2026-10-25', '2026-10-28', '2026-10-30']) {
        const cur = await text((await fillOuts(T, s0, d)).data);
        const { outs, stay } = outsAndStay(s0, d);
        for (const x of [...outs, ...stay]) expect(cur, 'seed ' + seed + ' ' + d + ' ' + x.p.last).toContain(upper(x.p.last));
        const sa = { ...s0, settings: { ...s0.settings, outsFmt: 'all' as const } };
        const ta = await text((await fillOuts(T, sa, d)).data);
        for (const p of activePeople(s0)) expect(ta, 'seed ' + seed + ' ' + d + ' ' + p.last + ' (όλη η δύναμη)').toContain(upper(p.last));
      }
    }
  }, 120000);
});

// Τα λάθη που βρήκαν οι συνδυασμοί (30/10), ένα ένα
const st = (pid: number, type: TypeKey, from: string, extra: Partial<Status> = {}): Status => ({ id: 's' + ++seq, pid, type, from, to: extra.to || from, ...extra });
const with_ = (...ss: Status[]): AppState => ({ ...fakeState(10), statuses: ss });
const FRI = '2026-10-23', SAT = '2026-10-24', SUN = '2026-10-25', MON = '2026-10-26', TUE = '2026-10-27';
const ids = (t: OutsTables) => Object.fromEntries(TABS.map(k => [k, t[k].map(x => x.p.id)]));
describe('Εξοδούχοι: οι διορθώσεις της 30/10', () => {
  it('άδεια που τελειώνει σήμερα και απόψε έξοδος/ΔΝ: οι Παρατηρήσεις λένε πότε γυρνά (πριν: κενό ή σκέτο «ΔΝ»)', () => {
    const s = with_(st(2, 'LEAVE', FRI, { to: MON, toTime: '12:00', kind: 'Κανονική' }), st(2, 'OUT', MON), st(3, 'HON', FRI, { to: MON, toTime: '10:00' }), st(3, 'DN', MON));
    const { outs } = outsAndStay(s, MON); const note = (pid: number) => outsNote(s, MON, pid, outs.find(x => x.p.id === pid)!.st);
    expect(note(2)).toBe('ΓΥΡΝΑ ΔΕΥΤΕΡΑ 26/10 22:00 (ΤΕΛΟΣ ΑΔΕΙΑΣ, ΕΞΟΔΟΣ)');
    expect(note(3)).toBe('ΔΝ, ΓΥΡΝΑ ΤΡΙΤΗ 27/10 06:00 (ΤΕΛΟΣ ΑΔΕΙΑΣ, ΔΝ)');
  });
  it('διόρθωση «γυρνά αργότερα» / «δεν γυρνά»: την επόμενη μέρα δεν είναι παραμένων, είναι στους εξοδούχους', () => {
    let s = with_(st(2, 'OUT', SAT), st(3, 'DN', SAT), st(9, 'OUT', SUN));
    s = run(s, { t: 'setBackFix', pid: 2, day: SAT, at: { day: MON, time: '12:00' }, why: 'ΕΞΕΤΑΣΕΙΣ' });
    s = run(s, { t: 'setBackFix', pid: 3, day: SAT, stay: true, why: 'ΕΙΠΕ Ο ΛΟΧΑΓΟΣ' });
    const { outs, stay } = outsAndStay(s, SUN);
    expect(stay.map(x => x.p.id)).not.toContain(2); expect(stay.map(x => x.p.id)).not.toContain(3);
    const o2 = outs.find(x => x.p.id === 2)!; expect(outsNote(s, SUN, 2, o2.st)).toBe('ΓΥΡΝΑ ΔΕΥΤΕΡΑ 26/10 12:00 (ΔΙΟΡΘΩΣΗ: ΕΞΕΤΑΣΕΙΣ)');
    const o3 = outs.find(x => x.p.id === 3)!; expect(outsNote(s, SUN, 3, o3.st)).toBe('ΔΝ, ΔΕΝ ΓΥΡΝΑ (ΔΙΟΡΘΩΣΗ: ΕΙΠΕ Ο ΛΟΧΑΓΟΣ)');
    // στους 4 πίνακες των τιμών: γυρνά αύριο
    expect(outsTables(s, SUN).tomorrow.map(x => [x.p.id, x.when, x.why])).toEqual([[2, 'αύριο 12:00', 'Εξοδούχος, διόρθωση: ΕΞΕΤΑΣΕΙΣ']]);
    // με υπηρεσία εκείνη τη μέρα είναι μέσα: παραμένων με την υπηρεσία του
    const s2 = run(s, { t: 'assign', date: SUN, k: 'ly', pid: 3, force: 'x' });
    expect(outsAndStay(s2, SUN).stay.find(x => x.p.id === 3)?.note).toBe('Λ/Υ');
  });
  it('άδεια που τελείωσε χθες με ΔΝ ΣΚ: την Κυριακή μόνο στο «Γυρίζουν αύριο», όχι και στο «Βγαίνουν σήμερα ΔΝ»', () => {
    const s = run(with_(st(4, 'LEAVE', '2026-10-21', { to: SAT, toTime: '06:00', kind: 'Ειδική' }), st(9, 'OUT', MON)), { t: 'outs', date: SAT, changes: [{ pid: 4, from: null, to: 'DN', wk: true }], force: true });
    expect(ids(outsTables(s, SUN))).toEqual({ dn: [], out: [], tonight: [], tomorrow: [4] });
  });
  it('άδεια που τελείωσε χθες με ΔΝ, σήμερα έξοδος: στο «Γυρίζουν απόψε» (δεν γύρισε), όχι στο «Βγαίνουν εξοδούχοι»', () => {
    const s = with_(st(5, 'SICK', FRI, { to: MON, toTime: '06:00' }), st(5, 'DN', MON), st(5, 'OUT', TUE));
    expect(ids(outsTables(s, TUE))).toEqual({ dn: [], out: [], tonight: [5], tomorrow: [] });
  });
  it('ΔΝ χθες, σήμερα έξοδος και διόρθωση «γυρνά αύριο»: μόνο στο «Γυρίζουν αύριο», όχι και στο «απόψε»', () => {
    let s = with_(st(4, 'DN', MON), st(4, 'OUT', TUE));
    s = run(s, { t: 'setBackFix', pid: 4, day: TUE, at: { day: '2026-10-28', time: '09:00' }, why: 'ΕΞΕΤΑΣΕΙΣ' });
    expect(ids(outsTables(s, TUE))).toEqual({ dn: [], out: [], tonight: [], tomorrow: [4] });
  });
  it('άδεια ως σήμερα 22:00 και εξοδούχος/ΔΝ (Michael, 30/10): από την ώρα εξόδου η Δύναμη τον μετρά στην έξοδο/ΔΝ, όχι στην άδεια', () => {
    const s = with_(st(2, 'LEAVE', FRI, { to: MON, toTime: '22:00', kind: 'Κανονική' }), st(2, 'OUT', MON), st(3, 'HON', FRI, { to: MON }), st(3, 'DN', MON),
      st(4, 'LEAVE', FRI, { to: MON, toTime: '22:00', kind: 'Κανονική' }), st(4, 'OUT', MON), st(4, 'LEAVE', TUE, { to: '2026-10-29', kind: 'Κανονική' }));
    const why = (pid: number, m: number) => Object.entries(strengthOf(s, MON, m).awayLists).filter(([, v]) => v.some(p => p.id === pid)).map(([k]) => k).join() || 'παρών';
    expect([2, 3, 4].map(pid => [why(pid, mins('08:00')), why(pid, mins('18:00')), why(pid, mins('22:30'))])).toEqual([['LEAVE', 'OUT', 'παρών'], ['HON', 'DN', 'DN'], ['LEAVE', 'OUT', 'παρών']]);
    expect(dayBook(s, MON).filter(r => r.p.id > 1 && r.p.id < 5).map(r => [r.p.id, r.g])).toEqual([[2, 'A2'], [3, 'A1'], [4, 'A2']]);
  });
  it('άδεια ως σήμερα 14:00 και ΔΝ αύριο: «Ποιοι γυρίζουν» λέει σήμερα 14:00 (πριν: μεθαύριο 06:00, μετά τη ΔΝ)', () => {
    const s = with_(st(2, 'LEAVE', FRI, { to: MON, toTime: '14:00', kind: 'Κανονική' }), st(2, 'DN', TUE), st(9, 'OUT', MON));
    expect(returnsOn(s, MON).find(b => b.p.id === 2)!.r).toMatchObject({ day: MON, time: '14:00' });
  });
  it('άδεια ως σήμερα 12:00, ΔΝ σήμερα, νέα άδεια από αύριο: γυρνά με τον κανόνα της ΔΝ μετά τη νέα άδεια', () => {
    const s = with_(st(3, 'LEAVE', FRI, { to: MON, toTime: '12:00', kind: 'Κανονική' }), st(3, 'DN', MON), st(3, 'LEAVE', TUE, { to: '2026-10-28', kind: 'Ειδική' }), st(9, 'OUT', MON));
    expect(returnsOn(s, MON).find(b => b.p.id === 3)!.r).toMatchObject({ day: '2026-10-29', time: '06:00', base: 'τέλος άδειας, ΔΝ' });
  });
  it('δύο καταστάσεις του ίδιου είδους την ίδια μέρα: μία φορά στους Παραμένοντες', () => {
    const s = with_(st(2, 'STEP', FRI, { to: MON }), st(2, 'STEP', SUN, { to: TUE }), st(9, 'OUT', MON));
    expect(outsAndStay(s, MON).stay.find(x => x.p.id === 2)!.note).toBe('ΣΤΕΠ');
  });
});
