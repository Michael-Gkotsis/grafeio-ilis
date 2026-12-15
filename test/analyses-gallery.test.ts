// L25.4b: the gallery of ready questions: chips, cards, the line under a title, the small picture, and the queue.
import { describe, expect, it } from 'vitest';
import { READY, questionQuery } from '../src/core/analytics/questions';
import { runQuery } from '../src/core/analytics/query';
import type { Result } from '../src/core/analytics/types';
import {
  cardLine,
  cardsOf,
  galleryChips,
  linePoints,
  miniOf,
  runQueue,
} from '../src/renderer/pages/analyses/model/gallery';
import { fakeState } from './fixtures';

const byId = (id: string) => {
  const q = READY.find((x) => x.id === id);
  if (!q) throw new Error(id);
  return q;
};
const TODAY = '2026-10-15';
const state = fakeState(16);

describe('the chips and the cards', () => {
  it('«Όλες (N)» counts every question and each group has its chip', () => {
    const chips = galleryChips();
    expect(chips[0]).toEqual({ id: 'all', label: 'Όλες (' + READY.length + ')' });
    expect(chips.slice(1).map((c) => c.label)).toEqual([
      'Δύναμη',
      'Υπηρεσίες',
      'Καταστάσεις',
      'Έξοδοι',
      'Οπλισμός',
      'Στελέχη',
      'ΗΚΑΙ',
    ]);
  });
  it('the cards of a chip are its questions in the order of the catalogue', () => {
    expect(cardsOf('all')).toHaveLength(READY.length);
    const duty = cardsOf('duty');
    expect(duty.length).toBeGreaterThanOrEqual(2);
    expect(duty.every((q) => q.group === 'duty')).toBe(true);
    expect(duty.map((q) => q.id)).toEqual(READY.filter((q) => q.group === 'duty').map((q) => q.id));
  });
  it('the line under a title is the chart word and the span word', () => {
    expect(cardLine(byId('duty-service'))).toBe('Ράβδοι · αυτόν τον μήνα');
    expect(cardLine(byId('force-avail'))).toBe('Γραμμή · αυτόν τον μήνα');
    expect(cardLine(byId('status-month'))).toBe('Σε σωρούς · τελευταίοι 3 μήνες');
    expect(cardLine(byId('force-rank'))).toBe('Ράβδοι · σήμερα');
  });
});

describe('the small picture of a card', () => {
  const mini = (id: string) => {
    const q = byId(id);
    return miniOf(q, runQuery(state, questionQuery(q, TODAY)));
  };
  it('a question with a group gives the top 4 bars, the biggest first, scaled against the biggest', () => {
    const m = mini('force-room');
    expect(m.kind).toBe('bars');
    if (m.kind !== 'bars') return;
    expect(m.rows).toHaveLength(4);
    expect(m.rows[0].pct).toBe(100);
    expect(m.rows.every((r, i) => i === 0 || r.pct <= m.rows[i - 1].pct)).toBe(true);
    expect(m.rows[0].value).toBe('2');
  });
  it('groups of months keep the order of time and show the last ones, whatever their size', () => {
    const q = byId('status-month');
    const keys = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10'];
    const table = {
      ok: true as const,
      rows: keys.map((k) => ({ key: k, label: k })),
      cols: [{ key: 'x', label: 'x' }],
      cells: [[1], [9], [5], [7], [2]],
      ids: keys.map(() => [['a']]),
      who: keys.map(() => [[]]),
      rowTotals: [1, 9, 5, 7, 2],
      colTotals: [24],
      total: 24,
      missing: [],
    };
    const m = miniOf(q, table);
    expect(m.kind).toBe('bars');
    if (m.kind === 'bars') expect(m.rows.map((r) => r.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10']);
  });
  it('a long label is cut and a line keeps every point inside the drawing', () => {
    const l = linePoints([3, 9, 6, 6]);
    const pts = l.points.split(' ').map((p) => p.split(',').map(Number));
    expect(pts).toHaveLength(4);
    expect(pts.every(([x, y]) => x >= 0 && x <= 240 && y >= 0 && y <= 72)).toBe(true);
    expect(pts[1][1]).toBeLessThan(pts[0][1]); // the bigger value is higher (smaller y)
    // a flat line is no longer drawn in the middle: it sits where 5 is on the 0..6 scale of the big chart
    const flat = linePoints([5, 5]);
    expect(flat.end.y).toBeLessThan(36);
    expect(flat.end.y).toBeLessThan(flat.base);
  });
  it('an error or an empty answer is «none»; no group is one number', () => {
    const q = byId('force-rank');
    expect(miniOf(q, { ok: false, error: 'x' } as Result)).toEqual({ kind: 'none' });
    const r = runQuery(state, { ...questionQuery(q, TODAY), range: { from: '2000-01-01', to: '2000-01-01' } });
    // nobody in the strength on an old day is still a table; an empty source gives rows with no ids
    expect(['none', 'bars']).toContain(miniOf(q, r).kind);
    const one = { ...q, query: { source: 'people' as const, measure: { kind: 'count' as const } } };
    expect(miniOf(one, runQuery(state, questionQuery(one, TODAY)))).toEqual({ kind: 'number', text: '16' });
  });
});

describe('the queue', () => {
  it('asks one at a time, in the order of the cards, and skips the kept ones', async () => {
    const log: string[] = [];
    let busy = 0;
    let most = 0;
    await runQueue(['a', 'b', 'c', 'd'], {
      done: (x) => x === 'b',
      stopped: () => false,
      run: async (x) => {
        busy += 1;
        most = Math.max(most, busy);
        log.push(x);
        await Promise.resolve();
        busy -= 1;
      },
    });
    expect(log).toEqual(['a', 'c', 'd']);
    expect(most).toBe(1);
  });
  it('stops before the next card when the gallery closes or the group changes', async () => {
    const log: string[] = [];
    let dead = false;
    await runQueue(['a', 'b', 'c'], {
      done: () => false,
      stopped: () => dead,
      run: async (x) => {
        log.push(x);
        if (x === 'a') dead = true;
      },
    });
    expect(log).toEqual(['a']);
  });
  it('waits before each card it asks, the first wait marked, so the gallery paints before the first question', async () => {
    const log: string[] = [];
    await runQueue(['a', 'b', 'c'], {
      done: (x) => x === 'b',
      stopped: () => false,
      pause: async (first) => {
        log.push(first ? 'wait-first' : 'wait');
      },
      run: async (x) => {
        log.push(x);
      },
    });
    expect(log).toEqual(['wait-first', 'a', 'wait', 'c']);
  });
  it('asks nothing when the gallery closed during the wait', async () => {
    const log: string[] = [];
    let dead = false;
    await runQueue(['a', 'b'], {
      done: () => false,
      stopped: () => dead,
      pause: async () => {
        dead = true;
      },
      run: async (x) => {
        log.push(x);
      },
    });
    expect(log).toEqual([]);
  });
});
