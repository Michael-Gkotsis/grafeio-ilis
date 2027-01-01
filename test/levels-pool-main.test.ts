// L4.2: the pools in main: the cache file, the commands on the overlay, the duty papers' state.
//
// Purpose: `poolsOf` writes and reuses `<id>.pool.json.gz`, is stale after a new copy or a moved window, skips a child with no
//   copy; `runOnPools` keeps the unit's own people / statuses / duty log / caps and runs any other command plain;
//   `dutyState` gives the overlay to the duty papers only.
// Does NOT: time anything (test/levels-pool-perf.test.ts) or open a window.
// Why: Michael 15/12 Phase 4: the unit's duty commands and papers see the soldiers of the offices below; a company is unchanged.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { poolFile, poolsOf } from '../src/main/shared/db/pool';
import { runOnPools } from '../src/main/features/commands/onPools';
import { dutyState } from '../src/main/features/exports/dutyState';
import { preflight } from '../src/shared/preflight';
import { poolWindow, type ChildOffice, type PoolOffice } from '../src/core/org';
import { belowIndex } from '../src/core/org';
import type { BlockDef } from '../src/core/model/duty';
import type { Person } from '../src/core/model/person';
import { emptyState, type AppState } from '../src/core/model/state';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const DAY = '2026-10-13';
const kid = (i: number): ChildOffice => ({ id: `kid-${i}`, level: 'company', name: `Λόχος ${i}` });
const soldiers = (n: number): Person[] => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const BLOCK: BlockDef = {
  id: 'u1',
  kind: 'th',
  name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ',
  armed: false,
  custom: true,
  posts: [1, 2, 3].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })),
};
const unit = (n: number): AppState => {
  const s = emptyState();
  return { ...s, people: soldiers(n), settings: { ...s.settings, blocks: [BLOCK] } };
};
const ctx = { today: DAY, newId: () => 'x' };

let db: Buffer;
beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-poolmain-'));
  const st = new Store(dir, WASM);
  await st.open();
  st.commit({ ...st.state, people: soldiers(6) });
  st.flush();
  db = fs.readFileSync(path.join(dir, 'ilh.db'));
}, 60_000);

/** A data folder with copies for `ids` (missing ones get none). */
function dataOf(ids: string[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-poolmain-data-'));
  for (const id of ids) {
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.writeFileSync(path.join(dir, 'orgs', id, 'ilh.db'), db);
  }
  return dir;
}

describe('poolsOf', () => {
  it('writes the file, reuses it, skips a child with no copy and keeps the order', async () => {
    const dir = dataOf(['kid-0', 'kid-2']);
    const kids = [kid(0), kid(1), kid(2)];
    const a = await poolsOf(dir, WASM, kids, DAY, 'U');
    expect(a.map((p) => p.id)).toEqual(['kid-0', 'kid-2']);
    expect(a.map((p) => p.index)).toEqual([0, 2]);
    expect(a[1].people.map((p) => belowIndex(p.id))).toEqual(Array(6).fill(2));
    const file = poolFile(dir, 'kid-0')!;
    expect(fs.existsSync(file)).toBe(true);
    expect(fs.existsSync(poolFile(dir, 'kid-1')!)).toBe(false);
    const written = fs.statSync(file).mtimeMs;
    // second call: the file is read, nothing is written again (and the copy is not opened: it would fail on junk bytes)
    const b = await poolsOf(dir, WASM, kids, DAY, 'U');
    expect(b).toEqual(a);
    expect(fs.statSync(file).mtimeMs).toBe(written);
  });
  it('is stale after the copy changes, the window moves, the unit or the package date changes', async () => {
    const dir = dataOf(['kid-0']);
    const kids = [kid(0)];
    await poolsOf(dir, WASM, kids, DAY, 'U');
    const file = poolFile(dir, 'kid-0')!;
    const mt = () => fs.statSync(file).mtimeMs;
    // from the file's own time: disk times are the real clock, `Date.now()` is not in a shifted run (TEST_SHIFT_DAYS)
    const touch = () => {
      const back = new Date(mt() - 60_000);
      fs.utimesSync(file, back, back);
    };
    const stale = async (run: () => Promise<unknown>) => {
      touch();
      const before = mt();
      await run();
      expect(mt()).toBeGreaterThan(before);
    };
    await stale(() => poolsOf(dir, WASM, kids, '2026-10-14', 'U'));
    expect(poolWindow('2026-10-14').from).not.toBe(poolWindow(DAY).from);
    await stale(() => poolsOf(dir, WASM, kids, '2026-10-14', 'V'));
    await stale(() =>
      poolsOf(dir, WASM, [{ ...kid(0), last: { at: '2026-10-14T08:00:00' } } as ChildOffice], '2026-10-14', 'V'),
    );
    // a new copy (another size / time) makes it stale
    await stale(async () => {
      fs.appendFileSync(path.join(dir, 'orgs', 'kid-0', 'ilh.db'), Buffer.alloc(0));
      fs.utimesSync(path.join(dir, 'orgs', 'kid-0', 'ilh.db'), new Date(), new Date(Date.now() + 5000));
      return poolsOf(dir, WASM, [{ ...kid(0), last: { at: '2026-10-14T08:00:00' } } as ChildOffice], '2026-10-14', 'V');
    });
  });
  it('a bad file is made again and never throws', async () => {
    const dir = dataOf(['kid-0']);
    const file = poolFile(dir, 'kid-0')!;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'not gzip');
    const r = await poolsOf(dir, WASM, [kid(0)], DAY, 'U');
    expect(r).toHaveLength(1);
    expect(r[0].people).toHaveLength(6);
  });
});

describe('runOnPools', () => {
  const pools = async (): Promise<PoolOffice[]> =>
    poolsOf(dataOf(['kid-0', 'kid-1']), WASM, [kid(0), kid(1)], DAY, 'U');
  const run = (cmd: Command) => (s: AppState) => apply(s, cmd, ctx);

  it('a fill on the overlay puts company soldiers in guards and keeps the own people, statuses, log and caps', async () => {
    const p = await pools();
    const prev = unit(0);
    const r = runOnPools(prev, p, run({ t: 'autofill', date: DAY }));
    const seats = Object.values(r.state.guards[DAY] ?? {}).filter(Boolean) as number[];
    expect(seats.length).toBe(3);
    expect(seats.every((pid) => belowIndex(pid) !== null)).toBe(true);
    expect(r.state.people).toBe(prev.people);
    expect(r.state.gone).toBe(prev.gone);
    expect(r.state.statuses).toBe(prev.statuses);
    expect(r.state.dutyLog).toBe(prev.dutyLog);
    expect(r.state.caps).toBe(prev.caps);
  });
  it('a command that changes nothing gives back prev', async () => {
    const p = await pools();
    const prev = unit(2);
    const r = runOnPools(prev, p, (s) => ({ state: s }));
    expect(r.state).toBe(prev);
  });
  it('a command that is not a duty command runs plain, with the plain result', async () => {
    const p = await pools();
    const prev = unit(2);
    const spy = vi.fn((s: AppState) =>
      apply(s, { t: 'updatePerson', person: { ...prev.people[0], last: 'ΝΕΟΣ' } }, ctx),
    );
    const r = runOnPools(prev, p, spy);
    expect(spy).toHaveBeenCalledTimes(2); // once on the overlay (touched people), once plain
    expect(r.state.people).toHaveLength(2);
    expect(r.state.people[0].last).toBe('ΝΕΟΣ');
    const note = runOnPools(prev, p, run({ t: 'addNote', note: { text: 'x' } }));
    expect(note.state.notes).toHaveLength(1);
    expect(note.state.people).toBe(prev.people);
  });
  it('with no pools the command runs once on prev', () => {
    const prev = unit(2);
    const spy = vi.fn((s: AppState) => apply(s, { t: 'autofill', date: DAY }, ctx));
    runOnPools(prev, [], spy);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toBe(prev);
  });
});

describe('dutyState', () => {
  it('the duty papers get the overlay, every other paper and a company the plain state', async () => {
    const p = await poolsOf(dataOf(['kid-0']), WASM, [kid(0)], DAY, 'U');
    const s = unit(2);
    for (const k of ['froura', 'frouraPsk', 'check'] as const) {
      const o = dutyState(k, s, p);
      expect(o.people).toHaveLength(8);
      expect(o.people.some((x) => belowIndex(x.id) === 0)).toBe(true);
    }
    for (const k of ['hkai', 'outs', 'outsPsk'] as const) expect(dutyState(k, s, p)).toBe(s);
    for (const k of ['froura', 'frouraPsk', 'check', 'hkai'] as const) expect(dutyState(k, s, [])).toBe(s);
  });
});

describe('preflight of a duty paper', () => {
  it('a seat held by a company soldier is an error on the plain state and not on the duty state', async () => {
    const p = await poolsOf(dataOf(['kid-0', 'kid-1']), WASM, [kid(0), kid(1)], DAY, 'U');
    const prev = unit(0);
    const s = runOnPools(prev, p, (x) => apply(x, { t: 'autofill', date: DAY }, ctx)).state;
    const errs = (st: AppState) => preflight('froura', st, DAY).filter((c) => c.level === 'err');
    expect(errs(dutyState('froura', s, p))).toEqual([]);
    expect(errs(s).length).toBeGreaterThan(0); // why the export checks the duty state (found by use of the real app)
  });
});
