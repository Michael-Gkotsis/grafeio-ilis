// Full check of the app (main, 4/12): screen texts that came out wrong in use.
// «δευ 14/12» in lower case and a doubled date («παρ 11/12 11/12»), «1 κενές», «1 μέρες χωρίς υπηρεσία».
// Covers: dayNameIn/dayWord (core/lib/dates), singular for 1 (whyText, frouraChecks), inText (core/lib/text),
// swapPlan.stay (core/duty/swapDuties). Ported from main test/elegxos-0412-full.test.ts.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/core/commands';
import { whyText } from '../src/core/duty/whyText';
import { frouraChecks } from '../src/core/forms/preflight';
import { dayName, dayNameIn, dayWord } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { inText } from '../src/core/lib/text';
import { swapPlan } from '../src/core/duty/swapDuties';
import { fakeState } from './fixtures';

let seq = 0;
const ctx: Ctx = { today: '2026-10-12', newId: () => 'e' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const D = '2026-10-13'; // Τρίτη

describe('η μέρα μέσα σε πρόταση', () => {
  it('σήμερα/αύριο/χθες με μικρά, αλλιώς η μέρα με κεφαλαίο πρώτο και μία φορά η ημερομηνία', () => {
    expect(dayNameIn('2026-12-14', '2026-12-14')).toBe('σήμερα');
    expect(dayNameIn('2026-12-15', '2026-12-14')).toBe('αύριο');
    expect(dayNameIn('2026-12-13', '2026-12-14')).toBe('χθες');
    expect(dayNameIn('2026-12-22', '2026-12-14')).toBe(dayName('2026-12-22', '2026-12-14'));
    expect(dayNameIn('2026-12-22', '2026-12-14')).toMatch(/^Τρί 22\/12$/);
    expect(dayWord('2026-12-15', '2026-12-14') + ' 15/12').toBe('αύριο 15/12');
    expect(dayWord('2026-12-11', '2026-12-14') + ' 11/12').toBe('Παρ 11/12');
  });
});

describe('ενικός για 1', () => {
  const twoPosts = (s: AppState): AppState => ({
    ...s,
    settings: {
      ...s.settings,
      blocks: [
        {
          id: 'mg',
          kind: 'mg',
          name: 'Μ',
          armed: false,
          posts: [
            { k: 'mg1', label: 'Μ1', short: '1' },
            { k: 'mg2', label: 'Μ2', short: '2' },
          ],
        },
      ],
    },
  });
  it('«1 μέρα χωρίς υπηρεσία» στο «Γιατί»', () => {
    let s = twoPosts(fakeState(3));
    s = run(s, { t: 'assign', date: '2026-10-11', k: 'mg1', pid: 1 });
    s = run(s, { t: 'assign', date: D, k: 'mg1', pid: 1 });
    const why = whyText(s, D, 'mg1');
    expect(why).toMatch(/1 μέρα χωρίς υπηρεσία/);
    expect(why).not.toMatch(/1 μέρες/);
  });
  it('«1 κενή θέση» στον προέλεγχο της ΦΡΟΥΡΑΣ', () => {
    let s = twoPosts(fakeState(3));
    s = run(s, { t: 'assign', date: D, k: 'mg1', pid: 1 });
    const t = frouraChecks(s, D)
      .map((x) => x.text)
      .join('\n');
    expect(t).toContain('1 κενή θέση (θα μείνει κενή στο Excel): Μ2');
  });
});

describe('όνομα κατάστασης μέσα σε πρόταση', () => {
  it('το δικό του όνομα σε κεφαλαία μένει όπως το έγραψε ο χρήστης', () => {
    expect(inText('1ο ΓΚΡΟΥΠ')).toBe('1ο ΓΚΡΟΥΠ');
    expect(inText('ΑΔΕΙΑ ΑΙΜΟΔΟΣΙΑΣ')).toBe('ΑΔΕΙΑ ΑΙΜΟΔΟΣΙΑΣ');
    expect(inText('Κανονική άδεια')).toBe('κανονική άδεια');
  });
});

describe('ανταλλαγή σε θέση με «Ίδια άτομα»', () => {
  it('λέει ότι αλλάζει μόνο αυτή η μέρα και όχι η ομάδα της περιόδου', () => {
    const T = '2026-12-01';
    let s = fakeState(20);
    s = { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })) };
    s = apply(
      s,
      { t: 'editBlock', phase: s.settings.phase || 'sven', id: 'th', name: '', hrs: {}, stay: { days: 3, from: T } },
      { today: T, newId: () => 'st' + ++seq },
    ).state;
    s = { ...s, guards: { '2026-12-02': { th1: 3 } } };
    const plan = swapPlan(s, { pid: 3, date: '2026-12-02', k: 'th1' }, { pid: 5, date: '2026-12-02' }, T);
    expect(plan.hard).toBeNull();
    expect(plan.stay).toHaveLength(1);
    expect(plan.stay[0]).toContain('«Ίδια άτομα» 01/12–03/12. Αλλάζει μόνο η 02/12');
  });
  it('χωρίς «Ίδια άτομα» δεν λέει τίποτα', () => {
    let s = fakeState(20);
    s = { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })), guards: { '2026-12-02': { th1: 3 } } };
    expect(
      swapPlan(s, { pid: 3, date: '2026-12-02', k: 'th1' }, { pid: 5, date: '2026-12-02' }, '2026-12-01').stay,
    ).toEqual([]);
  });
});
