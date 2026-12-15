// Office levels 1.2: packages, the shared folder, and read-only copies.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { READ_SCHEMA, SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadMirror, mergedOf, officeRowsOf } from '../src/main/shared/db/mirror';
import { FNS } from '../src/main/shared/worker/host';
import { makePack, readPack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import { pollFolder, takeFiles, writePack } from '../src/main/features/org/service';
import { READ_DIR } from '../src/main/features/org/names';
import type { OrgFile, PackMeta } from '../src/core/org';
import { fakePeople } from './fixtures';
import { apply } from '../src/shared/commands';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-pack-'));
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kid = { id: 'kid-1', level: 'company' as const, name: '1ος Λόχος' };
let dbBytes: Buffer; // a real office database with 5 fake soldiers
let validate: TakeEnv['validate'];
const orgOf = (extra: Partial<OrgFile> = {}): OrgFile => ({ self, children: [kid], remindDays: 1, ...extra });
const metaOf = (o: Partial<PackMeta> = {}): PackMeta => ({
  v: 1,
  from: kid,
  to: self,
  at: '2026-12-09T10:00',
  schema: SCHEMA_VERSION,
  appVersion: 't',
  ...o,
});
const env = (dataDir: string, schema = SCHEMA_VERSION): TakeEnv => ({ dataDir, schema, validate });

beforeAll(async () => {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  const rows = fakePeople(5).map(({ id, active, ...p }) => p);
  const ctx = { today: '2026-12-09', newId: () => Math.random().toString(36).slice(2) };
  st.commit(apply(st.state, { t: 'importPeople', rows, source: 't', deactivateMissing: false }, ctx).state);
  st.flush();
  dbBytes = fs.readFileSync(path.join(dir, 'ilh.db'));
  validate = (f) => st.validate(f);
});

describe('package', () => {
  it('round trip: meta and database bytes come back, and the copy is written', () => {
    const bytes = makePack(metaOf(), dbBytes);
    const p = readPack(bytes);
    expect(p.ok && p.meta).toEqual(metaOf());
    expect(p.ok && p.db.equals(dbBytes)).toBe(true);
    const dir = tmp();
    const r = takePack(env(dir), orgOf(), bytes, 'a.gil');
    expect(r.ok && r.status).toBe('new');
    expect(r.ok && r.org.children[0].last).toEqual({ at: '2026-12-09T10:00', file: 'a.gil', full: true });
    expect(fs.readFileSync(path.join(dir, 'orgs', 'kid-1', 'ilh.db')).equals(dbBytes)).toBe(true);
  });
  it('junk is refused', () => {
    expect(readPack(Buffer.from('junk')).ok).toBe(false);
  });
  it('the same package twice changes nothing; an older one is ignored; a newer one keeps the old copy as prev', () => {
    const dir = tmp();
    const first = takePack(env(dir), orgOf(), makePack(metaOf(), dbBytes), 'a.gil');
    if (!first.ok) throw new Error(first.error);
    const live = path.join(dir, 'orgs', 'kid-1', 'ilh.db');
    const before = fs.readFileSync(live);
    for (const at of ['2026-12-09T10:00', '2026-12-08T10:00']) {
      const r = takePack(env(dir), first.org, makePack(metaOf({ at }), Buffer.from('other')), 'b.gil');
      expect(r.ok && r.status).toBe('old');
      expect(r.ok && r.org).toEqual(first.org);
      expect(fs.readFileSync(live).equals(before)).toBe(true);
    }
    const next = takePack(env(dir), first.org, makePack(metaOf({ at: '2026-12-10T10:00' }), dbBytes), 'c.gil');
    expect(next.ok && next.status).toBe('new');
    expect(fs.existsSync(path.join(dir, 'orgs', 'kid-1', 'ilh.prev.db'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'orgs', 'kid-1', 'ilh.in.db'))).toBe(false);
  });
  it('wrong office, not a child, newer schema and a bad database are refused; nothing is written', () => {
    const dir = tmp();
    const bad = (meta: PackMeta, bytes: Buffer = dbBytes, e = env(dir)) =>
      takePack(e, orgOf(), makePack(meta, bytes), 'x.gil');
    expect(bad(metaOf({ to: { ...self, id: 'zz' } }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('άλλο γραφείο'),
    });
    expect(bad(metaOf({ from: { ...kid, id: 'stranger' } }))).toMatchObject({ ok: false });
    expect(bad(metaOf({ schema: SCHEMA_VERSION + 1 }))).toMatchObject({
      ok: false,
      error: 'Ενημέρωσε την εφαρμογή για να διαβάσεις αυτό το πακέτο.',
    });
    expect(bad(metaOf(), Buffer.from('not a database'))).toMatchObject({ ok: false });
    expect(fs.existsSync(path.join(dir, 'orgs', 'kid-1', 'ilh.db'))).toBe(false);
    expect(fs.existsSync(path.join(dir, 'orgs', 'kid-1', 'ilh.in.db'))).toBe(false);
  });
});

describe('a full package of the new app and a unit with the older app (L2.5, old card 8)', () => {
  it('says the lowest schema that opens it, so a unit of step 2 takes a step-3 database', () => {
    expect(READ_SCHEMA).toBe(2);
    expect(READ_SCHEMA).toBeLessThanOrEqual(SCHEMA_VERSION);
    const dir = tmp();
    const r = takePack(env(dir, 2), orgOf(), makePack(metaOf({ schema: READ_SCHEMA }), dbBytes), 'x.gil');
    expect(r.ok && r.status).toBe('new');
  });
});

describe('rebinding by invitation', () => {
  const given = { id: 'given-1', level: 'company' as const, name: 'Όνομα πρόσκλησης' };
  const real = { id: 'real-1', level: 'company' as const, name: '1ος Λόχος' };
  const waiting = (): OrgFile => orgOf({ children: [given] });
  it('the first package with meta.invite rebinds the child; the second works by from.id', () => {
    const dir = tmp();
    const first = takePack(env(dir), waiting(), makePack(metaOf({ from: real, invite: 'given-1' }), dbBytes), 'a.gil');
    if (!first.ok) throw new Error(first.error);
    expect(first.org.children.map((c) => c.id)).toEqual(['real-1']);
    expect(fs.existsSync(path.join(dir, 'orgs', 'real-1', 'ilh.db'))).toBe(true);
    const second = takePack(
      env(dir),
      first.org,
      makePack(metaOf({ from: real, at: '2026-12-10T10:00:00' }), dbBytes),
      'b.gil',
    );
    expect(second.ok && second.status).toBe('new');
  });
  it('a first package with an empty name keeps the name the unit gave', () => {
    const r = takePack(
      env(tmp()),
      waiting(),
      makePack(metaOf({ from: { ...real, name: '' }, invite: 'given-1' }), dbBytes),
      'a.gil',
    );
    expect(r.ok && r.org.children[0].name).toBe('Όνομα πρόσκλησης');
  });
  it('meta.invite for a child that already has a copy is refused', () => {
    const org = orgOf({ children: [{ ...given, last: { at: '2026-12-01T10:00:00', file: 'x.gil' } }] });
    const r = takePack(env(tmp()), org, makePack(metaOf({ from: real, invite: 'given-1' }), dbBytes), 'a.gil');
    expect(r.ok).toBe(false);
  });
});

describe('package time', () => {
  it('two packages in the same minute: the later seconds win; an old minute-only value still compares', () => {
    const dir = tmp();
    const a = takePack(env(dir), orgOf(), makePack(metaOf({ at: '2026-12-09T10:00:10' }), dbBytes), 'a.gil');
    if (!a.ok) throw new Error(a.error);
    const b = takePack(env(dir), a.org, makePack(metaOf({ at: '2026-12-09T10:00:50' }), dbBytes), 'b.gil');
    expect(b.ok && b.status).toBe('new');
    const old = takePack(
      env(dir),
      orgOf({ children: [{ ...kid, last: { at: '2026-12-09T10:00', file: 'o.gil' } }] }),
      makePack(metaOf({ at: '2026-12-09T10:00:05' }), dbBytes),
      'c.gil',
    );
    expect(old.ok && old.status).toBe('new');
  });
});

describe('write and the folders', () => {
  it('writes <from> προς <to> name; the lower office has no parent = refused', () => {
    const out = tmp();
    const child = { self: kid, parent: self, children: [], remindDays: 1 };
    const r = writePack(out, child, dbBytes, '2026-12-09T14:05', { schema: SCHEMA_VERSION, appVersion: 't' });
    expect(r.ok && path.basename(r.file)).toBe('1ος Λόχος προς Μονάδα 09-12-2026 140500.gil');
    expect(writePack(out, { ...child, parent: undefined }, dbBytes, 'x', { schema: 1, appVersion: 't' }).ok).toBe(
      false,
    );
  });
  it('shared folder: takes the packages for this office, moves them to «Διαβάστηκαν», leaves the others', () => {
    const shared = tmp();
    const data = tmp();
    const child = { self: kid, parent: self, children: [], remindDays: 1 };
    writePack(shared, child, dbBytes, '2026-12-09T14:05', { schema: SCHEMA_VERSION, appVersion: 't' });
    const strangers = writePack(
      shared,
      { ...child, parent: { ...self, id: 'zz', name: 'Άλλη' } },
      dbBytes,
      '2026-12-09T14:06',
      { schema: 1, appVersion: 't' },
    );
    const r = pollFolder(env(data), orgOf(), shared);
    expect(r.lines.map((l) => l.status)).toEqual(['new']);
    expect(fs.readdirSync(path.join(shared, READ_DIR))).toHaveLength(1);
    expect(strangers.ok && fs.existsSync(strangers.file)).toBe(true);
    expect(pollFolder(env(data), r.org, shared).lines).toEqual([]); // nothing left for us
  });
  it('a list of files: every file gets a line', () => {
    const shared = tmp();
    const child = { self: kid, parent: self, children: [], remindDays: 1 };
    const w = writePack(shared, child, dbBytes, '2026-12-09T14:05', { schema: SCHEMA_VERSION, appVersion: 't' });
    if (!w.ok) throw new Error(w.error);
    const r = takeFiles(env(tmp()), orgOf(), [w.file, path.join(shared, 'missing.gil')]);
    expect(r.lines.map((l) => l.status)).toEqual(['new', 'refused']);
  });
});

describe('read-only copies', () => {
  const setup = () => {
    const dir = tmp();
    const r = takePack(env(dir), orgOf(), makePack(metaOf(), dbBytes), 'a.gil');
    if (!r.ok) throw new Error(r.error);
    return { dir, org: r.org, file: path.join(dir, 'orgs', 'kid-1', 'ilh.db') };
  };
  it('opening a copy never changes its file (also the worker jobs)', async () => {
    const { dir, org, file } = setup();
    const before = fs.readFileSync(file);
    const before2 = fs.statSync(file).mtimeMs;
    const state = await loadMirror(dir, WASM, 'kid-1');
    expect(state?.people).toHaveLength(5);
    const rows = await officeRowsOf(dir, WASM, org.children, '2026-12-09', 1);
    expect(rows[0].row?.total).toBe(5);
    expect(rows[0].fresh).toEqual({ ok: true });
    expect((await mergedOf(dir, WASM, org.children, state!.settings)).people).toHaveLength(5);
    await FNS.mirrorState(dir, WASM, 'kid-1');
    expect(fs.readFileSync(file).equals(before)).toBe(true);
    expect(fs.statSync(file).mtimeMs).toBe(before2);
    expect(fs.readdirSync(path.dirname(file)).sort()).toEqual(['ilh.db']);
  });
  it('no copy = null; a bad id = null; a child with no copy has a null row and is late', async () => {
    const { dir } = setup();
    expect(await loadMirror(dir, WASM, 'nope')).toBeNull();
    expect(await loadMirror(dir, WASM, '../x')).toBeNull();
    const rows = await officeRowsOf(dir, WASM, [{ ...kid, id: 'nope' }], '2026-12-09', 1);
    expect(rows[0]).toMatchObject({ row: null, fresh: { ok: false, late: -1 } });
  });
});
