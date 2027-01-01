// The lines of the list of «Υλικό» and «Μητρώο όπλων»: the category bands, their numbers and the folded rows.
import { describe, expect, it } from 'vitest';
import type { AssetRow } from '../src/core/assets/assets';
import { byCategory, linesOf, materialNote } from '../src/renderer/pages/weapons/model/registryLines';

const row = (key: string, cat: string, name: string, extra: object = {}): AssetRow =>
  ({ key, a: { cat, ...extra }, cat: name ? { name } : undefined }) as unknown as AssetRow;

const rows = [
  row('1', 'asyrm', 'Ασύρματοι', { holder: { t: 'p', id: 1 } }),
  row('2', 'asyrm', 'Ασύρματοι', { state: 'repair' }),
  row('3', 'diopt', 'Διόπτρες'),
  row('4', 'gone', ''),
];

describe('the lines of the register list', () => {
  it('one group for each category, in the order of the rows', () => {
    const g = byCategory(rows);
    expect(g.map((x) => [x.title, x.rows.length])).toEqual([
      ['Ασύρματοι', 2],
      ['Διόπτρες', 1],
      ['Χωρίς κατηγορία', 1],
    ]);
  });

  it('the numbers of a category: items, held, for repair', () => {
    expect(materialNote(rows.slice(0, 2))).toBe('2 είδη, 1 χρεωμένο, 1 προς επισκευή');
    expect(materialNote(rows.slice(2, 3))).toBe('1 είδος');
  });

  it('a folded group gives its band and no rows', () => {
    const lines = linesOf(
      byCategory(rows),
      (g) => g.key !== 'asyrm',
      (g) => materialNote(g.rows),
    );
    expect(lines.map((l) => (l.t === 'band' ? l.g.title : l.r.key))).toEqual([
      'Ασύρματοι',
      'Διόπτρες',
      '3',
      'Χωρίς κατηγορία',
      '4',
    ]);
  });
});
