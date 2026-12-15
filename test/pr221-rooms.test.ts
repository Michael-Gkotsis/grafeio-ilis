// PR 2.21 (Michael 15/12; P-098 P-233): «Άλλοι θάλαμοι αυτό το ΣΚ…» – τα δωμάτια της μέρας, η εντολή, ο έλεγχος πριν το Excel.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/core/commands';
import { outsChecks } from '../src/core/forms/preflight';
import { hasOwnRooms, outRoomsDay, weekendOf } from '../src/core/outs/dayRooms';
import { dayTitle, ruleLine, startRooms, toDays, toggleRoom } from '../src/renderer/pages/outs/model/roomsDraft';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const SAT = '2026-12-19',
  SUN = '2026-12-20';
let seq = 0;
const ctx: Ctx = { today: '2026-12-15', newId: () => 'q' + ++seq };
const run = (s: AppState, c: Parameters<typeof apply>[1]) => apply(s, c, ctx);
const out = (pid: number, date: string): Status => ({ id: 'o' + ++seq, pid, type: 'OUT', from: date, to: date });

describe('outRoomsDay: το δωμάτιο της μέρας, αλλιώς ο κανόνας', () => {
  it('ο κανόνας του Σαββάτου και της Κυριακής· μια καθημερινή δεν έχει περιορισμό', () => {
    const s = fakeState(16);
    expect(outRoomsDay(s, SAT)).toEqual([1, 2, 3, 4]);
    expect(outRoomsDay(s, SUN)).toEqual([5, 6, 7, 8]);
    expect(outRoomsDay(s, '2026-12-16')).toBeNull();
  });
  it('η επιλογή της μέρας (dayPlan.rooms) κερδίζει· ο κανόνας με άδεια λίστα δεν είναι κανόνας', () => {
    const s = { ...fakeState(16), dayPlan: { [SAT]: { rooms: [1, 2, 3, 4, 5] } } } as AppState;
    expect(outRoomsDay(s, SAT)).toEqual([1, 2, 3, 4, 5]);
    expect(hasOwnRooms(s, SAT)).toBe(true);
    expect(hasOwnRooms(s, SUN)).toBe(false);
    const empty = { ...fakeState(4), rules: { ...fakeState(4).rules, outRooms: { 6: [1], 0: [] } } } as AppState;
    expect(outRoomsDay(empty, SUN)).toBeNull();
  });
  it('weekendOf: Σάββατο και Κυριακή του ίδιου ΣΚ', () => {
    expect(weekendOf(SAT)).toEqual([SAT, SUN]);
    expect(weekendOf(SUN)).toEqual([SAT, SUN]);
    expect(weekendOf('2026-12-16')).toBeNull();
  });
});

describe('εντολή setOutRooms: μία ενέργεια, μία αναίρεση, χωρίς νέο κλειδί', () => {
  it('γράφει τα δωμάτια των δύο ημερών στο dayPlan και λέει ποιες μέρες άλλαξαν', () => {
    const r = run(fakeState(16), {
      t: 'setOutRooms',
      days: [
        { date: SAT, rooms: [5, 1, 2] },
        { date: SUN, rooms: [6, 7] },
      ],
    });
    expect(r.state.dayPlan?.[SAT]).toEqual({ rooms: [1, 2, 5] });
    expect(r.state.dayPlan?.[SUN]).toEqual({ rooms: [6, 7] });
    expect(r.text).toMatch(/^Θάλαμοι εξόδου: Σάββατο 19\/12: θάλαμοι 1, 2, 5 · Κυριακή 20\/12: θάλαμοι 6, 7$/);
  });
  it('null = πίσω στον κανόνα· το dayPlan χωρίς άλλα πεδία φεύγει· ίδια τιμή = καμία αλλαγή', () => {
    const a = run(fakeState(16), { t: 'setOutRooms', days: [{ date: SAT, rooms: [9] }] }).state;
    expect(run(a, { t: 'setOutRooms', days: [{ date: SAT, rooms: [9] }] }).text).toBe('');
    const b = run(a, { t: 'setOutRooms', days: [{ date: SAT, rooms: null }] }).state;
    expect(b.dayPlan?.[SAT]).toBeUndefined();
  });
  it('οι ώρες της μέρας μένουν όταν αλλάζουν τα δωμάτια, και τα δωμάτια μένουν όταν αλλάζουν οι ώρες', () => {
    let s = run(fakeState(16), { t: 'setDayPlan', date: SAT, plan: { out: '15:00' } }).state;
    s = run(s, { t: 'setOutRooms', days: [{ date: SAT, rooms: [3] }] }).state;
    expect(s.dayPlan?.[SAT]).toEqual({ out: '15:00', rooms: [3] });
    s = run(s, { t: 'setDayPlan', date: SAT, plan: { out: '16:00' } }).state;
    expect(s.dayPlan?.[SAT]).toEqual({ out: '16:00', rooms: [3] });
    s = run(s, { t: 'setDayPlan', date: SAT, plan: {} }).state;
    expect(s.dayPlan?.[SAT]).toEqual({ rooms: [3] });
    expect(run(s, { t: 'setOutRooms', days: [{ date: SAT, rooms: null }] }).state.dayPlan?.[SAT]).toBeUndefined();
  });
});

describe('ο έλεγχος πριν το Excel διαβάζει τα δωμάτια της μέρας', () => {
  const withOuts = (s: AppState) =>
    ({
      ...s,
      statuses: s.people
        .filter((p) => p.room === 5)
        .slice(0, 2)
        .map((p) => out(p.id, SAT)),
    }) as AppState;
  it('με τον κανόνα (1–4) οι άνθρωποι του θαλάμου 5 μπαίνουν στην προειδοποίηση, με λέξη «θάλαμοι» και τον αριθμό', () => {
    const t = outsChecks(withOuts(fakeState(24)), SAT)
      .map((c) => c.text)
      .join('\n');
    expect(t).toMatch(/βγαίνουν οι θάλαμοι 1, 2, 3, 4\)/);
    expect(t).toMatch(/Άλλοι θάλαμοι αυτό το ΣΚ…/);
    expect(t).toMatch(/Θ5/);
  });
  it('με άλλα δωμάτια για το ΣΚ (1–5) δεν υπάρχει προειδοποίηση για τον θάλαμο 5', () => {
    const s = run(withOuts(fakeState(24)), { t: 'setOutRooms', days: [{ date: SAT, rooms: [1, 2, 3, 4, 5] }] }).state;
    expect(
      outsChecks(s, SAT)
        .map((c) => c.text)
        .join('\n'),
    ).not.toMatch(/θάλαμους|θαλάμους/);
  });
  it('η Κυριακή χωρίς δωμάτια στον κανόνα δεν γράφει «(βγαίνουν οι )»', () => {
    const s = withOuts({
      ...fakeState(24),
      rules: { ...fakeState(24).rules, outRooms: { 6: [1], 0: [] } },
    } as AppState);
    const t = outsChecks({ ...s, statuses: s.statuses.map((x) => ({ ...x, from: SUN, to: SUN })) } as AppState, SUN)
      .map((c) => c.text)
      .join('\n');
    expect(t).not.toMatch(/βγαίνουν οι \)/);
    expect(t).not.toMatch(/βγαίνουν οι θάλαμοι/);
  });
});

describe('model/roomsDraft: το σχέδιο του παραθύρου', () => {
  it('αρχή = τα δωμάτια κάθε μέρας· toggle βάζει/βγάζει ταξινομημένα', () => {
    const s = fakeState(16);
    let d = startRooms(s, [SAT, SUN]);
    expect(d).toEqual({ [SAT]: [1, 2, 3, 4], [SUN]: [5, 6, 7, 8] });
    d = toggleRoom(toggleRoom(d, SAT, 9), SAT, 2);
    expect(d[SAT]).toEqual([1, 3, 4, 9]);
  });
  it('toDays: ό,τι είναι ίδιο με τον κανόνα ή άδειο γυρίζει στον κανόνα (null)', () => {
    const s = fakeState(16);
    expect(toDays(s, { [SAT]: [1, 2, 3, 4], [SUN]: [] })).toEqual([
      { date: SAT, rooms: null },
      { date: SUN, rooms: null },
    ]);
    expect(toDays(s, { [SAT]: [1, 2, 3, 4, 5] })).toEqual([{ date: SAT, rooms: [1, 2, 3, 4, 5] }]);
  });
  it('οι λέξεις: τίτλος μέρας και γραμμή του κανόνα', () => {
    expect(dayTitle(SAT)).toBe('Σάββατο 19/12');
    expect(ruleLine(fakeState(4), SAT)).toBe('θάλαμοι 1–4');
    expect(ruleLine({ ...fakeState(4), rules: { ...fakeState(4).rules, outRooms: {} } } as AppState, SAT)).toBe(
      'κανένας περιορισμός',
    );
  });
});
