// biome-ignore-all format: dense test code, one line per check
// G1 part 4: the ΤΑΠ reminder as a kind of «Λήξεις», its job in «Σήμερα», the switch and the button of the row. Only made-up names.
import { describe, expect, it } from 'vitest';
import { fakeState } from './fixtures';
import { endsOf } from '../src/core/ends/ends';
import { readEndDays, warnDaysFor } from '../src/core/ends/endDays';
import { rowAction, whatText } from '../src/renderer/pages/ends/model/view';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import { tapRemindCmd } from '../src/renderer/pages/settings/model/borderView';
import { apply } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';

const TODAY = '2026-04-10';
const CTX = { today: TODAY, newId: () => 'n1' };
/** Man 1 came on 16/01 to a unit that is in the border area since 01/01: block 1 (2 full months) is due 15/04. */
const world = (border = true): AppState => {
  const s = fakeState(6);
  s.people = s.people.map((p) => (p.id === 1 ? { ...p, enlist: '2026-01-16', inOn: '2026-01-16' } : p));
  if (border) s.settings = { ...s.settings, border: { from: '2026-01-01' } };
  return s;
};
const tapRows = (s: AppState, days = 30) => endsOf(s, TODAY, days).filter((r) => r.kind === 'tap');

describe('ΤΑΠ in «Λήξεις»', () => {
  it('μία γραμμή για τον άνδρα με τις μέρες και τη μέρα', () => {
    const rows = tapRows(world());
    const mine = rows.filter((r) => r.who.some((w) => w.id === 1));
    expect(mine).toHaveLength(1);
    expect(mine[0].day).toBe('2026-04-15');
    expect(mine[0].what).toBe('4 μέρες ως 15/04');
    expect(whatText(mine[0])).toBe('ΤΑΠ · 4 μέρες ως 15/04');
    expect(mine[0].warnDays).toBe(14);
    expect(mine[0].step).toBeGreaterThan(0);
  });
  it('ΤΑΠ που δεν δόθηκε στην ώρα του μένει ως γραμμή που πέρασε, με όλες τις μέρες', () => {
    const late = endsOf(world(), '2026-04-20', 30).filter((r) => r.kind === 'tap' && r.who.some((w) => w.id === 1));
    expect(late).toHaveLength(1);
    expect(late[0].late).toBe(true);
    expect(late[0].what).toBe('4 μέρες, έπρεπε ως 15/04');
    const next = endsOf(world(), '2026-05-20', 30).filter((r) => r.kind === 'tap' && r.who.some((w) => w.id === 1));
    expect(next.map((r) => [r.late, r.what])).toEqual([[false, '8 μέρες ως 15/06']]);
    const nav = { go: () => {} } as unknown as Parameters<typeof endJobs>[2];
    const job = endJobs(late, world().settings, nav).find((j) => j.key === 'endsLate')!;
    expect(job.sub).toContain('(ΤΑΠ 4 μέρες, έπρεπε ως 15/04)');
  });
  it('χωρίς παραμεθόριο καμία γραμμή', () => {
    expect(tapRows(world(false))).toEqual([]);
  });
  it('ο διακόπτης «Υπενθύμιση ΤΑΠ» κλείνει τις γραμμές και ανοίγει πάλι χωρίς κλειδί', () => {
    const off = apply(world(), tapRemindCmd(false), CTX).state;
    expect(off.settings.tapRemind).toBe(false);
    expect(tapRows(off)).toEqual([]);
    const on = apply(off, tapRemindCmd(true), CTX).state;
    expect('tapRemind' in on.settings && on.settings.tapRemind !== undefined).toBe(false);
    expect(tapRows(on).length).toBeGreaterThan(0);
  });
  it('οι μέρες που δόθηκαν μειώνουν τον αριθμό· όλες δοσμένες = καμία γραμμή', () => {
    const s = world();
    s.statuses = [{ id: 't1', pid: 1, type: 'LEAVE', kind: 'ΤΑΠ', from: '2026-04-01', to: '2026-04-04' } as AppState['statuses'][number]];
    expect(tapRows(s).filter((r) => r.who.some((w) => w.id === 1))).toEqual([]);
  });
  it('ο αριθμός μέρες ειδοποίησης του είδους: 14, ο δικός του αριθμός νικά, κλειστό = καμία γραμμή', () => {
    expect(warnDaysFor(readEndDays(undefined), 'tap')).toBe(14);
    const s = world();
    s.settings = { ...s.settings, endDays: { kinds: { tap: false } } };
    expect(tapRows(s)).toEqual([]);
    s.settings = { ...s.settings, endDays: { kinds: { tap: 3 } } };
    expect(tapRows(s)[0].warnDays).toBe(3);
  });
  it('το κουμπί ανοίγει τη Δήλωση σε άδεια ΤΑΠ για τον άνδρα', () => {
    const r = tapRows(world()).find((x) => x.who.some((w) => w.id === 1))!;
    expect(rowAction(r)).toEqual({ t: 'declare', pid: 1, label: 'Δώσε ΤΑΠ…' });
  });
});

describe('ΤΑΠ στο «Σήμερα»', () => {
  const nav = { go() {} } as never;
  it('δουλειά μόλις μπει στις μέρες του «Σήμερα» (2 μέρες πριν = ναι, 5 μέρες πριν = όχι)', () => {
    const rows = endsOf(world(), '2026-04-14', 30).filter((r) => r.kind === 'tap');
    const jobs = endJobs(rows, world().settings, nav);
    expect(jobs.map((j) => j.key)).toContain('endsTomorrow');
    expect(endJobs(tapRows(world()), world().settings, nav)).toEqual([]);
  });
});
