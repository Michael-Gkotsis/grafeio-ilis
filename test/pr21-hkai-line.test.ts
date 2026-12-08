// PR 2.1: όποιος φεύγει μετά την ώρα της ΗΚΑΙ μετρά στην ΗΚΑΙ της μέρας και γράφεται στις ΔΙΑΓΡΑΦΕΣ της επόμενης, με λόγο και νέα μονάδα.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { hkaiDiaLines, linesText } from '../src/shared/hkaiText';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { hkOutDay } from '../src/core/people/leaveGroup';
import { fakeState } from './fixtures';

const TODAY = '2027-01-25';
const ctx: Ctx = {
  today: TODAY,
  newId: (() => {
    let i = 0;
    return () => 'h' + ++i;
  })(),
};
const leave = (at: string) =>
  apply(
    fakeState(10),
    { t: 'leaveStrength', pids: [2, 3, 4], on: TODAY, at, why: 'Μετάθεση', where: 'ΔΙΑΦΟΡΕΣ ΜΟΝΑΔΕΣ' },
    ctx,
  ).state;

describe('ΗΚΑΙ και όποιος φεύγει με ώρα', () => {
  it('hkOutDay: μετά τις 08:00 την επόμενη μέρα, ως τις 08:00 την ίδια, χωρίς ώρα την ίδια', () => {
    expect(hkOutDay({ outOn: TODAY, outAt: '12:00' }, '08:00')).toBe('2027-01-26');
    expect(hkOutDay({ outOn: TODAY, outAt: '08:00' }, '08:00')).toBe(TODAY);
    expect(hkOutDay({ outOn: TODAY }, '08:00')).toBe(TODAY);
    expect(hkOutDay({}, '08:00')).toBeUndefined();
  });
  it('στις 12:00: μετρά στην ΗΚΑΙ της σημερινής, γράφεται στις ΔΙΑΓΡΑΦΕΣ της επόμενης με λόγο και μονάδα', () => {
    const s = leave('12:00');
    expect(hkaiCounts(s, TODAY).soldiers).toBe(10);
    expect(hkaiCounts(s, '2027-01-26').soldiers).toBe(7);
    expect(hkaiDiaLines(s, TODAY)).toHaveLength(0);
    const t = linesText(hkaiDiaLines(s, '2027-01-26'));
    expect(t).toContain('ΜΕΤΑΘΕΣΗ: ΔΙΑΦΟΡΕΣ ΜΟΝΑΔΕΣ');
    expect(t.split('\n')).toHaveLength(3);
  });
  it('στις 07:30: φεύγει από την ΗΚΑΙ της ίδιας μέρας, όπως πάντα', () => {
    const s = leave('07:30');
    expect(hkaiCounts(s, TODAY).soldiers).toBe(7);
    expect(hkaiDiaLines(s, TODAY)).toHaveLength(3);
  });
});
