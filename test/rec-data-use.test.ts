// The list of the data of the records and where a form writes it: every column and field it names exists.
import { describe, expect, it } from 'vitest';
import * as uses from '../src/core/reports/dataUse';
import { FIELDS } from '../src/core/reports/fields';
import { xDefs } from '../src/core/reports/xCols';
import { THINGS } from '../src/core/tableview/things/catalogue';
import type { RepKind } from '../src/core/model/reportTypes';
import type { ThingKey } from '../src/core/tableview/types';
import { thingsWorld } from './support/tableview-things-world';

const known = (): Set<string> => {
  const s = thingsWorld();
  const things = Object.keys(THINGS) as ThingKey[];
  return new Set([
    ...things,
    ...(['soldier', ...things] as const).flatMap((of) => xDefs(s, of).map((d) => d.k.slice(2))),
  ]);
};

describe('dataUse', () => {
  const entries = Object.entries(uses).flatMap(([name, map]) =>
    Object.entries(map as Record<string, uses.DataUse>).map(([key, use]) => [name + '.' + key, use] as const),
  );
  it('every named column of the catalogue exists', () => {
    const ids = known();
    const bad = entries.flatMap(([at, u]) =>
      ('ana' in u ? (u.ana ?? []).filter((id) => !ids.has(id)) : []).map((id) => at + ' ' + id),
    );
    expect(bad).toEqual([]);
  });
  it('every named field of a kind exists', () => {
    const bad = entries.flatMap(([at, u]) =>
      ('form' in u ? (u.form ?? []) : [])
        .filter((ref) => {
          const [kind, key] = ref.split('.');
          return !FIELDS[kind as RepKind]?.some((f) => f.k === key);
        })
        .map((ref) => at + ' ' + ref),
    );
    expect(bad).toEqual([]);
  });
  it('every piece says something', () => {
    for (const [at, u] of entries) expect(Object.values(u).flat().join(''), at).not.toBe('');
  });
});
