// Finding people by «Δικά μου πεδία»: the search, the filter key, its choices, the sort of a column and the pref.
import { describe, expect, it } from 'vitest';
import type { OwnField } from '../src/core/model/ownField';
import type { Cadre, Person } from '../src/shared/domain';
import { cadreSearch } from '../src/shared/cadre';
import { rosterMatch, type RosterFilter } from '../src/shared/rosterLists';
import { ownCompare, ownFilterGroups, ownFilterText, ownMatch } from '../src/core/people/ownFilter';
import { nextWas } from '../src/core/people/ownChoice';
import { readOwnFields } from '../src/core/people/ownFields';
import { ownHit, ownWords } from '../src/core/people/ownSearch';
import { ownSearchHit, searchPeople } from '../src/renderer/entities/person';
import { findCadre } from '../src/renderer/app/usePaletteItems';
import { cadreFindOf, matchCadre } from '../src/renderer/pages/cadre/model/cadreFind';
import { calFindOf, findOn } from '../src/renderer/pages/people/model/calFind';
import { colsOf, gridOf, passesFilter, sortRows } from '../src/renderer/pages/people/model/view';
import { gridOwn } from '../src/renderer/pages/cadre/model/useCadreOwn';
import { GRID } from '../src/renderer/pages/cadre/model/view';
import { ownColsOf, withOwnCols } from '../src/renderer/shared/lib/ownColPrefs';

const fld = (id: string, name: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...o,
});
const person = (id: number, last: string): Person =>
  ({ id, last, first: 'Α', father: '', asm: '', active: true, rank: '', room: 1 }) as Person;
const cadre = (id: string, last: string): Cadre => ({ id, last, first: 'Β', active: true, rank: '' }) as Cadre;

const job = fld('f1', 'Επάγγελμα', { vals: { 'p:1': 'Ηλεκτρολόγος', 'p:2': 'Μάγειρας', 'c:a': 'Υδραυλικός' } });
const langs = fld('f2', 'Γλώσσες', {
  as: 'many',
  items: ['Αγγλικά', 'Γαλλικά'],
  vals: { 'p:1': 'Γαλλικά, Αγγλικά', 'p:3': 'Αγγλικά' },
});
const shoes = fld('f3', 'Παπούτσια', { as: 'num', vals: { 'p:1': '44', 'p:2': '9' } });
const car = fld('f4', 'Δίπλωμα', { kind: 'yes', vals: { 'p:1': '1', 'p:2': '0' } });
const when = fld('f5', 'Ημέρα', { kind: 'date', vals: { 'p:1': '2026-02-01', 'p:2': '2025-12-31' } });
const gone = fld('f6', 'Κρυφό', { hidden: true, vals: { 'p:1': 'ΜΥΣΤΙΚΟ' } });
const own = [job, langs, shoes, car, when, gone];
const people = [person(1, 'Δοκιμής'), person(2, 'Ηλεκτρίδης'), person(3, 'Ζήτα')];
const ids = (list: { id: number | string }[]) => list.map((x) => x.id);

describe('search', () => {
  it('finds by text and list values, not by numbers, dates, yes or hidden fields; names come first', () => {
    expect(ids(searchPeople(people, 'ηλεκτρ', undefined, own))).toEqual([2, 1]);
    expect(ids(searchPeople(people, 'γαλλικα', undefined, own))).toEqual([1]);
    expect(ids(searchPeople(people, 'δοκιμ μαγειρ', undefined, own))).toEqual([]);
    for (const q of ['44', 'ναι', '2026', 'μυστικο']) expect(searchPeople(people, q, undefined, own)).toEqual([]);
    expect(ids(searchPeople(people, 'ηλεκτρ'))).toEqual([2]);
  });

  it('builds the words once for each list of fields, and again for a new one', () => {
    const words = ownWords(own, 'p');
    expect(ownWords(own, 'p')).toBe(words);
    const next = [{ ...job, vals: { 'p:3': 'Ξυλουργός' } }, ...own.slice(1)];
    expect(ownWords(next, 'p')).not.toBe(words);
    expect(ids(searchPeople(people, 'ξυλουργ', undefined, next))).toEqual([3]);
  });

  it('says which field matched only when the card did not', () => {
    expect(ownSearchHit(people[0], 'ηλεκτρ', undefined, own)).toBe('Επάγγελμα: Ηλεκτρολόγος');
    expect(ownSearchHit(people[1], 'ηλεκτρ', undefined, own)).toBe('');
    expect(ownHit(own, 'p:1', ['ΑΓΝΩΣΤΟ'])).toBe('');
  });

  it('searches the στελέχη, also for Ctrl+K', () => {
    const list = [cadre('a', 'Κάπα'), cadre('b', 'Υδραίος')];
    expect(cadreSearch(list[0], 'υδραυλ', own)).toBe(true);
    expect(cadreSearch(list[0], 'υδραυλ')).toBe(false);
    expect(ids(findCadre(list, 'ΥΔΡΑ', own))).toEqual(['b', 'a']);
  });

  it('indexes 300 people with 30 fields fast', () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      fld('m' + i, 'Πεδίο ' + i, {
        vals: Object.fromEntries(Array.from({ length: 300 }, (_, p) => ['p:' + p, 'τιμή ' + i + ' ' + p])),
      }),
    );
    const t = performance.now();
    ownWords(many, 'p');
    const ms = performance.now() - t;
    console.log(`own words of 300 × 30: ${ms.toFixed(1)} ms`);
    expect(ownWords(many, 'p').size).toBe(300);
  });
});

describe('filters', () => {
  const pass = (key: string) => ids(people.filter((p) => ownMatch(own, key, 'p:' + p.id)));

  it('matches a choice, yes, no, with and without a value', () => {
    expect(pass('own:f2:=ΑΓΓΛΙΚΑ')).toEqual([1, 3]);
    expect(pass('own:f2:=ΓΑΛΛΙΚΑ')).toEqual([1]);
    expect(pass('own:f4:yes')).toEqual([1]);
    expect(pass('own:f4:no')).toEqual([2]);
    expect(pass('own:f3:has')).toEqual([1, 2]);
    expect(pass('own:f3:none')).toEqual([3]);
  });

  it('a gone or hidden field matches nobody, and says so', () => {
    expect(pass('own:zz:none')).toEqual([]);
    expect(pass('own:f6:has')).toEqual([]);
    expect(ownFilterText(own, 'own:f6:has', 'p')).toBe('Δικό μου πεδίο που δεν υπάρχει πια');
    expect(ownFilterText(own, 'own:f2:=ΑΓΓΛΙΚΑ', 'p')).toBe('Γλώσσες: Αγγλικά');
    expect(ownFilterText(own, 'own:f4:no', 'p')).toBe('Δίπλωμα: Όχι');
  });

  it('a saved list uses the same rule, and never shows men out of strength', () => {
    const key = 'own:f1:has' as RosterFilter;
    expect(rosterMatch(key, people[0], [], undefined, own)).toBe(true);
    expect(rosterMatch(key, people[0], [])).toBe(false);
    expect(rosterMatch(key, { ...people[0], active: false }, [], undefined, own)).toBe(false);
    expect(passesFilter(people[2], 'own:f1:none', [], undefined, undefined, own)).toBe(true);
  });

  it('a list saved on the old name of a choice finds the same men after a rename, also after two', () => {
    const was1 = nextWas(undefined, ['Άριστα Αγγλικά'], new Map([['Αγγλικά', 'Άριστα Αγγλικά']]));
    const was2 = nextWas(was1, ['Αγγλικά C2'], new Map([['Άριστα Αγγλικά', 'Αγγλικά C2']]));
    const f = readOwnFields([{ ...langs, items: ['Αγγλικά C2'], was: was2, vals: { 'p:1': 'Αγγλικά C2' } }]);
    expect(ownMatch(f, 'own:f2:=ΑΓΓΛΙΚΑ', 'p:1')).toBe(true);
    expect(ownMatch(f, 'own:f2:=ΑΡΙΣΤΑ ΑΓΓΛΙΚΑ', 'p:1')).toBe(true);
    expect(ownFilterText(f, 'own:f2:=ΑΓΓΛΙΚΑ', 'p')).toBe('Γλώσσες: Αγγλικά C2');
    // the old name is a choice again: it means itself
    expect(nextWas(was2, ['Αγγλικά', 'Αγγλικά C2'], new Map())).toEqual({ 'ΑΡΙΣΤΑ ΑΓΓΛΙΚΑ': 'Αγγλικά C2' });
    expect(nextWas(was2, ['Γαλλικά'], new Map())).toBeUndefined();
  });

  it('offers the choices somebody has, with counts; no values = no select', () => {
    const keys = people.map((p) => 'p:' + p.id);
    const [g] = ownFilterGroups([langs], keys);
    expect(g.options.map((o) => [o.label, o.n])).toEqual([
      ['Αγγλικά', 2],
      ['Γαλλικά', 1],
      ['Με τιμή', 2],
      ['Χωρίς τιμή', 1],
    ]);
    expect(ownFilterGroups([car], keys)[0].options.map((o) => o.label)).toEqual([
      'Ναι',
      'Όχι',
      'Με τιμή',
      'Χωρίς τιμή',
    ]);
    expect(ownFilterGroups([fld('x', 'Άδειο')], keys)).toEqual([]);
  });

  it('the calendars keep their key in route params', () => {
    expect(calFindOf({ calown: 'own:f4:yes' }).own).toBe('own:f4:yes');
    expect(findOn(calFindOf({ calown: 'own:f4:yes' }))).toBe(true);
    expect(calFindOf({ calown: 'junk' })).not.toHaveProperty('own');
    const find = cadreFindOf({ cown: 'own:f1:has' });
    const ctx = { settings: {} as never, cadreDutyOf: {}, ownFields: own };
    expect(matchCadre(cadre('a', 'Κάπα'), find, ctx)).toBe(true);
    expect(matchCadre(cadre('b', 'Υδραίος'), find, ctx)).toBe(false);
  });
});

describe('columns', () => {
  it('sort by number and by date, empty last both ways', () => {
    const order = (id: string, dir: number) => ids(sortRows(people, { k: 'own:' + id, dir }, false, undefined, own));
    expect(order('f3', 1)).toEqual([2, 1, 3]);
    expect(order('f3', -1)).toEqual([1, 2, 3]);
    expect(order('f5', 1)).toEqual([2, 1, 3]);
    expect(order('f5', -1)).toEqual([1, 2, 3]);
    expect(ownCompare(job, 'p:3', 'p:9', 1)).toBe(0);
  });

  it('go after «Ρόλος», widen the table, and change nothing when none is chosen', () => {
    const cols = colsOf(false, false, false, false, undefined, [], [['own:f1', 'Επάγγελμα']]).map(([k]) => k);
    expect(cols.slice(cols.indexOf('role'), cols.indexOf('role') + 3)).toEqual(['role', 'own:f1', 'si']);
    expect(gridOf(true, false, false, false, false, false, [], [['own:f1', 'x']])[1]).toBe(gridOf(true, false)[1] + 80);
    expect(colsOf(false, false, false, false, undefined, [], [])).toEqual(colsOf(false));
    const { grid, minWidth } = gridOwn(GRID, 2);
    expect(grid).toContain('minmax(56px,.6fr) minmax(90px,1fr) minmax(90px,1fr) minmax(110px,1.4fr)');
    expect(minWidth).toBe(gridOwn(GRID, 0).minWidth + 180);
  });

  it('keeps at most 3 per PC and the ids of other offices', () => {
    expect(ownColsOf({ p: ['f3', 'zz', 'f1', 'f2', 'f4'] }, 'p', ['f1', 'f2', 'f3', 'f4'])).toEqual(['f1', 'f2', 'f3']);
    expect(ownColsOf(undefined, 'c', ['f1'])).toEqual([]);
    expect(ownColsOf({ p: 'junk' }, 'p', ['f1'])).toEqual([]);
    expect(withOwnCols({ p: ['other', 'f1'], c: ['f2'] }, 'p', ['f3'], ['f1', 'f3'])).toEqual({
      p: ['f3', 'other'],
      c: ['f2'],
    });
  });
});
