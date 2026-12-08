// PR 1.1: «Νέα ΕΣΣΟ» starts after a «Διαγραφή…» (P-243) and a leave that ended before 08:00 does not crash (P-266).
import { describe, it, expect } from 'vitest';
import { fakeState } from './fixtures';
import { freshState } from '../src/shared/esso';
import { leaveBack } from '../src/core/outs/returns';
import { plainError } from '../src/core/lib/errorText';
import type { Status } from '../src/shared/domain';

describe('P-243 freshState', () => {
  it('has empty gone and outStay, never missing', () => {
    const s = { ...fakeState(3), gone: [{ id: 1 } as never], outStay: { '2026-12-01': [1] } };
    const n = freshState(s, { s: 'Α', y: 2027 }, '2027-01-26', 'C:\\Νέος');
    expect(n.gone).toEqual([]);
    expect(n.outStay).toEqual({});
  });
});

describe('P-266 leaveBack', () => {
  it('a leave with its return at 07:00 on the last day gives a return, no crash', () => {
    const st: Status = {
      id: 'a',
      pid: 2,
      type: 'LEAVE',
      from: '2027-01-28',
      to: '2027-02-02',
      toTime: '07:00',
    } as Status;
    const s = { ...fakeState(5), statuses: [st] };
    const r = leaveBack(s, 2, '2027-02-02');
    expect(r.day).toBe('2027-02-02');
    expect(r.time).toBe('07:00');
  });
});

describe('plainError', () => {
  it('keeps Greek, puts English under details', () => {
    expect(plainError('Δεν γράφεται')).toEqual({ say: 'Δεν γράφεται', detail: '' });
    const e = plainError("Cannot read properties of undefined (reading 'type')");
    expect(e.say).toMatch(/Κάτι πήγε στραβά/);
    expect(e.detail).toMatch(/Cannot read/);
  });
});
