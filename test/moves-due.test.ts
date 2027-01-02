// The daily job applies a departure whose day has come: a cadre member's too, also outside unit mode.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../src/core/model/state';
import { addDays, today } from '../src/shared/dates';
import { apply, type Command } from '../src/shared/commands';
import { fakeState } from './fixtures';

const box = vi.hoisted(() => ({ state: null as unknown, ran: [] as string[] }));
vi.mock('../src/main/app/state', () => ({
  store: {
    get state() {
      return box.state;
    },
    hasAuditToday: () => true,
    backup: () => {},
    pruneBackups: () => {},
  },
  dirty: new Set(),
  autoTimer: undefined,
  setAutoTimer: () => {},
}));
vi.mock('../src/main/app/bindings', () => ({ bindingOf: () => undefined }));
vi.mock('../src/main/app/deskGuard', () => ({ ownsJob: () => true }));
vi.mock('../src/main/app/paths', () => ({ DATA: '/nonexistent' }));
vi.mock('../src/main/app/meta', () => ({ readMeta: () => ({}) }));
vi.mock('../src/main/features/commands', () => ({ runCmd: (c: { t: string }) => box.ran.push(c.t) }));
vi.mock('../src/main/features/org/poolCache', () => ({ reloadPools: () => {} }));
vi.mock('../src/main/features/autowrite/run', () => ({ runAuto: () => {} }));
vi.mock('../src/main/shared/db', () => ({ dailyDue: () => false, listBackups: () => [] }));

const { daily } = await import('../src/main/features/autowrite/daily');

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: today(), newId: () => 'm' + ++n }).state;
const leaving = (on: string): AppState => {
  let s = run(fakeState(4), { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'ΑΛΦΑ' } });
  s = run(s, { t: 'leaveCadre', cid: s.cadreList[0].id, on: addDays(today(), 1), why: 'ΜΕΤΑΘΕΣΗ' });
  return { ...s, cadreList: s.cadreList.map((c) => ({ ...c, outOn: on })) };
};

describe('daily job and departures', () => {
  beforeEach(() => {
    box.ran = [];
  });
  it('applies the departure of a cadre member on its day, outside unit mode', () => {
    box.state = leaving(today());
    daily();
    expect(box.ran).toContain('applyMoves');
    expect(run(box.state as AppState, { t: 'applyMoves' }).cadreList[0].active).toBe(false);
  });
  it('does nothing while the day has not come', () => {
    box.state = leaving(addDays(today(), 1));
    daily();
    expect(box.ran).not.toContain('applyMoves');
  });
});
