// biome-ignore-all format: dense test lines, like the other tests of the duty rules
// Θέσεις που σπάνε κανόνα: ruleBreaks (σκληροί κανόνες μόνο, όχι οι απλές προειδοποιήσεις), ο ίδιος στη θέση του, μέρες χωρίς γέμισμα.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { calWarns, warnKey } from '../src/core/cadre/calDuty';
import { postsOf } from '../src/shared/rules';
import { apply } from '../src/shared/commands';
import { fakeState } from './fixtures';

const WED = '2026-12-02', THU = '2026-12-03', FRI = '2026-12-04';
const base = (): AppState => {
  const s = fakeState(20);
  return { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })), guards: {} };
};
const withGuards = (s: AppState, guards: AppState['guards']): AppState => ({ ...s, guards });
const lySeat = (s: AppState) => postsOf(s.settings).find((x) => x.kind === 'ly')!.k;

describe('ruleBreaks', () => {
  it('μια υπηρεσία που δεν σπάει κανόνα δεν μπαίνει, ούτε στη δική της θέση (δεν είναι «ήδη εδώ»)', () => {
    const s = withGuards(base(), { [WED]: { th1: 3, mg1: 5 } });
    expect(ruleBreaks(s, [WED])).toEqual([]);
  });
  it('ανάπαυση: δύο υπηρεσίες σερί, και οι δύο θέσεις μπαίνουν με τον λόγο της επιλογής ατόμου', () => {
    const s = withGuards(base(), { [WED]: { th1: 3 }, [THU]: { th2: 3 } });
    const r = ruleBreaks(s, [WED, THU, FRI]);
    expect(r.map((x) => [x.date, x.key, x.pid])).toEqual([[WED, 'th1', 3], [THU, 'th2', 3]]);
    expect(r[1].why).toMatch(/ανάπαυση/);
  });
  it('μόνο οι μέρες που δίνονται κρίνονται (το παρελθόν το αφήνει ο καλών)', () => {
    const s = withGuards(base(), { [WED]: { th1: 3 }, [THU]: { th2: 3 } });
    expect(ruleBreaks(s, [THU]).map((x) => x.date)).toEqual([THU]);
    expect(ruleBreaks(s, [])).toEqual([]);
  });
  it('Σ.Ι. / «Ποιος κάνει τι» στη Λ/Υ: σπάει όταν ο κανόνας αλλάξει μετά το γέμισμα', () => {
    const s0 = base();
    const k = lySeat(s0);
    const s = withGuards({ ...s0, caps: { 4: { ly: 'Σ.Ι. Ι4' } } as AppState['caps'] }, { [WED]: { [k]: 4 } });
    const r = ruleBreaks(s, [WED]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ date: WED, key: k, pid: 4 });
    expect(r[0].why).toMatch(/Δεν κάνει/);
  });
  it('οι απλές προειδοποιήσεις (άοπλος/όπλο, 2η υπηρεσία που χωρά) δεν είναι κανόνας που σπάει', () => {
    const s = withGuards(base(), { [WED]: { th1: 3, mg1: 5 } });
    expect(ruleBreaks(s, [WED])).toEqual([]);
    // το Ημερολόγιο μήνα έχει δικό του ⚠ για τα ίδια κελιά (όχι σκληροί κανόνες): η ruleBreaks δεν το ακολουθεί
    expect(calWarns(s, [WED], s.people).cells.get(warnKey(3, WED)) ?? '').not.toMatch(/ανάπαυση/);
  });
  it('θέση στελέχους (pid < 0) και κενή θέση δεν κρίνονται', () => {
    const s = withGuards(base(), { [WED]: { th1: -1, th2: 0 } });
    expect(ruleBreaks(s, [WED])).toEqual([]);
  });
});

describe('ruleBreaks: «Ίδια άτομα» και όριο υπηρεσιών (P-218 a)', () => {
  const team = (stay: boolean): AppState => {
    const s0 = withGuards(base(), { [WED]: { th1: 3 }, [FRI]: { th1: 3 } });
    const s = stay ? apply(s0, { t: 'editBlock', phase: 'sven', id: 'th', name: '', hrs: {}, stay: { days: 3, from: WED } }, { today: WED, newId: () => 'n1' }).state : s0;
    return { ...s, rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' as const } };
  };
  it('θέση ομάδας που σπάει ΜΟΝΟ το όριο δεν είναι παράβαση', () => {
    expect(ruleBreaks(team(true), [WED, FRI])).toEqual([]);
  });
  it('χωρίς «Ίδια άτομα» το ίδιο όριο μπαίνει στη λίστα (δεν χαλαρώνει αλλού)', () => {
    expect(ruleBreaks(team(false), [WED]).some((x) => /όριο/.test(x.why))).toBe(true);
  });
  it('η ομάδα που σπάει άλλον κανόνα (άδεια) μπαίνει κανονικά', () => {
    const s = team(true);
    const leave = { id: 'L1', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: FRI, to: FRI } as AppState['statuses'][number];
    expect(ruleBreaks({ ...s, statuses: [leave] }, [WED, FRI]).map((x) => x.date)).toEqual([FRI]);
  });
});

