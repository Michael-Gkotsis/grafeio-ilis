// The rules behind a table of records on the screens of «Έντυπα»: the words of each thing, the choices of «Ποιους
// αφορά» (no record twice), the switch of a table to records and back, the order and the «first n», and what an older
// version writes for such a form.
import { describe, expect, it } from 'vitest';
import { defaultPick } from '../src/core/reports/picks';
import { blankBuild } from '../src/core/reports/presets';
import { COVERED, offerGroups } from '../src/core/reports/recOffer';
import { readRec } from '../src/core/reports/recShape';
import { setTable, type FormParts } from '../src/core/reports/recTable';
import { goingSay, takenSay, countWords, whichStep, whichWords } from '../src/core/tableview/things/words';
import { THINGS } from '../src/core/tableview/things/catalogue';
import type { ThingKey } from '../src/core/tableview/types';
import { rowsSay } from '../src/core/reports/kinds';
import { offeredThings } from '../src/renderer/shared/lib/thingsOffered';
import { withFirst, withSort, withThen, withWho } from '../src/renderer/pages/reports/model/recConds';
import { body, built, emptyForm, filled } from './support/rec-paper';
import { thingsWorld } from './support/tableview-things-world';

const ALL = Object.keys(THINGS) as ThingKey[];
const start = (): FormParts => ({ r: emptyForm('people'), build: blankBuild() });
const withMore = (): FormParts => ({
  r: emptyForm('people', { more: [{ id: 't2', kind: 'cadre', pick: defaultPick(), sort: 'name', head: 1, cols: [] }] }),
  build: {
    ...blankBuild(),
    more: [{ id: 't2', title: '', kind: 'cadre', cols: [{ f: 'rank', h: 'ΒΑΘΜΟΣ', w: 'auto' }] }],
  },
});

describe('the words of a thing', () => {
  it('agree with its gender and its number', () => {
    expect(countWords('vehicle', 6)).toBe('6 οχήματα');
    expect(countWords('vehicle', 1)).toBe('1 όχημα');
    expect(whichWords('req')).toBe('Ποιες αιτήσεις');
    expect(whichStep('vehicle')).toBe('Ποια μπαίνουν');
    expect(goingSay('vehicle', 6)).toBe('Μπαίνουν 6 οχήματα');
    expect(takenSay('req')).toBe('Όλες οι αιτήσεις');
    expect(takenSay('req', 3)).toBe('Οι πρώτες 3 αιτήσεις');
    expect(rowsSay({ kind: 'blank', rec: { v: 1, of: 'vehicle', period: { k: 'month' } } }, 6)).toBe('6 οχήματα');
  });
  it('are there for every thing, and never «Κενός πίνακας»', () => {
    for (const of of ALL)
      for (const text of [countWords(of, 2), whichWords(of), goingSay(of, 2), takenSay(of)]) {
        expect(text).not.toContain('undefined');
        expect(text).not.toContain('Κενός');
      }
  });
});

describe('the choices of «Ποιους αφορά»', () => {
  const kinds = ['people', 'cadre', 'status', 'duty', 'weapon', 'wmove', 'blank'] as const;
  const ofs = (current?: ThingKey) =>
    offerGroups(kinds, ALL, current).flatMap((g) => g.items.flatMap((x) => (x.of ? [x.of] : [])));
  it('offer no thing that a kind of list already gives, and every other thing once', () => {
    const things = ofs();
    expect(new Set(things).size).toBe(things.length);
    expect([...things, ...Object.keys(COVERED)].sort()).toEqual([...ALL].sort());
  });
  it('keep the thing of the open table, also a covered one', () => {
    expect(ofs('seat')).toContain('seat');
  });
  it('leave out a group with no choice, and name the duties only when a choice is about them', () => {
    expect(offerGroups(['blank'], []).map((g) => g.title)).toEqual(['Υλικό και γραφείο']);
    expect(offerGroups(['status'], []).map((g) => g.title)).toEqual(['Καταστάσεις']);
    expect(offerGroups(['status', 'duty'], []).map((g) => g.title)).toEqual(['Καταστάσεις και υπηρεσίες']);
  });
});

describe('a closed function', () => {
  it('offers none of its things; the one the form already has stays', () => {
    const s = thingsWorld();
    const shut = { ...s, settings: { ...s.settings, hide: ['weapons', '@2'] } };
    expect(offeredThings(s)).toContain('weapon');
    expect(offeredThings(shut)).not.toContain('weapon');
    expect(offeredThings(shut)).not.toContain('wmove');
    expect(offeredThings(shut, 'weapon')).toContain('weapon');
  });
});

describe('a table becomes a table of records, and a list again', () => {
  const s = thingsWorld();
  it('keeps the kind «blank», takes the first columns and a title', () => {
    const { r, build } = setTable(s, start(), 0, { of: 'vehicle' });
    expect(r.kind).toBe('blank');
    expect(readRec(r.rec)).toEqual(r.rec);
    expect(r.rec?.of).toBe('vehicle');
    expect(build.title).toBe('ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ');
    expect(build.cols.map((c) => c.h)[1]).toBe('ΠΙΝΑΚΙΔΑ');
    expect(build.cols.length).toBeGreaterThan(2);
    expect(setTable(s, { r, build }, 0, { of: 'req' }).build.title).toBe('ΚΑΤΑΣΤΑΣΗ ΑΙΤΗΣΕΩΝ');
  });
  it('leaves a title of the user', () => {
    const own = { ...start(), build: { ...blankBuild(), title: 'ΔΙΚΟΣ ΜΟΥ' } };
    expect(setTable(s, own, 0, { of: 'vehicle' }).build.title).toBe('ΔΙΚΟΣ ΜΟΥ');
  });
  it('drops `rec` and its columns on the way back', () => {
    const made = setTable(s, start(), 0, { of: 'vehicle' });
    const { r, build } = setTable(s, made, 0, { kind: 'people' });
    expect(r.kind).toBe('people');
    expect('rec' in r).toBe(false);
    expect(build.cols.some((c) => c.f.startsWith('x:'))).toBe(false);
    expect(build.title).toBe('ΚΑΤΑΣΤΑΣΗ');
  });
  it('works on a table 2, 3… and leaves the first one alone', () => {
    const from = withMore();
    const made = setTable(s, from, 1, { of: 'req' });
    expect(made.r.kind).toBe('people');
    expect(made.r.more?.[0].rec?.of).toBe('req');
    expect(made.build.more?.[0].cols.some((c) => c.f.startsWith('x:'))).toBe(true);
    const back = setTable(s, made, 1, { kind: 'cadre' });
    expect(back.r.more?.[0].rec).toBeUndefined();
    expect(back.build.more?.[0].cols.some((c) => c.f.startsWith('x:'))).toBe(false);
  });
});

describe('order, «first n» and conditions', () => {
  const rec = { v: 1 as const, of: 'vehicle' as const, period: { k: 'month' as const } };
  it('store a key only when it says something', () => {
    const sorted = withThen(withSort(rec, { col: 'veh.km', dir: 'down' }), { col: 'veh.type', dir: 'up' });
    expect(sorted.sort?.col).toBe('veh.km');
    expect(sorted.then?.col).toBe('veh.type');
    expect(withSort(sorted, { col: 'veh.type', dir: 'up' }).then).toBeUndefined();
    expect(withSort(sorted, undefined)).toEqual(rec);
    expect(withFirst(rec, 3).n).toBe(3);
    expect(withFirst(withFirst(rec, 3), 0)).toEqual(rec);
    expect(withWho(withWho(rec, [[{ f: 'veh.km', op: 'yes' }]]), [])).toEqual(rec);
  });
});

describe('an older version', () => {
  it('writes the headings and an empty row for a form the screen made', async () => {
    const s = thingsWorld();
    const made = setTable(s, start(), 0, { of: 'vehicle' });
    const { r, tpl } = await built(s, made.build.cols, made.r, { title: made.build.title });
    const heads = made.build.cols.map((c) => c.h);
    const now = await filled(s, tpl, r);
    expect(body(now.grid, heads, 1)[0][1]).toBeTruthy();
    const { rec: _gone, ...old } = r;
    const p = await filled(s, tpl, old);
    expect(
      body(p.grid, heads, 1)[0]
        .slice(1)
        .every((v) => v === null || v === ''),
    ).toBe(true);
  });
});
