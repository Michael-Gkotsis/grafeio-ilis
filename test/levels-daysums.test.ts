// L2.1: the numbers of the unit (counted from the copy of a company) equal the company's own numbers for every day.
//
// Purpose: a whole year of a fake company goes through Store, a package and the copy; `hkaiCounts` and `daySums` must match.
// Does NOT: test the shared folder or the screens.
// Why: Michael 15/12: no day sums travel in the package; the unit always counts from the copy.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadMirror, officeRowsOf } from '../src/main/shared/db/mirror';
import { makePack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import { daySums, officeRow, sumRows, type ChildOffice, type OrgFile, type PackMeta } from '../src/core/org';
import { hkaiClassify, hkaiCounts, HK_MANUAL } from '../src/core/duty/hkaiCount';
import { addDays, type ISODate } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { apply } from '../src/shared/commands';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const END: ISODate = '2026-12-31';
const FROM: ISODate = '2026-01-01';
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-sums-'));
const kidA: ChildOffice = { id: 'kid-a', level: 'company', name: '1ος Λόχος' };
const kidB: ChildOffice = { id: 'kid-b', level: 'company', name: '2ος Λόχος' };

let original: AppState; // the company's own state, as the Store keeps it
let copy: AppState; // the unit's copy of company A
let ownB: AppState; // company B's own state
let dataDir: string;
let handDays: ISODate[];
let handRow: string;

/** One company: fake people, a year of commands, hand ΗΚΑΙ cells; written by the Store, then read back. */
async function company(n: number, hand: boolean): Promise<{ db: Buffer; state: AppState }> {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  let s = benchState({ n, days: 364, fut: 0, end: END });
  if (hand) {
    handRow = hkaiClassify(s, END).rows[0];
    handDays = [addDays(FROM, 10), addDays(FROM, 200), END];
    s = handDays.reduce((acc, date, i) => {
      const cells = { [handRow]: { os: 3 + i, sid: 2, ab: 1 + i } };
      return apply(acc, { t: 'setHkaiManual', date, manual: { cells, text: {} } }, { today: date, newId: () => 'x' })
        .state;
    }, s);
  }
  st.commit(s);
  st.flush();
  const db = fs.readFileSync(path.join(dir, 'ilh.db'));
  const state = st.state;
  return { db, state };
}

beforeAll(async () => {
  const a = await company(24, true);
  const b = await company(14, false);
  original = a.state;
  ownB = b.state;
  dataDir = tmp();
  const st = new Store(tmp(), WASM);
  await st.open();
  const env: TakeEnv = { dataDir, schema: SCHEMA_VERSION, validate: (f) => st.validate(f) };
  let org: OrgFile = { self, children: [kidA, kidB], remindDays: 1 };
  const meta = (from: ChildOffice): PackMeta => ({
    v: 1,
    from,
    to: self,
    at: '2026-12-31T10:00',
    schema: SCHEMA_VERSION,
    appVersion: 't',
  });
  for (const [kid, db] of [
    [kidA, a.db],
    [kidB, b.db],
  ] as const) {
    const r = takePack(env, org, makePack(meta(kid), db), kid.id + '.gil');
    if (!r.ok) throw new Error(r.error);
    org = r.org;
  }
  copy = (await loadMirror(dataDir, WASM, 'kid-a'))!;
}, 120_000);

/** Every number and every id of a count; the person records of `cols` may differ in how a file stores them. */
const shape = (s: AppState, d: ISODate) => {
  const { cols, cadre, ...rest } = hkaiCounts(s, d);
  const ids = (m: Record<string, { id: number | string }[]>) =>
    Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.map((x) => x.id)]));
  return { ...rest, cols: ids(cols), cadre: ids(cadre) };
};

describe('unit numbers = company numbers', () => {
  it('every day of the year: the ΗΚΑΙ count and the row of the copy equal the original', () => {
    const days = daySums(original, FROM, END);
    expect(days.length).toBe(365);
    for (const { date } of days) expect(shape(copy, date)).toEqual(shape(original, date));
    expect(daySums(copy, FROM, END)).toEqual(days);
  });

  it('the test sees real data: hand cells show, someone is absent, guards exist', () => {
    const hand = handDays.map((d) => hkaiCounts(copy, d).rank[handRow].c);
    expect(hand.map((c) => [c.os, c.sid])).toEqual([
      [3, 2],
      [4, 2],
      [5, 2],
    ]);
    expect(HK_MANUAL.some(([k]) => k === 'os')).toBe(true);
    const rows = daySums(copy, FROM, END).map((x) => x.row);
    expect(rows.some((r) => r.apo > 0)).toBe(true);
    expect(rows.some((r) => r.guardsN > 0)).toBe(true);
  });

  it('officeRowsOf on the data folder gives the company row for the first, a middle and the last day', async () => {
    for (const d of [FROM, '2026-07-01', END] as ISODate[]) {
      const lines = await officeRowsOf(dataDir, WASM, [kidA], d, 1);
      expect(lines[0].row).toEqual(officeRow(original, d));
    }
  });

  it('two companies: the sum of the unit rows is the sum of the own rows', async () => {
    for (const d of [FROM, '2026-07-01', END] as ISODate[]) {
      const lines = await officeRowsOf(dataDir, WASM, [kidA, kidB], d, 1);
      const rows = lines.map((l) => l.row!);
      expect(sumRows(rows)).toEqual(sumRows([officeRow(original, d), officeRow(ownB, d)]));
    }
  });

  it('daySums: one day is one entry, an end before the start is empty', () => {
    expect(daySums(original, END, END)).toEqual([{ date: END, row: officeRow(original, END) }]);
    expect(daySums(original, END, FROM)).toEqual([]);
  });
});
