/**
 * The offices of the development build (`scripts/dev-offices/offices.ts`): standalone offices share nothing, a tree
 * has one shared folder, the refusals leave nothing behind, and a stale lock is not «open».
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  createOffice,
  isOpen,
  listOffices,
  PROFILE,
  removeOffice,
  type NewOffice,
} from '../scripts/dev-offices/offices';
import { loadOrg } from '../src/main/features/org/orgDisk';

let root = '';
const running: ChildProcess[] = [];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-offices-'));
});
afterEach(() => {
  for (const p of running.splice(0)) p.kill();
  fs.rmSync(root, { recursive: true, force: true });
});

const data = (folder: string) => path.join(root, folder, PROFILE, 'data');
const make = (input: NewOffice) => {
  const r = createOffice(root, input);
  if (!r.ok) throw new Error(r.error);
  return r.folder;
};
const office = (folder: string) => listOffices(root).find((o) => o.folder === folder)!;

/** Puts a lock of `pid` into an office, as Chromium does. */
function lock(folder: string, pid: number) {
  const file = path.join(root, folder, PROFILE, 'SingletonLock');
  fs.rmSync(file, { force: true });
  fs.symlinkSync(`pc-${pid}`, file);
}

/** A live process that looks like the app of this office, with its lock. */
async function open(folder: string) {
  const p = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 30000)', '--', `--office=${folder}`]);
  running.push(p);
  await new Promise((done) => p.once('spawn', done));
  // on a busy machine `/proc` shows the new command line a moment after «spawn»
  await vi.waitFor(() => expect(fs.readFileSync(`/proc/${p.pid}/cmdline`, 'utf8')).toContain(`--office=${folder}`));
  lock(folder, p.pid!);
}

describe('dev offices', () => {
  it('a standalone company gets its own folders and no org.json', () => {
    const folder = make({ name: '1ος Λόχος', tier: 30 });
    expect(fs.existsSync(path.join(data(folder), 'org.json'))).toBe(false);
    expect(JSON.parse(fs.readFileSync(path.join(data(folder), 'update.json'), 'utf8'))).toEqual({ auto: false });
    expect(office(folder)).toMatchObject({
      name: '1ος Λόχος',
      tier: 30,
      word: 'Λόχος / Ίλη',
      parent: null,
      shared: null,
    });
  });

  it('builds a tree with one shared folder', () => {
    const unit = make({ name: 'Μονάδα Α', tier: 40 });
    const a = make({ name: 'Λόχος Α', tier: 30, parent: unit });
    const b = make({ name: 'Λόχος Β', tier: 30, parent: unit });
    const d = make({ name: 'Διμοιρία', tier: 20, parent: a });
    const shared = path.join(root, `Κοινός φάκελος ${unit}`);
    expect(fs.statSync(shared).isDirectory()).toBe(true);
    for (const f of [unit, a, b, d]) expect(office(f).shared).toBe(shared);
    expect([a, b, d].map((f) => office(f).parent)).toEqual([unit, unit, a]);
    expect(office(d).tier).toBe(20);
    const top = loadOrg(data(unit));
    expect(top.children.map((c) => c.name)).toEqual(['Λόχος Α', 'Λόχος Β']);
    expect(loadOrg(data(a)).parent?.id).toBe(top.self.id);
    expect(loadOrg(data(a)).inviteId).toBe(top.children[0].id);
  });

  it('refuses a child while the office above is open, and leaves nothing', async () => {
    const unit = make({ name: 'Μονάδα', tier: 40 });
    const before = fs.readFileSync(path.join(data(unit), 'org.json'), 'utf8');
    await open(unit);
    expect(createOffice(root, { name: 'Λόχος', tier: 30, parent: unit })).toEqual({
      ok: false,
      error: 'Κλείσε πρώτα το «Μονάδα».',
    });
    expect(fs.readdirSync(root)).toEqual([unit]);
    expect(fs.readFileSync(path.join(data(unit), 'org.json'), 'utf8')).toBe(before);
  });

  it('refuses a taken, empty or long name and a level that cannot be below', () => {
    const company = make({ name: 'Λόχος', tier: 30 });
    for (const bad of [
      { name: 'λόχος', tier: 30 },
      { name: '   ', tier: 30 },
      { name: 'α'.repeat(61), tier: 30 },
      { name: 'Μονάδα', tier: 40, parent: company },
      { name: 'Άλλο', tier: 35 },
    ])
      expect(createOffice(root, bad).ok, bad.name).toBe(false);
    expect(fs.readdirSync(root)).toEqual([company]);
    expect(make({ name: 'Α/Β', tier: 30 })).toBe('Α_Β');
  });

  it('two standalone offices share nothing', () => {
    const [a, b] = ['Α', 'Β'].map((name) => make({ name, tier: 40 }));
    expect(loadOrg(data(a)).self.id).not.toBe(loadOrg(data(b)).self.id);
    expect([office(a), office(b)].map((o) => [o.parent, o.shared])).toEqual([
      [null, null],
      [null, null],
    ]);
  });

  it('a stale lock is not open', async () => {
    const folder = make({ name: 'Λόχος 1', tier: 30 });
    expect(isOpen(path.join(root, folder))).toBe(false);
    lock(folder, 2 ** 30); // no such process
    expect(isOpen(path.join(root, folder))).toBe(false);
    lock(folder, process.pid); // a live process that is not this office
    expect(isOpen(path.join(root, folder))).toBe(false);
    await open(folder);
    expect(isOpen(path.join(root, folder))).toBe(true);
  });

  it('removes an office only when nothing below it and nobody of the two is open', async () => {
    const unit = make({ name: 'Μονάδα', tier: 40 });
    const a = make({ name: 'Λόχος', tier: 30, parent: unit });
    const trash = async (dir: string) => fs.rmSync(dir, { recursive: true });
    expect((await removeOffice(root, unit, trash)).ok).toBe(false);
    await open(unit);
    expect((await removeOffice(root, a, trash)).ok).toBe(false);
    for (const p of running.splice(0)) {
      p.kill();
      await new Promise((done) => p.once('exit', done));
    }
    expect(await removeOffice(root, a, trash)).toEqual({ ok: true });
    expect(loadOrg(data(unit)).children).toEqual([]);
    expect(listOffices(root).map((o) => o.folder)).toEqual([unit]);
  });
});
