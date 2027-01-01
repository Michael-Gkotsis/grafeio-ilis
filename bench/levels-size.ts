// Baseline numbers for the office-levels plan (L2.0): sizes, times and memory of packages, copies and the merged view.
//
// Purpose: `npm run bench:levels` prints a table (JSON=1 = JSON, `--out file.json` writes it) with the numbers later PRs compare to.
// Does NOT: change app code or touch real data: only fake soldiers from `bench/state.ts`, in temp folders removed at the end.
// Owner layer: bench (dev only, not in CI). Run through `bench/levels-run.mjs` so Electron 22's own Node 16 measures it.
// Why: «Όλη η Μονάδα» keeps every copy in memory at once; the plan has a heap budget for 30 offices on a 2 GB PC.
// Env: N=150 soldiers per company, DAYS=365, OFFICES="5,30".
// Covering test: none (a measurement, no pass/fail except the printed budget).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadMirror, mergedOf, officeRowsOf } from '../src/main/shared/db/mirror';
import { makePack, readPack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import { makeChangePack, readAnyPack } from '../src/main/features/org/packs';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { apply } from '../src/shared/commands';
import { daySeries, factsWindow } from '../src/core/facts';
import { factsFile, makeFacts, readFacts } from '../src/main/shared/facts';
import type { ChildOffice, OrgFile, PackMeta } from '../src/core/org';
import { addDays, today as todayFn, type ISODate } from '../src/shared/dates';
import { hkaiCounts } from '../src/shared/rules';
import type { AppState } from '../src/shared/domain';
import { benchState } from './state';

const N = Number(process.env.N || 150);
const DAYS = Number(process.env.DAYS || 365);
const OFFICES = (process.env.OFFICES || '5,30').split(',').map(Number);
const BUDGET_MB = 60;
const END: ISODate = todayFn();
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const gc = (globalThis as { gc?: () => void }).gc;
const MB = 1024 * 1024;
const R: Record<string, number | string> = {};
const put = (key: string, value: number | string): void => {
  R[key] = typeof value === 'number' ? Math.round(value * 10) / 10 : value;
};

const heapMb = (): number => {
  gc?.();
  return process.memoryUsage().heapUsed / MB;
};

/** Runs `f` 5 times; stores the median and the first run (cold). */
async function med<T>(key: string, f: () => T | Promise<T>, reps = 5): Promise<T> {
  const xs: number[] = [];
  let last!: T;
  for (let i = 0; i < reps; i++) {
    const a = performance.now();
    last = await f();
    xs.push(performance.now() - a);
  }
  put(`${key} first ms`, xs[0]);
  put(`${key} median ms`, [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]);
  return last;
}

/** Builds one fake company, writes it with the app's `Store`, returns the state, the db bytes and a validator. */
async function makeCompany(n: number, dir: string) {
  const state = benchState({ n, days: DAYS, end: END, full: true });
  const store = new Store(dir, WASM);
  await store.open();
  store.commit(state);
  store.flush();
  const bytes = fs.readFileSync(path.join(dir, 'ilh.db'));
  return { state, bytes, validate: (f: string) => store.validate(f) };
}

const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const childOf = (i: number): ChildOffice => ({ id: `off-${i}`, level: 'company', name: `Λόχος ${i}` });

async function onePack(bytes: Buffer, validate: TakeEnv['validate'], tmp: string): Promise<void> {
  const kid = childOf(0);
  const meta: PackMeta = {
    v: 1,
    from: kid,
    to: self,
    at: '2026-12-09T10:00',
    schema: SCHEMA_VERSION,
    appVersion: 'bench',
  };
  const pack = await med('makePack', () => makePack(meta, bytes));
  put('package KB', pack.length / 1024);
  await med('readPack', () => readPack(pack));
  let k = 0;
  await med('takePack', () => {
    const dataDir = path.join(tmp, `take-${k++}`);
    const org: OrgFile = { self, children: [kid], remindDays: 1 };
    const r = takePack({ dataDir, schema: SCHEMA_VERSION, validate }, org, pack, 'a.gil');
    if (!r.ok) throw new Error(r.error);
    return r;
  });
}

/** L2.6: one day of a company as a package of changes (autofill of tomorrow + 3 leaves): size, make, read, take (rows into a copy). */
async function changePack(state: AppState, tmp: string): Promise<void> {
  const dir = path.join(tmp, 'db-journal');
  fs.mkdirSync(dir);
  const store = new Store(dir, WASM);
  await store.open();
  store.commit(state);
  store.setJournal({ office: 'off-0', desk: 'main' });
  store.flush();
  const file = path.join(dir, 'ilh.db');
  const ack = (await peekJournal(WASM, file)).head;
  const copy = path.join(tmp, 'change-copy.db');
  const base = path.join(tmp, 'change-base.db'); // the copy the office above holds before the day
  fs.copyFileSync(file, base);
  const ctx = { today: END, newId: () => 'b' + Math.random().toString(36).slice(2) };
  let day = apply(state, { t: 'autofill', date: addDays(END, 1) }, ctx).state;
  for (const p of [5, 6, 7])
    day = apply(
      day,
      { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [p], from: END, to: addDays(END, 2) } },
      ctx,
    ).state;
  store.commit(day);
  store.flush();
  const peek = await peekJournal(WASM, file, { base: ack.base, n: ack.next - 1 });
  const rows = peek.rows ?? [];
  const kid = childOf(0);
  const meta: PackMeta = {
    v: 1,
    from: kid,
    to: self,
    at: '2026-12-09T10:00',
    schema: SCHEMA_VERSION,
    appVersion: 'bench',
    kind: 'changes',
    seq: { base: ack.base, from: ack.next, to: peek.head.next - 1 },
    desk: 'main',
  };
  const pack = await med('makeChangePack (1 day)', () => makeChangePack(meta, rows));
  put('change package rows', rows.length);
  put('change package KB', pack.length / 1024);
  await med('readAnyPack (changes)', () => readAnyPack(pack));
  const parsed = readAnyPack(pack);
  if (!parsed.ok || !parsed.rows) throw new Error('change package not read');
  const body = parsed.rows;
  await med('take change package (rows into a copy, check, rename)', async () => {
    fs.copyFileSync(base, copy);
    const err = await applyChangesFile(WASM, copy, body);
    if (err) throw new Error(String(err));
  });
  store.close();
}

async function mirrors(tmp: string, ownSettings: AppState['settings']): Promise<void> {
  const dataDir = path.join(tmp, 'mirror-one');
  fs.mkdirSync(path.join(dataDir, 'orgs', 'off-0'), { recursive: true });
  fs.copyFileSync(path.join(tmp, 'db-0', 'ilh.db'), path.join(dataDir, 'orgs', 'off-0', 'ilh.db'));
  const before = heapMb();
  await med('loadMirror', () => loadMirror(dataDir, WASM, 'off-0'));
  put('loadMirror heap MB per copy', heapMb() - before);
  for (const count of OFFICES) {
    const data = path.join(tmp, `org-${count}`);
    const kids = Array.from({ length: count }, (_, i) => childOf(i));
    // one pass: copy the db of company i % 3 as the copy of office i and add its size
    const bytes = kids.reduce((sum, c, i) => {
      const file = path.join(data, 'orgs', c.id, 'ilh.db');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.copyFileSync(path.join(tmp, `db-${i % 3}`, 'ilh.db'), file);
      return sum + fs.statSync(file).size;
    }, 0);
    put(`${count} offices copies on disk KB`, bytes / 1024);
    await med(`${count} offices officeRowsOf (no facts)`, () => officeRowsOf(data, WASM, kids, END, 1), 3);
    const made = performance.now();
    for (const c of kids) {
      const r = await makeFacts(data, WASM, c.id, END);
      if (!r.ok) throw new Error(r.error);
    }
    put(`${count} offices makeFacts all ms (once per package)`, performance.now() - made);
    await med(`${count} offices readFacts`, () => kids.map((c) => readFacts(data, c.id)), 5);
    await med(`${count} offices officeRowsOf WITH facts`, () => officeRowsOf(data, WASM, kids, END, 1), 3);
    fs.rmSync(path.join(data, 'cache'), { recursive: true, force: true });
    const base = heapMb();
    const merged = await mergedOf(data, WASM, kids, ownSettings);
    put(`${count} offices mergedOf heap MB`, heapMb() - base);
    put(`${count} offices mergedOf people`, merged.people.length);
    await med(`${count} offices mergedOf`, () => mergedOf(data, WASM, kids, ownSettings), 3);
  }
}

async function factsBaseline(state: AppState, tmp: string): Promise<void> {
  const w = factsWindow(END);
  const first = performance.now();
  daySeries(state, w.from, w.to);
  put('daySeries one company, window of 381 days first ms', performance.now() - first);
  const xs = [0, 1, 2].map(() => {
    const a = performance.now();
    daySeries(state, w.from, w.to);
    return performance.now() - a;
  });
  put('daySeries one company median ms (3 more runs)', [...xs].sort((a, b) => a - b)[1]);
  const dir = path.join(tmp, 'mirror-one');
  await makeFacts(dir, WASM, 'off-0', END);
  const file = factsFile(dir, 'off-0');
  if (file) put('facts file KB', fs.statSync(file).size / 1024);
}

function hkaiBaseline(state: AppState): void {
  const a = performance.now();
  for (let i = 0; i < DAYS; i++) hkaiCounts(state, addDays(END, -i));
  const total = performance.now() - a;
  put('hkaiCounts all days total ms (baseline for the facts copy, L2.2)', total);
  put('hkaiCounts per day ms', total / DAYS);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-levels-'));
  try {
    const sizes = [N, Math.max(5, N - 20), N + 20];
    const companies = [];
    for (let i = 0; i < sizes.length; i++) {
      const dir = path.join(tmp, `db-${i}`);
      fs.mkdirSync(dir);
      companies.push(await makeCompany(sizes[i], dir));
    }
    const main = companies[0];
    put(
      'runtime',
      process.versions.electron
        ? `electron ${process.versions.electron}, node ${process.versions.node}`
        : `plain node ${process.versions.node}`,
    );
    put('heap measured with gc', gc ? 'yes' : 'NO (--expose-gc missing: heap numbers are rough)');
    put('N / DAYS', `${N} / ${DAYS} (companies ${sizes.join(', ')})`);
    put('company db KB', main.bytes.length / 1024);
    await onePack(main.bytes, main.validate, tmp);
    await changePack(main.state, tmp);
    await mirrors(tmp, main.state.settings);
    hkaiBaseline(main.state);
    await factsBaseline(main.state, tmp);
    const grown = R[`${Math.max(...OFFICES)} offices mergedOf heap MB`];
    const verdict = typeof grown === 'number' && grown <= BUDGET_MB ? 'PASS' : 'WARN';
    // peak, not only what stays held: mergedOf opens every copy in turn
    put('process peak RSS MB (includes making the fake data)', process.resourceUsage().maxRSS / 1024);
    put(`budget: merged ${Math.max(...OFFICES)} offices <= +${BUDGET_MB} MB heap`, verdict);
    if (process.env.JSON) console.log(JSON.stringify(R, null, 2));
    else for (const [k, v] of Object.entries(R)) console.log(`${k.padEnd(72)} ${v}`);
    const at = process.argv.indexOf('--out');
    if (at > 0) fs.writeFileSync(process.argv[at + 1], JSON.stringify(R, null, 2));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
