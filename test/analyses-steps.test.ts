// L25.13a: the start page and the five steps: the six kinds, the sentence, the rows of each step with their reasons, and the lists.
//
// Purpose: behavior tests of the pure model (kinds.ts, steps.ts, sourcePress.ts, startView.ts, edit.ts through the steps).
// Does NOT: draw the pages (analyses-screen.test.ts).
import { describe, expect, it } from 'vitest';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { READY } from '../src/core/analytics/questions';
import type { Query, SavedAnalysis } from '../src/core/analytics/types';
import { KINDS, kindQuery } from '../src/renderer/pages/analyses/model/kinds';
import { pressSource, TYPE_MARK } from '../src/renderer/pages/analyses/model/sourcePress';
import {
  applySplit,
  chipNote,
  markSeen,
  opChoices,
  rangeChoices,
  sentenceParts,
  showChoices,
  splitChoices,
  STEPS,
  whatChoices,
  type Choice,
  type Facts,
} from '../src/renderer/pages/analyses/model/steps';
import { FREQUENT, groupedRows, keptRows, readyRows, searchRows } from '../src/renderer/pages/analyses/model/startView';
import { fakeState } from './fixtures';

const TODAY = '2026-10-15';
const RANGE = { from: '2026-10-01', to: TODAY };
const base: Query = { source: 'people', range: RANGE, measure: { kind: 'count' } };
const facts: Facts = { people: fakeState(16).people, rooms: 8 };
const row = (rows: Choice[], key: string) => rows.find((r) => r.key === key);

describe('the six kinds', () => {
  it('there are six, each starts with a question the engine accepts and answers', () => {
    expect(KINDS.map((k) => k.title)).toEqual([
      'Πόσοι είναι…',
      'Πόσες φορές…',
      'Πόσες μέρες…',
      'Μοιράζονται ίσια;',
      'Πότε…',
      'Ποιοι…',
    ]);
    for (const k of KINDS) {
      const { q } = kindQuery(k.id, TODAY);
      expect(checkQuery(q), k.id).toBeNull();
      expect(runQuery(fakeState(16), q).ok, k.id).toBe(true);
    }
  });
  it('«Μοιράζονται ίσια;» asks the difference from the mean, «Πότε…» a month map, «Ποιοι…» a number with its people', () => {
    expect(kindQuery('fair', TODAY).q.measure.kind).toBe('diffMean');
    expect(kindQuery('when', TODAY).chart).toBe('map');
    const who = kindQuery('who', TODAY);
    expect(who.chart).toBe('tiles');
    expect(who.q.by).toBeUndefined();
  });
});

describe('the sentence and the chips', () => {
  it('the sentence has four underlined parts, each one opens its step', () => {
    const q: Query = {
      ...base,
      source: 'duties',
      by: [{ field: 'room' }],
      filters: [{ op: 'is', field: 'armed', value: true }],
    };
    const parts = sentenceParts(q);
    expect(parts.map((p) => p.step)).toEqual([0, 2, 3, 1]);
    expect(parts.map((p) => p.text)).toEqual([
      'Πόσες υπηρεσίες',
      'ανά «Θάλαμος»',
      'από 01/10 ως 15/10',
      'μόνο Ένοπλη: Ναι',
    ]);
    expect(sentenceParts(base)[1].text).toBe('χωρίς χώρισμα');
    expect(sentenceParts(base)[3].text).toBe('όλα');
  });
  it('the question reads as a person asks it (Michael 15/12: no engine words)', () => {
    const hk: Query = { ...base, source: 'hkai', measure: { kind: 'sum', field: 'avail' }, by: [{ field: 'day' }] };
    const parts = sentenceParts(hk).map((p) => p.text);
    expect(parts[0]).not.toMatch(/Μέτρα|Άθροισμα/);
    expect(parts[1]).toBe('ανά μέρα');
    expect(sentenceParts({ ...base, range: { from: '2026-12-20', to: '2027-01-05' } })[2].text).toBe(
      'από 20/12/2026 ως 05/01/2027',
    );
    expect(sentenceParts({ ...base, measure: { kind: 'shareTotal' } })[0].text).toBe(
      'Πόσοι στρατιώτες (% του συνόλου)',
    );
  });
  it('five steps; the chip says the short answer; a step that was opened is marked once', () => {
    expect(STEPS.map((s) => s.name)).toEqual([
      'Τι μετράς',
      'Ποιες / Ποιοι',
      'Πώς να τις χωρίσω',
      'Για πότε',
      'Πώς φαίνεται',
    ]);
    expect(chipNote(base, 0, TODAY, 'auto')).toBe('Στρατιώτες');
    expect(chipNote(base, 1, TODAY, 'auto')).toBe('όλα');
    expect(chipNote(base, 2, TODAY, 'auto')).toBe('καθόλου');
    expect(chipNote(base, 3, TODAY, 'auto')).toBe('αυτός ο μήνας');
    expect(markSeen([0], 2)).toEqual([0, 2]);
    expect(markSeen([0, 2], 2)).toEqual([0, 2]);
  });
});

describe('«Τι μετράς»', () => {
  it('lists every source and marks the current one', () => {
    const rows = whatChoices(base);
    expect(rows.length).toBeGreaterThanOrEqual(16);
    expect(rows.filter((r) => r.on).map((r) => r.key)).toEqual(['people']);
  });
  it('a source keeps what it still has, drops the rest and says what went', () => {
    const q: Query = {
      ...base,
      by: [{ field: 'room' }, { field: 'rank' }],
      filters: [{ op: 'is', field: 'hasWeapon', value: true }],
    };
    const r = pressSource(q, 'hkai', false);
    expect(r.q.source).toBe('hkai');
    expect(r.q.by).toBeUndefined();
    expect(r.q.filters).toBeUndefined();
    expect(r.note).toContain('Θάλαμος');
    expect(r.note).toContain('Έχει όπλο');
    expect(checkQuery(r.q)).toBeNull();
    expect(pressSource(q, 'people', false)).toEqual({ q, note: null });
    expect(pressSource({ ...base, by: [{ field: 'room' }] }, 'duties', false).note).toBeNull();
  });
  it('the type marks are text, never an emoji', () => {
    expect(Object.values(TYPE_MARK).sort()).toEqual(['#', 'Αα', 'Ν/Ο', 'ημ.']);
  });
  it('a share or a difference from the mean is grey until there is a split, and says why', () => {
    expect(row(opChoices(base), 'diffMean')?.off).toContain('χώρισμα');
    expect(row(opChoices({ ...base, by: [{ field: 'room' }] }), 'diffMean')?.off).toBeUndefined();
  });
});

describe('«Πώς να τις χωρίσω»', () => {
  it('the first row is «Καθόλου»; a field row says its count at the right', () => {
    const rows = splitChoices(base, 0, false, facts);
    expect(rows[0]).toMatchObject({ key: '', label: 'Καθόλου, ένας αριθμός', on: true });
    expect(row(rows, 'room')).toMatchObject({ label: 'Ανά Θάλαμος', note: '8 θάλαμοι' });
    expect(row(rows, 'attached')?.note).toBe('2');
  });
  it('a date field has a row for each cut, with the days of the range', () => {
    const rows = splitChoices({ ...base, source: 'duties' }, 0, false, facts);
    expect(row(rows, 'day|day')).toMatchObject({ label: 'Ανά μέρα', note: '15 μέρες' });
    expect(row(rows, 'day|weekday')).toMatchObject({ label: 'Ανά μέρα της εβδομάδας', note: '7' });
    expect(row(rows, 'day|week')?.note).toBe('3 εβδομάδες');
    expect(row(rows, 'day|month')?.note).toBe('1 μήνες');
  });
  it('«Λόχος / Ίλη» stays in the list, grey, and says it is for «Όλη η Μονάδα»; in that scope it is free', () => {
    expect(row(splitChoices(base, 0, false, facts), 'office')?.off).toBe('μόνο στην «Όλη η Μονάδα»');
    expect(row(splitChoices(base, 0, true, facts), 'office')?.off).toBeUndefined();
  });
  it('the second split waits for the first, and cannot repeat it', () => {
    expect(splitChoices(base, 1, false, facts).every((r) => r.on || r.off)).toBe(true);
    const one: Query = { ...base, by: [{ field: 'room' }] };
    const rows = splitChoices(one, 1, false, facts);
    expect(row(rows, 'room')?.off).toBe('το έχεις ήδη διαλέξει');
    expect(row(rows, 'rank')?.off).toBeUndefined();
  });
  it('applySplit sets a group, a date cut, takes it out, and never makes a third group', () => {
    const duties: Query = { ...base, source: 'duties' };
    const one = applySplit(duties, 0, 'room');
    expect(one.by).toEqual([{ field: 'room' }]);
    const two = applySplit(one, 1, 'day|month');
    expect(two.by).toEqual([{ field: 'room' }, { field: 'day', by: 'month' }]);
    expect(checkQuery(two)).toBeNull();
    expect(applySplit(two, 1, 'rank').by).toEqual([{ field: 'room' }, { field: 'rank' }]);
    expect(applySplit(two, 1, '').by).toEqual([{ field: 'room' }]);
    expect(applySplit(two, 0, '').by).toEqual([{ field: 'day', by: 'month' }]);
    expect(applySplit(base, 1, 'room').by).toBeUndefined();
  });
});

describe('«Για πότε» and «Πώς φαίνεται»', () => {
  it('the quick choice that the days are is on; other days are «Άλλες μέρες» with the count of days', () => {
    expect(rangeChoices(base, TODAY).find((r) => r.on)?.key).toBe('month');
    const own = rangeChoices({ ...base, range: { from: '2026-10-05', to: '2026-10-09' } }, TODAY);
    expect(own.find((r) => r.on)).toMatchObject({ key: 'own', note: '5 μέρες' });
  });
  it('a chart that does not fit is a grey row with its reason; the pie and the other new kinds are offered, the two table looks are not', () => {
    const rows = showChoices({ ...base, by: [{ field: 'room' }] }, 'auto');
    expect(row(rows, 'line')?.off).toBe('ανά μέρα, εβδομάδα ή μήνα');
    expect(row(rows, 'stacked')?.off).toContain('δεύτερη ομάδα');
    expect(row(rows, 'tiles')?.off).toContain('χωρίς ομάδα');
    expect(row(rows, 'pie')).toBeDefined();
    expect(row(rows, 'colour')).toBeUndefined();
    expect(row(rows, 'small')).toBeUndefined();
    expect(row(rows, 'stacked100')?.off).toContain('δεύτερη ομάδα');
    expect(rows.filter((r) => r.on).map((r) => r.key)).toEqual(['columns']);
    expect(showChoices(base, 'auto').find((r) => r.on)?.key).toBe('tiles');
  });
});

describe('the lists of the start page', () => {
  const kept: SavedAnalysis[] = [
    { id: 'a1', name: 'Στρατιώτες ανά θάλαμο', query: base, chart: 'auto', made: '2026-10-01' },
    { id: 'a2', name: 'Υπηρεσίες ανά βαθμό', query: base, chart: 'auto', made: '2026-10-02', changed: '2026-10-12' },
  ];
  it('«Συχνές ερωτήσεις» shows the first six with the name of their group; «Όλες (N)» lists every question by group', () => {
    const six = readyRows(READY, FREQUENT);
    expect(six).toHaveLength(6);
    expect(six[0].tag).toBe('Δύναμη');
    expect(groupedRows().flatMap((g) => g.rows)).toHaveLength(READY.length);
  });
  it('the kept ones come newest first and say when they changed', () => {
    expect(keptRows(kept).map((r) => r.title)).toEqual(['Υπηρεσίες ανά βαθμό', 'Στρατιώτες ανά θάλαμο']);
    expect(keptRows(kept)[0].tag).toBe('άλλαξε 12/10');
  });
  it('the search finds kept and ready questions, ignores case and accents, and an empty text finds nothing', () => {
    expect(searchRows('', kept)).toEqual([]);
    expect(searchRows('ΘΑΛΑΜΟ', kept).some((r) => r.key === 'k:a1')).toBe(true);
    expect(searchRows('θαλαμο', kept).some((r) => r.key.startsWith('r:'))).toBe(true);
    expect(searchRows('zzzz', kept)).toEqual([]);
  });
});
