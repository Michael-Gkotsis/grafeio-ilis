// biome-ignore-all format: dense test code, one line per check
// UX v2 step 7 (plan section 9): «Ρυθμίσεις › Αρχή» says what is set and what is missing.
import { describe, expect, it } from 'vitest';
import { OFTEN, startSteps } from '../src/renderer/pages/settings/model/startView';
import { sectionLabel } from '../src/renderer/pages/settings/model/screenView';
import { fakeState } from './fixtures';

describe('η Αρχή των Ρυθμίσεων', () => {
  it('η σελίδα λέγεται «Αρχή»', () => expect(sectionLabel('home')).toBe('Αρχή'));
  it('λείπει το Δυναμολόγιο από Excel όσο δεν υπάρχει δεμένο αρχείο', () => {
    const st = { ...fakeState(3).settings, sources: {} };
    const steps = startSteps(st);
    expect(steps.map((x) => x.key)).toEqual(['unit', 'rooms', 'import']);
    expect(steps.find((x) => x.key === 'import')).toMatchObject({ done: false, now: 'Δεν έχεις φέρει ακόμα Δυναμολόγιο από Excel' });
    expect(steps.find((x) => x.key === 'rooms')!.now).toMatch(/θάλαμοι · \d ουλαμ/);
  });
  it('λείπει η μονάδα όταν δεν έχει όνομα ή τόπο', () => {
    const st = { ...fakeState(3).settings, unitName: '', place: 'Αυλώνας' };
    expect(startSteps(st).find((x) => x.key === 'unit')).toMatchObject({ done: false });
    expect(startSteps({ ...st, unitName: '4ης ΙΛΗΣ', unitSaved: true }).find((x) => x.key === 'unit')).toMatchObject({ done: true, now: '4ης ΙΛΗΣ · Αυλώνας' }); // PR 2.28: ✓ only after the user saved the card
  });
  it('οι 4 ρυθμίσεις που αλλάζουν συχνά ανοίγουν μέρος που υπάρχει', () => {
    expect(OFTEN).toHaveLength(5);
    expect(OFTEN.map((x) => ('tab' in x.go ? x.go.tab : x.go.view + ':' + x.go.params.gopen))).toEqual(['guard:hol', 'guard:blocks', 'look', 'backup', 'esso']);   // PA.6b: the duty setup is in Υπηρεσίες
  });
});
