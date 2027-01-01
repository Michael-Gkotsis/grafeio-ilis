// A date field that warns before its day: the rows of «Λήξεις», the jobs of «Σήμερα», the reader and the command.
import { describe, expect, it } from 'vitest';
import { endsOf } from '../src/core/ends/ends';
import { joinedEnds } from '../src/core/ends/officeEnds';
import type { OwnField } from '../src/core/model/ownField';
import { addDays } from '../src/core/lib/dates';
import { readOwnFields } from '../src/core/people/ownFields';
import { endKindsShown, openEnds } from '../src/renderer/shared/lib/openSide';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import type { Nav } from '../src/renderer/shared/model';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState, Cadre } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-15';
const nav = { go() {} } as unknown as Nav;
const cadre = (o: Partial<Cadre> = {}): Cadre =>
  ({ id: 'c1', rank: 'ΕΠΛΧΙΑΣ', hk: 'x', last: 'ΔΟΚΙΜΗ', first: 'Άλφα', active: true, ...o }) as Cadre;
const fld = (vals: Record<string, string>, o: Partial<OwnField> = {}): OwnField => ({
  id: 'f1',
  desk: 'main',
  name: 'Λήξη διπλώματος',
  kind: 'date',
  who: 'pc',
  warn: 14,
  vals,
  ...o,
});
const world = (fields: OwnField[], o: Partial<AppState> = {}): AppState => ({
  ...fakeState(6),
  cadreList: [cadre()],
  ownFields: fields,
  ...o,
});
const rows = (s: AppState, days = 30) => endsOf(s, TODAY, days);
const one = (day: string, o: Partial<OwnField> = {}) => rows(world([fld({ 'p:1': day }, o)]));

describe('the rows of a date field', () => {
  it('today, the first day of the warning and the day before it', () => {
    expect(one(TODAY)[0]).toMatchObject({ kind: 'own', daysLeft: 0, step: 5, late: false, warnDays: 14, plain: true });
    expect(one(TODAY)[0]).toMatchObject({ what: 'Λήξη διπλώματος', refs: [{ t: 'own', f: 'f1' }] });
    expect(one(addDays(TODAY, 14))[0].step).toBe(1);
    expect(one(addDays(TODAY, 15))[0].step).toBe(0);
    expect(one(addDays(TODAY, 31))).toEqual([]);
    expect(one(TODAY, { warn: 0 })[0].step).toBe(5);
    expect(one(addDays(TODAY, 1), { warn: 0 })[0].step).toBe(0);
  });
  it('a passed day stays late for 30 days, then goes', () => {
    expect(one(addDays(TODAY, -1))[0]).toMatchObject({ late: true, step: 5, daysLeft: -1 });
    expect(one(addDays(TODAY, -30))).toHaveLength(1);
    expect(one(addDays(TODAY, -31))).toEqual([]);
  });
  it('the same field and day is one row; two fields never share one', () => {
    const day = addDays(TODAY, 3);
    const s = world([
      fld({ 'p:1': day, 'p:2': day, 'c:c1': day }),
      fld({ 'p:1': day }, { id: 'f2', name: 'Άδεια όπλου', warn: 2 }),
    ]);
    expect(rows(s).map((r) => [r.what, r.who.length, r.warnDays])).toEqual([
      ['Άδεια όπλου', 1, 2],
      ['Λήξη διπλώματος', 3, 14],
    ]);
  });
  it('no row: no warn, hidden, wrong type, another side, out of the strength, no such day', () => {
    const day = addDays(TODAY, 3);
    const none = (f: Partial<OwnField>, vals: Record<string, string> = { 'p:1': day }) =>
      expect(rows(world([fld(vals, f)]))).toEqual([]);
    none({ warn: undefined });
    none({ hidden: true });
    none({ kind: 'text' });
    none({ who: 'c' });
    none({}, { 'p:99': day, 'c:zz': day, 'p:1': '2026-12-99', 'p:2': 'αύριο' });
    const out = world([fld({ 'p:1': day, 'c:c1': day })], { cadreList: [cadre({ active: false })] });
    out.people = out.people.map((p) => (p.id === 1 ? { ...p, active: false } : p));
    expect(rows(out)).toEqual([]);
    expect(rows(world([fld({ 'c:c1': day }, { who: 'c' })]))[0].who[0]).toMatchObject({ id: 'c1', cadre: true });
  });
  it('the switch of the kind turns it off; the number of the kind or of an item changes nothing', () => {
    const s = world([fld({ 'p:1': addDays(TODAY, 3) })]);
    const with_ = (endDays: unknown) => rows({ ...s, settings: { ...s.settings, endDays: endDays as never } });
    expect(with_({ kinds: { own: false } })).toEqual([]);
    expect(with_({ kinds: { own: 2 }, items: { own: { 'ληξη διπλωματοσ': 1 } } })[0].warnDays).toBe(14);
  });
  it('a closed side hides its people', () => {
    const day = addDays(TODAY, 3);
    const s = world([fld({ 'p:1': day, 'c:c1': day })]);
    const closed = { ...s, settings: { ...s.settings, hide: ['@2', 'people'] } };
    expect(openEnds(closed, rows(closed))[0].who.map((w) => w.cadre)).toEqual([true]);
    expect(endKindsShown(closed.settings, ['own'])).toEqual(['own']);
  });
  it('a total neither crashes nor takes a row of another office', () => {
    const s = world([fld({ 'p:1': addDays(TODAY, 3) })]);
    const joined = {
      ...s,
      ownFields: undefined,
      joined: { parts: [{ id: 'k1', name: '1ος Λόχος', slot: 0, home: { hkCols: {} } }] },
    } as unknown as AppState;
    expect(joinedEnds(joined, TODAY, 30).filter((r) => r.kind === 'own')).toEqual([]);
  });
});

describe('«Σήμερα»', () => {
  const jobs = (s: AppState) => endJobs(rows(s), s.settings, nav);
  it('today, tomorrow and late, with the name of the field', () => {
    const s = world([fld({ 'p:1': TODAY, 'p:2': addDays(TODAY, 1), 'p:3': addDays(TODAY, -2) })]);
    const [late, now, next] = jobs(s);
    expect(late).toMatchObject({ key: 'endsLate', title: 'Έληξε και θέλει απάντηση: 1', urgent: true });
    expect(late.sub).toContain('(Λήξη διπλώματος)');
    expect(now.title).toMatch(/^Λήγει σήμερα: ΔΝΕΑΣ /);
    expect(now.sub).toBe('Λήξη διπλώματος');
    expect(next.title).toBe('Λήγουν αύριο: 1');
  });
  it('a day before the warning starts gives no job', () => {
    expect(jobs(world([fld({ 'p:1': addDays(TODAY, 1) }, { warn: 0 })]))).toEqual([]);
  });
});

describe('the reader and the command', () => {
  let n = 0;
  const ctx: Ctx = { today: TODAY, newId: () => 'n' + ++n };
  const draft = (o: Record<string, unknown>): Command => ({
    t: 'saveOwnField',
    field: { desk: 'main', name: 'Λήξη', kind: 'date', who: 'p', ...o },
  });
  it('reads warn only of a date field, keeps it hidden, drops junk and leaves the rest as it was', () => {
    const f = fld({ 'p:1': TODAY }, { warn: 5, hidden: true });
    expect(readOwnFields([f])).toEqual([f]);
    for (const warn of [-1, 2.5, 366, '3', null])
      expect(readOwnFields([{ ...f, warn }])[0]).toEqual({ ...f, warn: undefined });
    expect(readOwnFields([{ ...f, kind: 'text', vals: {} }])[0].warn).toBeUndefined();
  });
  it('one command = one change of ownFields; missing keeps, null clears, another type drops it', () => {
    const start = fakeState(2);
    const made = apply(start, draft({ warn: 7 }), ctx).state;
    expect(made.ownFields?.[0].warn).toBe(7);
    // one undo: nothing but the own fields changed
    expect({ ...made, ownFields: start.ownFields }).toEqual(start);
    const id = made.ownFields![0].id;
    const save = (o: Record<string, unknown>) => apply(made, draft({ id, ...o }), ctx).state.ownFields![0];
    expect(save({}).warn).toBe(7);
    expect(save({ hidden: true }).warn).toBe(7);
    expect(save({ warn: null }).warn).toBeUndefined();
    expect(save({ kind: 'text' }).warn).toBeUndefined();
    expect(() => save({ warn: 400 })).toThrow();
    expect(apply(start, draft({}), ctx).state.ownFields![0].warn).toBeUndefined();
  });
});
