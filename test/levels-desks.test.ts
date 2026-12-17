// L3.1a: the desks of one office (org.json), the journal context, the main-desk-only gates and the desk invitation.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { gzipSync } from 'zlib';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import {
  AREA_IDS,
  DESK_AREAS,
  addDesk,
  desksOf,
  hasDesks,
  isMainDesk,
  ownedBy,
  ownerOf,
  readOrg,
  removeDesk,
  renameDesk,
  selfDesk,
  setDeskAreas,
  type OrgFile,
} from '../src/core/org';
import { journalCtxOf, MAIN_DESK } from '../src/main/features/org/journalCtx';
import { loadOrg, patchOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { makeInvite, openInvite } from '../src/main/features/org/invite';
import { makePack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import {
  pollFolder,
  pollFolderAsync,
  takeFiles,
  takeFilesAsync,
  writeChangePack,
  writePack,
} from '../src/main/features/org/service';
import { answerEach, writeAnswer, takeAnswerBytes } from '../src/main/features/org/receipts';
import {
  checkDeskOpen,
  deskInviteName,
  deskOrgOf,
  makeDeskInviteBytes,
  planDeskInvite,
  readDeskInvite,
} from '../src/main/features/org/deskInvite';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-desk-'));
const self = { id: 'u', level: 'unit' as const, name: 'Μονάδα' };
const base = (extra: Partial<OrgFile> = {}): OrgFile => ({ self, children: [], remindDays: 1, ...extra });
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};
let n = 0;
const id = () => 'd' + ++n;

describe('desks of an office (pure)', () => {
  it('no desks = one main desk; nothing owned by anyone else', () => {
    const o = base();
    expect(desksOf(o)).toEqual([{ id: 'main', name: 'Κύριο γραφείο' }]);
    expect(selfDesk(o)).toBe('main');
    expect(isMainDesk(o)).toBe(true);
    expect(hasDesks(o)).toBe(false);
    expect(ownedBy(o, 'main')).toEqual(AREA_IDS);
    expect(Object.values(DESK_AREAS)).toEqual([
      'Προσωπικό',
      'Καταστάσεις',
      'ΗΚΑΙ',
      'Υπηρεσίες',
      'Ασφάλεια',
      'Υλικό',
      'Έντυπα και ρυθμίσεις',
    ]);
  });
  it('every area has exactly one owner, for any list', () => {
    const o = readOrg(
      {
        self,
        desks: [
          { id: 'a', name: 'A', areas: ['people', 'hkai'] },
          { id: 'b', name: 'B', areas: ['hkai', 'duty', 'zzz'] },
          { id: 'main', areas: ['forms'] },
        ],
      },
      () => 'x',
    );
    for (const a of AREA_IDS) expect(desksOf(o).filter((d) => ownedBy(o, d.id).includes(a))).toHaveLength(1);
    expect(ownerOf(o, 'hkai')).toBe('a');
    expect(ownerOf(o, 'duty')).toBe('b');
    expect(ownerOf(o, 'forms')).toBe('main');
    expect(ownerOf(o, 'status')).toBe('main');
  });
  it('add, move, rename, remove; main stays', () => {
    const a = ok(addDesk(base(), ' 2ο Γραφείο ', ['people', 'status'], id()));
    expect(a.desk.name).toBe('2ο Γραφείο');
    expect(hasDesks(a.org)).toBe(true);
    const b = ok(addDesk(a.org, 'Τρίτο', ['status', 'duty'], id()));
    expect(ownerOf(b.org, 'status')).toBe(b.desk.id); // moved from the first desk
    expect(ownedBy(b.org, a.desk.id)).toEqual(['people']);
    const c = ok(setDeskAreas(b.org, a.desk.id, ['duty', 'assets']));
    expect(ownedBy(c.org, b.desk.id)).toEqual(['status']);
    expect(ownerOf(c.org, 'duty')).toBe(a.desk.id);
    const r = ok(renameDesk(c.org, a.desk.id, 'Νέο όνομα'));
    expect(desksOf(r.org)[1].name).toBe('Νέο όνομα');
    const m = ok(renameDesk(r.org, 'main', 'Γραμματεία'));
    expect(desksOf(m.org)[0]).toEqual({ id: 'main', name: 'Γραμματεία' });
    const gone = ok(removeDesk(m.org, a.desk.id));
    expect(ownerOf(gone.org, 'duty')).toBe('main');
    expect(desksOf(gone.org).map((d) => d.id)).toEqual(['main', b.desk.id]);
    expect(ok(removeDesk(gone.org, b.desk.id)).org.desks).toEqual([{ id: 'main', name: 'Γραμματεία' }]);
  });
  it('refuses: empty or long name, used name, 9th desk, main removed or given areas, unknown id', () => {
    const o = base();
    expect(addDesk(o, '  ', [], id()).ok).toBe(false);
    expect(addDesk(o, 'x'.repeat(61), [], id()).ok).toBe(false);
    const a = ok(addDesk(o, 'Α', [], id()));
    expect(addDesk(a.org, ' α ', [], id()).ok).toBe(false);
    expect(addDesk(a.org, 'Κύριο γραφείο', [], id()).ok).toBe(false);
    expect(addDesk(a.org, 'Β', [], 'main').ok).toBe(false);
    let full = a.org;
    for (let i = 0; i < 6; i++) full = ok(addDesk(full, 'Γ' + i, [], id())).org;
    expect(desksOf(full)).toHaveLength(8);
    expect(addDesk(full, 'Ένατο', [], id()).ok).toBe(false);
    expect(removeDesk(a.org, 'main').ok).toBe(false);
    expect(setDeskAreas(a.org, 'main', ['people']).ok).toBe(false);
    expect(setDeskAreas(a.org, 'nope', []).ok).toBe(false);
    expect(removeDesk(a.org, 'nope').ok).toBe(false);
    expect(renameDesk(a.org, 'nope', 'Χ').ok).toBe(false);
    expect(renameDesk(a.org, a.desk.id, 'Κύριο γραφείο').ok).toBe(false);
  });
  it('every op refuses on a PC that is not the main desk', () => {
    const a = ok(addDesk(base(), 'Α', ['people'], 'dx'));
    const there = { ...a.org, desk: 'dx' };
    expect(isMainDesk(there)).toBe(false);
    for (const r of [
      addDesk(there, 'Β', [], id()),
      setDeskAreas(there, 'dx', []),
      renameDesk(there, 'dx', 'Ζ'),
      removeDesk(there, 'dx'),
    ])
      expect(r).toEqual({ ok: false, error: expect.stringMatching(/Μόνο το κύριο γραφείο/) });
  });
});

describe('readOrg and the desks', () => {
  it('an old org.json reads exactly as before (no desks, no desk)', () => {
    const json = {
      self,
      children: [{ id: 'c', level: 'company', name: '1ος' }],
      remindDays: 2,
      folder: 'X',
      sent: { at: 'a', to: 'b' },
    };
    const o = readOrg(json, () => 'x');
    expect(o).toEqual({ ...json, sent: { at: 'a', to: 'b' } });
    expect('desks' in o || 'desk' in o).toBe(false);
  });
  it('junk is cleaned: no id, repeated id, junk areas, an area twice, areas of main, main put first', () => {
    const o = readOrg(
      {
        self,
        desk: 'a',
        desks: [
          { name: 'no id' },
          'junk',
          { id: 'a', name: 'A', areas: ['people', 'x', 5, 'people'] },
          { id: 'a', name: 'again', areas: ['duty'] },
          { id: 'b', name: 'B', areas: ['people', 'duty'] },
          { id: 'main', name: 'Μ', areas: ['forms'] },
          { id: 'c' },
        ],
      },
      () => 'x',
    );
    expect(o.desks).toEqual([
      { id: 'main', name: 'Μ' },
      { id: 'a', name: 'A', areas: ['people'] },
      { id: 'b', name: 'B', areas: ['duty'] },
      { id: 'c', name: '', areas: [] },
    ]);
    expect(o.desk).toBe('a');
  });
  it('no main entry: it is put in front; desks that is not a list is dropped; desk must be a string', () => {
    expect(readOrg({ self, desks: [{ id: 'a', name: 'A' }] }, () => 'x').desks?.[0]).toEqual({
      id: 'main',
      name: 'Κύριο γραφείο',
    });
    expect(readOrg({ self, desks: 'x', desk: 7 }, () => 'x')).not.toHaveProperty('desks');
    expect(readOrg({ self, desks: {}, desk: 7 }, () => 'x')).not.toHaveProperty('desk');
  });
  it('a desk that is not in the list is kept and is never the main desk', () => {
    const o = readOrg({ self, desks: [{ id: 'a', name: 'A' }], desk: 'gone' }, () => 'x');
    expect(o.desk).toBe('gone');
    expect(isMainDesk(o)).toBe(false);
    expect(ownedBy(o, 'gone')).toEqual([]);
  });
  it('saved and read back from disk', () => {
    const dir = tmp();
    const a = ok(addDesk(base(), 'Α', ['hkai'], 'da'));
    saveOrg(dir, { ...a.org, desk: 'da' });
    expect(loadOrg(dir)).toEqual({ ...a.org, desk: 'da' });
  });
});

describe('the journal context', () => {
  it('is on with desks and no tree; the desk id comes from `desk`', () => {
    expect(MAIN_DESK).toBe('main');
    expect(journalCtxOf(base())).toBeNull();
    const a = ok(addDesk(base(), 'Α', [], 'da')).org;
    expect(journalCtxOf(a)).toEqual({ office: 'u', desk: 'main', desks: true });
    expect(journalCtxOf({ ...a, desk: 'da' })).toEqual({ office: 'u', desk: 'da', desks: true });
    expect(journalCtxOf(base({ children: [{ id: 'c', level: 'company', name: 'x' }] }))).toEqual({
      office: 'u',
      desk: 'main',
    });
  });
  it('a change of the desk id (syncJournal keys on office|desk) and a new swap mark renew the base', async () => {
    const key = (o: OrgFile) => {
      const c = journalCtxOf(o)!;
      return c.office + '|' + c.desk;
    };
    const a = ok(addDesk(base(), 'Α', [], 'da')).org;
    expect(key(a)).not.toBe(key({ ...a, desk: 'da' }));
    const dir = tmp();
    const st = new Store(dir, WASM);
    await st.open();
    st.setJournal(journalCtxOf(a), { swap: '' });
    expect(st.setJournal(journalCtxOf({ ...a, desk: 'da' }), { swap: 'swap-1' })).toBe('restore'); // what the opening of a desk invitation does
  });
});

describe('main-desk-only gates', () => {
  const kid = { id: 'kid', level: 'company' as const, name: '1ος Λόχος' };
  const up = { id: 'up', level: 'brigade' as const, name: 'Ταξιαρχία' };
  const main = base({
    parent: up,
    children: [kid],
    desks: [
      { id: 'main', name: 'Κύριο' },
      { id: 'da', name: 'Α', areas: ['people'] },
    ],
  });
  const desk = { ...main, desk: 'da' };
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  const takeEnv = (dir: string): TakeEnv => ({ dataDir: dir, schema: SCHEMA_VERSION, validate: () => null });
  const db = Buffer.from('SQLite format 3\0' + 'x'.repeat(40));
  const sizes = (d: string): string[] => fs.readdirSync(d);

  it('patchOrg: a desk that is not the main one keeps the level and the name of the office, but sets its days', () => {
    expect(patchOrg(desk, { level: 'unit' })).toMatchObject({ ok: false });
    expect(patchOrg(desk, { name: 'Άλλο' })).toMatchObject({ ok: false });
    expect(patchOrg(desk, { remindDays: 3 })).toMatchObject({ ok: true });
    expect(patchOrg(main, { name: 'Άλλο' })).toMatchObject({ ok: true });
  });

  it('send: writePack and writeChangePack refuse and write nothing; the main desk writes', () => {
    const dir = tmp();
    for (const r of [
      writePack(dir, desk, db, '2026-12-16T10:00:00', env),
      writeChangePack(dir, desk, [], { base: 'b', from: 1, to: 0 }, 'da', '2026-12-16T10:00:00', env),
    ]) {
      expect(r).toEqual({ ok: false, error: 'Μόνο το κύριο γραφείο στέλνει πακέτα στην Ταξιαρχία.' });
    }
    expect(sizes(dir)).toEqual([]);
    expect(writePack(dir, main, db, '2026-12-16T10:00:00', env).ok).toBe(true);
  });
  it('invitations of offices below and opening an invitation of the office above refuse', () => {
    expect(makeInvite(desk, 'Νέος', 'company')).toEqual({
      ok: false,
      error: expect.stringMatching(/Μόνο το κύριο γραφείο/),
    });
    expect(makeInvite(main, 'Νέος', 'company').ok).toBe(true);
    const inv = ok(makeInvite({ ...main, parent: undefined, children: [] }, 'Νέος', 'company')).invite;
    expect(openInvite({ ...desk, parent: undefined }, JSON.stringify(inv)).ok).toBe(false);
  });
  it('taking packages from below refuses on a desk, in every way, and writes no copy', async () => {
    const meta = {
      v: 1 as const,
      from: kid,
      to: self,
      at: '2026-12-09T10:00',
      schema: SCHEMA_VERSION,
      appVersion: 't',
    };
    const bytes = makePack(meta, db);
    const dir = tmp();
    const shared = tmp();
    fs.writeFileSync(path.join(shared, 'p.gil'), bytes);
    const asDesk = { ...desk, parent: undefined, self };
    const r1 = takePack(takeEnv(dir), asDesk, bytes, 'p.gil');
    expect(r1).toEqual({ ok: false, error: expect.stringMatching(/Μόνο το κύριο γραφείο/) });
    const r2 = takeFiles(takeEnv(dir), asDesk, [path.join(shared, 'p.gil')]);
    expect(r2.lines[0].status).toBe('refused');
    const r3 = await takeFilesAsync(takeEnv(dir), asDesk, [path.join(shared, 'p.gil')], async () => null);
    expect(r3.lines[0].status).toBe('refused');
    expect(pollFolder(takeEnv(dir), asDesk, shared)).toEqual({ org: asDesk, lines: [] });
    expect(
      await pollFolderAsync(takeEnv(dir), asDesk, shared, async () => null, undefined, {
        at: () => '2026-12-16T10:00:00',
        appVersion: 't',
      }),
    ).toEqual({ org: asDesk, lines: [], answered: [] });
    expect(sizes(shared)).toEqual(['p.gil']); // not moved to «Διαβάστηκαν», no answer written
    expect(sizes(dir)).toEqual([]);
    // the main desk takes it
    expect(takePack(takeEnv(dir), { ...asDesk, desk: undefined }, bytes, 'p.gil').ok).toBe(true);
  });
  it('answers: writeAnswer, answerEach and takeAnswerBytes refuse on a desk', async () => {
    const dir = tmp();
    const withSeq = { ...desk, children: [{ ...kid, seq: { base: 'b', n: 3 } }] };
    expect(writeAnswer(dir, withSeq, 'kid', '2026-12-16T10:00:00', 't')).toEqual({
      ok: false,
      error: expect.stringMatching(/Μόνο το κύριο γραφείο/),
    });
    expect(answerEach(dir, withSeq, ['kid'], '2026-12-16T10:00:00', 't')).toEqual([]);
    expect(sizes(dir)).toEqual([]);
    const gzip = gzipSync('{}');
    expect(
      await takeAnswerBytes(desk, gzip, { head: async () => ({ base: '', next: 1, first: 1 }), prune: () => {} }),
    ).toEqual({ ok: false, error: expect.stringMatching(/Μόνο το κύριο γραφείο/) });
  });
});

describe('desk invitation', () => {
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  const dbOf = async () => {
    const dir = tmp();
    const st = new Store(dir, WASM);
    await st.open();
    st.flush();
    return { bytes: fs.readFileSync(path.join(dir, 'ilh.db')), st };
  };
  it('make -> read -> open on a new PC: db bytes equal, the org.json of the desk is right', async () => {
    const { bytes } = await dbOf();
    const parent = { id: 'up', level: 'brigade' as const, name: 'Ταξιαρχία' };
    const org = base({ parent });
    const plan = ok(planDeskInvite(org, '2ο Γραφείο', ['people', 'status'], 'dk1'));
    const file = ok(readDeskInvite(makeDeskInviteBytes(plan.org, plan.desk, '2026-12-16T10:00:00', env, bytes)));
    expect(file.db.equals(bytes)).toBe(true);
    expect(file.meta).toMatchObject({
      kind: 'desk',
      office: self,
      parent,
      desk: { id: 'dk1', name: '2ο Γραφείο', areas: ['people', 'status'] },
      schema: SCHEMA_VERSION,
    });
    const newPc = tmp();
    expect(checkDeskOpen(loadOrg(newPc), file.meta, SCHEMA_VERSION)).toBeNull();
    saveOrg(newPc, deskOrgOf(file.meta));
    const back = loadOrg(newPc);
    expect(back).toEqual({ self, parent, children: [], remindDays: 1, desks: plan.org.desks, desk: 'dk1' });
    expect(selfDesk(back)).toBe('dk1');
    expect(isMainDesk(back)).toBe(false);
    expect(journalCtxOf(back)).toEqual({ office: 'u', desk: 'dk1', desks: true });
    expect(deskInviteName('2ο Γραφείο', 'Μονάδα')).toBe('Πρόσκληση 2ο Γραφείο του Μονάδα.gid');
  });
  it('refusals: junk, wrong kind, no database, newer schema, already a desk / has a tree, not main, name', async () => {
    const { bytes } = await dbOf();
    const plan = ok(planDeskInvite(base(), 'Β', [], 'dk2'));
    const good = readDeskInvite(makeDeskInviteBytes(plan.org, plan.desk, 'at', env, bytes));
    if (!good.ok) throw new Error(good.error);
    for (const junk of [
      Buffer.from('junk'),
      gzipSync('not json'),
      gzipSync('{}'),
      gzipSync(JSON.stringify({ meta: { ...good.meta, kind: 'x' }, db: 'AA' })),
      gzipSync(JSON.stringify({ meta: good.meta, db: Buffer.from('text').toString('base64') })),
      gzipSync(
        JSON.stringify({ meta: { ...good.meta, desk: { id: 'main', name: 'M' } }, db: bytes.toString('base64') }),
      ),
    ]) {
      expect(readDeskInvite(junk)).toEqual({ ok: false, error: 'Το αρχείο δεν είναι πρόσκληση γραφείου.' });
    }
    expect(checkDeskOpen(base(), { ...good.meta, schema: SCHEMA_VERSION + 1 }, SCHEMA_VERSION)).toMatch(
      /νεότερη έκδοση/,
    );
    expect(checkDeskOpen(plan.org, good.meta, SCHEMA_VERSION)).toMatch(/ήδη γραφείο/);
    expect(checkDeskOpen({ ...base(), desk: 'dz' }, good.meta, SCHEMA_VERSION)).toMatch(/ήδη γραφείο/);
    expect(
      checkDeskOpen(base({ children: [{ id: 'c', level: 'company', name: 'x' }] }), good.meta, SCHEMA_VERSION),
    ).toMatch(/ήδη γραφείο/);
    expect(planDeskInvite({ ...plan.org, desk: 'dk2' }, 'Γ', [], 'dk3').ok).toBe(false);
    expect(planDeskInvite(base(), '', [], 'dk3').ok).toBe(false);
  });
});
