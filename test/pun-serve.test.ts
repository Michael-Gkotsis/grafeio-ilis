// Two penalties and hospital days (ΠΔ 48/2022, άρθρα 25, 26). Made-up names.
import { describe, expect, it } from 'vitest';
import { dischargeDay } from '../src/core/leaves/discharge';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { skippedDays } from '../src/core/statuses/punish';
import { punPlace, punWeight, serveFits } from '../src/core/statuses/punServe';
import { apply, type Command } from '../src/shared/commands';
import { fakeState } from './fixtures';

const DAY = '2027-03-01';
let n = 0;
const run = (s: AppState, c: unknown) => apply(s, c as Command, { today: DAY, newId: () => 'x' + ++n }).state;
const cmd = (kind: string, from: string, to: string, x: Record<string, unknown> = {}) => ({
  pids: [1],
  type: 'PUN',
  kind,
  from,
  to,
  punOrder: 'fek',
  ...x,
});
const declare = (s: AppState, kind: string, from: string, to: string, x: Record<string, unknown> = {}) =>
  run(s, { t: 'declare', cmd: cmd(kind, from, to, x) });
const world = (statuses: Partial<Status>[] = []): AppState => {
  const s = fakeState(4);
  s.statuses = statuses.map((x, i) => ({ id: 'h' + i, pid: 1, ...x }) as Status);
  return s;
};
const of = (s: AppState, kind: string) => s.statuses.find((x) => x.kind === kind)!;
const span = (x: Status) => [x.from, x.to];

describe('a second penalty', () => {
  it('a heavier one starts now; the lighter one goes on after it', () => {
    let s = declare(world(), 'Στέρηση εξόδου', '2027-03-01', '2027-03-04');
    s = declare(s, 'Κράτηση', '2027-03-03', '2027-03-07');
    expect(span(of(s, 'Κράτηση'))).toEqual(['2027-03-03', '2027-03-07']);
    expect(span(of(s, 'Στέρηση εξόδου'))).toEqual(['2027-03-01', '2027-03-09']);
    expect(of(s, 'Στέρηση εξόδου').days).toBe(4);
  });
  it('the same or a lighter one waits', () => {
    let s = declare(world(), 'Κράτηση', '2027-03-01', '2027-03-05');
    s = declare(s, 'Στέρηση εξόδου', '2027-03-03', '2027-03-05');
    expect(span(of(s, 'Στέρηση εξόδου'))).toEqual(['2027-03-06', '2027-03-08']);
    expect(of(s, 'Κράτηση').to).toBe('2027-03-05');
  });
  it('«after» and «keep» by hand', () => {
    const base = declare(world(), 'Στέρηση εξόδου', '2027-03-01', '2027-03-04');
    const later = declare(base, 'Κράτηση', '2027-03-02', '2027-03-03', { punOrder: 'after' });
    expect(span(of(later, 'Κράτηση'))).toEqual(['2027-03-05', '2027-03-06']);
    const keep = declare(base, 'Κράτηση', '2027-03-02', '2027-03-03', { punOrder: 'keep' });
    expect(span(of(keep, 'Κράτηση'))).toEqual(['2027-03-02', '2027-03-03']);
    expect(of(keep, 'Κράτηση').fit).toBeUndefined();
  });
  it('three in a row, heaviest first', () => {
    let s = declare(world(), 'Στέρηση εξόδου', '2027-03-01', '2027-03-03');
    s = declare(s, 'Κράτηση', '2027-03-02', '2027-03-04');
    s = declare(s, 'Φυλάκιση', '2027-03-03', '2027-03-04');
    expect(span(of(s, 'Φυλάκιση'))).toEqual(['2027-03-03', '2027-03-04']);
    expect(of(s, 'Κράτηση').to).toBe('2027-03-06');
    expect(of(s, 'Στέρηση εξόδου').to).toBe('2027-03-08');
  });
  it('a saved penalty without `fit` never moves', () => {
    const s = declare(
      world([{ type: 'PUN', kind: 'Στέρηση εξόδου', from: '2027-03-01', to: '2027-03-04' }]),
      'Κράτηση',
      '2027-03-02',
      '2027-03-03',
      { punOrder: 'keep' },
    );
    expect(span(of(s, 'Στέρηση εξόδου'))).toEqual(['2027-03-01', '2027-03-04']);
  });
});

describe('hospital and duty days', () => {
  const nos = (from: string, to: string, open = false) => ({ type: 'NOS' as const, from, to, open });
  it('before and inside: the days there do not count', () => {
    const s = declare(world([nos('2027-02-27', '2027-03-02')]), 'Κράτηση', '2027-03-01', '2027-03-04');
    expect(span(of(s, 'Κράτηση'))).toEqual(['2027-03-01', '2027-03-06']);
    expect(skippedDays(s, of(s, 'Κράτηση')).map((x) => x.why)).toEqual(['nos', 'nos']);
  });
  it('declared later, a hospital day moves the end; undo restores it', () => {
    const a = declare(world(), 'Φυλάκιση', '2027-03-01', '2027-03-03');
    const r = apply(
      a,
      { t: 'declare', cmd: { pids: [1], type: 'NOS', from: '2027-03-02', to: '2027-03-03' } } as never,
      {
        today: DAY,
        newId: () => 'y' + ++n,
      },
    );
    expect(of(r.state, 'Φυλάκιση').to).toBe('2027-03-05');
    expect(of(a, 'Φυλάκιση').to).toBe('2027-03-03');
  });
  it('only the days really recorded of an open hospital', () => {
    const s = declare(world([nos('2027-03-02', '2027-03-02', true)]), 'Κράτηση', '2027-03-01', '2027-03-03');
    expect(of(s, 'Κράτηση').to).toBe('2027-03-04');
  });
  it('a στέρηση skips duty and hospital days', () => {
    const w = world([nos('2027-03-01', '2027-03-01')]);
    w.nightTraining = { '2027-03-02': true };
    const s = declare(w, 'Στέρηση εξόδου', '2027-03-01', '2027-03-02');
    expect(of(s, 'Στέρηση εξόδου').to).toBe('2027-03-04');
  });
});

describe('the discharge and the edits', () => {
  it('a pause does not change the jail days', () => {
    const s = declare(
      world([{ type: 'NOS', from: '2027-03-02', to: '2027-03-03' }]),
      'Φυλάκιση',
      '2027-03-01',
      '2027-03-30',
    );
    const p = { ...s.people[0], serve: 12, enlist: '2027-01-10' } as never;
    const plain = { ...s, statuses: s.statuses.map((x) => (x.type === 'PUN' ? { ...x, to: '2027-03-30' } : x)) };
    expect(dischargeDay(s as never, p)).toEqual(dischargeDay(plain as never, p));
  });
  it('«Τελειώνει νωρίτερα» keeps the written end', () => {
    const s = declare(world(), 'Κράτηση', '2027-03-01', '2027-03-08');
    const id = of(s, 'Κράτηση').id;
    const early = apply(s, { t: 'endStatus', id }, { today: '2027-03-04', newId: () => 'z' }).state;
    expect(of(early, 'Κράτηση').to).toBe('2027-03-03');
    expect(of(early, 'Κράτηση').fit).toBe(true);
  });
  it('a correction keeps the written end; a correction with the same days keeps the days', () => {
    let s = declare(
      world([{ type: 'NOS', from: '2027-03-02', to: '2027-03-02' }]),
      'Κράτηση',
      '2027-03-01',
      '2027-03-04',
    );
    const old = of(s, 'Κράτηση');
    s = run(s, {
      t: 'replaceStatus',
      id: old.id,
      cmds: [{ pids: [1], type: 'PUN', kind: 'Κράτηση', from: old.from, to: old.to, reason: 'λόγος' }],
    });
    expect(of(s, 'Κράτηση')).toMatchObject({ fit: true, days: 4, to: '2027-03-05' });
    const again = of(s, 'Κράτηση');
    s = run(s, {
      t: 'replaceStatus',
      id: again.id,
      cmds: [{ pids: [1], type: 'PUN', kind: 'Κράτηση', from: '2027-03-01', to: '2027-03-03' }],
    });
    expect(of(s, 'Κράτηση').to).toBe('2027-03-03');
  });
  it('the same penalty twice is refused', () => {
    const s = declare(world(), 'Κράτηση', '2027-03-01', '2027-03-03');
    expect(() => declare(s, 'Κράτηση', '2027-03-01', '2027-03-03')).toThrow('την ίδια ποινή');
  });
});

describe('many men', () => {
  it('each one gets his own days', () => {
    const s = declare(
      world([{ type: 'NOS', from: '2027-03-01', to: '2027-03-01' }]),
      'Κράτηση',
      '2027-03-01',
      '2027-03-02',
      {
        pids: [1, 2],
      },
    );
    const to = (pid: number) => s.statuses.find((x) => x.pid === pid && x.type === 'PUN')!.to;
    expect([to(1), to(2)]).toEqual(['2027-03-03', '2027-03-02']);
  });
  it('the place function and the weights', () => {
    expect(
      ['Στέρηση εξόδου', 'Κράτηση', 'Φυλάκιση', 'Περιορισμός'].map((k) => punWeight({ type: 'PUN', kind: k })),
    ).toEqual([1, 2, 3, 0]);
    const at = punPlace(world(), { kind: 'Κράτηση', from: DAY, to: DAY }, 1, 'fek');
    expect(at).toMatchObject({ from: DAY, to: DAY, fit: true, days: 1, mark: [] });
    expect(serveFits(world(), 1).size).toBe(0);
  });
});
