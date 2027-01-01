// The automatic send up: when it goes (made-up clock), what it removes, and that off = nothing new.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { autoDue, autoWorks, covers, readOrg, type OrgFile, type PackHolds, type PackMeta } from '../src/core/org';
import { autoSendRound, dropCovered } from '../src/main/features/org/autoSend';
import { loadOrg, patchOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { holdDuring, inLane, sendsHeld } from '../src/main/features/org/sendLane';
import { withSend } from '../src/main/features/org/sendPack';
import { writeChangePack, writePack } from '../src/main/features/org/service';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-auto-'));
const self = { id: 'kid', level: 'company' as const, name: '1ος Λόχος' };
const parent = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const sent = { at: '2026-12-09T10:00:00', to: 'up', seq: { base: 'b', n: 5 } };
const org = (o: Partial<OrgFile> = {}): OrgFile => ({
  self,
  parent,
  children: [],
  remindDays: 1,
  folder: '/x',
  autoSend: true,
  sent,
  ...o,
});
const head = (next: number) => async () => ({ base: 'b', next });

describe('autoDue', () => {
  it('is never due when off', async () => {
    expect(await autoDue(org({ autoSend: undefined, sent: undefined }), '2027-01-01T00:00:00', head(99))).toBe(false);
  });
  it('sends new rows after 30 minutes, not before and not twice', async () => {
    expect(await autoDue(org(), '2026-12-09T10:29:00', head(9))).toBe(false);
    expect(await autoDue(org(), '2026-12-09T10:30:00', head(9))).toBe(true);
    expect(await autoDue(org(), '2026-12-09T11:00:00', head(6))).toBe(false);
  });
  it('gives a daily sign and does not stop with a clock set back', async () => {
    expect(await autoDue(org(), '2026-12-10T10:00:00', head(6))).toBe(true);
    expect(await autoDue(org(), '2025-01-01T08:00:00', head(6))).toBe(true);
  });
  it('sends a wanted full copy', async () => {
    expect(await autoDue(org({ askedFull: true }), '2026-12-09T10:30:00', head(6))).toBe(true);
  });
  it('«Σήμερα» is quiet only while the send works', () => {
    expect(autoWorks(org(), '2026-12-10')).toBe(true);
    expect(autoWorks(org(), '2026-12-11')).toBe(false);
    expect(autoWorks(org({ autoSend: undefined }), '2026-12-09')).toBe(false);
  });
});

describe('org.json', () => {
  it('has no new byte until it is turned on, and loses it when off', () => {
    const off = org({ autoSend: undefined });
    expect(JSON.stringify(readOrg(off, () => 'n'))).not.toContain('auto');
    const on = patchOrg(off, { autoSend: true });
    expect(on.ok && readOrg(on.org, () => 'n').autoSend).toBe(true);
    const back = patchOrg(org(), { autoSend: false });
    expect(back.ok && 'autoSend' in back.org).toBe(false);
  });
});

const meta = (o: Partial<PackMeta>): PackMeta => ({
  v: 1,
  from: self,
  to: parent,
  at: '2026-12-09T10:00:00',
  schema: 2,
  appVersion: 't',
  ...o,
});
const holds = (m: Partial<PackMeta>, o: Partial<PackHolds> = {}): PackHolds => ({
  meta: meta(m),
  relay: [],
  sums: [],
  pics: [],
  ...o,
});
const changes = (from: number, to: number) => ({ kind: 'changes' as const, seq: { base: 'b', from, to } });

describe('covers', () => {
  it('takes only what the new package holds whole', () => {
    expect(covers(holds(changes(3, 9)), holds(changes(3, 7)))).toBe(true);
    expect(covers(holds(changes(8, 9)), holds(changes(3, 7)))).toBe(false);
    expect(covers(holds(changes(1, 9)), holds({ seq: { base: 'b', n: 4 } }))).toBe(false);
    expect(covers(holds({ seq: { base: 'b', n: 9 } }), holds(changes(3, 7)))).toBe(true);
  });
  it('keeps a file whose relay item, numbers or pictures are not in the new one', () => {
    const relay = [{ meta: meta({ ...changes(1, 2), from: { ...self, id: 'low' } }) }];
    expect(covers(holds(changes(3, 9)), holds(changes(3, 7), { relay }))).toBe(false);
    expect(covers(holds(changes(3, 9), { relay }), holds(changes(3, 7), { relay }))).toBe(true);
    expect(covers(holds(changes(3, 9)), holds(changes(3, 7), { sums: ['a|{}'] }))).toBe(false);
    expect(covers(holds(changes(3, 9)), holds(changes(3, 7), { pics: ['p'] }))).toBe(false);
  });
});

const env = { schema: 2, appVersion: 't' };
const pack = (dir: string, o: OrgFile, from: number, to: number, at: string) => {
  const r = writeChangePack(dir, o, [], { base: 'b', from, to }, 'main', at, env);
  if (!r.ok) throw new Error(r.error);
  return r.file;
};

describe('the round', () => {
  it('removes only its own covered file, after the new one is written', () => {
    const dir = tmp();
    const old = pack(dir, org(), 3, 7, '2026-12-09T10:00:00');
    const other = pack(dir, org({ self: { ...self, id: 'kid2', name: '2ος' } }), 3, 7, '2026-12-09T10:00:00');
    const full = writePack(dir, org(), new Uint8Array([1]), '2026-12-09T09:00:00', env, { base: 'b', n: 2 });
    const made = pack(dir, org(), 3, 9, '2026-12-09T11:00:00');
    dropCovered(dir, org(), made);
    expect(fs.existsSync(old)).toBe(false);
    expect([other, made, full.ok && full.file].every((f) => f && fs.existsSync(f))).toBe(true);
  });
  it('off = no file, on = the send runs once', async () => {
    const data = tmp();
    const dir = tmp();
    let runs = 0;
    const round = () =>
      autoSendRound({
        dataDir: data,
        folder: dir,
        now: '2026-12-09T12:00:00',
        head: head(9),
        send: async () => {
          runs++;
          const file = pack(dir, loadOrg(data), 3, 8, '2026-12-09T12:00:00');
          saveOrg(data, { ...loadOrg(data), sent: { ...sent, at: '2026-12-09T12:00:00', seq: { base: 'b', n: 8 } } });
          return { ok: true, file };
        },
      });
    saveOrg(data, org({ autoSend: undefined, folder: dir }));
    expect(await round()).toBeNull();
    expect(fs.readdirSync(dir)).toEqual([]);
    saveOrg(data, org({ folder: dir }));
    expect(await round()).toEqual({ ok: true });
    expect(await round()).toBeNull(); // also after a restart: the time is in org.json
    expect(runs).toBe(1);
  });
  it('runs one send at a time and none during a swap', async () => {
    const log: string[] = [];
    const job = (n: string) => async () => {
      log.push('in ' + n);
      await new Promise((r) => setTimeout(r, 5));
      log.push('out ' + n);
    };
    await Promise.all([inLane(job('a')), inLane(job('b'))]);
    expect(log).toEqual(['in a', 'out a', 'in b', 'out b']);
    // a good swap stays held (the app starts again): not run here, the module is shared between test files
    await holdDuring(async () => {
      expect(sendsHeld()).toBe(true);
      return { ok: false };
    });
    expect(sendsHeld()).toBe(false);
  });
});

describe('the marks of a send', () => {
  it('keep what the user changed while the package was made', () => {
    const was = org({ askedFull: true });
    const { askedFull: _a, ...rest } = was;
    const made: OrgFile = { ...rest, sent: { ...sent, at: '2026-12-09T12:00:00' } };
    const child = { id: 'new', level: 'company' as const, name: '4ος Λόχος' };
    const now: OrgFile = { ...was, autoSend: undefined, children: [child], remindDays: 3 };
    const r = withSend(now, made);
    expect(r.children).toEqual([child]);
    expect(r.remindDays).toBe(3);
    expect(r.autoSend).toBeUndefined();
    expect(r.askedFull).toBeUndefined();
    expect(r.sent?.at).toBe('2026-12-09T12:00:00');
  });
});
