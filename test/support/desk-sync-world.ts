// Test world of the desk exchange (L3.3b): three real Stores (main + two desks) on temp folders and one shared folder.
// Purpose: `makeWorld`, `round`, edits in each area, `view` (what must be equal on every desk), `restoreFrom`, `fullOpen`.
// Does NOT: use Electron; the binder and the IPC are not tested here (they are thin).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { setDeskOrg } from '../../src/main/app/deskGuard';
import { Store } from '../../src/main/db';
import { stampDeskDb } from '../../src/main/shared/db/deskInviteDb';
import { journalHead, journalSince } from '../../src/main/shared/db/journal';
import { applyRemote, replayOwn } from '../../src/main/shared/db/remoteApply';
import { SCHEMA_VERSION } from '../../src/main/shared/db/schema';
import { journalCtxOf } from '../../src/main/features/org/journalCtx';
import { deskFullName } from '../../src/main/features/org/deskPack';
import { deskRoundIn, unconfirmedOwn, type RoundEnv, type RoundResult } from '../../src/main/features/org/deskRound';
import { makeDeskInviteBytes, readDeskInvite } from '../../src/main/features/org/deskInvite';
import { SETTINGS_DESK, addDesk, readOrg, type Desk, type OrgFile } from '../../src/core/org';
import { fakeState } from '../fixtures';

export const WASM = path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
export const tmp = (p = 'gi-dsync-'): string => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** One PC: its desk id, org file, folder and Store. */
export interface Pc {
  id: string;
  org: OrgFile;
  dir: string;
  store: Store;
}

export interface World {
  main: Pc;
  d2: Pc;
  d3: Pc;
  folder: string;
  all: Pc[];
}

let clock = 0;
/** A stamp that grows with every call, so `meta.at` orders the files. */
export const nextAt = (): string => {
  clock++;
  const s = clock % 60;
  const m = Math.floor(clock / 60) % 60;
  const h = Math.floor(clock / 3600) % 24;
  return `2026-12-16T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** The org file of the office on the PC `self`: main + «2ο Γραφείο» (people, status) + «3ο Γραφείο» (duty). */
export function orgFor(self: string): OrgFile {
  const base = {
    ...readOrg(null, () => 'office-1'),
    desk: 'main',
    self: { id: 'office-1', level: 'company' as const, name: 'Λόχος' },
  };
  const a = addDesk(base, '2ο Γραφείο', ['people', 'status'], 'd2');
  if (!a.ok) throw new Error(a.error);
  const b = addDesk(a.org, '3ο Γραφείο', ['duty'], 'd3');
  if (!b.ok) throw new Error(b.error);
  return { ...b.org, desk: self };
}

/** A PC from database bytes (or a fresh seeded one for the main desk). */
export async function pcFrom(id: string, db: Uint8Array | null, dir = tmp()): Promise<Pc> {
  if (db) fs.writeFileSync(path.join(dir, 'ilh.db'), db);
  const store = new Store(dir, WASM);
  await store.open();
  if (!db) {
    store.commit(fakeState(8));
    store.flush();
  }
  const org = orgFor(id);
  store.setJournal(journalCtxOf(org), { swap: db ? 'swap-' + dir : undefined });
  return { id, org, dir, store };
}

/** Three PCs: the desks start from main's database like an invitation makes them. */
export async function makeWorld(): Promise<World> {
  const main = await pcFrom('main', null);
  main.store.flush();
  const bytes = async (): Promise<Buffer> => stampDeskDb(WASM, fs.readFileSync(path.join(main.dir, 'ilh.db')));
  const d2 = await pcFrom('d2', await bytes());
  const d3 = await pcFrom('d3', await bytes());
  return { main, d2, d3, folder: tmp('gi-dshare-'), all: [main, d2, d3] };
}

/** One round of `pc` on `folder`. The main desk can write full databases. */
export function round(
  pc: Pc,
  folder: string,
  at: string = nextAt(),
  extra: Partial<RoundEnv> = {},
): Promise<RoundResult> {
  const org = pc.org;
  return deskRoundIn(
    {
      store: pc.store,
      org,
      apply: (rows, origin, opts) => applyRemote(pc.store, rows, origin, pc.org, undefined, opts),
      adopt: (desks) => {
        pc.org = { ...pc.org, desks };
        setDeskOrg(pc.org);
        return pc.org;
      },
      at,
      appVersion: '1.0.0',
      schema: SCHEMA_VERSION,
      dataDir: pc.dir,
      ...(pc.id === 'main' && { fullFor: (d: Desk, id: string) => fullBytes(pc, d, id) }),
      ...extra,
    },
    folder,
  );
}

/** The `.gid` bytes of a full database for `desk`, with the main position inside. */
export async function fullBytes(main: Pc, desk: Desk, id?: string): Promise<Buffer> {
  main.store.flush();
  const db = await stampDeskDb(WASM, fs.readFileSync(path.join(main.dir, 'ilh.db')), id);
  return makeDeskInviteBytes(main.org, desk, nextAt(), { schema: SCHEMA_VERSION, appVersion: '1.0.0' }, db);
}

/** Every PC once, in the order given. */
export async function rounds(w: World, order: Pc[]): Promise<void> {
  for (const pc of order) await round(pc, w.folder);
}

/** A full cycle that settles everything: d2, d3, main, d2, d3, main. */
export const settle = (w: World): Promise<void> => rounds(w, [w.d2, w.d3, w.main, w.d2, w.d3, w.main]);

export const editPerson = (pc: Pc, id: number, notes: string): void => {
  const s = pc.store.state;
  pc.store.commit({ ...s, people: s.people.map((p) => (p.id === id ? { ...p, notes } : p)) });
};
export const addStatus = (pc: Pc, id: string, pid: number): void => {
  const s = pc.store.state;
  pc.store.commit({
    ...s,
    statuses: [...s.statuses, { id, pid, type: 'ΑΔΕ', from: '2026-12-16', to: '2026-12-18' } as never],
  });
};
export const setGuard = (pc: Pc, date: string, v: object): void => {
  const s = pc.store.state;
  pc.store.commit({ ...s, guards: { ...s.guards, [date]: v as never } });
};
export const addNote = (pc: Pc, id: string, text: string): void => {
  const s = pc.store.state;
  pc.store.commit({ ...s, notes: [...(s.notes ?? []), { id, text } as never] });
};
export const setSetting = (pc: Pc, key: string, v: unknown): void => {
  const s = pc.store.state;
  pc.store.commit({ ...s, settings: { ...s.settings, [key]: v } as never });
};

/** The first settings key of an area (a key a test may set to any value). */
export const keyOf = (area: string, not: string[] = []): string =>
  Object.entries(SETTINGS_DESK).find(([k, a]) => a === area && !not.includes(k))?.[0] as string;

/** What must be equal on every desk: the travelling tables and keys, the settings without the per-PC keys (notes by id: a list kept in order of arrival). */
export function view(pc: Pc): unknown {
  const s = pc.store.state;
  const local = new Set(
    Object.entries(SETTINGS_DESK)
      .filter(([, a]) => a === 'local')
      .map(([k]) => k),
  );
  local.add('reqFrom');
  const settings = Object.fromEntries(
    Object.entries(s.settings as unknown as Record<string, unknown>).filter(([k]) => !local.has(k)),
  );
  return JSON.parse(
    JSON.stringify({
      people: s.people,
      statuses: s.statuses,
      guards: s.guards,
      notes: [...(s.notes ?? [])].sort((a, b) => a.id.localeCompare(b.id)),
      settings,
    }),
  );
}

/** The head of the journal of a PC. */
export const headOf = (pc: Pc) => pc.store.withDb((db) => journalHead(db), false);
export const rowsOf = (pc: Pc, n = 0) => pc.store.withDb((db) => journalSince(db, n), false);

/**
 * What `deskFullOpen` does, without Electron: the own unconfirmed rows, the new database from `<office> <desk> πλήρης.gid`, the
 * replay on top. Replaces the Store of `pc` (`pc.store` is a new one).
 */
export async function fullOpen(w: World, pc: Pc): Promise<number> {
  const file = path.join(w.folder, deskFullName('office-1', pc.id));
  const read = readDeskInvite(fs.readFileSync(file));
  if (!read.ok) throw new Error(read.error);
  const rows = unconfirmedOwn(pc.store, pc.id);
  const dir = tmp();
  const fresh = await pcFrom(pc.id, read.db, dir);
  const r = replayOwn(fresh.store, rows, pc.org); // the invitation holds the list of desks of today
  fs.rmSync(file, { force: true });
  pc.store.close(); // sql.js keeps a database in memory until closed
  pc.store = fresh.store;
  pc.dir = dir;
  return r.applied;
}

/** Puts a copy of the database of `pc` (flushed) under a new Store, as a restore of a copy does (a new swap mark renews the base). */
export async function restoreFrom(pc: Pc, copy: Buffer): Promise<void> {
  const dir = tmp();
  const fresh = await pcFrom(pc.id, copy, dir);
  pc.store.close(); // sql.js keeps a database in memory until closed
  pc.store = fresh.store;
  pc.dir = dir;
}
