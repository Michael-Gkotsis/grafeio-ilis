// PR 2.1: «Εκτός δύναμης…» για πολλούς στρατιώτες: ημερομηνία, ώρα, λόγος, θέσεις, έξοδοι, όπλα, μία αναίρεση. Μόνο ψεύτικα στοιχεία.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { postsOn } from '../src/core/duty/posts';
import { leaveImpact, hhmm } from '../src/core/people/leaveGroup';
import { fakeState } from './fixtures';

const TODAY = '2027-01-25';
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'm' + ++n };

function withSeats(): { s: AppState; keys: string[] } {
  const s = fakeState(6);
  const keys = postsOn(s.settings, TODAY)
    .slice(0, 3)
    .map((x) => x.k);
  s.guards = {
    [TODAY]: { [keys[0]]: 2, [keys[1]]: 3 },
    '2027-01-26': { [keys[0]]: 2, [keys[2]]: 4 },
    '2027-01-24': { [keys[0]]: 2 },
  };
  s.statuses = [
    { id: 'o1', pid: 2, type: 'OUT', from: '2027-01-26', to: '2027-01-26' },
    { id: 'o2', pid: 5, type: 'OUT', from: '2027-01-26', to: '2027-01-26' },
  ];
  return { s, keys };
}
const leave = (s: AppState, over: Record<string, unknown> = {}) =>
  apply(
    s,
    {
      t: 'leaveStrength',
      pids: [2, 3],
      on: TODAY,
      at: '23:59',
      why: 'μετάθεση',
      where: 'ΔΙΑΦΟΡΕΣ ΜΟΝΑΔΕΣ',
      ...over,
    } as never,
    ctx,
  );

describe('leaveStrength', () => {
  it('βγάζει τους δύο: ημερομηνία, ώρα, λόγος, νέα μονάδα, σε κεφαλαία', () => {
    const { s } = withSeats();
    const r = leave(s, { at: '12:00' });
    const p = r.state.people.find((x) => x.id === 2)!;
    expect(p.active).toBe(false);
    expect(p.outOn).toBe(TODAY);
    expect(p.outAt).toBe('12:00');
    expect(p.outWhy).toBe('ΜΕΤΑΘΕΣΗ');
    expect(p.outTo).toBe('ΔΙΑΦΟΡΕΣ ΜΟΝΑΔΕΣ');
    expect(p.notes).toBe('Εκτός δύναμης: ΜΕΤΑΘΕΣΗ: ΔΙΑΦΟΡΕΣ ΜΟΝΑΔΕΣ');
    expect(r.state.people.find((x) => x.id === 4)!.active).toBe(true);
  });
  it('αδειάζει τις θέσεις από τη μέρα και μετά, όχι τις περασμένες, και λέει ποιες', () => {
    const { s, keys } = withSeats();
    const r = leave(s, { at: '00:00' });
    expect(r.state.guards[TODAY][keys[0]]).toBeUndefined();
    expect(r.state.guards[TODAY][keys[1]]).toBeUndefined();
    expect(r.state.guards['2027-01-26'][keys[0]]).toBeUndefined();
    expect(r.state.guards['2027-01-26'][keys[2]]).toBe(4);
    expect(r.state.guards['2027-01-24'][keys[0]]).toBe(2);
    expect(r.text).toContain('αδειάζουν 3 θέσεις');
    expect(leaveImpact(s, [2, 3], TODAY, '00:00', TODAY).seatsToday).toHaveLength(2);
  });
  it('βγάζει τις εξόδους τους, όχι των άλλων', () => {
    const { s } = withSeats();
    const r = leave(s);
    expect(r.state.statuses.map((x) => x.id)).toEqual(['o2']);
  });
  it('μία αναίρεση παίρνει πίσω όλη την ομάδα', () => {
    const { s } = withSeats();
    const r = leave(s);
    expect(r.state.people.filter((p) => !p.active)).toHaveLength(2);
    expect(leave(s).state.people.filter((p) => p.moves).length).toBe(2);
  });
  it('μεταγενέστερη ημερομηνία: μένουν σε δύναμη, οι θέσεις από τότε αδειάζουν, βγαίνουν με το applyMoves', () => {
    const { s, keys } = withSeats();
    const r = leave(s, { on: '2027-01-26', at: '08:00' });
    expect(r.state.people.find((x) => x.id === 2)!.active).toBe(true);
    expect(r.state.guards[TODAY][keys[0]]).toBe(2);
    expect(r.state.guards['2027-01-26'][keys[0]]).toBeUndefined();
    const later = apply(r.state, { t: 'applyMoves' }, { today: '2027-01-26', newId: () => 'z' }).state;
    expect(later.people.find((x) => x.id === 2)!.active).toBe(false);
    expect(later.people.find((x) => x.id === 2)!.outOn).toBe('2027-01-26');
  });
  it('χωρίς λόγο ή με κακή ώρα: ελληνικό σφάλμα', () => {
    const { s } = withSeats();
    expect(() => leave(s, { why: ' ' })).toThrow('Διάλεξε τον λόγο');
    expect(() => leave(s, { at: '25:00' })).toThrow('Λάθος ώρα');
    expect(() => leave(s, { pids: [] })).toThrow();
  });
  it('ξεχρεώνει τα όπλα όταν το ζητά ο χρήστης', () => {
    const { s } = withSeats();
    s.people[1] = { ...s.people[1], weapon: '123456', wtype: 'G3A3' };
    const keep = leave(s);
    expect(keep.text).toContain('ΠΡΟΣΟΧΗ');
    const r = leave(s, { unassign: true });
    expect(r.text).toContain('ξεχρεώθηκαν 1');
    expect(r.text).not.toContain('ΠΡΟΣΟΧΗ');
  });
  it('hhmm', () => {
    expect(hhmm('9:5')).toBe('09:05');
    expect(hhmm('24:00')).toBe('');
  });
});
