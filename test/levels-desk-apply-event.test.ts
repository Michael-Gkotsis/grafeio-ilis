// L3.3a: main tells the window ONCE after rows of another desk went into the live database (the `onRemote` event).
import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

const electron = vi.hoisted(() => ({ handlers: new Map<string, unknown>() }));
vi.mock('electron', () => ({
  ipcMain: { handle: (c: string, f: unknown) => electron.handlers.set(c, f) },
  app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' },
}));

import { Store } from '../src/main/db';
import { setStore, setWin } from '../src/main/app/state';
import { setDeskOrg } from '../src/main/app/deskGuard';
import { applyFromDesk, replayOwnRows } from '../src/main/features/org/deskApply';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { EVENTS } from '../src/shared/ipc/contract';
import { addDesk, readOrg } from '../src/core/org';
import { fakeState } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

describe('the onRemote event', () => {
  it('is sent once per good apply, never for nothing, and is in the contract', async () => {
    const st = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'gi-dev-')), WASM);
    await st.open();
    st.commit(fakeState(3));
    st.flush();
    const r = addDesk({ ...readOrg(null, () => 'o1'), desk: 'main' }, '3ο Γραφείο', ['people'], 'd3');
    if (!r.ok) throw new Error(r.error);
    st.setJournal(journalCtxOf(r.org));
    setStore(st);
    setDeskOrg(r.org);
    const send = vi.fn();
    setWin({ webContents: { send } } as never);
    const person = JSON.stringify({ ...fakeState(3).people[0], notes: 'ΝΕΟ' });
    expect(
      applyFromDesk([{ n: 1, tbl: 'person', key: '1', data: person }], { desk: 'd3', name: '3ο Γραφείο' }),
    ).toEqual({ applied: 1, skipped: 0 });
    expect(send.mock.calls).toEqual([[EVENTS.onRemote.channel]]);
    expect(applyFromDesk([{ n: 2, tbl: 'guard', key: 'd', data: '{}' }], { desk: 'd3', name: 'x' }).applied).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
    setDeskOrg(null);
    expect(replayOwnRows([{ n: 3, tbl: 'person', key: '1', data: person }])).toEqual({ applied: 0, skipped: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    setWin(null);
  });
});
