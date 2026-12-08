// PR 2.1: τα λόγια και οι έλεγχοι του παραθύρου «Εκτός δύναμης…», η επιλογή και η γραμμή της καρτέλας. Μόνο ψεύτικα στοιχεία.
import { describe, it, expect } from 'vitest';
import {
  LEAVE_WHYS,
  impactRows,
  leaveMiss,
  leaveReason,
  leaveToast,
  leaveTitle,
  type LeaveDraft,
} from '../src/renderer/features/leave-strength/model/leaveView';
import { essoPids, pickSay, roomPids } from '../src/renderer/pages/people/model/pick';
import { outLine, type LeaveImpact } from '../src/core/people/leaveGroup';
import { fakePeople } from './fixtures';

const d: LeaveDraft = { on: '2027-01-25', at: '12:00', why: 'ΜΕΤΑΘΕΣΗ', other: '', where: '', unassign: true };
const impact: LeaveImpact = {
  seats: [
    { date: '2027-01-25', k: 'a', label: 'Θ1α', pid: 1 },
    { date: '2027-01-26', k: 'a', label: 'Θ1α', pid: 1 },
  ],
  seatsToday: [{ date: '2027-01-25', k: 'a', label: 'Θ1α', pid: 1 }],
  exits: { drop: ['x'], trim: [] },
  held: [],
  heldCount: 2,
};

describe('παράθυρο «Εκτός δύναμης…»', () => {
  it('τέσσερις λόγοι', () => expect(LEAVE_WHYS.map((x) => x[1])).toEqual(['Μετάθεση', 'Απόσπαση', 'Απόλυση', 'Άλλο']));
  it('το «Άλλο» θέλει κείμενο', () => {
    expect(leaveMiss({ ...d, why: 'ΑΛΛΟ' }, 3)).toBe('Λείπει: Λόγος');
    expect(leaveReason({ why: 'ΑΛΛΟ', other: '  ΝΟΣΟΚΟΜΕΙΟ  ' })).toBe('ΝΟΣΟΚΟΜΕΙΟ');
    expect(leaveMiss(d, 3)).toBe('');
    expect(leaveMiss(d, 0)).toContain('τουλάχιστον');
    expect(leaveMiss({ ...d, at: '99' }, 3)).toContain('Ώρα');
  });
  it('οι γραμμές πριν την αποθήκευση', () => {
    const rows = impactRows(impact, d, '2027-01-25', true);
    expect(rows.map((r) => r.key)).toEqual(['seats', 'exits', 'held']);
    expect(rows[0].label).toBe('Θέσεις που αδειάζουν από 25/01 12:00');
    expect(rows[0].value).toBe('2 (σήμερα 1: Θ1α)');
    expect(impactRows(impact, { ...d, on: '2027-02-01' }, '2027-01-25', false)[2].value).toContain(
      'μένουν χρεωμένα ως τις 01/02',
    );
    expect(
      impactRows(
        { ...impact, seats: [], seatsToday: [], heldCount: 0, exits: { drop: [], trim: [] } },
        d,
        '2027-01-25',
        true,
      ),
    ).toEqual([]);
  });
  it('το μήνυμα', () => {
    expect(leaveTitle(24)).toBe('Εκτός δύναμης: 24 στρατιώτες');
    expect(leaveToast(24, '2027-01-25', '2027-01-25', 31)).toBe(
      '24 στρατιώτες βγήκαν εκτός δύναμης · αδειάσανε 31 θέσεις',
    );
    expect(leaveToast(1, '2027-02-01', '2027-01-25', 0)).toBe('1 στρατιώτης βγαίνουν εκτός δύναμης στις 01/02');
  });
});

describe('επιλογή και καρτέλα', () => {
  it('όλος ο θάλαμος και όλη η ΕΣΣΟ μετρούν μόνο όσους είναι σε δύναμη', () => {
    const ps = fakePeople(16);
    ps[0] = { ...ps[0], active: false };
    expect(roomPids(ps, 1)).toEqual([9]);
    expect(essoPids(ps, '2026 Γ΄')).toHaveLength(15);
    expect(pickSay(0)).toBe('Κανείς τικαρισμένος');
    expect(pickSay(24)).toBe('24 τικαρισμένοι');
  });
  it('η γραμμή της καρτέλας δεν λέει «Παρών»', () => {
    expect(outLine({ outOn: '2027-01-25', outAt: '12:00', outWhy: 'ΜΕΤΑΘΕΣΗ', notes: '' })).toBe(
      'Εκτός δύναμης από 25/01 12:00 · ΜΕΤΑΘΕΣΗ',
    );
    expect(outLine({ outOn: '2027-01-25', notes: 'Εκτός δύναμης: ΜΕΤΑΘΕΣΗ' })).toBe(
      'Εκτός δύναμης από 25/01 · ΜΕΤΑΘΕΣΗ',
    );
    expect(outLine({ notes: '' })).toBe('Εκτός δύναμης');
  });
});
