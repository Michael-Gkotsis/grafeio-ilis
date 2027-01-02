// Linked Δυναμολόγιο: a man who left the main sheet for «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» and comes back gets a row again; a row the
// user deleted by hand does not come back. Made-up people only.
import { describe, expect, it } from 'vitest';
import { linkedRoster } from './support/linked-roster';

const NEW = { id: 5, last: 'ΝΕΟΠΟΥΛΟΣ', first: 'ΜΑΡΚΟΣ', asm: '900005' };

describe('a man who comes back to the strength', () => {
  it('one the app added gets a row on the main sheet again', () => {
    const t = linkedRoster();
    t.write();
    t.add(NEW);
    t.write();
    t.leave(5, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    t.write();
    expect(t.mainNames()).not.toContain('ΝΕΟΠΟΥΛΟΣ');
    t.back(5);
    t.write();
    expect(t.mainNames().filter((n) => n === 'ΝΕΟΠΟΥΛΟΣ')).toHaveLength(1);
    expect(t.write().added).toBe(0);
  });

  it('also a new soldier of the app, and a man who was on the file from the start', () => {
    const t = linkedRoster();
    t.add({ ...NEW, added: true });
    t.write();
    const old = t.mainNames()[1] as string;
    t.leave(5, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    t.leave(2, 'ΜΕΤΑΘΕΣΗ', '2026-12-01');
    t.write();
    t.back(5);
    t.back(2);
    t.write();
    expect(t.mainNames()).toContain('ΝΕΟΠΟΥΛΟΣ');
    expect(t.mainNames().filter((n) => n === old)).toHaveLength(1);
  });

  it('a row of a man in the strength that the user deleted stays deleted', () => {
    const t = linkedRoster();
    t.add(NEW);
    t.write();
    t.deleteByHand('ΝΕΟΠΟΥΛΟΣ');
    expect(t.write().added).toBe(0);
    expect(t.write().added).toBe(0);
    expect(t.mainNames()).not.toContain('ΝΕΟΠΟΥΛΟΣ');
  });
});
