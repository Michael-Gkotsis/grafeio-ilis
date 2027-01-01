// A shared folder that stops is said, and the word goes when it works again (core/org/roundState.ts, features/org/roundLog.ts).
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { pollFolderAsync, writePack } from '../src/main/features/org/service';
import type { Apply, TakeEnv } from '../src/main/features/org/packs';
import { brokenOf, folderStop, loadRoundState, noteByHand, pollRounds } from '../src/main/features/org/roundLog';
import { deskPackName } from '../src/main/features/org/deskPack';
import { errorLine, readRoundState, stopSub, stopTitle, stoppedOf, whyOf, type OrgFile } from '../src/core/org';
import { orgFor } from './support/desk-sync-world';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gi-stop-'));
const up = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kid = { id: 'kid-1', level: 'company' as const, name: '1ος Λόχος' };
const other = { id: 'kid-2', level: 'company' as const, name: '2ος Λόχος' };
const unit: OrgFile = { self: up, children: [kid, other], remindDays: 1 };
const noApply = (async () => ({ ok: false, error: 'όχι' })) as unknown as Apply;
let db: Buffer;
let env: TakeEnv;

beforeAll(async () => {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  st.flush();
  db = fs.readFileSync(path.join(dir, 'ilh.db'));
  env = { dataDir: tmp(), schema: SCHEMA_VERSION, validate: (f) => st.validate(f) };
});

/** One poll of a unit on the real folder, as poll.ts runs the packages round. */
const poll = (dataDir: string, folder: string, at: string) =>
  pollRounds({
    dataDir,
    folder,
    at,
    packs: async () => ({ ok: true, bad: (await pollFolderAsync(env, unit, folder, noApply)).bad }),
  });
const at = (hm: string) => '2026-12-15T' + hm + ':00';

/** A share that can go away: a file takes the place of its parent, so nothing can make it again. */
function share() {
  const root = path.join(tmp(), 'share');
  const folder = path.join(root, 'Κοινός');
  fs.mkdirSync(folder, { recursive: true });
  return {
    folder,
    gone: () => {
      fs.rmSync(root, { recursive: true });
      fs.writeFileSync(root, '');
    },
    back: () => {
      fs.rmSync(root);
      fs.mkdirSync(folder, { recursive: true });
    },
  };
}

describe('the folder goes away and comes back', () => {
  it('counts the failed rounds, keeps the last good time over a restart and ends with a good round', async () => {
    const data = tmp();
    const s = share();
    const stop = () => stoppedOf(loadRoundState(data), s.folder);
    expect(await poll(data, s.folder, at('10:45'))).toBe(true);
    expect(stop()).toBeNull();
    s.gone();
    await poll(data, s.folder, at('10:50'));
    await poll(data, s.folder, at('10:55'));
    expect(stop()).toMatchObject({ why: 'gone', fails: 2, good: at('10:45') });
    await poll(data, s.folder, at('11:00'));
    // read from disk again each time: this is also what a restart sees
    const third = stop()!;
    expect(third.fails).toBe(3);
    expect(stopTitle(third, '2026-12-15')).toBe('Η ανταλλαγή σταμάτησε στις 10:45');
    expect(errorLine(third, 'D:\\Κοινός', '2026-12-15')).toBe(
      'Ο φάκελος D:\\Κοινός δεν ανοίγει. Τελευταία καλή ανταλλαγή 10:45.',
    );
    expect(stopSub(third, 'D:\\Κοινός')).toBe(
      'Ο κοινός φάκελος D:\\Κοινός δεν ανοίγει. Οι αλλαγές σου μένουν εδώ και θα φύγουν μόλις ανοίξει.',
    );
    s.back();
    expect(await poll(data, s.folder, at('11:05'))).toBe(true);
    expect(stop()).toBeNull();
    expect(await poll(data, s.folder, at('11:10'))).toBe(false); // nothing new for the screen
  });
  it('a folder that somebody deleted is not made again: no round runs, and a press says it', async () => {
    const dataDir = tmp(),
      f = share();
    fs.rmSync(f.folder, { recursive: true });
    const ran: string[] = [];
    await pollRounds({
      dataDir,
      folder: f.folder,
      at: at('09:00'),
      desks: async () => {
        ran.push('desks');
        fs.mkdirSync(f.folder, { recursive: true });
        return { ok: true };
      },
      packs: async () => {
        ran.push('packs');
        fs.mkdirSync(f.folder, { recursive: true });
        return { ok: true };
      },
    });
    expect(ran).toEqual([]);
    expect(fs.existsSync(f.folder)).toBe(false);
    expect(loadRoundState(dataDir).desks).toMatchObject({ why: 'gone', fails: 1 });
    expect(loadRoundState(dataDir).packs).toMatchObject({ why: 'gone', fails: 1 });
    expect(folderStop(f.folder)).toBe(`Ο φάκελος ${f.folder} δεν ανοίγει.`);
    fs.mkdirSync(f.folder, { recursive: true });
    expect(folderStop(f.folder)).toBeNull();
  });
  it('a round by hand that works ends it; another folder starts again', async () => {
    const data = tmp();
    const s = share();
    s.gone();
    await poll(data, s.folder, at('10:50'));
    expect(noteByHand(data, s.folder, at('10:52'))).toBe(true);
    expect(stoppedOf(loadRoundState(data), s.folder)).toBeNull();
    expect(stoppedOf(loadRoundState(data), 'άλλος')).toBeNull();
  });
  it('a package sent by hand ends it too, for an office with no desks', async () => {
    const data = tmp();
    const f = tmp();
    const gone = path.join(f, 'off');
    await pollRounds({ dataDir: data, folder: gone, at: at('10:50'), packs: async () => ({ ok: true }) });
    fs.mkdirSync(gone);
    expect(noteByHand(data, gone, at('10:52'), 'packs')).toBe(true);
    expect(loadRoundState(data)).toEqual({ folder: gone, packs: { good: at('10:52') } });
  });
  it('a round that throws is a failure with its code, and never throws out', async () => {
    const data = tmp();
    const folder = tmp();
    await pollRounds({
      dataDir: data,
      folder,
      at: at('10:00'),
      packs: async () => {
        throw Object.assign(new Error('x'), { code: 'ENOSPC' });
      },
    });
    expect(stoppedOf(loadRoundState(data), folder)?.why).toBe('full');
    expect([whyOf('EACCES'), whyOf('ENOENT'), whyOf('EIO'), whyOf(undefined)]).toEqual([
      'denied',
      'gone',
      'other',
      'other',
    ]);
    expect(readRoundState({ desks: 5, bad: [1], packs: { why: 'x' } })).toEqual({});
  });
});

describe('a broken file of one office', () => {
  it('is said on that office, and the package of the other office is taken', async () => {
    const data = tmp();
    const folder = tmp();
    fs.writeFileSync(path.join(folder, '1ος Λόχος προς Μονάδα 15-12-2026 104000.gil'), 'junk');
    writePack(folder, { self: other, parent: up, children: [], remindDays: 1 }, db, at('10:41'), {
      schema: SCHEMA_VERSION,
      appVersion: 't',
    });
    await poll(data, folder, at('10:45'));
    const st = loadRoundState(data);
    expect(Object.keys(st.bad ?? {})).toEqual(['kid-1']);
    expect(stoppedOf(st, folder)).toBeNull(); // not a stop
    expect(fs.existsSync(path.join(env.dataDir, 'orgs', 'kid-2', 'ilh.db'))).toBe(true);
  });
  it('a desk file that does not open is said on that desk', () => {
    const folder = tmp();
    const org = orgFor('main');
    fs.writeFileSync(path.join(folder, deskPackName(org.self.id, 'd3')), 'junk');
    expect(Object.keys(brokenOf(folder, org))).toEqual(['d3']);
  });
});
