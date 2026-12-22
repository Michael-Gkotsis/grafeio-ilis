// The ranks of 2027, PR 2: a paper of 1/1 made on 31/12 shows the new ranks and has the same content as the one made
// after the daily job applied them, so it is not «changed». A paper of 31/12 keeps the old ranks. All names are invented.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { withRanksOn } from '../src/core/people/rankNext';
import type { AppState } from '../src/shared/domain';
import { Workbook } from '../src/main/xlsx';
import { zipHash } from '../src/main/ziphash';
import { fakeState } from './fixtures';

const ran = vi.hoisted(() => [] as string[]);
vi.mock('../src/main/features/commands', () => ({ runCmd: (c: { t: string }) => ran.push(c.t) }));
vi.mock('electron', () => ({
  app: {
    getVersion: () => '0.0.0',
    isPackaged: false,
    getPath: () => os.tmpdir(),
    setPath: () => undefined,
    getAppPath: () => os.tmpdir(),
  },
  BrowserWindow: class {},
  dialog: {},
  shell: {},
}));

const EVE = '2026-12-31';
const DAY = '2027-01-01';

async function world(): Promise<AppState> {
  const s = fakeState(6);
  s.cadreList = [{ id: 's1', rank: 'ΔΝΕΑΣ', hk: 'Δεκανείς', last: 'ΔΟΚΙΜΗ', first: 'ΑΛΦΑ', active: true }];
  const planned = apply(
    s,
    { t: 'setNewRanks', from: DAY, rows: [{ who: 'c', id: 's1', rank: 'ΛΧΙΑΣ Β΄' }] },
    { today: EVE, newId: () => 'n' },
  ).state;
  const { setStore } = await import('../src/main/app/state');
  setStore({ state: planned } as never);
  return planned;
}
const text = async (data: Buffer) => {
  const wb = await Workbook.open(data);
  return JSON.stringify(await Promise.all(wb.sheetNames().map((n) => wb.values(n, 120, 40))));
};

describe('produce and planned ranks', () => {
  it('the ΗΚΑΙ of 1/1 made on 31/12 is the one made after the job; 31/12 keeps the old row', async () => {
    const s = await world();
    expect(hkaiCounts(withRanksOn(s, DAY), DAY).rank['Λοχίες'].n).toBe(hkaiCounts(s, DAY).rank['Λοχίες'].n + 1);
    const applied = apply(s, { t: 'applyRanks' }, { today: DAY, newId: () => 'n' }).state;
    const { produce } = await import('../src/main/features/exports/build');
    const early = await produce('hkai', DAY, s);
    const late = await produce('hkai', DAY, applied);
    expect(await zipHash(early.data)).toBe(await zipHash(late.data));
    expect(await text(early.data)).not.toBe(await text((await produce('hkai', EVE, s)).data));
    // the paper of the eve is the one of a unit with no planned rank
    const plain = { ...s, cadreList: s.cadreList.map(({ rankNext: _, ...c }) => c) };
    expect(await zipHash((await produce('hkai', EVE, s)).data)).toBe(
      await zipHash((await produce('hkai', EVE, plain)).data),
    );
  });
  it('the three days of a ΠΣΚ each show the ranks of their own day', async () => {
    const s = await world();
    const applied = apply(s, { t: 'applyRanks' }, { today: DAY, newId: () => 'n' }).state;
    const { produce } = await import('../src/main/features/exports/build');
    expect(await text((await produce('frouraPsk', DAY, s)).data)).toBe(
      await text((await produce('frouraPsk', DAY, applied)).data),
    );
  });
});

describe('the daily job, the database and the linked Excel', () => {
  it('runs applyRanks only when a day has come (the app was closed on 1/1: the next start)', async () => {
    const { daily } = await import('../src/main/features/autowrite/daily');
    const { setStore } = await import('../src/main/app/state');
    const planned = await world();
    const boot = async (day: string) => {
      ran.length = 0;
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(day + 'T08:00:00'));
      setStore({ state: planned, hasAuditToday: () => true, backup: () => '', pruneBackups: () => {} } as never);
      daily();
      vi.useRealTimers();
      return ran.filter((t) => t === 'applyRanks').length;
    };
    expect(await boot(EVE)).toBe(0);
    expect(await boot('2027-01-07')).toBe(1);
  });
  it('the planned rank and the answers survive a save and a new start; the cadre Excel is written on the day', async () => {
    const planned = await world();
    const { Store } = await import('../src/main/db');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-ranks-'));
    const wasm = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const a = new Store(dir, wasm);
    await a.open();
    a.commit({ ...planned });
    a.flush();
    const b = new Store(dir, wasm);
    await b.open();
    expect(b.state.cadreList[0].rankNext).toEqual({ rank: 'ΛΧΙΑΣ Β΄', from: DAY });
    expect(b.state.settings.rankAsk).toEqual({ done: ['c:s1'] });
    const { kindsOf } = await import('../src/main/features/autowrite/schedule');
    const applied = apply(planned, { t: 'applyRanks' }, { today: DAY, newId: () => 'n' }).state;
    expect([...kindsOf(planned, applied)]).toContain('cadres');
  });
});
