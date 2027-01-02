// A desk that does not own «Υπηρεσίες»: the four commands of the wishes are refused with the proposal offer of L3.4, and the
// owner desk gets a proposal that holds the command. Only made-up names.
import { afterEach, describe, expect, it } from 'vitest';
import { commandMask, proposeTo, setDeskOrg } from '../src/main/app/deskGuard';
import { apply, type Command } from '../src/shared/commands';
import { fakeState } from './fixtures';

const ctx = { today: '2027-01-01', newId: () => 'n1' };
const ORG = {
  level: 'company',
  self: { id: 'o', name: 'ΓΡΑΦΕΙΟ', level: 'company' },
  children: [],
  desk: 'd2',
  desks: [
    { id: 'main', name: 'Κύριο γραφείο' },
    { id: 'd2', name: '2ο Γραφείο', areas: ['status'] },
  ],
};
afterEach(() => setDeskOrg(null));

describe('επιθυμίες από γραφείο χωρίς τις Υπηρεσίες', () => {
  const s = fakeState(4);
  const [a, b] = s.people;
  const pair = { id: 'p', a: a.id, b: b.id, how: 'day' as const };
  const wish = { id: 'w', pid: a.id, from: ctx.today, to: ctx.today, want: 'no' as const };
  const full = { ...s, wishes: [wish], apart: [pair] };
  const cmds: Command[] = [
    { t: 'saveWish', wish: { pid: b.id, from: ctx.today, to: ctx.today, want: 'yes' } },
    { t: 'dropWish', id: 'w' },
    { t: 'saveApart', apart: { a: a.id, b: s.people[2].id, how: 'svc' } },
    { t: 'dropApart', id: 'p' },
  ];
  it.each(cmds)('$t: δεν γράφεται εδώ και προτείνεται στο κύριο γραφείο, που μπορεί να την εφαρμόσει', (cmd) => {
    setDeskOrg(ORG as never);
    const next = apply(full, cmd, ctx).state;
    expect(commandMask(full, next)).toMatchObject({ error: 'Αυτό το αλλάζει το Κύριο γραφείο.' });
    expect(proposeTo(full, next, cmd)).toEqual({ id: 'main', name: 'Κύριο γραφείο' });
    const sent = apply(full, { t: 'propose', cmd, to: 'main', from: 'd2', why: 'Το ζήτησε' } as never, ctx).state;
    expect(sent.proposals?.length).toBe(1);
  });
});
