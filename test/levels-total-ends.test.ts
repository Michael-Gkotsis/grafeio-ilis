// «Λήξεις» of a total (step 5b): the rows of the total are the rows each office finds alone, with its own lists, days of
// warning, measures and απαλλαγές; the number on an office button and the job of «Σήμερα» count the same people.
// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { endsOf } from '../src/core/ends/ends';
import { joinedEnds } from '../src/core/ends/officeEnds';
import type { EndRow } from '../src/core/ends/types';
import type { AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org';
import { endsCounts } from '../src/renderer/pages/ends/model/officeCounts';
import { readOnlyAction } from '../src/renderer/pages/ends/model/view';
import { EndsList } from '../src/renderer/pages/ends/ui/EndsList';
import { totalEndsTask } from '../src/renderer/pages/today';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { DAYS, SELF, world } from './support/joined-world';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = DAYS[6];
const KINDS = new Set<string>();

/** What only an office can have, on top of the seeded world. */
function special(s: AppState, n: number): void {
  const list = s.cadreList;
  if (n % 2) s.settings = { ...s.settings, endDays: { kinds: { leave: 20, med: 1 } } };
  if (list.length) {
    s.cadreList = list.map((c, i) => (i === 5 ? { ...c, outOn: DAYS[9], outWhy: 'ΜΕΤΑΘΕΣΗ' } : c));
    s.settings = {
      ...s.settings,
      measures: [{ id: 'own' + n, name: 'Μέτρο ' + n, length: { t: 'until' }, stops: { all: true }, warn: 3 + n }],
    } as AppState['settings'];
    s.cadreDutyOf = {
      ...s.cadreDutyOf,
      k6: { measures: [{ mid: 'own' + n, from: DAYS[0], to: DAYS[8] }] },
    } as AppState['cadreDutyOf'];
    s.cadreDuties = [
      ...(s.cadreDuties ?? []),
      { id: 'late', date: DAYS[5], svc: 'v1', cid: 'k' + n },
      { id: 'later', date: DAYS[4], svc: 'v2', cid: 'k' + (n + 1) },
    ];
  }
  s.people = s.people.map((p) =>
    p.id === 3 + n ? { ...p, moves: [{ id: 'm', dir: 'out', on: DAYS[8], why: 'ΑΠΟΛΥΣΗ', done: false }] } : p,
  ) as AppState['people'];
}

function total(seed: number) {
  const { all } = world(seed);
  for (const [i, o] of all.entries()) special(o.state, i);
  const own = all[0].state;
  return { all, joined: mergeStates(all, own.settings, { self: SELF, rules: own.rules }) };
}

/** A row without the joined ids. */
const line = (r: EndRow) =>
  [r.day, r.kind, r.item, r.what, !!r.late, r.warnDays, r.step, r.who.map((w) => w.name).sort()].join('|');

beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterAll(() => vi.restoreAllMocks());

describe('«Λήξεις» of a total', () => {
  it.each([1, 2, 3, 4, 5, 6])('seed %i: the rows of each office are its own rows', (seed) => {
    const { all, joined } = total(seed);
    const got = joinedEnds(joined, TODAY, 30);
    for (const o of all) {
      const alone = endsOf(o.state, TODAY, 30);
      for (const r of alone) KINDS.add(r.kind);
      expect(
        got
          .filter((r) => r.office?.id === o.office.id)
          .map(line)
          .sort(),
        o.office.name,
      ).toEqual(alone.map(line).sort());
    }
    expect(got.length).toBe(all.reduce((n, o) => n + endsOf(o.state, TODAY, 30).length, 0));
    expect(new Set(got.map((r) => r.key)).size).toBe(got.length);
    expect(got.map((r) => Number(!!r.late))).toEqual(got.map((r) => Number(!!r.late)).sort((a, b) => b - a));
  });

  it('the seeds reach the cadre records, not only the statuses', () => {
    for (const k of ['leave', 'med', 'pun', 'move', 'cadre', 'apal', 'measure', 'esso'])
      expect([...KINDS]).toContain(k);
  });

  it('the number on each office button is the number of its rows, as the chip «Όλα» says', () => {
    const { joined } = total(2);
    const counts = endsCounts(TODAY, 7, 'all')(joined);
    const rows = joinedEnds(joined, TODAY, 30).filter((r) => r.late || r.daysLeft <= 7);
    for (const part of joined.joined!.parts)
      expect(counts.get(part.id)).toBe(rows.filter((r) => r.office?.id === part.id).length);
  });

  it('the job of «Σήμερα» says the people of the rows of today, by kind', () => {
    const { joined } = total(3);
    const rows = joinedEnds(joined, TODAY, 0);
    const go = vi.fn();
    const [task] = totalEndsTask(rows, joined.settings, go);
    const n = rows.filter((r) => !r.late && r.daysLeft === 0).reduce((a, r) => a + r.who.length, 0);
    expect(n).toBeGreaterThan(0);
    expect(task.title.startsWith('Λήγουν σήμερα: ')).toBe(true);
    expect([...task.title.matchAll(/(?<=: |, )\d+/g)].reduce((a, m) => a + Number(m[0]), 0)).toBe(n);
    expect(task.btn).toBe('Δες τους');
    task.fn();
    expect(go).toHaveBeenCalled();
    expect(totalEndsTask(rows, { ...joined.settings, endDays: { today: 0 } }, go)).toEqual([]);
    expect(totalEndsTask([], joined.settings, go)).toEqual([]);
  });

  it('read only: the order buttons stay only for the office directly below; else the card of one man', () => {
    const one = { who: [{ id: 1, cadre: false, name: 'Α', room: null }] };
    const two = { who: [one.who[0], { ...one.who[0], id: 2 }] };
    const extend = { t: 'extend', id: 's', label: 'Παράταση…' } as never;
    const open = { t: 'go', view: 'records', label: 'Άνοιξε' } as never;
    expect(readOnlyAction(one, extend, true)).toBe(extend);
    expect(readOnlyAction(one, extend, false)).toEqual({ t: 'card', label: 'Άνοιξε' });
    expect(readOnlyAction(one, open, true)).toEqual({ t: 'card', label: 'Άνοιξε' });
    expect(readOnlyAction(two, open, true)).toBeNull();
  });

  it('a total draws its rows in parts, with the office and no «Θύμισέ μου»', () => {
    const { joined } = total(4);
    const base = joinedEnds(joined, TODAY, 30).find((r) => !r.late && r.who.length)!;
    const rows = Array.from({ length: 130 }, (_, i) => ({ ...base, key: 'k' + i }));
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const scope = { office: null, all: [{ id: 'c1' }], loading: false } as unknown as ScopeValue;
    const store = { state: joined, today: TODAY } as unknown as StoreValue;
    const nothing = () => {};
    const list = createElement(EndsList, { rows, today: TODAY, onRemind: nothing, onOpen: nothing, onCard: nothing });
    act(() =>
      root.render(
        createElement(ScopeCtx.Provider, { value: scope }, createElement(StoreCtx.Provider, { value: store }, list)),
      ),
    );
    expect(host.querySelectorAll('.ends__row')).toHaveLength(100);
    expect(host.textContent).not.toContain('Θύμισέ μου');
    expect(host.textContent).toContain(base.office!.name);
    const more = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Δείξε κι άλλες (30)')!;
    act(() => more.click());
    expect(host.querySelectorAll('.ends__row')).toHaveLength(130);
    act(() => root.unmount());
    host.remove();
  });
});
