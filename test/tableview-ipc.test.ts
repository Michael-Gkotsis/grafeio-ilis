// «Όλη η Μονάδα»: two offices with a copy and one with no app, joined into one table; the job in the worker.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildSync } from 'esbuild';
import { beforeAll, describe, expect, it } from 'vitest';
import { colTexts, mergeAnswers, NO_APP_NOTE, runTable, type TableDef } from '../src/core/tableview';
import { INVOKE } from '../src/shared/ipc/contract';
import { GUARD } from '../src/shared/ipc/guard';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { writeSumsFile } from '../src/main/shared/facts/sums';
import { off, useWorker, workerUp } from '../src/main/offload';
import { Store } from '../src/main/db';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tableview-'));
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };
const month = { k: 'month' } as const;
const states = [24, 18].map((n) => benchState({ n, days: 30, fut: 0, end: TODAY }));
const children = [
  { id: 'a', level: 'company' as const, name: 'Λόχος Α', last: { at: '2026-12-09T08:00:00', file: 'a.gil' } },
  { id: 'b', level: 'company' as const, name: 'Λόχος Β' },
  {
    id: 'c',
    level: 'company' as const,
    name: 'Λόχος Γ',
    noApp: true as const,
    last: { at: '2026-12-08T08:00:00', file: 'c.xlsx' },
  },
];
const env = { dir, wasm: WASM, children };
const own = fakeState(3);

beforeAll(async () => {
  for (const [i, id] of ['a', 'b'].entries()) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tv-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit(states[i]);
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
  }
  writeSumsFile(dir, 'c', { v: 1, days: { [TODAY]: { total: 30, apo: 4, kol: 2, avail: 24, guardsN: 0 } } } as never);
  buildSync({
    entryPoints: [path.join(__dirname, '..', 'src', 'main', 'worker.ts')],
    bundle: true,
    platform: 'node',
    target: 'node16',
    format: 'cjs',
    outfile: path.join(dir, 'worker.js'),
    logLevel: 'error',
    external: ['electron'],
  });
  useWorker(path.join(dir, 'worker.js'));
}, 60_000);

const table = async (def: TableDef) => {
  const r = await runTableJob('ALL', env, own, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const alone = (i: number, def: TableDef) => {
  const r = runTable(states[i], def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('the merge of two offices and one with no app', () => {
  it('one row for each office, «Σύνολο» = their sum, the office with no app gives only the daily report', async () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total', 'hk.total'], period: { k: 'today' } };
    const r = await table(def);
    expect(r.rows.map((x) => x.label)).toEqual(['Λόχος Α', 'Λόχος Β', 'Λόχος Γ']);
    expect(r.rows[2].cells).toEqual([null, 30]);
    const a = alone(0, def).rows[0].cells as number[];
    const b = alone(1, def).rows[0].cells as number[];
    expect(r.ends[0].cells).toEqual([a[0] + b[0], a[1] + b[1] + 30]);
    expect(r.ages.map((x) => [x.name, x.day, !!x.noApp])).toEqual([
      ['Λόχος Α', '2026-12-09', false],
      ['Λόχος Β', null, false],
      ['Λόχος Γ', '2026-12-08', true],
    ]);
  });
  it('rows by day are added day by day', async () => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: month };
    const r = await table(def);
    const a = alone(0, def).rows;
    const b = alone(1, def).rows;
    expect(r.rows.map((x) => x.cells[0])).toEqual(a.map((x, i) => (x.cells[0] as number) + (b[i].cells[0] as number)));
  });
  it('rows of people keep the office, a ratio is made again from the totals', async () => {
    const people = await table({ v: 1, row: { by: 'person', under: 'room' }, cols: ['pd.duty'], period: month });
    expect(people.rows.every((x) => x.key.startsWith('a/') || x.key.startsWith('b/'))).toBe(true);
    expect(people.rows.find((x) => x.kind === 'group')!.label).toMatch(/^Λόχος Α · Θ\d+$/);
    const def: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.per'], period: month };
    const g = await table(def);
    const [x, y] = [alone(0, def).ratios!['pd.per'], alone(1, def).ratios!['pd.per']];
    expect(g.ends[0].cells[0]).toBeCloseTo((x[0] + y[0]) / (x[1] + y[1]), 10);
  });
  it('the list of a row goes to its office, of «Σύνολο» to all of them', async () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' } };
    const r = await table(def);
    const one = await runWhoJob('ALL', env, own, def, 'a', 'str.total', WHEN);
    expect(one.ok && one.n).toBe(r.rows[0].cells[0]);
    const all = await runWhoJob('ALL', env, own, def, 'total', 'str.total', WHEN);
    if (!all.ok) throw new Error(all.error);
    expect(all.n).toBe(r.ends[0].cells[0]);
    expect(all.heads).toContain('Γραφείο');
    const none = await runWhoJob('ALL', env, own, def, 'c', 'str.total', WHEN);
    expect(none.ok && [none.n, none.note]).toEqual([0, NO_APP_NOTE]);
  });
  it('one office below reads its copy; no copy is a Greek sentence', async () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' } };
    const r = await runTableJob('a', env, own, def, WHEN);
    expect(r.ok && r.rows[0].cells[0]).toBe(alone(0, def).rows[0].cells[0]);
    expect(await runTableJob('zz', env, own, def, WHEN)).toEqual({
      ok: false,
      error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.',
    });
    expect(await runTableJob('ALL', { ...env, children: [] }, own, def, WHEN)).toEqual({
      ok: false,
      error: 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.',
    });
  });
});

describe('the channels and the worker', () => {
  it('both pass the read-only guard', () => {
    expect([INVOKE.tableRun.channel, INVOKE.tableWho.channel]).toEqual(['table:run', 'table:who']);
    expect([GUARD.tableRun, GUARD.tableWho]).toEqual(['pass', 'pass']);
  });
  it('the worker answers as the main process does', async () => {
    const s = fakeState(30);
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.total', 'duty.empty'], period: month };
    const no = () => Promise.reject(new Error('not here'));
    const far = await off('tableRun', ['own', dir, '', [], def, WHEN], no, s);
    expect(workerUp()).toBe(true);
    expect(far).toEqual(runTable(s, def, WHEN));
    const who = await off('tableWho', ['own', dir, '', [], def, TODAY, 'str.total', WHEN], no, s);
    expect(who.ok && who.n).toBe(30);
  }, 30_000);
});

describe('the merge of days with no duties yet', () => {
  const def: TableDef = {
    v: 1,
    row: { by: 'day' },
    cols: ['str.free', 'duty.empty'],
    period: { k: 'range', from: '2026-12-09', to: '2026-12-12' },
  };
  const noPlan = (i: number) => ({
    ...states[i],
    guards: Object.fromEntries(Object.entries(states[i].guards).filter(([d]) => d <= TODAY)),
  });
  const merged = (a: (typeof states)[number], b: (typeof states)[number]) => {
    const parts = [a, b].map((s, i) => {
      const r = runTable(s, def, WHEN);
      if (!r.ok) throw new Error(r.error);
      return { id: 'ab'[i], name: 'Λόχος ' + i, day: null, answer: r };
    });
    return { parts, r: mergeAnswers(def, colTexts(own), parts, { from: TODAY, to: TODAY, ref: TODAY }) };
  };

  it('a day is unplanned only when every office says so; a missing value is left out of the sum', () => {
    const planned = runTable(states[1], def, WHEN);
    if (!planned.ok) throw new Error(planned.error);
    const both = merged(noPlan(0), noPlan(1)).r;
    expect(both.rows.map((x) => !!x.unplanned)).toEqual([false, false, true, true]);
    expect(both.rows[2].cells[0]).toBeNull();
    const withPlan = {
      ...states[1],
      guards: { ...states[1].guards, '2026-12-11': states[1].guards[TODAY], '2026-12-12': states[1].guards[TODAY] },
    };
    const one = merged(noPlan(0), withPlan);
    expect(one.r.rows.map((x) => !!x.unplanned)).toEqual([false, false, false, false]);
    expect(one.r.rows[2].cells[0]).toBe(one.parts[1].answer.rows[2].cells[0]);
    expect(one.r.rows[2].cells[0]).not.toBeNull();
  });

  it('the closing lines of the merge fold the days up to today', () => {
    const { r } = merged(noPlan(0), noPlan(1));
    expect(r.endDays).toBe(2);
    expect(r.ends[0].label).toBe('Μέσος όρος ως σήμερα (2 μέρες)');
    expect(r.ends[1].cells[1]).toBe(Math.max(r.rows[0].cells[1] as number, r.rows[1].cells[1] as number));
  });
});

describe('own columns over «Όλη η Μονάδα»', () => {
  const own1: TableDef['own'] = [
    {
      id: 'own:aaaaaa',
      name: 'Μερίδιο',
      kind: 'pct',
      f: { t: 'share', of: { t: 'col', id: 'hk.total' } },
      show: 'pct',
      dec: 1,
      end: 'same',
    },
  ];
  const def: TableDef = {
    v: 1,
    row: { by: 'office' },
    cols: ['own:aaaaaa'],
    period: { k: 'today' },
    sort: { col: 'own:aaaaaa', dir: 'down' },
    own: own1,
  };
  it('the share of each office comes from the total of all, also with the office with no app', async () => {
    const r = await table(def);
    const base = await table({ ...def, cols: ['hk.total'], sort: undefined, own: undefined });
    const all = base.ends[0].cells[0] as number;
    const shares = base.rows.map((x) => ((x.cells[0] as number) / all) * 100).sort((a, b) => b - a);
    for (const [i, x] of r.rows.entries()) expect(x.cells[0]).toBeCloseTo(shares[i], 8);
    expect(r.ends[0].cells).toEqual([100]);
  });
  it('an own number has no list; the list of another column still answers', async () => {
    const who = await runWhoJob(
      'ALL',
      env,
      own,
      { ...def, cols: ['str.total', 'own:aaaaaa'] },
      'total',
      'own:aaaaaa',
      WHEN,
    );
    expect(who).toEqual({ ok: false, error: 'Αυτός ο αριθμός δεν έχει λίστα ανθρώπων' });
    const list = await runWhoJob(
      'ALL',
      env,
      own,
      { ...def, cols: ['str.total', 'own:aaaaaa'] },
      'total',
      'str.total',
      WHEN,
    );
    expect(list.ok).toBe(true);
  });
});

describe('a comparison over the offices', () => {
  const offices: TableDef = {
    v: 1,
    row: { by: 'office' },
    cols: ['str.total', 'hk.total'],
    period: { k: 'today' },
    turned: true,
    cmp: { by: 'office', ids: ['c', 'a', 'zz'], diff: true },
  };
  it('the named offices in their order; a gone one has no numbers', async () => {
    const r = await table(offices);
    expect(r.rows.map((x) => x.label)).toEqual(['Λόχος Γ', 'Λόχος Α', 'zz']);
    const all = await table({ v: 1, row: { by: 'office' }, cols: offices.cols, period: offices.period });
    expect(r.rows[1].cells).toEqual(all.rows[0].cells);
    expect(r.rows[2].cells).toEqual([null, null]);
    expect(r.ends).toEqual([]);
    expect(r.diff).toBeUndefined();
    const two = await table({ ...offices, cmp: { by: 'office', ids: ['a', 'b'], diff: true } });
    const [x, y] = two.rows.map((l) => l.cells as number[]);
    expect(two.diff).toEqual([y[0] - x[0], y[1] - x[1]]);
    const who = await runWhoJob('ALL', env, own, offices, 'a', 'str.total', WHEN);
    expect(who.ok && who.n).toBe(r.rows[1].cells[0]);
  });
  it('a period line is «Σύνολο» of «Όλη η Μονάδα» over that period, and its list adds up', async () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['pd.duty', 'pd.men'],
      period: month,
      turned: true,
      cmp: {
        by: 'period',
        list: [
          { k: 'back', n: 1 },
          { k: 'back', n: 0 },
        ],
      },
    };
    const r = await table(def);
    expect(r.rows.map((x) => x.label)).toEqual(['Νοέμβριος', 'Δεκέμβριος']);
    const dec = await table({
      v: 1,
      row: { by: 'office' },
      cols: ['pd.duty'],
      period: { k: 'range', from: '2026-12-01', to: TODAY },
    });
    expect(r.rows[1].cells[0]).toBe(dec.ends[0].cells[0]);
    const men = [0, 1].map((i) =>
      alone(i, { v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.men'], period: month }),
    );
    expect(r.rows[1].cells[1]).toBe((men[0].ends[0].cells[0] as number) + (men[1].ends[0].cells[0] as number));
    const who = await runWhoJob('ALL', env, own, def, 'c:1', 'pd.duty', WHEN);
    expect(who.ok && who.n).toBe(r.rows[1].cells[0]);
    expect(who.ok && who.title).toContain('Δεκέμβριος');
  });
});

describe('the own office in the total', () => {
  const mine = benchState({ n: 9, days: 30, fut: 0, end: TODAY });
  const self = { id: 'u', level: 'unit' as const, name: '1η Μονάδα', self: true as const };
  const withMine = { ...env, children: [self, ...children] };
  const ask = async (def: TableDef, e = withMine) => {
    const r = await runTableJob('ALL', e, mine, def, WHEN);
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  const byOffice: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' } };
  const own = runTable(mine, byOffice, WHEN);
  const n = own.ok ? (own.rows[0].cells[0] as number) : NaN;

  it('is the first line, read from the live state, and «Σύνολο» is the sum of the offices', async () => {
    const [r, below] = [await ask(byOffice), await ask(byOffice, env)];
    expect(r.rows[0]).toMatchObject({ key: 'u', label: '1η Μονάδα', self: true });
    expect(r.rows[0].cells[0]).toBe(n);
    expect(r.rows.slice(1)).toEqual(below.rows);
    expect(r.ends[0].cells[0]).toBe((below.ends[0].cells[0] as number) + n);
    expect(r.self).toBe('shown');
    expect(r.officeWords).toEqual(below.officeWords);
    expect(r.ages[0]).toEqual({ id: 'u', name: '1η Μονάδα', day: TODAY });
  });
  it('is in the lists of its row and of «Σύνολο»', async () => {
    const r = await ask(byOffice);
    const one = await runWhoJob('ALL', withMine, mine, byOffice, 'u', 'str.total', WHEN);
    expect(one.ok && one.n).toBe(n);
    const all = await runWhoJob('ALL', withMine, mine, byOffice, 'total', 'str.total', WHEN);
    expect(all.ok && all.n).toBe(r.ends[0].cells[0]);
  });
  it('is in the days, in a comparison of offices and in one of periods', async () => {
    const days: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.total'], period: { k: 'today' } };
    expect((await ask(days)).rows[0].cells[0]).toBe(((await ask(days, env)).rows[0].cells[0] as number) + n);
    const cmp = await ask({ ...byOffice, cmp: { by: 'office', ids: ['u', 'a'] } });
    expect(cmp.rows.map((x) => [x.key, x.cells[0]])).toEqual([
      ['u', n],
      ['a', alone(0, byOffice).rows[0].cells[0]],
    ]);
    const periods: TableDef = { ...days, cmp: { by: 'period', list: [{ k: 'back', n: 0 }, { k: 'back', n: 1 }] } };
    const [p, q] = [await ask(periods), await ask(periods, env)];
    expect(p.rows[0].cells[0]).not.toEqual(q.rows[0].cells[0]);
  });
  it('can be hidden like any line, and then leaves «Σύνολο»', async () => {
    const r = await ask({ ...byOffice, hide: ['u'] });
    expect(r.self).toBe('hidden');
    expect(r.ends[0].cells[0]).toBe((await ask(byOffice, env)).ends[0].cells[0]);
  });
  it('answers also when no office below has sent anything', async () => {
    const silent = { ...env, children: [self, { id: 'z', level: 'company' as const, name: 'Λόχος Ζ' }] };
    expect((await ask(byOffice, silent)).ends[0].cells[0]).toBe(n);
  });
  it('the worker answers as the main process does', async () => {
    const no = () => Promise.reject(new Error('not here'));
    const far = await off('tableRun', ['ALL', dir, WASM, withMine.children, byOffice, WHEN], no, mine);
    expect(far).toEqual(await ask(byOffice));
  }, 30_000);
});
