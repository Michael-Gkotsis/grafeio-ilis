// Proposals 7 and 14 on the screen: the column «Πάρ’ την ως», the ΦΕΚ measures of the tab, the partner and the night boxes.
import { describe, expect, it } from 'vitest';
import { draftOf, measureOfDraft } from '../src/renderer/pages/cadre/model/measureDraft';
import { memberCmd, memberDraftOf, memberProblem } from '../src/renderer/pages/cadre/model/memberDraft';
import { itemSentence, listLine, stopsChips } from '../src/renderer/pages/cadre/model/measuresView';
import { fekCmd } from '../src/renderer/pages/cadre/model/useMeasures';
import type { MeasureItem } from '../src/core/cadre/measureList';
import { READY_MEASURES } from '../src/core/cadre/readyMeasures';

const item = (i: number, more: Partial<MeasureItem> = {}): MeasureItem => ({
  id: READY_MEASURES[i].id,
  name: READY_MEASURES[i].name,
  basic: false,
  ready: true,
  hidden: false,
  measure: READY_MEASURES[i],
  members: [],
  ...more,
});
const names = (ids: string[]) => ids.join(', ');

describe('the ΦΕΚ measures in the tab', () => {
  it('the line and the sentence of a ready one; a changed one says its own parts', () => {
    expect(listLine(item(1))).toBe('ΦΕΚ · κανένας');
    expect(itemSentence(item(1), names, null)).toBe(
      'Δεν μπαίνει σε υπηρεσία που πιάνει από 22:00 ως 06:00. Κρατά ως τη μέρα που το παιδί γίνεται 2 ετών. Σε ειδοποιεί 14 μέρες πριν λήξει.',
    );
    expect(itemSentence(item(1, { changed: true }), names, null)).toContain('σε νυχτερινές υπηρεσίες');
    expect(stopsChips(READY_MEASURES[6].stops, names)).toEqual(['Ως 2 νυχτερινές τον μήνα']);
  });
  it('the draft keeps the three night rules', () => {
    for (const m of [READY_MEASURES[1], READY_MEASURES[6], READY_MEASURES[7]])
      expect(measureOfDraft(draftOf(m))?.stops).toEqual(m.stops);
  });
  it('the couple asks the partner', () => {
    const d = { ...memberDraftOf(undefined, '2026-12-23'), cid: 'a' };
    expect(memberProblem(item(7), d)).toBe('Διάλεξε τον/τη σύζυγο');
    expect(memberCmd(item(7), { ...d, with: 'b' })).toMatchObject({ cid: 'a', with: 'b' });
  });
  it('«Όπως το ΦΕΚ» is one setSettings without the stored change, and names nothing', () => {
    const c = fekCmd([READY_MEASURES[1], { ...READY_MEASURES[0], id: 'm1' }], 'f:mother');
    expect(c.settings.measures.map((m) => m.id)).toEqual(['m1']);
    expect(c.text).toBe('Ευεργετικό μέτρο: όπως το ΦΕΚ');
  });
});
