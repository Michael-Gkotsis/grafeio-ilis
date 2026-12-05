// biome-ignore-all format: dense test code, one line per check
// UX v2 step 3 (plan 4/12, mockup 09): the hours of the «Εξοδούχοι» screen read as one sentence.
import { describe, expect, it } from 'vitest';
import { hoursText } from '../src/renderer/pages/outs/ui/OutsHours';
import { fakeState } from './fixtures';

describe('η πρόταση των ωρών', () => {
  it('λέει έξοδο, επιστροφή, επιστροφή ΔΝ την επόμενη μέρα και αν έχει εκπαίδευση', () => {
    const s = fakeState(5);
    const t = hoursText(s, '2026-10-14'); // Τετάρτη
    expect(t).toMatch(/^Έξοδος \d\d:\d\d · επιστροφή \d\d:\d\d · όσοι διανυκτερεύουν γυρίζουν Πέμπτη \d\d:\d\d · αύριο (δεν )?έχει εκπαίδευση$/);
  });
});
