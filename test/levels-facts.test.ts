// L2.2: the facts copy (day numbers of an office, made once) equals the app for every day, and its file rules hold.
//
// Purpose: `daySeries` / `seriesRow` / `seriesCells` equal `officeRow` / `hkaiCounts` on every day of the window; the
//   file is read only when fresh; `officeRowsOf` gives the same rows with and without facts.
// Does NOT: time anything (test/levels-perf.test.ts).
// Why: Michael 15/12: the unit counts from the copy; the facts only keep what the copy would give.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { Store } from '../src/main/db';
import { loadMirror, officeRowsOf } from '../src/main/shared/db/mirror';
import { factsFile, makeFacts, readFacts, staleFacts } from '../src/main/shared/facts';
import { daySeries, factsWindow, FACTS_VERSION, seriesCells, seriesRow } from '../src/core/facts';
import { officeRow, type ChildOffice } from '../src/core/org';
import { hkaiClassify, hkaiCounts } from '../src/core/duty/hkaiCount';
import { addDays, type ISODate } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { apply } from '../src/shared/commands';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const TODAY: ISODate = '2026-12-31';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-facts-'));
const kid = (i: number): ChildOffice => ({ id: `kid-${i}`, level: 'company', name: `Λόχος ${i}` });

let state: AppState; // a company as the Store keeps it, with hand cells
let db: Buffer;
let dataDir: string;

beforeAll(async () => {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  let s = benchState({ n: 20, days: 100, fut: 14, end: TODAY, full: true });
  const row = hkaiClassify(s, TODAY).rows[0];
  s = [addDays(TODAY, -90), addDays(TODAY, -5), TODAY].reduce(
    (acc, date, i) =>
      apply(
        acc,
        { t: 'setHkaiManual', date, manual: { cells: { [row]: { os: 2 + i, ab: 1 } }, text: {} } },
        { today: date, newId: () => 'x' },
      ).state,
    s,
  );
  st.commit(s);
  st.flush();
  db = fs.readFileSync(path.join(dir, 'ilh.db'));
  state = st.state;
  dataDir = tmp();
  fs.mkdirSync(path.join(dataDir, 'orgs', 'kid-0'), { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'orgs', 'kid-0', 'ilh.db'), db);
}, 120_000);

describe('facts = app', () => {
  it('every day of the window: the row and the cells equal officeRow and hkaiCounts', () => {
    const w = factsWindow(TODAY);
    const series = daySeries(state, w.from, w.to);
    expect(series.n).toBe(381);
    let hand = 0;
    for (let i = 0; i < series.n; i++) {
      const d = addDays(w.from, i);
      expect(seriesRow(series, d), d).toEqual(officeRow(state, d));
      const want: Record<string, number> = {};
      for (const [r, x] of Object.entries(hkaiCounts(state, d).rank))
        for (const [c, v] of Object.entries(x.c)) if (v) want[`${r}|${c}`] = v;
      expect(seriesCells(series, d), d).toEqual(want);
      hand += Object.keys(want).filter((k) => k.endsWith('|os')).length;
    }
    expect(hand).toBeGreaterThan(0);
    expect(seriesRow(series, addDays(w.from, -1))).toBeNull();
    expect(seriesRow(series, addDays(w.to, 1))).toBeNull();
    expect(daySeries(state, TODAY, addDays(TODAY, -1)).n).toBe(0);
  });
});

describe('the facts file', () => {
  it('write, read, then a new package makes it stale', async () => {
    const r = await makeFacts(dataDir, WASM, 'kid-0', TODAY);
    expect(r.ok).toBe(true);
    const f = readFacts(dataDir, 'kid-0');
    expect(f?.series.from).toBe(factsWindow(TODAY).from);
    expect(staleFacts(dataDir, [kid(0)], TODAY)).toEqual([]);
    const copy = path.join(dataDir, 'orgs', 'kid-0', 'ilh.db');
    fs.writeFileSync(copy, Buffer.concat([db, Buffer.from([0])]));
    expect(readFacts(dataDir, 'kid-0')).toBeNull();
    expect(staleFacts(dataDir, [kid(0)], TODAY)).toEqual(['kid-0']);
    fs.writeFileSync(copy, db);
    await makeFacts(dataDir, WASM, 'kid-0', TODAY);
    expect(readFacts(dataDir, 'kid-0')).not.toBeNull();
  });

  it('a broken file and another version read as null', async () => {
    await makeFacts(dataDir, WASM, 'kid-0', TODAY);
    const file = factsFile(dataDir, 'kid-0')!;
    const good = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
    fs.writeFileSync(file, Buffer.from('not gzip'));
    expect(readFacts(dataDir, 'kid-0')).toBeNull();
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ ...good, v: FACTS_VERSION + 1 })));
    expect(readFacts(dataDir, 'kid-0')).toBeNull();
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(good)));
    expect(readFacts(dataDir, 'kid-0')).not.toBeNull();
  });

  it('staleFacts lists the children with a copy and no fresh facts, and old windows', async () => {
    await makeFacts(dataDir, WASM, 'kid-0', TODAY);
    const kids = [kid(0), kid(1), kid(2)];
    fs.mkdirSync(path.join(dataDir, 'orgs', 'kid-1'), { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'orgs', 'kid-1', 'ilh.db'), db);
    expect(staleFacts(dataDir, kids, TODAY)).toEqual(['kid-1']); // kid-2 has no copy
    expect(staleFacts(dataDir, [kid(0)], addDays(TODAY, 8))).toEqual(['kid-0']);
    expect(staleFacts(dataDir, [kid(0)], addDays(TODAY, 3))).toEqual([]);
    expect(staleFacts(dataDir, [kid(0)], addDays(TODAY, 400))).toEqual(['kid-0']);
  });

  it('makeFacts of a missing copy or a bad id is not ok', async () => {
    expect((await makeFacts(dataDir, WASM, 'nope', TODAY)).ok).toBe(false);
    expect((await makeFacts(dataDir, WASM, '../x', TODAY)).ok).toBe(false);
    expect(readFacts(dataDir, '../x')).toBeNull();
  });
});

describe('officeRowsOf', () => {
  it('gives the same rows with facts, without facts and with facts for one child only', async () => {
    const dir = tmp();
    const kids = [kid(0), kid(1)];
    for (const k of kids) {
      fs.mkdirSync(path.join(dir, 'orgs', k.id), { recursive: true });
      fs.writeFileSync(path.join(dir, 'orgs', k.id, 'ilh.db'), db);
    }
    // the last day is outside the window: it must be counted from the copy
    const days = [addDays(TODAY, -50), TODAY, addDays(TODAY, -500)];
    const plain = await Promise.all(days.map((d) => officeRowsOf(dir, WASM, kids, d, 1)));
    expect(plain[1][0].row).toEqual(officeRow((await loadMirror(dir, WASM, 'kid-0'))!, TODAY));
    await makeFacts(dir, WASM, 'kid-0', TODAY);
    const one = await Promise.all(days.map((d) => officeRowsOf(dir, WASM, kids, d, 1)));
    await makeFacts(dir, WASM, 'kid-1', TODAY);
    const all = await Promise.all(days.map((d) => officeRowsOf(dir, WASM, kids, d, 1)));
    expect(one).toEqual(plain);
    expect(all).toEqual(plain);
  });
});
