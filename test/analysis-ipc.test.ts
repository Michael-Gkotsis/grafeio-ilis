// The loaded states behind a table of «Αναλύσεις» (`db/copyStates.ts`): a copy stays in memory while its file is the same,
// and «Όλη η Μονάδα» reads a changed copy again, with few offices (kept) and with many (one at a time).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import type { TableDef } from '../src/core/tableview';
import { cachedBy, forgetStates, KEEP_ALL } from '../src/main/shared/db/copyStates';
import { runTableJob } from '../src/main/shared/db/tableRun';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

describe('cachedBy', () => {
  it('loads again only when the file signature or the token changes, and keeps the last three', async () => {
    forgetStates();
    const a = fakeState(3);
    let loads = 0;
    const load = async () => {
      loads += 1;
      return a;
    };
    const tok = {};
    expect(await cachedBy('k', '1:1', tok, load)).toBe(a);
    expect(await cachedBy('k', '1:1', tok, load)).toBe(a);
    expect(loads).toBe(1);
    await cachedBy('k', '2:2', tok, load);
    await cachedBy('k', '2:2', {}, load);
    expect(loads).toBe(3);
    await cachedBy('k2', 's', null, load);
    await cachedBy('k3', 's', null, load);
    await cachedBy('k4', 's', null, load);
    expect(loads).toBe(6);
    await cachedBy('k', '2:2', null, load); // `k` was the oldest: gone
    expect(loads).toBe(7);
    expect(await cachedBy('none', 's', null, async () => null)).toBeNull();
  });
});

const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const DUTIES: TableDef = { v: 1, row: { by: 'office' }, cols: ['duty.filled'], period: { k: 'month' } };
const WHEN = { today: '2026-12-10', now: 600 };

/** `count` offices whose copies are on disk (company i % 2 of two fake ones), as the folders of `orgs/<id>/ilh.db`. */
async function copiesOf(
  count: number,
): Promise<{ env: { dir: string; wasm: string; children: never[] | unknown[] }; own: ReturnType<typeof fakeState> }> {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-analysis-all-'));
  const bytes = await Promise.all(
    [24, 18].map(async (n, k) => {
      const tmp = path.join(data, 'make-' + k);
      fs.mkdirSync(tmp, { recursive: true });
      const st = new Store(tmp, WASM);
      await st.open();
      st.commit(benchState({ n, days: 30, fut: 0, end: '2026-12-10', full: true }));
      st.flush();
      st.close();
      return fs.readFileSync(path.join(tmp, 'ilh.db'));
    }),
  );
  const children = Array.from({ length: count }, (_, i) => ({
    id: 'off-' + i,
    level: 'company' as const,
    name: 'Λόχος ' + i,
  }));
  children.forEach((c, i) => {
    fs.mkdirSync(path.join(data, 'orgs', c.id), { recursive: true });
    fs.writeFileSync(path.join(data, 'orgs', c.id, 'ilh.db'), bytes[i % 2]);
  });
  return { env: { dir: data, wasm: WASM, children }, own: fakeState(3) };
}

describe('a table of «Όλη η Μονάδα»', () => {
  it.each([3, KEEP_ALL + 2])(
    '%i offices: every copy is read, and a copy that changed is read again',
    async (count) => {
      forgetStates();
      const { env, own } = await copiesOf(count);
      const table = async (scope: string) => {
        const r = await runTableJob(scope, env as never, own, DUTIES, WHEN);
        if (!r.ok) throw new Error(r.error);
        return r;
      };
      const at = (t: Awaited<ReturnType<typeof table>>, label: string) =>
        t.rows.find((r) => r.label === label)!.cells[0];
      const first = await table('ALL');
      expect(first.rows).toHaveLength(count);
      // one office alone gives the same number as its row
      const one = await table('off-1');
      expect(one.rows[0].cells[0]).toBe(at(first, 'Λόχος 1'));
      expect(at(first, 'Λόχος 1')).toBeGreaterThan(0);
      // a copy that changed (a new package) is read again, whether the states were kept or not
      const orgs = path.join(env.dir, 'orgs');
      fs.copyFileSync(path.join(orgs, 'off-1', 'ilh.db'), path.join(orgs, 'off-0', 'ilh.db'));
      const changed = await table('ALL');
      expect(at(changed, 'Λόχος 0')).toBe(at(changed, 'Λόχος 1'));
      expect(at(changed, 'Λόχος 0')).not.toBe(at(first, 'Λόχος 0'));
    },
    120_000,
  );
});
