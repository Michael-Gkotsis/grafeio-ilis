// PR 2.22b «Οπλισμός»: weapons marked out by hand for a duty that ended come back with one press (P-112 d).
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { endedDutyMoves, moveDutyEnd } from '../src/core/weapons/dutyEnded';
import { endedBannerTitle, endedJobTitle, endedWho, namesUpTo3 } from '../src/core/weapons/dutyEndedText';
import { dutyEndedTask } from '../src/renderer/pages/today/model/dutyEndedTask';
import { personMap } from '../src/core/duty/indexes';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

let seq = 0;
const ctx: Ctx = { today: '2026-10-17', newId: () => 'd' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const D = '2026-10-17';
const D1 = '2026-10-18';
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');

// 8 men with weapons 101..108; the man 1 has a seat of «Σκοποί» on D (shifts to 12:00 of D1), the man 2 has none
const base = (): AppState => {
  const s = fakeState(8);
  s.people = s.people.map((p) => ({ ...p, weapon: String(100 + p.id) }));
  s.settings = { ...s.settings, phase: 'spen' };
  s.guards = { [D]: { sk3a: 1, sk3b: 3 } };
  return s;
};
const out = (s: AppState, pids: number[], reason: string, time = '17:00') =>
  run(s, { t: 'weaponOut', pids, reason, day: D, time }).state;

describe('endedDutyMoves', () => {
  it('lists a hand move of a duty after the duty end, not before', () => {
    const s = out(base(), [1], 'ΣΚΟΠΟΙ');
    expect(moveDutyEnd(s, s.weaponLog![0])).toEqual({ endDay: D1, endTime: '12:00' });
    expect(endedDutyMoves(s, { day: D1, hm: '11:59' })).toEqual([]);
    expect(endedDutyMoves(s, { day: D1, hm: '12:00' })).toEqual([]);
    const l = endedDutyMoves(s, { day: D1, hm: '14:00' });
    expect(l.map((e) => [e.move.pid, e.duty, e.endDay, e.endTime])).toEqual([[1, 'ΣΚΟΠΟΙ', D1, '12:00']]);
  });
  it('never lists a reason that is not a duty, a move already returned or a man with no seat', () => {
    let s = out(base(), [1], 'ΒΟΛΗ');
    s = out(s, [2], 'ΣΚΟΠΟΙ');
    s = out(s, [3], 'ΣΚΟΠΟΙ');
    s = run(s, { t: 'weaponIn', ids: [s.weaponLog!.find((m) => m.pid === 3)!.id], day: D1, time: '08:00' }).state;
    expect(endedDutyMoves(s, { day: '2026-10-20', hm: '10:00' })).toEqual([]);
  });
  it('an exit after midnight belongs to the duty day before', () => {
    const s = run(base(), { t: 'weaponOut', pids: [1], reason: 'ΣΚΟΠΟΙ', day: D1, time: '01:00' }).state;
    expect(endedDutyMoves(s, { day: D1, hm: '13:00' }).map((e) => e.endTime)).toEqual(['12:00']);
  });
  it('does not change the count of weapons out', () => {
    const s = out(base(), [1], 'ΣΚΟΠΟΙ');
    expect(s.weaponLog!.filter((m) => !m.inDay)).toHaveLength(1);
  });
});

describe('backDutyWeapons', () => {
  it('writes the duty end and the return reason; one undo gives the moves back open', () => {
    const s = out(base(), [1, 3], 'ΣΚΟΠΟΙ');
    const ids = s.weaponLog!.map((m) => m.id);
    const r = run(s, { t: 'backDutyWeapons', ids });
    expect(r.state.weaponLog!.map((m) => [m.inDay, m.inTime, m.inReason])).toEqual([
      [D1, '12:00', 'ΛΗΞ ΥΠΗΡΕΣΙΑΣ'],
      [D1, '12:00', 'ΛΗΞ ΥΠΗΡΕΣΙΑΣ'],
    ]);
    expect(r.text).toMatch(/^Γύρισαν όπλα από υπηρεσία που έληξε \(ΣΚΟΠΟΙ\): .+, .+$/);
    expect(endedDutyMoves(r.state, { day: D1, hm: '14:00' })).toEqual([]);
  });
  it('one undo gives the moves back open', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gifx-'));
    const st = new Store(dir, WASM);
    await st.open();
    try {
      const s = out(base(), [1, 3], 'ΣΚΟΠΟΙ');
      st.commit(s);
      const patch = st.commit(run(s, { t: 'backDutyWeapons', ids: s.weaponLog!.map((m) => m.id) }).state);
      expect(st.state.weaponLog!.every((m) => m.inDay)).toBe(true);
      st.revert(patch);
      expect(st.state.weaponLog!.every((m) => !m.inDay)).toBe(true);
    } finally {
      st.close();
    }
  });
  it('refuses a move with no duty end', () => {
    const s = out(base(), [2], 'ΣΚΟΠΟΙ');
    expect(() => run(s, { t: 'backDutyWeapons', ids: [s.weaponLog![0].id] })).toThrow();
  });
});

describe('words and the job', () => {
  const s = out(out(base(), [1], 'ΣΚΟΠΟΙ'), [3], 'ΣΚΟΠΟΙ', '17:30');
  const list = endedDutyMoves(s, { day: D1, hm: '14:00' });
  const pm = personMap(s.people);
  it('banner, job and names', () => {
    expect(endedBannerTitle(list)).toBe('2 όπλα βγήκαν για υπηρεσία που έληξε (ΣΚΟΠΟΙ, 18/10 12:00).');
    expect(endedBannerTitle(list.slice(0, 1))).toContain('1 όπλο βγήκαν');
    expect(endedJobTitle(5)).toBe('5 όπλα δεν γύρισαν από υπηρεσία που έληξε');
    expect(endedWho(list[0], pm)).toContain('όπλο 101 · έληξε 18/10 12:00');
    expect(namesUpTo3(['Α', 'Β', 'Γ', 'Δ', 'Ε'])).toBe('Α, Β, Γ και 2 ακόμα');
  });
  it('the Σήμερα job opens Οπλισμός and is missing when nothing ended', () => {
    const calls: unknown[][] = [];
    const nav = { go: (...a: unknown[]) => calls.push(a) } as never;
    expect(dutyEndedTask(s, D1, 11 * 60, nav)).toEqual([]);
    const [job] = dutyEndedTask(s, D1, 14 * 60, nav);
    expect(job.title).toBe('2 όπλα δεν γύρισαν από υπηρεσία που έληξε');
    job.fn();
    expect(calls).toEqual([['weapons', { wtab: 'moves', wmoves: 'open' }]]);
  });
});
