// PR 2.33 (M-16, Q13 = A «Ανά τύπο»): the numbers and the rack groups of «Μητρώο όπλων», and the frame that draws them.
// Fake names and numbers only. Pure: no store.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { normGreek } from '../src/core/lib/text';
import type { AssetRow } from '../src/core/assets/assets';
import {
  activeType,
  drawnRows,
  groupNote,
  rackGroups,
  seatOf,
  typeNote,
  typeStats,
  NO_RACK,
  NO_TYPE,
} from '../src/renderer/pages/weapons/model/typeRegister';
import { TypeSplit } from '../src/renderer/widgets/registry-kit';

let n = 0;
const w = (type: string, rack: string, wpos: string, extra: object = {}): AssetRow => {
  n++;
  return {
    key: 'k' + n,
    stored: true,
    cat: undefined,
    a: { id: 'k' + n, cat: 'w', type, no: String(4800000 + n), rack, wpos, state: 'ok', ...extra } as never,
  };
};
const K = normGreek('G3A3');
const held = { holder: { k: 'person', pid: 1 } };

const rows: AssetRow[] = [
  w('G3A3', 'Ε', '12', held),
  w('G3A3', 'Ε', '2', held),
  w('G3A3', 'Ε', '7'),
  w('G3A3', 'Ζ', '1', { ...held, state: 'repair' }),
  w('G3A3', '', ''),
  w('ΠΙΣΤΟΛΙ', 'Ε', '30', { holder: { k: 'unit', name: 'ΑΛΛΗ ΜΟΝΑΔΑ' } }),
  w('', '', ''),
];

describe('typeStats', () => {
  it('counts each type once: total, held (person or cadre), free (nobody), repair', () => {
    const s = typeStats(rows);
    expect(s.map((x) => x.title)).toEqual(['G3A3', 'ΠΙΣΤΟΛΙ', NO_TYPE]);
    expect(s[0]).toMatchObject({ total: 5, held: 3, free: 2, repair: 1 });
    // a weapon of another unit is neither held nor free (as the chips «Χρεωμένα» and «Αχρέωτα»)
    expect(s[1]).toMatchObject({ total: 1, held: 0, free: 0, repair: 0 });
  });
  it('is the same for «g3a3» and «G3A3» (the key of the «Τύπος» menu)', () => {
    expect(typeStats([w('g3a3', '', ''), w('G3A3', '', '')])).toHaveLength(1);
  });
  it('writes the numbers; zero numbers are left out', () => {
    expect(typeNote({ total: 270, held: 250, free: 18, repair: 2 })).toBe('270 · χρ. 250 · αχρ. 18 · επισκ. 2');
    expect(typeNote({ total: 166, held: 0, free: 0, repair: 0 })).toBe('166');
  });
});

describe('activeType', () => {
  it('keeps the chosen type while it has rows, else the first (the biggest)', () => {
    const s = typeStats(rows);
    expect(activeType(s, s[1].key)).toBe(s[1].key);
    expect(activeType(s, 'ΑΛΛΟ')).toBe(K);
    expect(activeType(s, null)).toBe(K);
    expect(activeType([], K)).toBeNull();
  });
});

describe('rackGroups', () => {
  it('groups one type by rack, no rack last, seats in number order (2 before 7 before 12)', () => {
    const g = rackGroups(rows, K, 'ΟΠΛΟΒΑΣΤΟ');
    expect(g.map((x) => x.title)).toEqual(['ΟΠΛΟΒΑΣΤΟ Ε', 'ΟΠΛΟΒΑΣΤΟ Ζ', NO_RACK]);
    expect(g[0].rows.map((r) => r.a.wpos)).toEqual(['2', '7', '12']);
    expect(g[0].held).toBe(2);
    expect(rackGroups(rows, null, 'ΟΠΛΟΒΑΣΤΟ')).toEqual([]);
  });
  it('says the seats and the held weapons of a rack', () => {
    const [e, , none] = rackGroups(rows, K, 'ΟΠΛΟΒΑΣΤΟ');
    expect(groupNote(e, false)).toBe('3 θέσεις · 2 χρεωμένα');
    expect(groupNote(none, true)).toBe('1 όπλο · 0 χρεωμένα');
  });
  it('the seat of a row: rack and position, or a dash', () => {
    expect(seatOf(rows[0])).toBe('Ε 12');
    expect(seatOf(rows[4])).toBe('—');
  });
});

describe('drawnRows', () => {
  it('gives only the rows of the open groups, no more than the limit of each', () => {
    const g = rackGroups(rows, K, 'ΟΠΛΟΒΑΣΤΟ');
    expect(
      drawnRows(
        g,
        (x) => x === g[0],
        () => 2,
      ).map((r) => r.a.wpos),
    ).toEqual(['2', '7']);
    expect(
      drawnRows(
        g,
        () => false,
        () => 9,
      ),
    ).toEqual([]);
  });
  it('488 weapons: a closed rack draws no row', () => {
    const many = Array.from({ length: 488 }, (_, i) => w('G3A3', i < 400 ? 'Α' : 'Β', String(i)));
    const g = rackGroups(many, K, 'ΟΠΛΟΒΑΣΤΟ');
    expect(
      drawnRows(
        g,
        (x) => x === g[0],
        () => 60,
      ),
    ).toHaveLength(60);
  });
});

describe('TypeSplit (the frame)', () => {
  const base = {
    typesLabel: 'Τύποι',
    types: [
      { key: 'a', title: 'G3A3', note: '5 · χρ. 3' },
      { key: 'b', title: 'ΠΙΣΤΟΛΙ', note: '1' },
    ],
    typeKey: 'a',
    onType: () => {},
    groups: [
      { key: 'e', title: 'ΟΠΛΟΒΑΣΤΟ Ε', note: '3 θέσεις', rows: ['r1', 'r2', 'r3'], open: true, limit: 2 },
      { key: 'z', title: 'ΟΠΛΟΒΑΣΤΟ Ζ', note: '1 θέση', rows: ['r4'], open: false, limit: 2 },
    ],
    rowKey: (r: string) => r,
    renderRow: (r: string) => createElement('i', null, 'ROW-' + r),
    onToggle: () => {},
    onMore: () => {},
    empty: createElement('p', null, 'ΑΔΕΙΟ'),
  };
  const html = (extra: object = {}) =>
    renderToStaticMarkup(createElement(TypeSplit<string>, { ...base, ...extra } as never));
  it('draws the types, and only the rows of the open group up to its limit, then «Δείξε κι άλλα»', () => {
    const out = html();
    expect(out).toContain('G3A3');
    expect(out).toContain('5 · χρ. 3');
    expect(out).toContain('ROW-r1');
    expect(out).toContain('ROW-r2');
    expect(out).not.toContain('ROW-r3');
    expect(out).not.toContain('ROW-r4');
    expect(out).toContain('Δείξε κι άλλα (1)');
    expect(out).toContain('aria-expanded="false"');
  });
  it('shows the empty node when there are no types, and the panel only when there is one', () => {
    expect(html({ types: [] })).toBe('<p>ΑΔΕΙΟ</p>');
    expect(html()).not.toContain('tsplit__panel');
    const out = html({ panel: createElement('aside', null, 'ΠΛΑΪΝΟ') });
    expect(out).toContain('tsplit--panel');
    expect(out).toContain('ΠΛΑΪΝΟ');
  });
});
