// Wishes and «Όχι μαζί» are soft: they change who is chosen among those who can, never who can. Made-up names only.
import { describe, expect, it } from 'vitest';
import { orderFor } from '../src/core/duty/nextFor';
import { postBy, postsOn } from '../src/core/duty/posts';
import { fillDay } from '../src/core/duty/autofill';
import { pickerLines, wishNote, wishPenalty } from '../src/core/duty/wishes';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2027-01-12'; // a Tuesday
const no = (pid: number, extra = {}) => ({ id: 'w' + pid, pid, from: D, to: D, want: 'no' as const, ...extra });
const yes = (pid: number) => ({ id: 'y' + pid, pid, from: D, to: D, want: 'yes' as const });
const pair = (a: number, b: number, how: 'svc' | 'day' = 'day') => ({ id: 'p' + a + '-' + b, a, b, how });
const base = fakeState(40);
const posts = postsOn(base.settings, D).filter((x) => x.kind !== 'ly');
const seated = (s: AppState) => new Set(Object.values(fillDay(s, D).guards[D]));
const leave = (pid: number): Status => ({ id: 'L' + pid, pid, type: 'LEAVE', from: D, to: D, kind: 'Κανονική' });

describe('επιθυμία «όχι»', () => {
  const first = [...seated(base)][0];
  it('πάει τελευταίος: δεν μπαίνει όσο φτάνουν οι άλλοι', () => {
    const s = { ...base, wishes: [no(first)] };
    expect(seated(s).has(first)).toBe(false);
    expect(fillDay(s, D).n).toBe(fillDay(base, D).n);
    expect(orderFor(s, D, posts[0].k).indexOf(first)).toBeGreaterThan(posts.length);
  });
  it('μπαίνει όταν δεν υπάρχει άλλος, με προειδοποίηση χωρίς το κείμενο της επιθυμίας', () => {
    const only = { ...base, people: base.people.slice(0, 8) };
    const s = { ...only, wishes: only.people.map((p) => no(p.id, { text: 'Οικογενειακό' })) };
    const r = fillDay(s, D);
    expect(r.n).toBe(fillDay(only, D).n);
    expect(r.n).toBeGreaterThan(0);
    expect(r.warn.filter((w) => w.includes('Ήθελε να μην έχει υπηρεσία')).length).toBe(r.n);
    expect(r.warn.join(' ')).not.toContain('Οικογενειακό');
  });
  it('η υπάρχουσα τελευταία λύση (στατ. με «μόνο αν δεν υπάρχει άλλος») μένει πιο κάτω από την επιθυμία', () => {
    const x = posts[0];
    const pid = orderFor(base, D, x.k)[0];
    expect(wishPenalty({ ...base, wishes: [no(pid)] }, D, pid, x)).toBe(1);
    expect(
      wishPenalty(
        { ...base, wishes: [no(pid)], apart: [pair(pid, 2)], guards: { [D]: { [posts[1].k]: 2 } } },
        D,
        pid,
        x,
      ),
    ).toBe(3);
    // a «no» man still goes before the ones who are a last choice already
    const order = orderFor({ ...base, wishes: [no(pid)] }, D, x.k);
    expect(order.indexOf(pid)).toBeGreaterThan(posts.length);
    const late = orderFor(base, D, x.k).find((id) => id !== pid)!;
    const strict = {
      ...base,
      wishes: [no(pid)],
      statuses: [{ id: 'm', pid: late, type: 'EY' as const, from: D, to: D }],
    };
    expect(orderFor(strict, D, x.k).indexOf(pid)).toBeGreaterThan(-1);
  });
  it('λήγει: άλλη μέρα δεν μετρά', () => {
    const s = { ...base, wishes: [{ ...no(first), from: '2027-01-01', to: '2027-01-05' }] };
    expect(fillDay(s, D)).toEqual(fillDay(base, D));
  });
});

describe('επιθυμία «ναι»', () => {
  const out = base.people.find((p) => !p.post && !seated(base).has(p.id))!.id;
  it('παίρνει μία θέση της μέρας', () => {
    const g = Object.values(fillDay({ ...base, wishes: [yes(out)] }, D).guards[D]);
    expect(g.filter((x) => x === out)).toHaveLength(1);
  });
  it('με κανόνα που τον κρατά δεν μπαίνει και λέει γιατί', () => {
    const r = fillDay({ ...base, statuses: [leave(out)], wishes: [yes(out)] }, D);
    expect(Object.values(r.guards[D])).not.toContain(out);
    expect(r.warn.some((w) => w.includes('Ήθελε υπηρεσία 12/01: '))).toBe(true);
  });
  it('πάνω από το μερίδιό του δεν προηγείται', () => {
    const earlier = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => i + 16)
        .filter((d) => d <= 31)
        .map((d) => ['2027-01-' + d, { [posts[0].k]: out }]),
    );
    const heavy = { ...base, guards: earlier };
    const r = fillDay({ ...heavy, wishes: [yes(out)] }, D);
    expect(Object.values(r.guards[D])).not.toContain(out);
    expect(r.warn.join(' ')).toContain('πάνω από το μερίδιό του');
  });
  it('δεν σπρώχνει κάποιον με «όχι» σε θέση', () => {
    const few = { ...base, people: base.people.filter((p) => !p.post).slice(0, postsOn(base.settings, D).length + 1) };
    const s = { ...few, wishes: [no(1), yes(2)] };
    expect(Object.values(fillDay(s, D).guards[D])).not.toContain(1);
  });
});

describe('«Όχι μαζί»', () => {
  const ids = [...seated(base)];
  it('ο δεύτερος μένει εκτός όσο φτάνουν οι άλλοι (ίδια μέρα)', () => {
    const got = seated({ ...base, apart: [pair(ids[0], ids[1])] });
    expect(got.has(ids[0]) && got.has(ids[1])).toBe(false);
  });
  it('στην ίδια υπηρεσία: όχι μαζί στο ίδιο μπλοκ', () => {
    const r = fillDay({ ...base, apart: [pair(ids[0], ids[1], 'svc')] }, D);
    const block = (pid: number) =>
      Object.keys(r.guards[D])
        .filter((k) => r.guards[D][k] === pid)
        .map((k) => postBy(base, k)!.block)[0];
    if (block(ids[0]) && block(ids[1])) expect(block(ids[0])).not.toBe(block(ids[1]));
    expect(r.n).toBe(fillDay(base, D).n);
  });
  it('όταν δεν υπάρχει άλλος μπαίνουν και οι δύο, με μία προειδοποίηση', () => {
    const two = { ...base, people: base.people.slice(0, posts.length) };
    const s = { ...two, apart: [pair(1, 2)] };
    const r = fillDay(s, D);
    expect(r.n).toBe(fillDay(two, D).n);
    const both = [1, 2].every((p) => Object.values(r.guards[D]).includes(p));
    expect(r.warn.filter((w) => w.includes('Όχι μαζί με'))).toHaveLength(both ? 1 : 0);
  });
  it('λέει με ποιον: στη γραμμή της επιλογής και στο ιστορικό', () => {
    const s = {
      ...base,
      guards: { [D]: { [posts[1].k]: 2 } },
      apart: [pair(1, 2)],
      wishes: [no(1, { text: 'Οικογενειακό' })],
    };
    expect(pickerLines(s, D, 1, posts[0])[0]).toBe('Δεν θέλει υπηρεσία 12/01 (Οικογενειακό)');
    expect(pickerLines(s, D, 1, posts[0])[1]).toMatch(/^Όχι μαζί με ΣΤΡ /);
    expect(wishNote(s, D, [[1, posts[0]]])).toContain('Όχι μαζί με');
    expect(wishNote(base, D, [[1, posts[0]]])).toBe('');
  });
});
