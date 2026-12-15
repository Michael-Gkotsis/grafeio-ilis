// PR 2.20 (P-142, P-145, P-036, P-118, P-021): the strip of days, the limit column, old duties that go to an own service.
// Fake names only (fixtures).
import { describe, expect, it } from 'vitest';
import { emptyOn } from '../src/renderer/pages/guard';
import { limitDay } from '../src/renderer/pages/guard/model/limit';
import { checkKinds } from '../src/renderer/pages/guard/model/checkView';
import { aliasWords, savedAliases, serviceChoices } from '../src/renderer/pages/settings/model/aliasChoices';
import { codeKey, type AppState } from '../src/shared/domain';
import { dutyStats, postsOn } from '../src/shared/rules';
import { readDuty } from '../src/core/duty/dutyCodes';
import { mergeDuties } from '../src/core/excel-in/dutyCheckIn';
import { appMonth } from '../src/core/duty/dutyHand';
import { fakeState } from './fixtures';

const gate = (from?: string) => ({
  id: 'c1',
  kind: 'other' as const,
  name: 'ΠΥΛΗ',
  armed: false,
  custom: true,
  ...(from ? { from } : {}),
  posts: [
    { k: 'c1a', label: 'Πύλη 1', short: '1', code: 'ΠΛ1' },
    { k: 'c1b', label: 'Πύλη 2', short: '2', code: 'ΠΛ2' },
  ],
});
const withGate = (from?: string, alias = true): AppState => {
  const s = fakeState(6);
  return {
    ...s,
    settings: {
      ...s.settings,
      blocks: [...s.settings.blocks, gate(from)],
      ...(alias ? { dutyCodeAliases: { [codeKey('ΠΛ')]: 'svc:b:c1' } } : {}),
    },
  };
};

describe('P-142: the strip counts the seats of each day', () => {
  it('a service that starts on 01/12 does not make 30/11 «κενή»', () => {
    const s = withGate('2026-12-01', false);
    const before = postsOn(s.settings, '2026-11-30');
    const after = postsOn(s.settings, '2026-12-01');
    expect(after.length).toBe(before.length + 2);
    const full = (d: string) => Object.fromEntries(postsOn(s.settings, d).map((p, i) => [p.k, i + 1]));
    const st = { ...s, guards: { '2026-11-30': full('2026-11-30'), '2026-12-01': full('2026-12-01') } };
    expect(emptyOn(st, '2026-11-30')).toBe(0);
    expect(emptyOn(st, '2026-12-01')).toBe(0);
    expect(emptyOn({ ...st, guards: {} }, '2026-12-01')).toBe(after.length);
  });
});

describe('P-145: the limit column counts the month on the screen', () => {
  it('another month: its first day; the same month or all months: today', () => {
    expect(limitDay('2026-12-15', '2027-01', false)).toBe('2027-01-01');
    expect(limitDay('2026-12-15', '2026-12', false)).toBe('2026-12-15');
    expect(limitDay('2026-12-15', '2027-01', true)).toBe('2026-12-15');
  });
});

describe('P-036 / P-118 / P-021: an old duty goes to the service of its code', () => {
  it('the saved choice «svc:b:c1» reads the code as the own service', () => {
    const s = withGate();
    expect(readDuty('ΠΛ', s.settings)).toEqual({ kind: 'other', t: 'b:c1' });
    expect(readDuty('ΠΛ', withGate(undefined, false).settings)).toBe('unknown');
  });
  it('it is kept without a seat with `t`, counts in its column and in ΣΥΝ.', () => {
    const s = withGate();
    const m = mergeDuties(s, '2026-11-03', [{ pid: 1, kind: 'other', t: 'b:c1', raw: 'ΠΛ' }]);
    expect(m.day.seatless).toEqual([{ pid: 1, kind: 'other', t: 'b:c1' }]);
    expect(m.adds[0].label).toBe('ΠΥΛΗ');
    const st = { ...s, dutyLog: { '2026-11-03': m.day.seatless } };
    const x = dutyStats(st).get(1)!;
    expect(x.total).toBe(1);
    expect(x.byKind['b:c1']).toBe(1);
    expect(checkKinds(st, dutyStats(st))).toContain('b:c1');
    expect(checkKinds(st, dutyStats(st))).not.toContain('other');
    expect(appMonth(st, '2026-11').get(1)?.by).toEqual({ 'b:c1': 1 });
  });
  it('an old duty with no service stays in «Άλλη υπηρεσία» as before', () => {
    const st = { ...withGate(), dutyLog: { '2026-11-03': [{ pid: 1, kind: 'other' as const }] } };
    expect(dutyStats(st).get(1)!.byKind.other).toBe(1);
    expect(checkKinds(st, dutyStats(st))).toContain('other');
  });
  it('the choices: own services, saved answers in words', () => {
    const s = withGate();
    expect(serviceChoices(s)).toEqual([{ value: 'svc:b:c1', name: 'ΠΥΛΗ' }]);
    expect(aliasWords(s, 'svc:b:c1')).toBe('ΠΥΛΗ (χωρίς θέση)');
    expect(aliasWords(s, 'ignore')).toBe('Δεν είναι υπηρεσία');
    expect(savedAliases(s, [])).toEqual([[codeKey('ΠΛ'), 'svc:b:c1']]);
    expect(savedAliases(s, ['ΠΛ'])).toEqual([]);
  });
});

describe('P-118: the columns add up to ΣΥΝ.', () => {
  it('an old bare «Σ» duty with no active service has a column', () => {
    const st = { ...withGate(), dutyLog: { '2026-11-03': [{ pid: 2, kind: 'sk' as const }] } };
    const kinds = checkKinds(st, dutyStats(st));
    const x = dutyStats(st).get(2)!;
    expect(kinds.reduce((n, k) => n + (x.byKind[k] || 0), 0)).toBeGreaterThanOrEqual(x.total);
    expect(kinds).toContain('sk');
  });
});

