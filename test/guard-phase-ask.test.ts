// P-191: the duty form changes for every day, so the user is asked first, with the seats of each form.
import { describe, expect, it } from 'vitest';
import { phaseAsk } from '../src/renderer/pages/guard/model/phaseAsk';
import { postsOn } from '../src/shared/rules';
import { fakeState } from './fixtures';

describe('phaseAsk', () => {
  const st = fakeState().settings;
  it('says every day, both seat counts and the buttons words', () => {
    const q = phaseAsk(st, '2027-01-13', st.phase === 'spen' ? 'sven' : 'spen');
    const to = st.phase === 'spen' ? 'sven' : 'spen';
    expect(q.title).toMatch(/^Αλλαγή σε ΦΡΟΥΡΑ .+;$/);
    expect(q.text).toContain('ΟΛΕΣ τις μέρες, και τις περασμένες');
    expect(q.text).toContain(postsOn(st, '2027-01-13').length + ' θέσεις τη μέρα');
    expect(q.text).toContain(postsOn({ ...st, phase: to }, '2027-01-13').length + ' θέσεις τη μέρα');
    expect(q.text).toContain('Τα χαρτιά της σήμερα δεν ξαναγράφονται μόνα τους.');
    expect(q.yes).toMatch(/^Άλλαξε σε /);
  });
});
