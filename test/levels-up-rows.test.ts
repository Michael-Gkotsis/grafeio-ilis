// A package of changes has one row for each number from..to (the office above counts them, in every version): a row that
// stays on the desks and a settings row that the fold takes in leave an empty one.
import { describe, expect, it } from 'vitest';
import { applyRows } from '../src/core/org';
import { upRows } from '../src/main/features/org/sendPack';
import type { JournalRow } from '../src/main/shared/db/journal';

const row = (n: number, key: string, data: string | null): JournalRow => ({
  n,
  office: 'o',
  desk: 'main',
  area: 'notes',
  tbl: 'kv',
  key,
  data,
});

describe('upRows', () => {
  const rows = [
    row(5, 'deskClash|c1', '{"id":"c1"}'),
    row(6, 'settings|a', '1'),
    row(7, 'settings|b', '2'),
    row(8, 'notes|n1', '{"id":"n1"}'),
  ];
  const out = upRows(rows, () => '{"a":1,"b":2}');

  it('keeps every number and sends no clash', () => {
    expect(out.map((r) => r.n)).toEqual([5, 6, 7, 8]);
    expect(out.some((r) => r.key.startsWith('deskClash'))).toBe(false);
  });

  it('an empty row changes nothing at the office above', () => {
    const kv = new Map<string, string>();
    const target = {
      getKv: (k: string) => kv.get(k) ?? null,
      putKv: (k: string, v: string | null) => void (v === null ? kv.delete(k) : kv.set(k, v)),
      put: () => {},
      del: () => {},
    };
    applyRows(target, out, (k) => (k === 'notes' ? 'ids' : undefined));
    expect([...kv.keys()].sort()).toEqual(['notes', 'settings']);
    expect(JSON.parse(kv.get('settings')!)).toEqual({ a: 1, b: 2 });
  });
});
