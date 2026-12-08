// P-180: a copy made by «Αποθήκευση αντιγράφου ως…» finds the map of the file it came from, under any file name.
import { describe, expect, it } from 'vitest';
import { cellMapsOf, type CellMap } from '../src/core/excel-in/cellMap';
import { priorMaps, withCopy } from '../src/core/excel-in/cellMapMove';

const SHA = (c: string) => c.repeat(40);
const map = (o: Partial<CellMap>): CellMap => ({
  id: 'a',
  kind: 'hkai',
  name: 'ΗΚΑΙ 4ης ΙΛΗΣ',
  sheet: 'Φ',
  hash: SHA('1'),
  done: true,
  slots: [],
  ...o,
});

describe('map copies (P-180)', () => {
  it('a file whose hash is in `copies` finds the map under another name', () => {
    const maps = [map({ copies: [SHA('2')] })];
    const ids = (hash: string, name: string) => priorMaps({ cellMaps: maps }, 'hkai', name, hash).map((m) => m.id);
    expect(ids(SHA('2'), 'ΗΚΑΙ 4ης ΙΛΗΣ ΜΕ ΠΕΡΙΠΟΛΟ')).toEqual(['a']);
    expect(ids(SHA('3'), 'ΗΚΑΙ 4ης ΙΛΗΣ ΜΕ ΠΕΡΙΠΟΛΟ')).toEqual([]);
    // the same name still works, and the map of the file itself is never its own prior map
    expect(ids(SHA('3'), 'ΗΚΑΙ 4ης ΙΛΗΣ')).toEqual(['a']);
    expect(ids(SHA('1'), 'ΗΚΑΙ 4ης ΙΛΗΣ')).toEqual([]);
  });

  it('the reader keeps `copies` (sha1 hex, no repeats) and drops other values; a map without it reads as before', () => {
    const read = (copies: unknown) => cellMapsOf({ cellMaps: [{ ...map({}), copies }] })[0];
    expect(read([SHA('2'), SHA('2'), 'zz', 5, SHA('a')]).copies).toEqual([SHA('2'), SHA('a')]);
    expect(read('x').copies).toBeUndefined();
    expect(cellMapsOf({ cellMaps: [map({})] })[0]).not.toHaveProperty('copies');
  });
});

describe('noting a copy on the map', () => {
  it('`withCopy` adds the hash once and never notes the file of the map itself', () => {
    const m = map({});
    const one = withCopy(m, SHA('2'));
    expect(one.copies).toEqual([SHA('2')]);
    expect(withCopy(one, SHA('2'))).toBe(one);
    expect(withCopy(m, SHA('1'))).toBe(m);
    expect(withCopy(one, SHA('3')).copies).toEqual([SHA('2'), SHA('3')]);
  });
});
