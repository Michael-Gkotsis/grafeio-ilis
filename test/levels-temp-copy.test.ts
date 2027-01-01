// A temporary copy of another office is never forced to disk; the live database is, as before.
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { loadMirror } from '../src/main/shared/db/mirror';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
afterEach(() => vi.restoreAllMocks());

describe('fsync', () => {
  it('none for a temporary copy, the same as before for the live database', async () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-tc-'));
    const dir = path.join(data, 'orgs', 'co');
    const live = new Store(dir, WASM);
    await live.open();
    const spy = vi.spyOn(fs, 'fsyncSync');
    live.commit({ ...live.state, people: fakePeople(3) });
    live.flush(); // the file and its folder
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
    live.close();
    const file = fs.readFileSync(path.join(dir, 'ilh.db'));
    spy.mockClear();
    const copy = await loadMirror(data, WASM, 'co');
    expect(spy).not.toHaveBeenCalled();
    expect(copy?.people).toHaveLength(3);
    expect(fs.readFileSync(path.join(dir, 'ilh.db')).equals(file)).toBe(true);
  });
});
