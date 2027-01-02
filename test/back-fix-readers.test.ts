// «Διόρθωση επιστροφής»: a man who is still out from an older exit is out on every list and for the duties too.
// Made-up people only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/core/commands';
import { calModel } from '../src/core/cadre/monthCal';
import { guardUnavailable } from '../src/core/duty/dutyCheck';
import { fillDay } from '../src/core/duty/autofill';
import { postsOn } from '../src/core/duty/posts';
import { returnsOn } from '../src/core/outs/returns';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const EXIT = '2026-12-29';
const BETWEEN = '2026-12-30';
const PID = 5;
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-12-28', newId: () => 'b' + ++n }).state;

const stillAway = (): AppState => {
  const out = run(fakeState(10), { t: 'outs', date: EXIT, changes: [{ pid: PID, from: null, to: 'OUT' }] });
  const at = { day: '2026-12-31', time: '09:00' };
  return run(out, { t: 'setBackFix', pid: PID, day: EXIT, at, why: 'δοκιμή' });
};
const cell = (s: AppState, d: string) =>
  calModel(s, '2026-12', 'all').rows.find((r) => r.p.id === PID)!.cells[Number(d.slice(8)) - 1]!;

describe('a corrected return on the days after the exit', () => {
  it('is in «Ποιοι γυρίζουν και πότε», with the day of the exit', () => {
    const row = returnsOn(stillAway(), BETWEEN).find((b) => b.p.id === PID);
    expect(row?.r).toMatchObject({ day: '2026-12-31', time: '09:00', fix: true });
    expect(row?.exit).toBe(EXIT);
  });
  it('shows on the month calendar', () => {
    expect(cell(stillAway(), BETWEEN)).toMatchObject({ text: 'ΕΞ', kind: 'out' });
    expect(cell(stillAway(), '2026-12-31').text).toBe('');
  });
  it('keeps him out of the duties until he is back', () => {
    const s = stillAway();
    const post = postsOn(s.settings, BETWEEN)[0]!;
    expect(guardUnavailable(s, BETWEEN, PID, post.k)).toBe('Δεν έχει γυρίσει από έξοδο');
    expect(Object.values(fillDay(s, BETWEEN).guards[BETWEEN] || {})).not.toContain(PID);
    expect(guardUnavailable(s, '2026-12-31', PID, post.k)).toBeNull();
  });
});
