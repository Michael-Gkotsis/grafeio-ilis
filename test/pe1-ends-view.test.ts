// PE.1 «Λήξεις»: the words and rules of the page (model/view.ts) and the draft of «Μέρες ειδοποίησης…» (model/daysDraft.ts).
import { describe, expect, it } from 'vitest';
import type { EndRow } from '../src/core/ends/types';
import {
  draftOf,
  itemDays,
  itemNames,
  setItemDays,
  setKindDays,
  setTodayDays,
  switchKind,
  toSaved,
} from '../src/renderer/pages/ends/model/daysDraft';
import {
  dayWord,
  endQuicks,
  kindChips,
  kindRows,
  rangeLabel,
  remindStart,
  remindText,
  rowAction,
  scopeRows,
  warnText,
  whatText,
  whoCell,
} from '../src/renderer/pages/ends/model/view';

const TODAY = '2026-12-15';
const row = (o: Partial<EndRow>): EndRow => ({
  key: 'k',
  day: '2026-12-16',
  kind: 'med',
  item: 'ΕΥ',
  what: 'ΕΥ',
  who: [{ id: 1, cadre: false, name: 'ΣΤΡ ΑΛΦΑ Α.', room: 3 }],
  refs: [{ t: 'status', id: 's1' }],
  warnDays: 3,
  daysLeft: 1,
  step: 4,
  late: false,
  ...o,
});

describe('the words of a row', () => {
  it('says the day, who, what and the warning', () => {
    expect(dayWord(row({}), TODAY)).toBe('Αύριο');
    expect(dayWord(row({ day: TODAY, daysLeft: 0 }), TODAY)).toBe('Σήμερα');
    expect(dayWord(row({ day: '2026-12-20', daysLeft: 5 }), TODAY)).toBe('Σε 5 μέρες');
    expect(dayWord(row({ day: '2026-12-14', daysLeft: -1, late: true }), TODAY)).toBe('Έληξε χθες');
    expect(dayWord(row({ day: '2026-12-12', daysLeft: -3, late: true }), TODAY)).toBe('Έληξε Σάβ 12/12');
    expect(warnText(row({}))).toBe('3 μέρες πριν');
    expect(warnText(row({ warnDays: 1 }))).toBe('1 μέρα πριν');
    expect(warnText(row({ late: true }))).toBe('Θέλει απάντηση');
    expect(whatText(row({}))).toBe('Ιατρικό · ΕΥ');
    expect(whatText(row({ late: true, what: 'Απόσπαση ΚΕΥ · δεν γράφτηκε επιστροφή' }))).toBe(
      'Απόσπαση ΚΕΥ · δεν γράφτηκε επιστροφή',
    );
  });
  it('the «Ποιος» cell: names with the room, several names, a cadre member, a ΕΣΣΟ group', () => {
    expect(whoCell(row({}))).toEqual({ text: 'ΣΤΡ ΑΛΦΑ Α.', sub: 'Θ3' });
    const two = row({ who: [row({}).who[0], { id: 2, cadre: false, name: 'ΣΤΡ ΒΗΤΑ Β.', room: null }] });
    expect(whoCell(two)).toEqual({ text: 'ΣΤΡ ΑΛΦΑ Α., ΣΤΡ ΒΗΤΑ Β.', sub: '' });
    expect(whoCell(row({ who: [{ id: 'c', cadre: true, name: 'ΛΧΙΑΣ ΓΑΜΜΑ Γ.', room: null }] })).sub).toBe('στέλεχος');
    expect(whoCell(row({ whoText: 'ΕΣΣΟ 2025 Γ΄ · 4 στρατιώτες' }))).toEqual({
      text: 'ΕΣΣΟ 2025 Γ΄ · 4 στρατιώτες',
      sub: '',
    });
  });
});

describe('the filters', () => {
  const rows = [
    row({ key: 'a' }),
    row({ key: 'b', kind: 'cadre', who: [{ id: 'c', cadre: true, name: 'ΛΧΙΑΣ ΓΑΜΜΑ Γ.', room: null }] }),
    row({ key: 'c', kind: 'pun' }),
  ];
  it('soldiers, cadre or all', () => {
    expect(scopeRows(rows, 'sol').map((r) => r.key)).toEqual(['a', 'c']);
    expect(scopeRows(rows, 'cad').map((r) => r.key)).toEqual(['b']);
    expect(scopeRows(rows, 'all')).toHaveLength(3);
  });
  it('the chips count only the kinds that have rows', () => {
    expect(kindChips(rows).map((c) => [c.id, c.n])).toEqual([
      ['all', 3],
      ['med', 1],
      ['pun', 1],
      ['cadre', 1],
    ]);
    expect(kindRows(rows, 'pun')).toHaveLength(1);
    expect(kindRows(rows, 'all')).toHaveLength(3);
    expect(rangeLabel(7, 8)).toBe('Ως 7 μέρες (8)');
  });
});

describe('«Θύμισέ μου»', () => {
  it('has a ready text, the two quick days (not in the past) and starts on the day of the end', () => {
    const r = row({ day: '2026-12-20', daysLeft: 5, kind: 'move', what: 'Απόσπαση ΚΕΥ' });
    expect(remindText(r)).toBe('Λήγει Απόσπαση ΚΕΥ του ΣΤΡ ΑΛΦΑ Α. την Κυρ 20/12. Γύρισε;');
    expect(endQuicks(r, TODAY).map((q) => [q.label, q.date])).toEqual([
      ['Τη μέρα της λήξης', '2026-12-20'],
      ['Μια μέρα πριν', '2026-12-19'],
    ]);
    expect(remindStart(r, TODAY)).toBe('2026-12-20');
    const today = row({ day: TODAY, daysLeft: 0 });
    expect(endQuicks(today, TODAY).map((q) => q.id)).toEqual(['end']);
    expect(remindStart(row({ day: '2026-12-10' }), TODAY)).toBe(TODAY);
  });
});

describe('what a row button does', () => {
  it('one record of one man: «Παράταση…» with the id of the record', () => {
    expect(rowAction(row({}))).toEqual({ t: 'extend', id: 's1', label: 'Παράταση…' });
  });
  it('a group, a cadre state, a planned move: opens the page where it lives', () => {
    expect(
      rowAction(
        row({
          refs: [
            { t: 'status', id: 'a' },
            { t: 'status', id: 'b' },
          ],
        }),
      ).label,
    ).toBe('Άνοιξε');
    expect(rowAction(row({ kind: 'cadre', refs: [{ t: 'cadreAbs', id: 'x' }] }))).toMatchObject({
      t: 'go',
      view: 'cadre',
    });
    expect(
      rowAction(
        row({
          kind: 'esso',
          refs: [
            { t: 'move', pid: 1, id: 'm' },
            { t: 'move', pid: 2, id: 'n' },
          ],
        }),
      ),
    ).toMatchObject({ t: 'go', view: 'templates' });
    expect(rowAction(row({ kind: 'move', refs: [{ t: 'cadreOut', cid: 'c1' }] }))).toEqual({
      t: 'cadre',
      id: 'c1',
      label: 'Άνοιξε',
    });
  });
});

describe('the draft of «Μέρες ειδοποίησης…»', () => {
  it('starts from the defaults and saves nothing when nothing changed («Όπως τα έφερε η εφαρμογή»)', () => {
    const d = draftOf(undefined);
    expect(d.kinds.move).toBe(14);
    expect(d.kinds.skip).toBe(false);
    expect(d.today).toBe(2);
    expect(toSaved(d)).toEqual({});
    expect(toSaved(draftOf({ kinds: 'junk' }))).toEqual({});
  });
  it('saves only what differs, switches a kind off and on, keeps item numbers', () => {
    let d = draftOf({});
    d = setKindDays(d, 'med', 5);
    d = switchKind(d, 'pun', false);
    d = switchKind(d, 'skip', true);
    d = setItemDays(d, 'move', 'ΣΧΟΛΕΙΟ', 3);
    d = setTodayDays(d, 4);
    expect(toSaved(d)).toEqual({ kinds: { med: 5, pun: false, skip: 2 }, items: { move: { ΣΧΟΛΕΙΟ: 3 } }, today: 4 });
    expect(draftOf(toSaved(d))).toEqual(d);
    expect(toSaved(switchKind(d, 'pun', true)).kinds).toEqual({ med: 5, skip: 2 });
    expect(toSaved(setItemDays(d, 'move', 'ΣΧΟΛΕΙΟ', null)).items).toBeUndefined();
  });
  it('clamps the numbers', () => {
    const d = setTodayDays(setKindDays(draftOf({}), 'leave', 9999), 99);
    expect(d.kinds.leave).toBe(365);
    expect(d.today).toBe(7);
    expect(setKindDays(d, 'leave', -4).kinds.leave).toBe(0);
  });
  it('an item shows its own number, else the default of the app, else its kind', () => {
    const d = draftOf({});
    expect(itemDays(d, 'move', 'ΣΧΟΛΕΙΟ')).toEqual({ n: 7, own: false });
    expect(itemDays(d, 'move', 'Απόσπαση')).toEqual({ n: 14, own: false });
    expect(itemDays(setItemDays(d, 'move', 'Απόσπαση', 2), 'move', 'Απόσπαση')).toEqual({ n: 2, own: true });
  });
  it('lists the known items first and then the items of the rows, once each', () => {
    expect(
      itemNames('move', [row({ kind: 'move', item: 'ΜΕΤΑΘΕΣΗ' }), row({ kind: 'move', item: 'σχολείο' })]),
    ).toEqual(['Απόσπαση', 'ΣΧΟΛΕΙΟ', 'Εκτός δύναμης', 'ΜΕΤΑΘΕΣΗ']);
    expect(itemNames('pun', [])).toEqual([]);
  });
});
