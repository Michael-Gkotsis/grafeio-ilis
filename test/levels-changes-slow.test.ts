// L2.6 + L2.7 (slow tier): three companies change data for 60 days; packages come late, twice, out of order, some are lost, the
// journal base is renewed once (a restore), the answers (real `.gila` files, written by the unit code and read by the company code)
// come late, twice, out of order or never, and at the end every copy equals its owner and no journal has a row up to its `acked`. Seeds 1..20 (`SEEDS=n` for more).
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadState } from '../src/main/shared/db/loadState';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { takePackAsync } from '../src/main/features/org/packs';
import { sendPackage } from '../src/main/features/org/sendPack';
import { takeAnswerBytes, writeAnswer, type AnswerEnv } from '../src/main/features/org/receipts';
import type { OrgFile } from '../src/core/org';
import type { AppState } from '../src/shared/domain';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const SEEDS = Number(process.env.SEEDS) || 20;
const DAYS = 60;
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-chs-'));

/** A small seeded generator (mulberry32): the same seed gives the same run. */
function rng(seed: number) {
  let a = seed * 2654435761;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => Math.floor(next() * n);
  return { next, int, chance: (p: number) => next() < p, pick: <T>(l: T[]): T => l[int(l.length)] };
}
type Rng = ReturnType<typeof rng>;

const tally = { full: 0, changes: 0, old: 0, needFull: 0, answers: 0 };
let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: () => WASM });
});
const stateOf = (file: string): AppState => {
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    return loadState(db);
  } finally {
    db.close();
  }
};
const day = (n: number) =>
  `2026-${String(1 + Math.floor(n / 28)).padStart(2, '0')}-${String(1 + (n % 28)).padStart(2, '0')}`;

/** One random commit: people, statuses, guards, caps, notes (id lists), day plans (objects), settings, deletes, reorders. */
function mutate(st: Store, r: Rng, d: number): void {
  const s = st.state;
  const k = r.int(9);
  const ids = s.people.map((p) => p.id);
  const nextId = Math.max(0, ...ids, ...Object.keys(s.caps).map(Number)) + 1;
  const wl = (s.weaponLog ?? []) as unknown as { id: string; v: number }[];
  if (k === 0 || !ids.length) {
    const p = { ...fakePeople(nextId)[nextId - 1], id: nextId };
    st.commit({ ...s, people: [...s.people, p] });
  } else if (k === 1) {
    const id = r.pick(ids);
    st.commit({ ...s, people: s.people.map((p) => (p.id === id ? { ...p, room: r.int(9) } : p)) });
  } else if (k === 2 && ids.length > 3) {
    const id = r.pick(ids);
    st.commit({ ...s, people: s.people.filter((p) => p.id !== id) });
  } else if (k === 3) {
    st.commit({ ...s, guards: { ...s.guards, [day(d + r.int(5))]: { a: r.int(50), b: r.int(50) } } });
  } else if (k === 4) {
    const rest = Object.fromEntries(Object.entries(s.guards).slice(r.int(3)));
    st.commit({ ...s, guards: rest });
  } else if (k === 5) {
    st.commit({ ...s, caps: { ...s.caps, [r.pick(ids)]: { none: r.chance(0.5) } as never } });
  } else if (k === 6) {
    // an id list: replace, add, remove, or reorder
    const op = r.int(4);
    const list =
      op === 0 || !wl.length
        ? [...wl, { id: `w${d}-${r.int(1e6)}`, v: 1 }]
        : op === 1
          ? wl.map((w, i) => (i === 0 ? { ...w, v: w.v + 1 } : w))
          : op === 2
            ? wl.slice(1)
            : [...wl].reverse();
    st.commit({ ...s, weaponLog: list as never });
  } else if (k === 7) {
    const dp = { ...s.dayPlan } as Record<string, unknown>;
    if (r.chance(0.3)) delete dp[Object.keys(dp)[0]];
    else dp[day(d + r.int(9))] = { out: r.int(24) };
    st.commit({ ...s, dayPlan: dp as never });
  } else {
    st.commit({ ...s, lastExpire: day(d), settings: { ...s.settings, unitName: 'Λ' + r.int(99) } as never });
  }
}

interface Desk {
  id: string;
  st: Store;
  dir: string;
  out: string;
  org: OrgFile;
  restored: boolean;
  ans: AnswerEnv;
}

function runSeed(seed: number) {
  return async () => {
    const r = rng(seed);
    const data = tmp();
    const adir = tmp();
    const tenvOf = (st: Store) => ({ dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) });
    let orgU: OrgFile = { self: unit, children: [], remindDays: 1 };
    const desks: Desk[] = [];
    for (let i = 0; i < 3; i++) {
      const self = { id: `co-${i}`, level: 'company' as const, name: `${i + 1}ος Λόχος` };
      const dir = tmp();
      const st = new Store(dir, WASM);
      await st.open();
      st.setJournal({ office: self.id, desk: 'main' });
      const ans: AnswerEnv = {
        head: async () => {
          st.flush();
          return (await peekJournal(WASM, path.join(dir, 'ilh.db'))).head;
        },
        prune: (n) => st.pruneJournal(n),
      };
      desks.push({
        id: self.id,
        st,
        dir,
        out: tmp(),
        org: { self, parent: unit, children: [], remindDays: 1 },
        restored: false,
        ans,
      });
      orgU = { ...orgU, children: [...orgU.children, self] };
    }
    const env = { schema: SCHEMA_VERSION, appVersion: 't' };
    const queue: { due: number; desk: Desk; file: string }[] = [];
    const answers: { due: number; desk: Desk; file: string }[] = [];
    let clock = 0;
    let curDay = 0;
    let settling = false;
    const sendFrom = async (dk: Desk, at: string) => {
      dk.st.flush();
      const file = path.join(dk.dir, 'ilh.db');
      const peek = await peekJournal(WASM, file, dk.org.acked);
      const res = sendPackage(dk.out, dk.org, at, env, peek, fs.statSync(file).size, () => fs.readFileSync(file));
      if (!res.ok) throw new Error(res.error);
      dk.org = res.org;
      tally[res.kind]++;
      return res.file;
    };
    const deliver = async (dk: Desk, file: string) => {
      const res = await takePackAsync(tenvOf(dk.st), orgU, fs.readFileSync(file), path.basename(file), (j) =>
        applyChangesFile(WASM, j.live, j.rows),
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        if (res.status === 'old') tally.old++;
        if (res.org.children.find((c) => c.id === dk.id)?.needFull) tally.needFull++;
        orgU = res.org;
      }
      // the office above answers (a real file): the answer may be lost, late, twice or out of order
      const stamp = `2026-12-01T10:${String(Math.floor(clock / 60) % 60).padStart(2, '0')}:${String(clock++ % 60).padStart(2, '0')}`;
      const w = writeAnswer(adir, orgU, dk.id, stamp, 't');
      if (!w.ok) return; // the unit holds no position yet (a full package with no base)
      tally.answers++;
      if (!settling && r.chance(0.3)) return; // lost
      for (let c = 0, n = !settling && r.chance(0.2) ? 2 : 1; c < n; c++)
        answers.push({ due: settling ? 0 : curDay + r.int(4), desk: dk, file: w.file });
    };
    const readAnswers = async (due: number) => {
      const ready = answers.filter((q) => q.due <= due);
      for (const q of ready) answers.splice(answers.indexOf(q), 1);
      for (const q of [...ready].sort(() => r.next() - 0.5)) {
        const res = await takeAnswerBytes(q.desk.org, fs.readFileSync(q.file), q.desk.ans);
        expect(res.ok).toBe(true);
        if (res.ok) q.desk.org = res.org;
      }
    };
    const take = async (due: number) => {
      const ready = queue.filter((q) => q.due <= due);
      for (const q of ready) queue.splice(queue.indexOf(q), 1);
      for (const q of [...ready].sort(() => r.next() - 0.5)) await deliver(q.desk, q.file);
    };
    for (let d = 0; d < DAYS; d++) {
      curDay = d;
      for (const dk of desks) for (let i = 0, n = r.int(4); i < n; i++) mutate(dk.st, r, d);
      const rest = desks.find((x) => !x.restored && r.chance(0.02));
      if (rest) {
        rest.restored = true; // a restore: the base is renewed, the numbers start a new series
        rest.st.setJournal(null);
        rest.st.setJournal({ office: rest.id, desk: 'main' });
      }
      for (const dk of desks) {
        if (r.int(3) !== 0) continue;
        const file = await sendFrom(dk, `${day(d)}T10:00:${String(r.int(60)).padStart(2, '0')}`);
        if (r.chance(0.2)) continue; // lost
        const copies = r.chance(0.2) ? 2 : 1; // twice
        for (let c = 0; c < copies; c++) queue.push({ due: d + r.int(4), desk: dk, file });
      }
      await take(d);
      await readAnswers(d);
    }
    await take(Infinity);
    await readAnswers(Infinity);
    settling = true;
    // settle: a normal send; when a copy needs a full package, the ask goes up (the sender forgets the answer)
    for (const dk of desks) {
      for (let round = 0; round < 3; round++) {
        await deliver(dk, await sendFrom(dk, `2027-01-01T10:00:0${round}`));
        await readAnswers(Infinity); // the answer of this round (never lost here)
        if (!orgU.children.find((c) => c.id === dk.id)?.needFull) break;
      }
      dk.st.flush();
      const acked = dk.org.acked;
      const head = (await peekJournal(WASM, path.join(dk.dir, 'ilh.db'))).head;
      if (acked && acked.base === head.base) expect(head.first).toBeGreaterThan(acked.n); // confirmed rows are gone
      expect(stateOf(path.join(data, 'orgs', dk.id, 'ilh.db'))).toEqual(stateOf(path.join(dk.dir, 'ilh.db')));
    }
  };
}

describe('packages in any order (seeded)', () => {
  for (let seed = 1; seed <= SEEDS; seed++) it(`seed ${seed}: every copy equals its owner`, runSeed(seed), 60000);
});

describe('the runs were not trivial', () => {
  it('changes were sent, some came before, and some needed a full package', () => {
    expect(tally.changes).toBeGreaterThan(SEEDS);
    expect(tally.old).toBeGreaterThan(0);
    expect(tally.full).toBeGreaterThan(SEEDS);
    console.log('l27 slow tally', JSON.stringify(tally));
  });
});
