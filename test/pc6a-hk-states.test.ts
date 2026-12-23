// PC.6a (Michael 15/12, mockup C12): the rows of «ΗΚΑΙ › Στήσιμο › Καταστάσεις» come from today's settings and their numbers
// equal the paper's count.
//
// Purpose: the rows are the columns of the paper in order (prevented, then absent, base then own, no blank column); every state
//   is on the row of its column (types, leaves, move reasons, cadre absences, duties); the count of a row is `hkaiCounts`; the
//   shares of the states add up to the row; a state that counts nowhere is found; a change of a column is the stored shape the
//   list editor writes and the paper follows it.
// Does NOT: draw the page (test/pc6a-setup-page.test.ts). Only made-up names.
// Covering: src/core/hkai/hkStates.ts, hkStateFeeds.ts, hkStateEdit.ts.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiCounts } from '../src/shared/rules';
import { absKeysOf, hkColLabel, kolKeysOf } from '../src/shared/ranks';
import { feedChoices, feedsFor, withFeedCol } from '../src/core/hkai/hkStateEdit';
import { hkFeeds, hkStateRows, hkStatesToday, noColStates, truthLine } from '../src/core/hkai/hkStates';
import { fakeState } from './fixtures';
import { genHkState } from './hk-gen';

const D = '2026-11-17';
let n = 0;
const go = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'p' + ++n }).state;
const withLists = (s: AppState, lists: NonNullable<AppState['settings']['lists']>): AppState => ({
  ...s,
  settings: { ...s.settings, lists: { ...s.settings.lists, ...lists } },
});

describe('the rows', () => {
  it('are the columns of the paper in order, without the blank column', () => {
    const s = go(fakeState(10), {
      t: 'setHkCols',
      cols: [
        { name: 'Καραντίνα', grp: 'abs' },
        { name: 'Συνοδεία', grp: 'kol' },
      ],
    });
    const rows = hkStateRows(s.settings);
    const keys = [...kolKeysOf(s.settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(s.settings.lists)];
    expect(rows.map((r) => r.key)).toEqual(keys);
    expect(rows.map((r) => r.grp).join()).toBe(
      [
        ...kolKeysOf(s.settings.lists)
          .filter((k) => k !== 'bl')
          .map(() => 'kol'),
        ...absKeysOf(s.settings.lists).map(() => 'abs'),
      ].join(),
    );
    expect(rows.filter((r) => r.own).map((r) => r.name)).toEqual(['Συνοδεία', 'Καραντίνα']);
    expect(rows.find((r) => r.key === 'u1')?.name).toBe(hkColLabel('u1', s.settings.lists));
  });

  it("hold the base states on the column of today's settings, and follow a change of the card «Στήλη ΗΚΑΙ ανά κατάσταση»", () => {
    const s = fakeState(10);
    const feedsOf = (st: AppState, key: string) =>
      hkStateRows(st.settings)
        .find((r) => r.key === key)!
        .feeds.map((f) => f.id);
    expect(feedsOf(s, 'ka')).toContain('type:LEAVE');
    expect(feedsOf(s, 'eid')).toEqual(expect.arrayContaining(['leave:ΕΙΔΙΚΗ', 'type:HON']));
    expect(feedsOf(s, 'tim')).toContain('type:PUN');
    expect(feedsOf(s, 'nos')).toContain('type:NOS');
    const moved = withLists(s, { typeCols: { PUN: 'kin' } });
    expect(feedsOf(moved, 'kin')).toContain('type:PUN');
    expect(feedsOf(moved, 'tim')).not.toContain('type:PUN');
  });

  it('hold own leave kinds, own move reasons, own cadre absences and duties on their column', () => {
    const s = withLists(fakeState(10), {
      leaveKinds: {
        add: [
          { name: 'Αιμοδοσίας', col: 'fp' },
          { name: 'Εκτός', col: '-' },
          { name: 'Ψυχρή', col: '-a' },
        ],
      },
      moveWhys: {
        add: [
          { name: 'ΜΑΘΗΜΑΤΑ', col: 'ekp' },
          { name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ', col: 'out' },
        ],
      },
      cadreAbs: { add: [{ name: 'Εκπαίδευση στελεχών', col: 'ekp' }] },
    });
    const by = (key: string) =>
      hkStateRows(s.settings)
        .find((r) => r.key === key)!
        .feeds.map((f) => f.name);
    expect(by('fp')).toContain('Αιμοδοσίας');
    expect(by('ekp')).toEqual(expect.arrayContaining(['ΜΑΘΗΜΑΤΑ', 'Εκπαίδευση στελεχών']));
    expect(by('allh')).toContain('ΣΧΟΛΕΙΟ');
    // «Εκτός δύναμης» is not a column
    expect(hkFeeds(s.settings).some((f) => f.name === 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ')).toBe(false);
    expect(by('yp').some((x) => x.startsWith('Υπηρεσίες:'))).toBe(true);
    expect(
      noColStates(s.settings)
        .map((f) => f.name)
        .sort(),
    ).toEqual(['Άτυπη', 'Εκτός', 'Ψυχρή']); // «Άτυπη» = the ready leave kind that counts in no column (ΦΕΚ proposal 16)
  });
});

describe('the numbers of a day', () => {
  // seeds with own rows and leave kinds, a cadre list with absences and hand-written cells
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  it.each(SEEDS)('seed %i: a row is the column of hkaiCounts, and the shares add up to the row', (seed) => {
    const s = genHkState(seed, { own: true, cadre: true });
    const h = hkaiCounts(s, D);
    const now = hkStatesToday(s, D);
    const rows = hkStateRows(s.settings);
    for (const r of rows) {
      const want = (h.cols[r.key]?.length || 0) + (h.cadre[r.key]?.length || 0);
      expect(now.byCol[r.key] || 0, r.key).toBe(want);
      const shared = r.feeds.reduce((a, f) => a + (now.byFeed[f.id] || 0), 0);
      expect(shared + (now.other[r.key] || 0), r.key).toBe(want);
    }
    // the groups add up to the totals of the paper (no cell written by hand is counted here)
    const sum = (g: 'kol' | 'abs') => rows.filter((r) => r.grp === g).reduce((a, r) => a + (now.byCol[r.key] || 0), 0);
    // the cells written by hand are added to `kol` / `apo` by hkaiCounts and are not people
    const hand = Object.values(s.hkaiManual?.[D]?.cells || {}).flatMap((c) => Object.entries(c));
    const handOf = (g: 'kol' | 'abs') =>
      hand
        .filter(([k]) => (g === 'kol' ? kolKeysOf(s.settings.lists) : absKeysOf(s.settings.lists)).includes(k))
        .reduce((a, [, v]) => a + (v || 0), 0);
    expect(sum('kol') + handOf('kol')).toBe(h.kol);
    expect(sum('abs') + handOf('abs')).toBe(h.apo);
  });

  it('a leave of an own kind that counts nowhere («-a») is found with its people', () => {
    let s = withLists(fakeState(10), { leaveKinds: { add: [{ name: 'Ψυχρή', col: '-a' }] } });
    s = go(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [3, 4], from: D, to: '2026-11-20', kind: 'Ψυχρή' } });
    const now = hkStatesToday(s, D);
    expect(now.away.map((a) => [a.feed.name, a.people.length])).toEqual([['Ψυχρή', 2]]);
    // the paper counts them in no column: the rows do not hold them
    expect(Object.values(now.byCol).reduce((a, b) => a + b, 0)).toBe(
      Object.values(hkaiCounts(s, D).cols).reduce((a, l) => a + l.length, 0),
    );
  });

  it('a person with a penalty is on the row of the penalty, once', () => {
    let s = go(fakeState(10), { t: 'declare', cmd: { type: 'PUN', pids: [2], from: D, to: D, kind: 'Κράτηση' } });
    s = go(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [2], from: D, to: D } });
    const now = hkStatesToday(s, D);
    expect(now.byFeed['type:LEAVE']).toBe(1);
    expect(now.byFeed['type:PUN'] || 0).toBe(0);
  });

  it('says the true rule of the order in words', () => {
    expect(truthLine()).toMatch(/μία φορά/);
    expect(truthLine()).toMatch(/πρώτα η απουσία/);
  });
});

describe('the change of a column', () => {
  it('writes the stored shapes the list editor and the card write, and the paper follows', () => {
    let s = withLists(fakeState(10), { leaveKinds: { add: [{ name: 'Αιμοδοσίας', col: 'fp', duty: true }] } });
    const f = (id: string) => hkFeeds(s.settings).find((x) => x.id === id)!;
    // an own leave kind: its `col`
    let plan = withFeedCol(s.settings, f('leave:' + 'ΑΙΜΟΔΟΣΙΑΣ'), 'ekp')!;
    expect(plan.lists.leaveKinds?.add?.[0]).toMatchObject({ name: 'Αιμοδοσίας', col: 'ekp' });
    expect(plan.lists.leaveKinds?.add?.[0].duty).toBeUndefined();
    s = withLists(s, plan.lists);
    s = go(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [3], from: D, to: D, kind: 'Αιμοδοσίας' } });
    expect(hkaiCounts(s, D).cols.ekp.map((p) => p.id)).toEqual([3]);
    // a base status: `lists.typeCols`, and the default removes it again
    plan = withFeedCol(s.settings, f('type:PUN'), 'kin')!;
    expect(plan.lists.typeCols).toEqual({ PUN: 'kin' });
    s = withLists(s, plan.lists);
    plan = withFeedCol(s.settings, f('type:PUN'), 'tim')!;
    expect(plan.lists.typeCols).toBeUndefined();
    // ΣΤΕΠ: `lists.stepCol`; «Πουθενά» removes it
    expect(withFeedCol(s.settings, f('step'), 'ey')!.lists.stepCol).toBe('ey');
    expect(withFeedCol(s.settings, f('step'), '')!.lists.stepCol).toBeUndefined();
    // a ready reason that is not stored yet (ΣΧΟΛΕΙΟ) is stored with the new column
    const school = withFeedCol(s.settings, f('move:ΣΧΟΛΕΙΟ'), 'ekp')!;
    expect(school.lists.moveWhys?.add?.find((x) => x.name === 'ΣΧΟΛΕΙΟ')?.col).toBe('ekp');
    // a fixed state has no choice and no change
    expect(feedChoices(f('leave:ΕΙΔΙΚΗ'), s.settings)).toEqual([]);
    expect(withFeedCol(s.settings, f('leave:ΕΙΔΙΚΗ'), 'ka')).toBeUndefined();
  });

  it('offers a state only the columns of its own group, and lists the states a column can take', () => {
    const s = fakeState(10);
    const f = hkFeeds(s.settings).find((x) => x.id === 'type:PUN')!;
    const keys = feedChoices(f, s.settings).map(([k]) => k);
    expect(keys).toContain('ey');
    expect(keys).not.toContain('ka');
    const to = feedsFor(hkFeeds(s.settings), 'ey', s.settings).map((x) => x.id);
    expect(to).toContain('type:PUN');
    expect(to).not.toContain('type:EY');
  });
});
