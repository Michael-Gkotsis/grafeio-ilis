// PA.4 «Ευεργετικά Μέτρα»: the words of the tab (B13, B14), the drafts of the two windows and the button of a row of «Λήξεις».
import { describe, expect, it } from 'vitest';
import type { MeasureItem } from '../src/core/cadre/measureList';
import type { EndRow } from '../src/core/ends/types';
import type { Measure } from '../src/core/model/measures';
import { rowAction } from '../src/renderer/pages/ends/model/view';
import {
  draftOf,
  draftProblem,
  EMPTY_DRAFT,
  measureOfDraft,
  stopsOfDraft,
} from '../src/renderer/pages/cadre/model/measureDraft';
import { memberCmd, memberDraftOf, memberFields, memberProblem } from '../src/renderer/pages/cadre/model/memberDraft';
import {
  itemChips,
  itemSentence,
  leftText,
  listLine,
  liveSentence,
  measureSentence,
  memberText,
  membersText,
  splitEnded,
  stopsChips,
  tabLabel,
  warnSentence,
} from '../src/renderer/pages/cadre/model/measuresView';

const names = (ids: string[]) => ids.map((i) => ({ sa: 'Α24', sb: 'ΗΜ' })[i as 'sa'] || i).join(', ');
const NURSE: Measure = {
  id: 'm1',
  name: 'Θηλασμός',
  stops: { h24: true, endsAfter: '22:00' },
  length: { t: 'months', n: 6 },
  warn: 14,
};
const item = (over: Partial<MeasureItem>): MeasureItem => ({
  id: 'm1',
  name: 'Θηλασμός',
  basic: false,
  hidden: false,
  members: [],
  ...over,
});

describe('the words', () => {
  it('the tab label has the number only when somebody has a measure', () => {
    expect(tabLabel(0)).toBe('Ευεργετικά Μέτρα');
    expect(tabLabel(5)).toBe('Ευεργετικά Μέτρα (5)');
    expect([0, 1, 3].map(membersText)).toEqual(['κανένας', '1 στέλεχος', '3 στελέχη']);
  });
  it('the sentence of an own measure says what it stops, how long it keeps and the warning', () => {
    expect(
      measureSentence({ ...NURSE, stops: { h24: true, dows: [6, 0] }, length: { t: 'until' }, warn: 30 }, names),
    ).toBe(
      'Όποιος το έχει δεν μπαίνει σε 24ωρες υπηρεσίες και σε υπηρεσίες σαββάτου και κυριακής. Κρατά ως μια μέρα που λες. Σε ειδοποιεί 30 μέρες πριν λήξει.',
    );
    expect(measureSentence(NURSE, names)).toBe(
      'Όποιος το έχει δεν μπαίνει σε 24ωρες υπηρεσίες και σε υπηρεσίες που τελειώνουν μετά τις 22:00. Κρατά 6 μήνες από την αρχή. Σε ειδοποιεί 14 μέρες πριν λήξει.',
    );
    expect(measureSentence({ ...NURSE, stops: { all: true }, length: { t: 'none' } }, names)).toBe(
      'Όποιος το έχει δεν μπαίνει σε καμία υπηρεσία. Κρατά μέχρι να το βγάλεις.',
    );
    expect(
      measureSentence(
        { ...NURSE, stops: { except: ['sa', 'sb'], holidays: true }, length: { t: 'months', n: 1 }, warn: undefined },
        names,
      ),
    ).toBe(
      'Όποιος το έχει δεν μπαίνει σε καμία υπηρεσία εκτός από Α24, ΗΜ και σε υπηρεσίες τις αργίες. Κρατά 1 μήνα από την αρχή. Σε ειδοποιεί 14 μέρες πριν λήξει.',
    );
    expect([0, 1, 7].map(warnSentence)).toEqual([
      'Σε ειδοποιεί τη μέρα που λήγει.',
      'Σε ειδοποιεί 1 μέρα πριν λήξει.',
      'Σε ειδοποιεί 7 μέρες πριν λήξει.',
    ]);
  });
  it('«Τι σταματά» and the sentences of the built-in measures', () => {
    expect(stopsChips({ all: true, h24: true, endsAfter: '22:00', dows: [0, 6], holidays: true }, names)).toEqual([
      'Όλες οι υπηρεσίες',
      '24ωρες υπηρεσίες',
      'Τελειώνουν μετά τις 22:00',
      'Σάββατο, Κυριακή',
      'Αργίες',
    ]);
    const no24 = item({ id: 'b:no24', name: 'Όχι 24ωρες', basic: true });
    expect(itemChips(no24, names)).toEqual(['24ωρες υπηρεσίες']);
    expect(itemSentence(no24, names, 7)).toBe(
      'Όποιος το έχει δεν μπαίνει σε 24ωρες υπηρεσίες. Κρατά ως μια μέρα που λες, αλλιώς μέχρι να το βγάλεις. Σε ειδοποιεί 7 μέρες πριν λήξει.',
    );
    expect(itemSentence(no24, names, null)).not.toContain('ειδοποιεί');
    expect(itemSentence(item({ id: 'b:noDow', name: 'Όχι κάποιες μέρες', basic: true }), names, 7)).toContain(
      'Δεν έχει λήξη.',
    );
    expect(itemSentence(item({ measure: NURSE }), names, 7)).toBe(measureSentence(NURSE, names));
  });
  it('the line of the list (B13)', () => {
    const live = (to: string) => ({ cid: 'c', from: '' as const, to: to as never, why: '', state: 'live' as const });
    expect(listLine(item({ id: 'b:none', name: 'Καμία υπηρεσία', basic: true, members: [live('')] }))).toBe(
      'βασικό · ελαφράς υπηρεσίας · 1 στέλεχος · χωρίς λήξη',
    );
    expect(listLine(item({ id: 'b:no24', basic: true, members: [live('2027-01-31'), live('2027-03-01')] }))).toBe(
      'βασικό · 2 στελέχη · λήγει 31/01',
    );
    expect(listLine(item({ members: [] }))).toBe('δικό σου · κανένας');
    expect(listLine(item({ hidden: true }))).toBe('δικό σου · κανένας · κρυμμένο');
    const ended = { ...live('2026-01-01'), state: 'ended' as const };
    expect(listLine(item({ members: [ended] }))).toBe('δικό σου · κανένας');
  });
  it('the cells of a member row and «σε N μέρες»', () => {
    const T = '2026-12-15';
    expect(leftText({ from: '2026-12-01', to: '2027-02-14', state: 'live' }, T)).toBe('σε 61 μέρες');
    expect(leftText({ from: '2026-12-01', to: '2026-12-16', state: 'live' }, T)).toBe('σε 1 μέρα');
    expect(leftText({ from: '2026-12-01', to: '2026-12-15', state: 'live' }, T)).toBe('τελευταία μέρα σήμερα');
    expect(leftText({ from: '2026-12-01', to: '2026-12-14', state: 'ended' }, T)).toBe('έληξε');
    expect(leftText({ from: '2026-12-01', to: '', state: 'live' }, T)).toBe('χωρίς λήξη');
    expect(leftText({ from: '2027-01-05', to: '', state: 'future' }, T)).toBe('από 05/01');
    expect(
      memberText({ cid: 'c', from: '2026-03-01', to: '2027-02-14', why: 'παιδί', state: 'live' }, T, names),
    ).toEqual({
      span: '01/03/2026 – 14/02/2027',
      from: '01/03/2026',
      to: '14/02/2027',
      why: 'παιδί',
      left: 'σε 61 μέρες',
    });
    expect(
      memberText({ cid: 'c', from: '', to: '', why: '', state: 'live', services: ['sa', 'sb'] }, T, names),
    ).toMatchObject({ span: '—', from: '—', to: 'χωρίς λήξη', why: 'Α24, ΗΜ' });
    expect(memberText({ cid: 'c', from: '2026-03-01', to: '', why: '', state: 'live' }, T, names).span).toBe(
      'από 01/03/2026',
    );
    expect(memberText({ cid: 'c', from: '', to: '', why: 'x', state: 'live', days: [6, 0] }, T, names).why).toBe(
      'Σάββατο, Κυριακή · x',
    );
    const m = (state: 'live' | 'ended') => ({ cid: state, from: '' as const, to: '' as const, why: '', state });
    expect(splitEnded(item({ members: [m('live'), m('ended')] }))).toEqual({ shown: [m('live')], ended: [m('ended')] });
  });
  it('the live sentence of the dialog (B14)', () => {
    expect(liveSentence('Θηλασμός', { h24: true, endsAfter: '22:00' }, { t: 'months', n: 6 }, 14, names)).toBe(
      'Έτσι θα δουλεύει: όποιος έχει «Θηλασμός» δεν μπαίνει σε 24ωρες υπηρεσίες ούτε σε υπηρεσίες που τελειώνουν μετά τις 22:00, για 6 μήνες. Η εφαρμογή σε ειδοποιεί 14 μέρες πριν λήξει.',
    );
    expect(liveSentence('', null, { t: 'none' }, 14, names)).toBe('Έτσι θα δουλεύει: διάλεξε τι σταματά το μέτρο.');
    expect(liveSentence('Χ', { all: true }, { t: 'none' }, 14, names)).toBe(
      'Έτσι θα δουλεύει: όποιος έχει «Χ» δεν μπαίνει σε καμία υπηρεσία, μέχρι να το βγάλεις.',
    );
    expect(liveSentence('Χ', { all: true }, { t: 'until' }, 3, names)).toContain(
      'ως τη μέρα που θα γράψεις για κάθε στέλεχος',
    );
  });
});

describe('the draft of the measure window', () => {
  it('an empty draft cannot be saved; each wrong part says why', () => {
    expect(draftProblem(EMPTY_DRAFT)).toBe('Γράψε το όνομα του μέτρου');
    const d = { ...EMPTY_DRAFT, name: 'Χ' };
    expect(draftProblem(d)).toBe('Διάλεξε τι σταματά το μέτρο');
    expect(draftProblem({ ...d, except: true })).toBe('Διάλεξε τις υπηρεσίες που μένουν ελεύθερες');
    expect(draftProblem({ ...d, dows: true })).toBe('Διάλεξε τις μέρες');
    expect(draftProblem({ ...d, ends: true, endsAt: '22' })).toBe('Γράψε την ώρα, π.χ. 22:00');
    expect(draftProblem({ ...d, h24: true, len: 'months', months: '0' })).toBe('Γράψε πόσοι μήνες');
    expect(draftProblem({ ...d, h24: true, len: 'until', warn: '' })).toBe('Γράψε πόσες μέρες πριν');
    expect(draftProblem({ ...d, h24: true, len: 'none', warn: '' })).toBe(''); // no end: no warning to check
    expect(measureOfDraft(d)).toBeNull();
  });
  it('the draft makes the measure the command wants, and a saved measure opens as the same draft', () => {
    const d = {
      ...EMPTY_DRAFT,
      name: ' Θηλασμός ',
      h24: true,
      ends: true,
      endsAt: '22:00',
      len: 'months' as const,
      months: '6',
      ask: true,
    };
    const m = measureOfDraft(d);
    expect(m).toEqual({
      name: 'Θηλασμός',
      stops: { h24: true, endsAfter: '22:00' },
      length: { t: 'months', n: 6 },
      warn: 14,
      ask: true,
    });
    expect(stopsOfDraft({ ...EMPTY_DRAFT, dows: true, days: [6, 0], holidays: true })).toEqual({
      dows: [0, 6],
      holidays: true,
    });
    const saved: Measure = { id: 'm3', ...(m as object) } as Measure;
    expect(measureOfDraft(draftOf(saved))).toEqual({ id: 'm3', ...m });
    expect(measureOfDraft(draftOf({ ...saved, hidden: true }))).toMatchObject({ id: 'm3', hidden: true });
  });
});

describe('the window of a member', () => {
  const own = item({ measure: { ...NURSE, length: { t: 'until' }, ask: true } });
  it('shows the fields each measure needs', () => {
    expect(memberFields(own)).toEqual({ from: true, to: true, why: true, services: false, days: false });
    expect(memberFields(item({ id: 'b:only', basic: true }))).toEqual({
      from: false,
      to: true,
      why: false,
      services: true,
      days: false,
    });
    expect(memberFields(item({ id: 'b:no24', basic: true }))).toMatchObject({ from: false, why: true });
    expect(memberFields(item({ id: 'b:noDow', basic: true }))).toMatchObject({ to: false, days: true });
  });
  it('says why it cannot save, and builds the command', () => {
    const T = '2026-12-15';
    const d = memberDraftOf(undefined, T);
    expect(d).toMatchObject({ from: T, cid: '' });
    expect(memberProblem(own, d)).toBe('Διάλεξε στέλεχος');
    expect(memberProblem(own, { ...d, cid: 'c' })).toBe('Γράψε μέχρι πότε ισχύει');
    expect(memberProblem(own, { ...d, cid: 'c', to: '2026-12-01' })).toBe('Η λήξη είναι πριν την έναρξη');
    expect(memberProblem(own, { ...d, cid: 'c', to: '2027-01-01' })).toBe('Γράψε την αιτία');
    expect(memberProblem(own, { ...d, cid: 'c', to: '2027-01-01', why: 'γνωμάτευση' })).toBe('');
    expect(memberProblem(item({ id: 'b:only', basic: true }), { ...d, cid: 'c' })).toBe(
      'Διάλεξε τουλάχιστον μία υπηρεσία',
    );
    expect(memberProblem(item({ id: 'b:noDow', basic: true }), { ...d, cid: 'c' })).toBe(
      'Διάλεξε τουλάχιστον μία μέρα',
    );
    expect(memberCmd(own, { ...d, cid: 'c', to: '2027-01-01', why: ' γ ' })).toEqual({
      cid: 'c',
      on: true,
      from: T,
      to: '2027-01-01',
      why: 'γ',
    });
    expect(memberCmd(item({ id: 'b:only', basic: true }), { ...d, cid: 'c', services: ['sa'], why: 'x' })).toEqual({
      cid: 'c',
      on: true,
      services: ['sa'],
    });
    const row = { cid: 'c', from: '2026-12-01' as const, to: '2027-01-01' as const, why: 'α', state: 'live' as const };
    expect(memberDraftOf(row, T)).toEqual({
      cid: 'c',
      from: '2026-12-01',
      to: '2027-01-01',
      why: 'α',
      services: [],
      days: [],
    });
  });
});

describe('«Παράταση…» on a row of «Λήξεις»', () => {
  const row = (refs: EndRow['refs']): EndRow => ({
    key: 'k',
    day: '2026-12-28',
    kind: 'measure',
    item: 'Θηλασμός',
    what: 'Θηλασμός',
    who: [],
    refs,
    warnDays: 14,
    daysLeft: 13,
    step: 0,
    late: false,
  });
  it('opens the measure of the member in Στελέχη › Ευεργετικά Μέτρα (route params cview, mid, mcid)', () => {
    expect(rowAction(row([{ t: 'measure', cid: 'c1', mid: 'm1' }]))).toEqual({
      t: 'go',
      view: 'cadre',
      params: { cview: 'measures', mid: 'm1', mcid: 'c1' },
      label: 'Παράταση…',
    });
    expect(
      rowAction(
        row([
          { t: 'measure', cid: 'c1', mid: 'm1' },
          { t: 'measure', cid: 'c2', mid: 'm1' },
        ]),
      ),
    ).toEqual({ t: 'go', view: 'cadre', params: { cview: 'measures', mid: 'm1' }, label: 'Παράταση…' });
  });
});
