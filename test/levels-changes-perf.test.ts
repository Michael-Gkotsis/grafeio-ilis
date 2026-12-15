// L2.6: a package of changes for one day of a company: make <= 50 ms, take <= 50 ms, <= 20 KB (gzip).
//
// Purpose: `benchState({ n: 150, days: 120, full: true })` + a day (an autofill of tomorrow and 3 leaves) saved back and forth;
//   per round: make the package (read the journal of the flushed file + write), take it (rows into the copy, check, rename),
//   median of 8. The numbers of a full package are printed next to it.
// Does NOT: check the content (test/levels-changes.test.ts, levels-changes-slow.test.ts).
// Why: the plan (Michael 15/12) says «Make and take a change package (1 day of a company): ≤ 50 ms each, ≤ 20 KB». The limits
//   are for this machine; the Atom PC is slower, so they are tight on purpose.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import { Store } from '../src/main/db';
import { apply } from '../src/shared/commands';
import { addDays } from '../src/core/lib/dates';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { peekJournal } from '../src/main/shared/db/journalPeek';
import { takePackAsync } from '../src/main/features/org/packs';
import { sendPackage } from '../src/main/features/org/sendPack';
import { takeAnswerBytes, writeAnswer } from '../src/main/features/org/receipts';
import type { OrgFile } from '../src/core/org';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const END = '2026-12-14' as const;
const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-cperf-'));

describe('package of changes: one day of a company', () => {
  it('make <= 50 ms, take <= 50 ms, <= 20 KB', async () => {
    const s = benchState({ n: 150, days: 120, end: END, full: true });
    const ctx = {
      today: END,
      newId: (() => {
        let i = 0;
        return () => 'j' + ++i;
      })(),
    };
    const day = addDays(END, 1);
    let b = apply(s, { t: 'autofill', date: day }, ctx).state;
    for (const p of [5, 6, 7])
      b = apply(
        b,
        { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [p], from: END, to: addDays(END, 2) } },
        ctx,
      ).state;
    const company = { id: 'co', level: 'company' as const, name: 'Λόχος' };
    const unit = { id: 'un', level: 'unit' as const, name: 'Μονάδα' };
    const dir = tmp();
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(s);
    st.setJournal({ office: 'co', desk: 'main' });
    const data = tmp();
    const out = tmp();
    const env = { schema: SCHEMA_VERSION, appVersion: 't' };
    const file = path.join(dir, 'ilh.db');
    let orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
    let orgU: OrgFile = { self: unit, children: [company], remindDays: 1 };
    const tenv = { dataDir: data, schema: SCHEMA_VERSION, validate: (f: string) => st.validate(f) };
    const round = async (at: string) => {
      st.flush();
      const t0 = performance.now();
      const peek = await peekJournal(WASM, file, orgC.acked);
      const r = sendPackage(out, orgC, at, env, peek, fs.statSync(file).size, () => fs.readFileSync(file));
      const made = performance.now() - t0;
      if (!r.ok) throw new Error(r.error);
      orgC = r.org;
      const t1 = performance.now();
      const t = await takePackAsync(tenv, orgU, fs.readFileSync(r.file), path.basename(r.file), (j) =>
        applyChangesFile(WASM, j.live, j.rows),
      );
      const took = performance.now() - t1;
      if (!t.ok) throw new Error(t.error);
      orgU = t.org;
      orgC = { ...orgC, acked: orgU.children[0].seq };
      return { kind: r.kind, made, took, bytes: fs.statSync(r.file).size };
    };
    const first = await round('2026-12-14T10:00:00'); // full
    expect(first.kind).toBe('full');
    const rows: Awaited<ReturnType<typeof round>>[] = [];
    for (let i = 0; i < 9; i++) {
      st.commit(i % 2 ? s : b);
      rows.push(await round(`2026-12-15T10:00:0${i}`));
    }
    st.close();
    const ch = rows.slice(1);
    expect(ch.every((r) => r.kind === 'changes')).toBe(true);
    const made = median(ch.map((r) => r.made));
    const took = median(ch.map((r) => r.took));
    const bytes = Math.max(...ch.map((r) => r.bytes));
    console.log(
      `l26 perf: full package ${(first.bytes / 1024).toFixed(0)} KB, make ${first.made.toFixed(0)} ms, take ${first.took.toFixed(0)} ms | ` +
        `changes ${(bytes / 1024).toFixed(1)} KB, make ${made.toFixed(1)} ms, take ${took.toFixed(1)} ms`,
    );
    expect(bytes).toBeLessThanOrEqual(20 * 1024);
    expect(made).toBeLessThanOrEqual(50);
    expect(took).toBeLessThanOrEqual(50);
  }, 120000);
});

describe('an answer', () => {
  it('write <= 10 ms, read <= 10 ms (L2.7; the rows are pruned in memory here: the prune itself is one DELETE)', async () => {
    const company = { id: 'co', level: 'company' as const, name: 'Λόχος' };
    const unit = { id: 'un', level: 'unit' as const, name: 'Μονάδα' };
    const orgU: OrgFile = { self: unit, children: [{ ...company, seq: { base: 'b', n: 500 } }], remindDays: 1 };
    const orgC: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
    const dir = tmp();
    const env = { head: async () => ({ base: 'b', next: 10000 }), prune: () => {} };
    const w: number[] = [];
    const r: number[] = [];
    for (let i = 0; i < 15; i++) {
      const t0 = performance.now();
      const res = writeAnswer(dir, orgU, 'co', `2026-12-15T10:00:${String(i).padStart(2, '0')}`, 't');
      w.push(performance.now() - t0);
      if (!res.ok) throw new Error(res.error);
      const bytes = fs.readFileSync(res.file);
      const t1 = performance.now();
      const taken = await takeAnswerBytes({ ...orgC, acked: { base: 'b', n: i } }, bytes, env);
      r.push(performance.now() - t1);
      expect(taken.ok && taken.status).toBe('new');
    }
    console.log(`l27 perf: answer write ${median(w).toFixed(1)} ms, read ${median(r).toFixed(1)} ms`);
    expect(median(w)).toBeLessThanOrEqual(10);
    expect(median(r)).toBeLessThanOrEqual(10);
  });
});
