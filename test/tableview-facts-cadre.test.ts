// «Αναλύσεις», rows «Στέλεχος»: the card, the duties of each service, the leave quotas and the private fields.
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_COLS, runTable, thingCols, whoList, type TableDef } from '../src/core/tableview';
import { apalLeft, quotaBalances } from '../src/core/cadre/balance';
import { cadreTally } from '../src/core/cadre/dutyTallyPeople';
import { dutyCfgOf } from '../src/core/cadre/dutyCfg';
import { colShown } from '../src/renderer/pages/tableview/model/shownCols';
import type { AppState } from '../src/shared/domain';
import { closing } from './support/closed-tables-world';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

const FROM = '2026-12-01';
let s: AppState;
let cid: string;
let bare: string;
const PRIVATE = ['987654', '6911111111', 'GR0000000000000000000000001', '01018012345', '123456789'];
const period: TableDef['period'] = { k: 'range', from: FROM, to: TODAY };

// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  const w = thingsWorld();
  const [a, b] = w.cadreList.filter((m) => m.active);
  cid = a.id;
  bare = b.id;
  s = {
    ...w,
    cadreList: w.cadreList.map((m) =>
      m.id === a.id
        ? {
            ...m,
            am: PRIVATE[0],
            phone: PRIVATE[1],
            iban: PRIVATE[2],
            amka: PRIVATE[3],
            afm: PRIVATE[4],
            eid: 'ΔΙΑΒΙΒΑΣΕΙΣ',
            religion: 'ΧΡΙΣΤΙΑΝΟΣ',
            weapon: 'Α123',
            wtype: 'M4',
            rack: 'Α1',
            wpos: '2',
            monthMax: 5,
            outOn: '2026-12-30',
            outWhy: 'ΜΕΤΑΘΕΣΗ',
            outTo: 'ΕΒΡΟΣ',
            rankNext: { rank: 'Λοχαγός', from: '2027-03-01' },
          }
        : m.id === b.id
          ? { ...m, am: '', phone: '', iban: '', amka: '', afm: '' }
          : m,
    ),
  } as AppState;
}, 60_000);

const all = () => thingCols(s, 'cadre').map((c) => c.id);

function cellsOf(id: string, cols: string[]) {
  const r = runTable(s, thingDef('cadre', cols, { period }), WHEN);
  if (!r.ok) throw new Error(r.error);
  const row = r.rows.find((x) => x.key === 'c:' + id)!;
  expect(row, 'the row of ' + id).toBeTruthy();
  return Object.fromEntries(cols.map((c, i) => [c, row.cells[i]]));
}

describe('the card', () => {
  it('says what the card says', () => {
    expect(
      cellsOf(cid, [
        'cadre.eid',
        'cadre.religion',
        'cadre.weapon',
        'cadre.wtype',
        'cadre.rack',
        'cadre.wpos',
        'cadre.monthmax',
        'cadre.outon',
        'cadre.outwhy',
        'cadre.outto',
        'cadre.ranknext',
        'cadre.ranknextfrom',
      ]),
    ).toEqual({
      'cadre.eid': 'ΔΙΑΒΙΒΑΣΕΙΣ',
      'cadre.religion': 'ΧΡΙΣΤΙΑΝΟΣ',
      'cadre.weapon': 'Α123',
      'cadre.wtype': 'M4',
      'cadre.rack': 'Α1',
      'cadre.wpos': '2',
      'cadre.monthmax': 5,
      'cadre.outon': '2026-12-30',
      'cadre.outwhy': 'ΜΕΤΑΘΕΣΗ',
      'cadre.outto': 'ΕΒΡΟΣ',
      'cadre.ranknext': 'Λοχαγός',
      'cadre.ranknextfrom': '2027-03-01',
    });
  });

  it('never shows a private value', () => {
    const has = ['am', 'phone', 'iban', 'amka', 'afm'].map((k) => 'cadre.has.' + k);
    expect(Object.values(cellsOf(cid, has))).toEqual(has.map(() => 'έχει'));
    expect(Object.values(cellsOf(bare, has))).toEqual(has.map(() => 'δεν έχει'));
    const ids = all();
    for (let i = 0; i < ids.length; i += MAX_COLS) {
      const r = runTable(s, thingDef('cadre', ids.slice(i, i + MAX_COLS), { period }), WHEN);
      if (!r.ok) throw new Error(r.error);
      const text = JSON.stringify(r);
      for (const secret of PRIVATE) expect(text).not.toContain(secret);
    }
  });

  it('says only neutral words for a ready measure', () => {
    const r = runTable(s, thingDef('cadre', ['cadre.measures'], { period }), WHEN);
    if (!r.ok) throw new Error(r.error);
    const words = r.rows.map((x) => String(x.cells[0] ?? ''));
    expect(words.some((w) => w.includes('Ευεργετικό μέτρο'))).toBe(true);
    expect(words.join()).not.toMatch(/Εγκυ|εγκυ/);
  });
});

describe('the numbers', () => {
  it('the duties of each service equal «Σύνολα περιόδου»', () => {
    const services = [...new Set(dutyCfgOf(s.settings).groups.flatMap((g) => g.services.map((v) => v.id)))];
    const ids = services.map((id) => 'cadre.svc:' + id).slice(0, MAX_COLS);
    expect(ids.length).toBeGreaterThan(0);
    const r = runTable(s, thingDef('cadre', ids, { period }), WHEN);
    if (!r.ok) throw new Error(r.error);
    const tally = cadreTally(s);
    let total = 0;
    for (const row of r.rows) {
      const person = tally.people.find((p) => 'c:' + p.key === row.key);
      const days = (person?.days || []).filter((d) => d.d >= FROM && d.d <= TODAY);
      const done = days.flatMap((d) => d.ids.flat());
      const want = ids.map((id) => done.filter((c) => c === id.slice('cadre.svc:'.length)).length);
      expect([row.key, ...row.cells]).toEqual([row.key, ...want]);
      total += want.reduce((t, n) => t + n, 0);
    }
    expect(total).toBeGreaterThan(0);
    const w = whoList(s, thingDef('cadre', [ids[0]], { period }), 'total', ids[0], WHEN);
    expect(w).toBeTruthy();
  });

  it('the leave quotas and the απαλλαγές equal the card', () => {
    const cols = ['cadre.qent:ka', 'cadre.qused:ka', 'cadre.qleft:ka', 'cadre.apal'];
    const r = runTable(s, thingDef('cadre', cols, { period }), WHEN);
    if (!r.ok) throw new Error(r.error);
    for (const row of r.rows) {
      const m = s.cadreList.find((x) => 'c:' + x.id === row.key)!;
      const b = quotaBalances(s, m.id, 2026, undefined, TODAY).find((x) => x.quota.id === 'ka')!;
      expect([row.key, ...row.cells]).toEqual([row.key, b.entitled, b.used, b.left, apalLeft(s, m, 2026, TODAY)]);
    }
  });

  it('counts the penalties', () => {
    const y = s.cadreAbs.find((a) => a.id === 'cp1')!;
    expect(cellsOf(y.cid, ['cadre.pun', 'cadre.pundays'])).toEqual({ 'cadre.pun': 1, 'cadre.pundays': 2 });
  });

  it('a table that counts the cadre takes the penalty kind', () => {
    const day: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: ['pun:ΚΡΑΤΗΣΗ'],
      count: 'cadre',
      period: { k: 'range', from: '2026-12-13', to: '2026-12-15' },
    };
    const r = runTable(s, day, WHEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => x.cells[0])).toEqual([0, 1, 1]);
  });
});

describe('closed functions', () => {
  it.each([
    ['cadre.duty', ['cadre.h24', 'cadre.noduty', 'cadre.skip', 'cadre.monthmax']],
    ['cadre.measures', ['cadre.measures']],
    ['weapons', ['cadre.weapon', 'cadre.wtype', 'cadre.rack', 'cadre.wpos']],
    ['records.leave', ['cadre.qent:ka', 'cadre.qused:ka', 'cadre.qleft:ka', 'cadre.apal']],
    ['records.pun', ['cadre.pun', 'cadre.pundays']],
    ['hkai', ['cadre.hk']],
  ] as const)('%s hides its columns', (fn, ids) => {
    const cols = thingCols(s, 'cadre').filter((c) => (ids as readonly string[]).includes(c.id));
    expect(cols.map((c) => c.id).sort()).toEqual([...ids].sort());
    expect(cols.filter((c) => colShown({ hide: closing(fn) }, c))).toEqual([]);
    expect(cols.filter((c) => !colShown({ hide: [] }, c))).toEqual([]);
  });
});
