// P-177: a new service has «Από πότε»: it starts tomorrow by default (Michael, Q4) and the days before it do not change.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { postsOn } from '../src/shared/rules';
import { FROM_DEFAULT, fromDayOf, fromWhy, fromWords } from '../src/renderer/features/duty-blocks/model/steps';
import { addedToastText, initialForm } from '../src/renderer/features/duty-blocks/model/view';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2027-01-13', newId: () => 'a1' };
const add: Command = {
  t: 'addBlock',
  phase: 'sven',
  name: 'ΠΕΡΙΠΟΛΟ',
  kind: 'other',
  armed: false,
  n: 1,
  hrs: '24ωρη',
};

describe('addBlock with from', () => {
  it('sets the first day; the days before have no seat of it', () => {
    const s0 = fakeState(30);
    const r = apply(s0, { ...add, from: '2027-01-14' } as Command, ctx);
    const b = r.state.settings.blocks.find((x) => x.name === 'ΠΕΡΙΠΟΛΟ')!;
    expect(b.from).toBe('2027-01-14');
    expect(postsOn(r.state.settings, '2027-01-13').length).toBe(postsOn(s0.settings, '2027-01-13').length);
    expect(postsOn(r.state.settings, '2027-01-14').length).toBe(postsOn(s0.settings, '2027-01-13').length + 1);
    expect(r.text).toContain('από Πέμ 14/01');
  });
  it('no from = always, as before', () => {
    const r = apply(fakeState(30), add, ctx);
    expect(r.state.settings.blocks.find((x) => x.name === 'ΠΕΡΙΠΟΛΟ')!.from).toBeUndefined();
  });
});

describe('«Από πότε;» of the steps', () => {
  it('tomorrow is the default; today and another day are the other answers', () => {
    expect(fromDayOf(FROM_DEFAULT, '2027-01-13', '2027-01-14')).toBe('2027-01-14');
    expect(fromDayOf({ mode: 'today', day: '' }, '2027-01-13', '2027-01-14')).toBe('2027-01-13');
    expect(fromDayOf({ mode: 'other', day: '2027-01-20' }, '2027-01-13', '2027-01-14')).toBe('2027-01-20');
    expect(fromWords('2027-01-14')).toBe('από Πέμ 14/01');
  });
  it('another day needs a day', () => {
    expect(fromWhy({ mode: 'other', day: '' })).toBe('Λείπει: Ημέρα «Από»');
    expect(fromWhy(FROM_DEFAULT)).toBe('');
  });
  it('the toast names the day', () => {
    const f = { ...initialForm(undefined), name: 'ΠΕΡΙΠΟΛΟ' };
    expect(addedToastText(f, true, 'ΣΒΕΝ', '2027-01-14')).toBe(
      'Προστέθηκε: ΠΕΡΙΠΟΛΟ, από Πέμ 14/01. Τη βλέπεις στις θέσεις και στο έντυπο.',
    );
  });
});
