// PC.6b: «ΗΚΑΙ › Στήσιμο › Στήλες», the pure parts: the heading of a column, the numbers of a value of the app, the columns
// with no group (kept by the old card, checked, read by an older version).
// Only fake names.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiCounts } from '../src/shared/rules';
import { blocksOf } from '../src/core/model/settingsAccess';
import { hkValueCounts, hkSumCounts } from '../src/core/hkai/hkValueCounts';
import { hkStateRows } from '../src/core/hkai/hkStates';
import { absKeysOf, hkColLabel, hkColsOf, kolKeysOf } from '../src/core/people/hkRows';
import { hkColLabelS, hkColShortS, hkHeadsOf, hkInfoColsOf, withHead } from '../src/core/people/hkInfoCols';
import { fakeState } from './fixtures';

const D = '2026-10-12';
let seq = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'q' + ++seq });
const go = (s: AppState, c: Command) => run(s, c).state;
const info = (s: AppState) => hkInfoColsOf(s.settings.lists);

describe('PC.6b: headings', () => {
  it('withHead stores only what differs from the default; an empty text removes it', () => {
    expect(withHead({}, 'mag', 'Καραντίνα')).toEqual({ mag: 'Καραντίνα' });
    expect(withHead({ mag: 'Καραντίνα' }, 'mag', '  ')).toEqual({});
    expect(withHead({}, 'mag', 'μαγειρεία')).toEqual({}); // the default name, no case, no accents
    expect(withHead({}, 'nope', 'Χ')).toEqual({});
    expect(hkHeadsOf({ heads: { mag: 'Α'.repeat(60), zzz: 'Χ', yp: '' } }).mag).toHaveLength(40);
    expect(Object.keys(hkHeadsOf({ heads: { zzz: 'Χ', yp: '' } }))).toEqual([]);
  });
  it('the label with settings shows the heading; the old function is unchanged', () => {
    const s = go(fakeState(6), {
      t: 'setHkCols',
      cols: [{ name: 'Καραντίνα', grp: 'abs' }],
      heads: { mag: 'Δικό μου', sumA: 'Όλοι οι απόντες' },
    });
    expect(hkColLabelS('mag', s.settings)).toBe('Δικό μου');
    expect(hkColShortS('sumA', s.settings)).toBe('Όλοι οι απόντες');
    expect(hkColLabelS('u1', s.settings)).toBe('Καραντίνα');
    expect(hkColLabel('mag', s.settings.lists)).toBe('Μαγειρεία');
    expect(hkStateRows(s.settings).find((r) => r.key === 'mag')!.name).toBe('Δικό μου');
  });
  it('the heading goes into one command and one undo text', () => {
    const r = run(fakeState(6), { t: 'setHkCols', cols: [], heads: { ey: 'ΕΥ δικό μου' } });
    expect(r.text).toContain('επικεφαλίδα');
    expect(r.state.settings.hkai?.heads).toEqual({ ey: 'ΕΥ δικό μου' });
    expect(go(r.state, { t: 'setHkCols', cols: [], heads: {} }).settings.hkai?.heads).toBeUndefined();
  });
});

describe('PC.6b: numbers of a value of the app', () => {
  it('post, role and room count by the ΗΚΑΙ row of each person; a person with no row is not counted', () => {
    const s = fakeState(20);
    s.people[2] = { ...s.people[2], role: 'ΓΡΑΦΕΑΣ' };
    expect(hkValueCounts(s, D, { k: 'post', v: 'κψμ' })).toEqual({ Στρατιώτες: 1 });
    expect(hkValueCounts(s, D, { k: 'role', v: 'Γραφέας' })).toEqual({ Στρατιώτες: 1 });
    const room1 = s.people.filter((p) => p.room === 1).length;
    expect(Object.values(hkValueCounts(s, D, { k: 'room', v: 1 })).reduce((a, b) => a + b, 0)).toBe(room1);
    expect(hkValueCounts(s, D, { k: 'post', v: 'ΑΛΛΟ' })).toEqual({});
  });
  it('a duty of the day counts the men on its seats', () => {
    const s = fakeState(20);
    const blk = blocksOf(s.settings)[0];
    s.guards[D] = { [blk.posts[0].k]: 3 };
    expect(Object.values(hkValueCounts(s, D, { k: 'svc', v: blk.id })).reduce((a, b) => a + b, 0)).toBe(1);
    expect(hkValueCounts(s, D, { k: 'svc', v: 'zzz' })).toEqual({});
  });
  it('the sum of columns adds the cells of a row', () => {
    expect(hkSumCounts({ yp: 2, ey: 3, tim: 9 }, ['yp', 'ey'])).toBe(5);
    expect(hkSumCounts(undefined, ['yp'])).toBe(0);
  });
});

describe('PC.6b: columns with no group', () => {
  const withInfo = () =>
    go(fakeState(10), {
      t: 'setHkCols',
      cols: [{ name: 'Καραντίνα', grp: 'abs' }],
      info: [
        { name: 'Κψμ', val: { k: 'post', v: 'ΚΨΜ' } },
        { name: 'Δυο', sum: ['yp', 'u1'] },
      ],
    });
  it('are stored in lists.hkCols with grp none, key u<n>, and read by hkInfoColsOf only', () => {
    const s = withInfo();
    expect(info(s).map((x) => [x.key, x.name, x.grp])).toEqual([
      ['u2', 'Κψμ', 'none'],
      ['u3', 'Δυο', 'none'],
    ]);
    expect(hkColsOf(s.settings.lists).map((x) => x.key)).toEqual(['u1']);
  });
  it('are in no total and change no count: kolKeysOf, absKeysOf and hkaiCounts are as without them', () => {
    const plain = go(fakeState(10), { t: 'setHkCols', cols: [{ name: 'Καραντίνα', grp: 'abs' }] });
    const s = withInfo();
    expect(kolKeysOf(s.settings.lists)).toEqual(kolKeysOf(plain.settings.lists));
    expect(absKeysOf(s.settings.lists)).toEqual(absKeysOf(plain.settings.lists));
    expect(hkaiCounts(s, D)).toEqual(hkaiCounts(plain, D));
  });
  it('stay when the old card saves its own list (no info in the command), keep their keys and never reuse one', () => {
    let s = withInfo();
    s = go(s, {
      t: 'setHkCols',
      cols: [
        { key: 'u1', name: 'Καραντίνα Α', grp: 'abs' },
        { name: 'Νέα', grp: 'kol' },
      ],
    });
    expect(info(s).map((x) => x.key)).toEqual(['u2', 'u3']);
    expect(hkColsOf(s.settings.lists).map((x) => x.key)).toEqual(['u1', 'u4']);
  });
  it('a sum loses a deleted column; with none left it goes', () => {
    let s = withInfo();
    s = go(s, { t: 'setHkCols', cols: [] });
    expect(info(s).map((x) => [x.name, x.sum])).toEqual([
      ['Κψμ', undefined],
      ['Δυο', ['yp']],
    ]);
  });
  it('the check says why in Greek', () => {
    const s = fakeState(6);
    const bad = (info: unknown[]) => () => run(s, { t: 'setHkCols', cols: [], info: info as never });
    expect(bad([{ name: ' ', val: { k: 'outs' } }])).toThrow('όνομα');
    expect(bad([{ name: 'Α', sum: ['yp'] }])).toThrow('δύο');
    expect(bad([{ name: 'Α', val: { k: 'outs' }, sum: ['yp', 'ey'] }])).toThrow('έχει και τιμή');
    expect(bad([{ name: 'Α', sum: ['yp', 'zzz'] }])).toThrow('δεν υπάρχει');
    expect(bad([{ name: 'Μαγειρεία', val: { k: 'outs' } }])).toThrow('Υπάρχει ήδη');
    expect(bad([{ name: 'Α', val: { k: 'room', v: 0 } }])).toThrow('τιμή');
    expect(bad(Array.from({ length: 6 }, (_, i) => ({ name: 'Σ' + i, val: { k: 'outs' } })))).toThrow('Το πολύ');
  });
  it('an older version drops them: its reader keeps only kol and abs columns', () => {
    const s = withInfo();
    const oldReader = (l: { hkCols?: { grp: string }[] }) =>
      (l.hkCols || []).filter((x) => x.grp === 'kol' || x.grp === 'abs');
    expect(oldReader(s.settings.lists as never)).toHaveLength(1);
  });
});
