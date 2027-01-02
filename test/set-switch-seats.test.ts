// After a change of the set of services, the seats of the old set do not block or count from today on (they stay stored).
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { addDays, today } from '../src/core/lib/dates';
import { dayGuards, liveGuards } from '../src/core/duty/liveGuards';
import { guardUnavailable } from '../src/core/duty/dutyCheck';
import { dutyStats } from '../src/core/duty/dutyStats';
import { dutyIndexOf } from '../src/core/duty/dutyIndex';
import { postsOn } from '../src/core/duty/posts';
import { dutyColsOn } from '../src/core/duty/svcCol';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { type DutyCell, mergeDuties } from '../src/core/excel-in/dutyCheckIn';
import { extRows } from '../src/core/org/extSeats';
import { mergeStates } from '../src/core/org/merge';
import { poolOf } from '../src/core/org/pool';
import { type AppState, emptyState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const run = (s: AppState, cmd: Parameters<typeof apply>[1]) =>
  apply(s, cmd, { today: today(), newId: () => 'w1' }).state;
const T = today();

function world() {
  let s = fakeState(20);
  s = { ...s, rules: { ...s.rules, restDays: 1 } };
  const pid = s.people[0].id;
  const sven = postsOn(s.settings, T).find((p) => p.k === 'th5')!; // a seat that ΣΠΕΝ does not have
  const day = addDays(T, 10);
  const past = addDays(T, -10);
  s = { ...s, guards: { [day]: { [sven.k]: pid }, [past]: { [sven.k]: pid } } };
  return { s, pid, day, past, sven };
}

describe('seats of a set that is not in force', () => {
  it('count and block in their own set', () => {
    const { s, pid, day } = world();
    expect(dutyStats(s).get(pid)?.total).toBe(2);
    expect(guardUnavailable(s, addDays(day, 1), pid, null)).toContain('ανάπαυση');
  });

  it('do not block or count from today on after the change, and stay stored', () => {
    const { s: a, pid, day, past, sven } = world();
    const s = run(a, { t: 'setPhase', phase: 'spen' });
    expect(s.guards[day][sven.k]).toBe(pid);
    expect(dayGuards(s, day)?.[sven.k]).toBeUndefined();
    expect(dayGuards(s, past)).toEqual({ [sven.k]: pid });
    expect(dutyStats(s).get(pid)?.total).toBe(1);
    expect([...dutyIndexOf(s).get(pid)!]).toEqual([past]);
    expect(guardUnavailable(s, addDays(day, 1), pid, null)).toBeNull();
    expect(guardUnavailable(s, day, pid, null)).toBeNull();
    const back = run(s, { t: 'setPhase', phase: a.settings.phase });
    expect(liveGuards(back)).toBe(back.guards);
    expect(dutyStats(back).get(pid)?.total).toBe(2);
  });

  it('the fill of a day keeps them and can take the same person again', () => {
    const { s: a, pid, day, sven } = world();
    const s = run(a, { t: 'setPhase', phase: 'spen' });
    const filled = run(s, { t: 'autofill', date: day });
    expect(filled.guards[day][sven.k]).toBe(pid);
    const posts = postsOn(s.settings, day).filter((p) => filled.guards[day][p.k]);
    expect(posts.length).toBeGreaterThan(0);
  });
});

describe('the other readers of the day after the change', () => {
  const office = { id: 'k1', name: '1ος Λόχος', level: 'company' as const };
  const moved = () => {
    const w = world();
    return { ...w, s: run(w.s, { t: 'setPhase', phase: 'spen' }) };
  };

  it('ΗΚΑΙ and Δύναμη: the man of a hidden seat is present, and the guards of the day do not count it', () => {
    const { s, pid, day, past } = moved();
    expect(dutyColsOn(s, day).has(pid)).toBe(false);
    expect(dutyColsOn(s, past).has(pid)).toBe(true);
    expect(hkaiCounts(s, day).kol).toBe(hkaiCounts({ ...s, guards: {} }, day).kol);
    expect(hkaiCounts(s, day).guardsN).toBe(0);
  });

  it('the office above counts what the office itself counts', () => {
    const { s, pid, day, past } = moved();
    const joined = mergeStates([{ office, state: s }], emptyState().settings);
    for (const d of [day, past]) {
      const [own, all] = [hkaiCounts(s, d), hkaiCounts(joined, d)];
      expect([all.kol, all.guardsN, all.avail]).toEqual([own.kol, own.guardsN, own.avail]);
    }
    const man = s.people.findIndex((p) => p.id === pid);
    expect(dutyStats(joined).get(joined.people[man].id)?.total).toBe(1);
    const pool = poolOf(office, 0, s, past, day, 'u');
    expect(Object.keys(pool.duties)).toEqual([past]);
  });

  it('the seats that go down to a company leave it out', () => {
    const { s, day, past, sven } = moved();
    const unit: AppState = { ...s, guards: { [day]: { [sven.k]: 1_000_001 }, [past]: { [sven.k]: 1_000_001 } } };
    expect(extRows(unit, 0, 'Μονάδα', past, day).map((x) => x.d)).toEqual([past]);
  });

  it('the reading of the duty check keeps the hidden seat of today and lets his new duty in', () => {
    const { s: w, pid, sven } = moved();
    const s: AppState = { ...w, guards: { [T]: { [sven.k]: pid } } };
    const post = postsOn(s.settings, T).find((p) => p.k !== 'ly' && p.k !== 'dy')!;
    const r = mergeDuties(s, T, [{ pid, k: post.k, kind: post.kind, raw: 'x' } as DutyCell]);
    expect(r.differ).toEqual([]);
    expect(r.day.seats).toEqual({ [sven.k]: pid, [post.k]: pid });
  });
});
