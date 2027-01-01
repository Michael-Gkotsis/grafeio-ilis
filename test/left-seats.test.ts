// biome-ignore-all format: dense test lines, like the other tests of the duty rules
// Step 3: a filled seat whose holder is out of the strength or deleted (also when another desk owns the seat). Made-up data only.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { leftSeats, leftTitle } from '../src/core/duty/leftSeats';
import { postsOn } from '../src/core/duty/posts';
import { seatStartMin } from '../src/core/people/leaveGroup';
import { frouraChecks } from '../src/core/forms/preflight';
import { poolOf, withBelow } from '../src/core/org/pool';
import { remapPid } from '../src/core/org/merge';
import { addDesk, maskChange, readOrg } from '../src/core/org';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const TODAY = '2026-12-16', D1 = '2026-12-17', D2 = '2026-12-20';
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'z' + ++n };
const base = (): AppState => {
  const s = fakeState(12);
  return { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })), guards: {} };
};
/** A seat that starts early and one that starts late, and an hour between them. */
const seats = (s: AppState) => {
  const all = postsOn(s.settings, TODAY)
    .filter((x) => seatStartMin(s, x.k) != null)
    .sort((a, b) => seatStartMin(s, a.k)! - seatStartMin(s, b.k)!);
  const early = all[0].k, late = all[all.length - 1].k;
  const mid = Math.ceil((seatStartMin(s, early)! + seatStartMin(s, late)!) / 2);
  const at = String(Math.floor(mid / 60)).padStart(2, '0') + ':' + String(mid % 60).padStart(2, '0');
  expect(seatStartMin(s, early)!).toBeLessThan(mid);
  return { early, late, at };
};
const out = (s: AppState, pid: number, o: object): AppState => ({
  ...s, people: s.people.map((p) => (p.id === pid ? { ...p, active: false, ...o } : p)),
});
/** A command as the people desk runs it in an office where another desk owns the duties. */
const masked = (s: AppState, cmd: Command): AppState => {
  const a = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '3ο Γραφείο', ['duty'], 'd3');
  if (!a.ok) throw new Error(a.error);
  const m = maskChange(a.org, s, apply(s, cmd, ctx).state);
  if (!m.ok) throw new Error(m.error);
  return m.state;
};
const seen = (r: ReturnType<typeof ruleBreaks>) => r.map((x) => [x.date, x.key, x.pid, x.why]);

describe('ruleBreaks: a man who is out', () => {
  it('from the day he leaves, with the day in the reason; the day before says nothing', () => {
    const s = out({ ...base(), guards: { [TODAY]: { th1: 3 }, [D2]: { th1: 3 } } }, 3, { outOn: D2 });
    expect(seen(ruleBreaks(s, [TODAY, D2]))).toEqual([[D2, 'th1', 3, 'Εκτός δύναμης από 20/12']]);
    expect(ruleBreaks(s, [D2])[0].left).toBe(true);
  });
  it('no day of leaving: «Εκτός δύναμης»', () => {
    const s = out({ ...base(), guards: { [D1]: { th1: 3 } } }, 3, {});
    expect(seen(ruleBreaks(s, [D1]))).toEqual([[D1, 'th1', 3, 'Εκτός δύναμης']]);
  });
  it('the day he leaves: the seat of the morning stays, the later one is listed (as leaveStrength empties)', () => {
    const b = base();
    const { early, late, at } = seats(b);
    const s = out({ ...b, guards: { [TODAY]: { [early]: 3, [late]: 3 } } }, 3, { outOn: TODAY, outAt: at });
    // the early seat he did: only a rule may still speak about it (two seats that day)
    expect(ruleBreaks(s, [TODAY]).filter((x) => x.left).map((x) => x.key)).toEqual([late]);
  });
  it('a planned «Εκτός δύναμης…» of another desk is listed from its day and hour, before the day comes', () => {
    const b = base();
    const { early, late, at } = seats(b);
    const s = { ...b, guards: { [D1]: { [late]: 3 }, [D2]: { [early]: 3, [late]: 4 } } };
    const cmd = { t: 'leaveStrength', pids: [3, 4], on: D2, at, why: 'ΜΕΤΑΘΕΣΗ' } as Command;
    const m = masked(s, cmd);
    expect(m.people.find((p) => p.id === 3)!.active).toBe(true);
    expect(seen(leftSeats(m, [D1, D2]))).toEqual([[D2, late, 4, 'Φεύγει από τη δύναμη 20/12 (ΜΕΤΑΘΕΣΗ)']]);
    expect(ruleBreaks(m, [D2]).filter((x) => x.left).map((x) => x.key)).toEqual([late]);
    expect(leftSeats(apply(s, cmd, ctx).state, [D1, D2])).toEqual([]); // one PC empties them at the press
  });
  it('a holder who is in neither list is out', () => {
    const s = { ...base(), guards: { [D1]: { th1: 999 } } };
    expect(seen(ruleBreaks(s, [D1]))).toEqual([[D1, 'th1', 999, 'Εκτός δύναμης']]);
  });
  it('wins over every other reason, also for a «Ίδια άτομα» team', () => {
    const s0 = apply({ ...base(), guards: { [D1]: { th1: 3 } } }, { t: 'editBlock', phase: 'sven', id: 'th', name: '', hrs: {}, stay: { days: 3, from: D1 } }, ctx).state;
    const leave = { id: 'L', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: D1, to: D1 } as AppState['statuses'][number];
    const s = out({ ...s0, statuses: [leave] }, 3, { outOn: TODAY });
    expect(ruleBreaks(s, [D1]).map((x) => x.why)).toEqual(['Εκτός δύναμης από 16/12']);
  });
  it('a deleted man: after the day of the delete only, as one PC keeps the seat of that day', () => {
    const s = { ...base(), guards: { [TODAY]: { th1: 3 }, [D2]: { th1: 3 } } };
    const m = masked(s, { t: 'deletePerson', pid: 3 });
    expect(seen(ruleBreaks(m, [TODAY, D2]))).toEqual([[D2, 'th1', 3, 'Διαγράφηκε']]);
    expect(ruleBreaks(apply(s, { t: 'deletePerson', pid: 3 }, ctx).state, [TODAY, D2])).toEqual([]);
  });
  it('the man comes back: the lines go', () => {
    const s = out({ ...base(), guards: { [D1]: { th1: 3 } } }, 3, { outOn: TODAY });
    const back = { ...s, people: s.people.map((p) => ({ ...p, active: true })) };
    expect(ruleBreaks(back, [D1])).toEqual([]);
  });
  it('the paper check names him already (no new warning)', () => {
    const s = out({ ...base(), guards: { [D1]: { th1: 3 } } }, 3, { outOn: TODAY });
    expect(frouraChecks(s, D1).some((c) => c.level === 'err' && /εκτός δύναμης/.test(c.text))).toBe(true);
  });
});

describe('ruleBreaks: cadre seats', () => {
  const cadre = (active: boolean): AppState => {
    const b = base();
    return { ...b, cadreList: [{ id: 'c1', rank: 'ΛΧΙΑΣ', last: 'ΔΟΚΙΜΟΣ', first: 'Α', hk: 'Λοχίες', active, pid: -1, ...(active ? {} : { outOn: D1 }) } as AppState['cadreList'][number]], guards: { [TODAY]: { th1: -1 }, [D1]: { th1: -1 } } };
  };
  it('a member who is out is listed from his day; an active one and an unknown number are not', () => {
    expect(seen(ruleBreaks(cadre(false), [TODAY, D1]))).toEqual([[D1, 'th1', -1, 'Εκτός δύναμης από 17/12']]);
    expect(ruleBreaks(cadre(true), [TODAY, D1])).toEqual([]);
    expect(ruleBreaks({ ...base(), guards: { [D1]: { th1: -1 } } }, [D1])).toEqual([]);
  });
  it('a planned day of a member: his seats from that day', () => {
    const s = { ...cadre(true), guards: { [D1]: { th1: -1 }, [D2]: { th1: -1 } } };
    const m = masked(s, { t: 'leaveCadre', cid: 'c1', on: D2, why: 'ΜΕΤΑΘΕΣΗ' } as Command);
    expect(seen(leftSeats(m, [D1, D2]))).toEqual([[D2, 'th1', -1, 'Φεύγει από τη δύναμη 20/12']]);
  });
  it('a masked «Εκτός δύναμης» of a member leaves the seat, and it is listed', () => {
    const s = cadre(true);
    const m = masked(s, { t: 'leaveCadre', cid: 'c1', on: TODAY, why: 'ΜΕΤΑΘΕΣΗ' } as Command);
    expect(ruleBreaks(m, [D1]).map((x) => x.pid)).toEqual([-1]);
  });
});

describe('one PC sees no difference', () => {
  it('after leaveStrength nothing is reported', () => {
    const b = base();
    const { early, late, at } = seats(b);
    const s = { ...b, guards: { [TODAY]: { [early]: 3, [late]: 4 }, [D1]: { [early]: 3 }, [D2]: { [late]: 4 } } };
    const r = apply(s, { t: 'leaveStrength', pids: [3, 4], on: TODAY, at, why: 'μετάθεση' } as Command, ctx).state;
    expect(ruleBreaks(r, [TODAY, D1, D2])).toEqual([]);
  });
  it('the bench state has no seat of a man who is out', () => {
    const s = benchState({ n: 60, days: 60, end: TODAY });
    expect(leftSeats(s, Object.keys(s.guards).sort())).toEqual([]);
  });
});

describe('a company soldier on a seat of the unit', () => {
  const company = (active: boolean) => {
    const c = base();
    return active ? c : out(c, 3, { outOn: TODAY });
  };
  const pid = remapPid(0, 3);
  const unit = (): AppState => ({ ...base(), guards: { [D1]: { th1: pid } } });
  const pool = (active: boolean, index = 0) =>
    poolOf({ id: 'co-' + index, level: 'company', name: '1ος Λόχος' }, index, company(active), TODAY, D2, 'unit-1');
  it('he left: the package of the company tells the unit', () => {
    expect(seen(ruleBreaks(withBelow(unit(), [pool(false)]), [D1]))).toEqual([[D1, 'th1', pid, 'Εκτός δύναμης από 16/12']]);
  });
  it('no pool, or no pool of his office: nothing is said', () => {
    expect(ruleBreaks(unit(), [D1])).toEqual([]);
    expect(ruleBreaks(withBelow(unit(), [pool(true, 1)]), [D1])).toEqual([]);
  });
  it('he is in: nothing; his number is gone from a loaded pool: listed', () => {
    expect(ruleBreaks(withBelow(unit(), [pool(true)]), [D1])).toEqual([]);
    const s = { ...unit(), guards: { [D1]: { th1: remapPid(0, 999) } } };
    expect(ruleBreaks(withBelow(s, [pool(true)]), [D1]).map((x) => x.why)).toEqual(['Εκτός δύναμης']);
  });
});

describe('«Ξαναγέμισε» and the fill', () => {
  it('refills the seats of men who are out, never with one of them, and names them', () => {
    const b = base();
    const s = out(out({ ...b, guards: { [D1]: { th1: 3, th2: 4 } } }, 3, { outOn: TODAY }), 4, { outOn: TODAY });
    const r = apply(s, { t: 'refillBroken', seats: ruleBreaks(s, [D1]).map((x) => ({ date: x.date, k: x.key })) }, ctx);
    const got = Object.values(r.state.guards[D1]);
    expect(got).not.toContain(3);
    expect(got).not.toContain(4);
    expect(r.state.guards[D1].th1).toBeGreaterThan(0);
    expect(r.text).toContain('αντί για');
    expect(r.text).not.toContain('?');
    expect(ruleBreaks(r.state, [D1])).toEqual([]);
  });
  it('a cadre-held seat is emptied and filled, and the name of the member is in the text', () => {
    const s = { ...base(), cadreList: [{ id: 'c1', rank: 'ΛΧΙΑΣ', last: 'ΔΟΚΙΜΟΣ', first: 'Α', hk: 'Λοχίες', active: false, pid: -1, outOn: TODAY } as AppState['cadreList'][number]], guards: { [D1]: { th1: -1 } } };
    const r = apply(s, { t: 'refillBroken', seats: [{ date: D1, k: 'th1' }] }, ctx);
    expect(r.state.guards[D1].th1).toBeGreaterThan(0);
    expect(r.text).toContain('ΔΟΚΙΜΟΣ');
  });
  it('a permanent man of a post who is out is skipped by the fill', () => {
    const b = base();
    const s = out({ ...b, settings: { ...b.settings, fixed: { th1: 3 } } }, 3, { outOn: TODAY });
    const r = apply(s, { t: 'autofill', date: D1 }, ctx);
    expect(Object.values(r.state.guards[D1] ?? {})).not.toContain(3);
  });
});

describe('the title', () => {
  it('one and many', () => {
    expect(leftTitle(1)).toBe('1 θέση θέλει άλλο άτομο');
    expect(leftTitle(4)).toBe('4 θέσεις θέλουν άλλο άτομο');
  });
});
