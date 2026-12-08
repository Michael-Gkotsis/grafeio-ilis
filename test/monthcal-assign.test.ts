// biome-ignore-all format: ported from main #438 as it is (dense lines); the checks are the same
// Ημερολόγιο μήνα: υπηρεσία από το ημερολόγιο (θέσεις με έλεγχο, σχέδιο πολλών ημερών, εντολή assignDays, προειδοποιήσεις)
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/shared/db/store';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { calModel } from '../src/core/cadre/monthCal';
import { calWarns, daysDefault, daysPlan, seatEffect, seatGroups, warnKey } from '../src/core/cadre/calDuty';
import { daysNeed, dutyWhy, seatNeed, spanDays, warnList, warnText } from '../src/renderer/pages/people/model/calDutyView';
import { guardUnavailable } from '../src/shared/rules';
import { fakeState } from './fixtures';

const T = '2026-11-20'; const TUE = '2026-12-01', WED = '2026-12-02', THU = '2026-12-03', FRI = '2026-12-04', SAT = '2026-12-05';
let seq = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'w' + ++seq }).state;
// 3: Τετ Θ1α· 5: Τετ Μ1· 4: Πεμ Θ2α (ανάπαυση για όποιον είχε υπηρεσία την προηγούμενη μέρα)
const base = (): AppState => {
  const s = fakeState(20);
  return { ...s, people: s.people.map(p => ({ ...p, post: null, si: 'Ι1' })), guards: { [WED]: { th1: 3, mg1: 5 }, [THU]: { th2: 4 } } };
};
const all = (g: ReturnType<typeof seatGroups>) => g.flatMap(x => x.seats);

describe('Ημερολόγιο μήνα: θέσεις της μέρας με έλεγχο', () => {
  it('οι θέσεις έρχονται ανά υπηρεσία, με κάτοχο, και ο έλεγχος είναι ο ίδιος με τις Θέσεις (guardUnavailable)', () => {
    const s = base(); const seats = all(seatGroups(s, WED, 8));
    expect(seats.length).toBeGreaterThan(5);
    expect(seats.find(x => x.post.k === 'th1')!.holder).toBe(3);
    expect(seats.find(x => x.post.k === 'th2')!.holder).toBeNull();
    for (const x of seats) { const w = guardUnavailable(s, WED, 8, x.post.k); expect(x.why).toBe(w || ''); expect(x.state).toBe(w ? 'warn' : 'ok'); }
    expect(seats.find(x => x.post.k === 'th2')!.state).toBe('ok');
  });
  it('ανάπαυση: ο 3 είχε υπηρεσία την Τετάρτη, την Πέμπτη κάθε θέση θέλει αιτία· ο ίδιος στη θέση του είναι «εδώ»', () => {
    const s = base();
    const thu = all(seatGroups(s, THU, 3)); expect(thu.every(x => x.state === 'warn')).toBe(true); expect(thu[0].why).toMatch(/ανάπαυση/);
    expect(all(seatGroups(s, WED, 3)).find(x => x.post.k === 'th1')!.state).toBe('here');
  });
  it('μετακίνηση (moveK): ο έλεγχος γίνεται χωρίς τη θέση που αφήνει· χωρίς μετακίνηση η 2η θέση της ίδιας μέρας θέλει αιτία', () => {
    const s = base();
    const stay = all(seatGroups(s, WED, 3)).find(x => x.post.k === 'th3')!; expect(stay.state).toBe('warn');
    const mv = all(seatGroups(s, WED, 3, 'th1')).find(x => x.post.k === 'th3')!; expect(mv.state).toBe('ok');
  });
  it('τα κρυφά και εκτός ημερομηνιών μπλοκ δεν φαίνονται', () => {
    const s = base(); const b = { ...s, settings: { ...s.settings, blocks: s.settings.blocks.map(x => (x.id === 'th' ? { ...x, to: TUE } : x)) } };
    expect(seatGroups(b, WED, 8).some(g => g.block.id === 'th')).toBe(false);
    expect(seatGroups(b, TUE, 8).some(g => g.block.id === 'th')).toBe(true);
  });
  it('«μήνας πριν → μετά»: +1 στο είδος και στο σύνολο, μηδέν αλλαγή όταν μετακινείται', () => {
    const s = base(); const e = seatEffect(s, 3, THU, 'th3')!; expect(e.ta).toBe(e.tb + 1); expect(e.ka).toBe(e.kb + 1);
    const m = seatEffect(s, 3, WED, 'th2', 'th1')!; expect(m.ta).toBe(m.tb);
  });
});

describe('Ημερολόγιο μήνα: ίδια θέση πολλές μέρες', () => {
  it('κάθε μέρα κρίνεται πάνω στις προηγούμενες που είναι τικαρισμένες (ανάπαυση ανάμεσα στις μέρες)', () => {
    const s = base(); const d = [FRI, SAT, '2026-12-06'];
    const none = daysPlan(s, 8, 'th5', d, new Set());
    expect(none.map(r => r.state)).toEqual(['ok', 'ok', 'ok']);
    const on = daysPlan(s, 8, 'th5', d, new Set(d));
    expect(on[0].state).toBe('ok'); expect(on[1].state).toBe('warn'); expect(on[1].why).toMatch(/ανάπαυση/);
  });
  it('προεπιλογή: όχι οι γεμάτες· με «μόνο όσες μπορεί» όχι και όσες θέλουν αιτία', () => {
    const s = { ...base(), guards: { ...base().guards, [SAT]: { th5: 9 } } };
    const d = [FRI, SAT, '2026-12-06', '2026-12-07'];
    expect([...daysDefault(s, 8, 'th5', d, true)]).toEqual([FRI, '2026-12-06', '2026-12-07']);
    const strict = daysDefault(s, 8, 'th5', d, false);
    expect(strict.has(FRI)).toBe(true); expect(strict.has(SAT)).toBe(false);
    expect(strict.has('2026-12-06')).toBe(true);   // το Σάββατο δεν μπήκε, άρα η Κυριακή δεν έχει ανάπαυση
  });
  it('εκτός δύναμης και άγνωστη θέση: ✗', () => {
    const s = base(); const o = { ...s, people: s.people.map(p => (p.id === 8 ? { ...p, active: false } : p)) };
    expect(daysPlan(o, 8, 'th5', [FRI], new Set())[0].state).toBe('no');
    expect(daysPlan(s, 8, 'zz9', [FRI], new Set())[0].why).toMatch(/δεν υπάρχει/);
  });
});

describe('Εντολή assignDays', () => {
  it('βάζει τον στρατιώτη στη θέση όλες τις μέρες, ένα ενιαίο κείμενο στο Ιστορικό', () => {
    const s = base(); const r = apply(s, { t: 'assignDays', pid: 8, k: 'th5', dates: [FRI, '2026-12-06'] }, { today: T, newId: () => 'x' });
    expect(r.state.guards[FRI].th5).toBe(8); expect(r.state.guards['2026-12-06'].th5).toBe(8);
    expect(r.text).toMatch(/04\/12–06\/12/); expect(r.text).toContain('2 μέρες');
  });
  it('μέρα που σπάει κανόνα θέλει αιτία· με αιτία περνά και γράφεται στο Ιστορικό', () => {
    const s = base();
    expect(() => run(s, { t: 'assignDays', pid: 8, k: 'th5', dates: [FRI, SAT] })).toThrow(/ανάπαυση/);
    const r = apply(s, { t: 'assignDays', pid: 8, k: 'th5', dates: [FRI, SAT], force: 'εντολή λοχία' }, { today: T, newId: () => 'x' });
    expect(r.state.guards[SAT].th5).toBe(8); expect(r.text).toContain('εντολή λοχία');
  });
  it('καμία μέρα: σφάλμα· γεμάτη θέση: ο κάτοχος βγαίνει', () => {
    const s = base(); expect(() => run(s, { t: 'assignDays', pid: 8, k: 'th5', dates: [] })).toThrow();
    expect(run(s, { t: 'assignDays', pid: 8, k: 'th1', dates: [WED], force: 'δοκιμή' }).guards[WED].th1).toBe(8);
  });
  it('στη βάση: μία αναίρεση γυρίζει όλες τις μέρες', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const st = new Store(dir, WASM); await st.open();
    st.commit(base()); const before = JSON.stringify(st.state.guards);
    const p = st.commit(run(st.state, { t: 'assignDays', pid: 8, k: 'th5', dates: [FRI, SAT, '2026-12-06'], force: 'δοκιμή' }));
    expect(st.state.guards[SAT].th5).toBe(8);
    st.revert(p);
    expect(JSON.stringify(st.state.guards)).toBe(before);
    st.close();
  });
});

describe('Ημερολόγιο μήνα: προειδοποιήσεις', () => {
  it('μόνο κελιά με υπηρεσία που σπάει κανόνα τώρα· ίδιος λόγος με τον έλεγχο των Θέσεων', () => {
    const s = { ...base(), guards: { ...base().guards, [THU]: { th2: 3 } } };   // ο 3 Τετ + Πεμ: ανάπαυση
    const m = calModel(s, '2026-12', 'all'); const w = calWarns(s, m.days.map(d => d.d), m.rows.map(r => r.p));
    expect(w.cells.get(warnKey(3, THU))).toMatch(/ανάπαυση/);
    expect(w.cells.has(warnKey(3, WED))).toBe(true);   // η ανάπαυση ισχύει και προς τις δύο μεριές
    expect(w.cells.has(warnKey(5, WED))).toBe(false); expect(w.cells.has(warnKey(8, THU))).toBe(false);
  });
  it('χωρίς υπηρεσίες καμία προειδοποίηση· «Υπ.» πάνω από το όριο γίνεται over', () => {
    const e = fakeState(5); const m = calModel(e, '2026-12', 'all');
    expect(calWarns(e, m.days.map(d => d.d), m.rows.map(r => r.p)).cells.size).toBe(0);
    const s = { ...base(), rules: { ...base().rules, dutyMax: 1, dutyMaxPer: 'month' as const }, guards: { [TUE]: { th1: 3 }, [THU]: { th2: 3 }, [SAT]: { th3: 3 } } };
    const w = calWarns(s, m.days.map(d => d.d), s.people);
    expect(w.over.get(3)).toMatch(/όριο/); expect(w.over.has(4)).toBe(false);
  });
});

// rewrite: the texts of the screen (pages/people/model/calDutyView.ts), main's words unchanged
describe('Ημερολόγιο μήνα: κείμενα οθόνης (rewrite)', () => {
  it('γιατί είναι γκρι «Υπηρεσία…» και τα κουμπιά, λίστα της μπάρας ⚠', () => {
    const s = base(); const p = s.people.find(x => x.id === 8)!;
    expect(dutyWhy(s, p, [WED])).toBeNull();
    expect(dutyWhy(s, { ...p, active: false }, [WED])).toBe('Εκτός δύναμης αυτή τη μέρα');
    expect(dutyWhy(s, { ...p, active: false }, [WED, THU])).toBe('Εκτός δύναμης αυτές τις μέρες');
    expect(spanDays({ from: WED, to: FRI })).toEqual([WED, THU, FRI]);
    const seats = all(seatGroups(s, THU, 3));
    expect(seatNeed(undefined, '', false, false)).toBe('Διάλεξε θέση');
    expect(seatNeed(seats[0], ' ', false, false)).toBe('Λείπει: Αιτία');
    expect(seatNeed(seats[0], 'x', true, false)).toBe('Περασμένη μέρα: ξεκλείδωσέ την πρώτα');
    expect(seatNeed(seats[0], 'x', true, true)).toBe('');
    const rows = daysPlan(s, 8, 'th5', [FRI, SAT], new Set([FRI, SAT]));
    expect(daysNeed([], '', T, false)).toBe('Διάλεξε μέρες'); expect(daysNeed(rows, '', T, false)).toBe('Λείπει: Αιτία');
    const w = { ...base(), guards: { ...base().guards, [THU]: { th2: 3 } } };
    const m = calModel(w, '2026-12', 'all'); const list = warnList(m, calWarns(w, m.days.map(d => d.d), m.rows.map(r => r.p)));
    expect(list.n).toBe(2); expect(warnText(list, '12')).toMatch(/ 02, 03\/12$/);
  });
});
