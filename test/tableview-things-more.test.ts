// «Αναλύσεις»: the tables of requests, strength moves, «Λήξεις» and notes, and the wider status table.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  mergeAnswers,
  officeDef,
  readDef,
  runTable,
  thingCols,
  THINGS,
  type TableAnswer,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { readViews } from '../src/core/tableview/savedView';
import { endsOf } from '../src/core/ends/ends';
import { moveItems } from '../src/core/people/moveItems';
import { phaseCounts } from '../src/renderer/widgets/moves-list/model/view';
import { skipKinds, thingShown } from '../src/renderer/pages/tableview/model/shownCols';
import { addDays, dayOrd } from '../src/core/lib/dates';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  s = thingsWorld();
}, 60_000);

const YEAR: Partial<TableDef> = { period: { k: 'range', from: '2026-01-01', to: '2026-12-31' } };
const DEC: Partial<TableDef> = { period: { k: 'range', from: '2026-12-01', to: '2026-12-31' } };

const run = (def: TableDef, state: AppState = s, when = WHEN): TableAnswer => {
  const r = runTable(state, def, when);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const items = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const table = (of: ThingKey, cols: string[], more: Partial<TableDef> = YEAR, state: AppState = s) =>
  items(run(thingDef(of, cols, more), state));
const row = (of: ThingKey, key: string, cols: string[], more: Partial<TableDef> = YEAR) =>
  table(of, cols, more).find((r) => r.key === key)?.cells;

describe('«Αίτηση»', () => {
  it('has one record for each request of the period, with its facts', () => {
    const r = s.requests[0];
    const cells = row('req', 'req:' + r.id, [
      'req.day',
      'req.kind',
      'req.leave',
      'req.days',
      'req.answer',
      'req.became',
    ]);
    expect(cells).toEqual([r.date, 'Άδεια', 'Κανονική', 3, 'Εγκρίθηκε', 1]);
    expect(table('req', ['req.day']).length).toBe(s.requests.length);
    expect(table('req', ['req.day'], { period: { k: 'range', from: r.date, to: r.date } }).map((x) => x.key)).toEqual(
      s.requests.filter((x) => x.date === r.date).map((x) => 'req:' + x.id),
    );
  });
});

describe('«Κίνηση δύναμης»', () => {
  it('gives the phases of the tab «Κινήσεις»', () => {
    const recs = table('smove', ['smove.phase', 'smove.what'], {
      period: { k: 'range', from: '2026-10-01', to: '2027-03-31' },
    });
    const count = (p: string) => recs.filter((r) => r.cells[0] === p).length;
    const want = phaseCounts(moveItems(s, TODAY));
    expect([count('Τώρα'), count('Μελλοντική'), count('Έληξε')]).toEqual([want.now, want.next, want.past]);
    expect(want.now + want.next).toBeGreaterThan(2);
  });

  it('has the facts of a secondment and of a planned move', () => {
    const cols = ['smove.what', 'smove.where', 'smove.from', 'smove.to', 'smove.days', 'smove.inside', 'smove.planned'];
    expect(row('smove', 'saps1', cols, DEC)).toEqual(['Απόσπαση', '2Η ΜΟΙΡΑ', '2026-12-10', '2026-12-20', 11, 11, 0]);
    const p = s.people.find((x) => x.moves?.some((m) => m.id === 'mv1'))!;
    const move = ['smove.what', 'smove.where', 'smove.hour', 'smove.planned', 'smove.side', 'smove.to'];
    expect(row('smove', 'm' + p.id + '|mv1', move, DEC)).toEqual([
      'ΜΕΤΑΘΕΣΗ',
      'ΕΒΡΟΣ',
      '08:00',
      1,
      'Φεύγει από τη δύναμη',
      null,
    ]);
  });

  it('keeps a move to its day', () => {
    const keys = (from: string, to: string) =>
      table('smove', ['smove.what'], { period: { k: 'range', from, to } }).map((r) => r.key);
    expect(keys('2026-12-28', '2026-12-28').some((k) => k.endsWith('|mv1'))).toBe(true);
    expect(keys('2026-12-27', '2026-12-27').some((k) => k.endsWith('|mv1'))).toBe(false);
  });
});

describe('«Λήξη»', () => {
  const people = (rows: ReturnType<typeof endsOf>) => rows.reduce((t, r) => t + Math.max(1, r.who.length), 0);

  it('has one record for each person of the rows of «Λήξεις», from today on', () => {
    for (const ahead of [0, 7, 30]) {
      const to = addDays(TODAY, ahead);
      const recs = table('end', ['end.day', 'end.what'], { period: { k: 'range', from: TODAY, to } });
      expect(recs.length).toBe(people(endsOf(s, TODAY, ahead)));
    }
    expect(people(endsOf(s, TODAY, 30))).toBeGreaterThan(0);
  });

  it('has nothing of the past, and the late ones only with today', () => {
    const past = { period: { k: 'range' as const, from: '2026-11-01', to: addDays(TODAY, -1) } };
    expect(table('end', ['end.day'], past)).toEqual([]);
    const later = { period: { k: 'range' as const, from: addDays(TODAY, 1), to: addDays(TODAY, 30) } };
    const recs = table('end', ['end.day', 'end.late'], later);
    expect(recs.every((r) => String(r.cells[0]) > TODAY && r.cells[1] === 0)).toBe(true);
    const all = table('end', ['end.left', 'end.day'], {
      period: { k: 'range', from: TODAY, to: addDays(TODAY, 30) },
    });
    for (const r of all) expect(r.cells[0]).toBe(dayOrd(String(r.cells[1])) - dayOrd(TODAY));
  });

  it('says nothing about a ready measure', () => {
    expect(JSON.stringify(run(thingDef('end', ['end.what', 'end.kind'], YEAR)))).not.toContain('Εγκυμοσύνη');
  });
});

describe('«Σημείωση»', () => {
  it('has the notes of the period and, with today, every open one', () => {
    const keys = (from: string, to: string) =>
      table('note', ['note.at'], { period: { k: 'range', from, to } }).map((r) => r.key);
    expect(keys(TODAY, TODAY)).toEqual(['note:n1', 'note:n2']);
    expect(keys('2026-12-01', '2026-12-05')).toEqual(['note:n3']);
    expect(keys('2026-10-01', '2026-10-01')).toEqual(['note:n2']);
  });

  it('has the facts of a note', () => {
    const cols = ['note.text', 'note.people', 'note.rem', 'note.remAt', 'note.due', 'note.star', 'note.open'];
    expect(row('note', 'note:n1', cols, DEC)).toEqual(['ΝΑ ΡΩΤΗΣΩ ΤΟΝ ΙΑΤΡΟ', 1, '2026-12-14', '08:00', 1, 1, 1]);
    expect(row('note', 'note:n3', ['note.open', 'note.done', 'note.who'], DEC)).toEqual([0, '2026-12-04', null]);
  });
});

describe('the wider table of «Κατάσταση»', () => {
  it('keeps the old columns first and adds the facts of the record', () => {
    const cols = ['status.to', 'status.note', 'status.out', 'status.early'];
    expect(row('status', 's:aps1', cols, DEC)).toEqual(['2026-12-20', '2Η ΜΟΙΡΑ', null, 0]);
    expect(row('status', 'r:' + s.requests[0].id, ['status.note', 'status.early'])).toEqual([null, null]);
  });
});

describe('every thing', () => {
  it('has each column id once', () => {
    for (const of of Object.keys(THINGS) as ThingKey[]) {
      const ids = thingCols(s, of).map((c) => c.id);
      expect([of, ids.length - new Set(ids).size]).toEqual([of, 0]);
    }
  });
});

describe('a closed function', () => {
  const hide = (id: string) => ({ settings: { hide: [id] } }).settings;

  it('offers no table of it', () => {
    expect([thingShown(hide('records.req'), 'req'), thingShown(hide('records.kin'), 'smove')]).toEqual([false, false]);
    expect([thingShown(hide('ends'), 'end'), thingShown(hide('notes'), 'note')]).toEqual([false, false]);
  });

  it('leaves its records out of «Λήξεις»', () => {
    const def = thingDef('end', ['end.kind'], YEAR);
    const kinds = (st: { hide: string[] }) =>
      new Set(items(run(def, s, { ...WHEN, ...skipKinds(st) })).map((r) => r.cells[0]));
    expect(kinds({ hide: [] }).has('Άδεια')).toBe(true);
    expect(kinds({ hide: ['records.leave'] }).has('Άδεια')).toBe(false);
  });
});

describe('«Όλη η Μονάδα» and saved views', () => {
  const KINDS: ThingKey[] = ['req', 'smove', 'end', 'note'];

  it.each(KINDS)('%s: each office is asked alone and the lists join', (of) => {
    const def = thingDef(
      of,
      [of === 'note' ? 'note.open' : of === 'req' ? 'req.waiting' : of + '.' + (of === 'end' ? 'late' : 'open')],
      DEC,
    );
    const one = run(officeDef(def, 'a'));
    const parts = ['a', 'b'].map((id) => ({ id, name: id, day: TODAY, answer: run(officeDef(def, id)) }));
    const both = mergeAnswers(def, thingCols(s, of), parts, { from: TODAY, to: TODAY, ref: TODAY });
    expect(items(both).length).toBe(2 * items(one).length);
    expect(items(one).length).toBeGreaterThan(0);
  });

  it.each(KINDS)('%s: a saved view reads back', (of) => {
    const def = thingDef(of, [of + '.' + (of === 'note' ? 'at' : of === 'req' ? 'day' : 'from')], DEC);
    expect(readDef(def).ok).toBe(true);
    const views = readViews([{ id: 'v1', name: 'Δοκιμή', def, at: TODAY, share: 'mine' }]);
    expect(views.map((v) => (v.def as TableDef).row)).toEqual([{ by: 'thing', of }]);
  });

  it('a kind that does not exist is still a Greek error', () => {
    const r = readDef({ ...thingDef('req', ['req.day']), row: { by: 'thing', of: 'nothing' } });
    expect(r.ok === false && r.error).toMatch(/[α-ω]/);
  });
});
