// The fingerprint of the travelling data and what the main desk does with a difference (pure parts and one database file).
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { comparePrints, judgeData, readPrint, type DataState } from '../src/core/org';
import { cachedPrint, printFile, type FilePrint } from '../src/main/shared/db/dataPrint';
import { editPerson, addNote, pcFrom, setSetting, WASM, type Pc } from './support/desk-sync-world';

const print = async (pc: Pc): Promise<FilePrint> => {
  pc.store.flush();
  return printFile(WASM, path.join(pc.dir, 'ilh.db'));
};
const diff = async (a: Pc, b: Pc) => comparePrints((await print(a)).mark, (await print(b)).mark);
const sql = (pc: Pc, q: string): void => {
  pc.store.withDb((db) => db.run(q));
  pc.store.flush();
};
const twin = async (): Promise<[Pc, Pc]> => {
  const a = await pcFrom('main', null);
  a.store.flush();
  return [a, await pcFrom('d2', fs.readFileSync(path.join(a.dir, 'ilh.db')))];
};

describe('the fingerprint of the data', () => {
  it('is equal for the same data in another order of keys and entries', async () => {
    const [a, b] = await twin();
    addNote(a, 'n1', 'α');
    addNote(a, 'n2', 'β');
    addNote(b, 'n2', 'β');
    addNote(b, 'n1', 'α');
    const row = (pc: Pc) =>
      JSON.parse(pc.store.withDb((db) => String(db.exec('SELECT data FROM person')[0].values[0][0])));
    const p = row(b);
    sql(
      b,
      `UPDATE person SET data = '${JSON.stringify(Object.fromEntries(Object.entries(p).reverse()))}' WHERE id = ${p.id}`,
    );
    expect(await diff(a, b)).toEqual([]);
  });

  it('takes a missing kv row, an empty one and an empty setting as the same', async () => {
    const [a, b] = await twin();
    sql(a, "INSERT OR REPLACE INTO kv (key, value) VALUES ('notes', '[]')");
    sql(b, "DELETE FROM kv WHERE key = 'notes'");
    setSetting(a, 'guests', []);
    expect(await diff(a, b)).toEqual([]);
  });

  it('says the area of a changed, a missing and an extra record', async () => {
    const [a, b] = await twin();
    editPerson(b, 1, 'άλλο');
    expect(await diff(a, b)).toEqual(['people']);
    sql(b, 'DELETE FROM person WHERE id = 2');
    expect(await diff(a, b)).toEqual(['people']);
    addNote(b, 'x', 'y');
    expect(await diff(a, b)).toEqual(['people', 'notes']);
    setSetting(b, 'unitName', 'Δοκιμή');
    expect(await diff(a, b)).toEqual(['people', 'notes', 'settings']);
  });

  it('ignores settings of this PC, printed papers and the history', async () => {
    const [a, b] = await twin();
    setSetting(b, 'outputDir', '/κάπου');
    setSetting(b, 'rev', 99);
    sql(b, `INSERT OR REPLACE INTO kv (key, value) VALUES ('printed', '{"2026-12-16":{"x":1}}')`);
    sql(b, "INSERT INTO audit (at, day, text) VALUES ('10:00', '2026-12-16', 'x')");
    expect(await diff(a, b)).toEqual([]);
  });

  it('gives no verdict against another list of keys or another rule', async () => {
    const [a] = await twin();
    const mark = (await print(a)).mark;
    expect(comparePrints(mark, { ...mark, keys: '0'.repeat(16) })).toBeNull();
    expect(comparePrints(mark, { ...mark, v: mark.v + 1 })).toBeNull();
    expect(comparePrints(mark, undefined)).toBeNull();
    expect(readPrint(JSON.parse(JSON.stringify(mark)))).toEqual(mark);
    expect(readPrint({ ...mark, h: 'junk' })).toBeUndefined();
  });

  it('is computed once for each state of the journal', async () => {
    let n = 0;
    const get = cachedPrint(async () => ({ base: 'b', next: ++n, mark: {} as never }));
    await get('b:1');
    await get('b:1');
    await get('b:2');
    expect(n).toBe(2);
  });
});

describe('what the main desk does with a difference', () => {
  const run = (steps: [string[], string, string][], from: DataState | null = null) => {
    let state = from;
    return steps.map(([areas, pos, at]) => {
      const v = judgeData(state, areas as never, pos, at);
      state = v.state;
      return [v.ask, v.show];
    });
  };
  const D = ['duty'];

  it('asks only when the same positions differ in a second file', () => {
    expect(
      run([
        [D, 'p1', 't1'],
        [D, 'p1', 't1'],
        [D, 'p2', 't2'],
        [D, 'p2', 't3'],
      ]),
    ).toEqual([
      [false, null],
      [false, null],
      [false, null],
      [true, 'differ'],
    ]);
  });

  it('never asks a second time when the full database did not help, until the two are equal once', () => {
    const after: DataState = { k: 'after' };
    expect(
      run(
        [
          [D, 'p1', 't1'],
          [D, 'p1', 't2'],
          [D, 'p2', 't3'],
          [[], 'p3', 't4'],
          [D, 'p4', 't5'],
          [D, 'p4', 't6'],
        ],
        after,
      ),
    ).toEqual([
      [false, null],
      [false, 'stuck'],
      [false, 'stuck'],
      [false, 'same'],
      [false, null],
      [true, 'differ'],
    ]);
  });
});
