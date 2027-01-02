// The locked drawing of the camp in main: its file, its key and its state.
//
// Purpose: `createCampService(dataDir)`: state, create, open, lock, save, change of code and «forget» of
//   `data/stratopedo.gls`; the wait after wrong codes; one call at a time.
// Does NOT: encrypt (seal.ts), read the shapes (core/camp/readCamp.ts), register IPC (ipc.ts) or touch the database.
// Owner layer: main (architecture), `features/camp`. No Electron, so a test runs it.
// Why: the key and the open drawing live only here, in memory. No code, key or drawing goes to disk in plain, to a log,
//   to «Ιστορικό» or into an error text, so every error here is a fixed sentence. A start of the app is always locked.
// Covering test: test/camp-file.test.ts.
import fs from 'fs';
import path from 'path';
import { performance } from 'perf_hooks';
import { readCamp } from '../../../core/camp/readCamp';
import type { CampPlan } from '../../../core/camp/types';
import type { CampApi } from '../../../shared/ipc/camp';
import type { Fail } from '../../../shared/ipc/results';
import { today } from '../../../shared/dates';
import { writeDurable } from '../../files';
import { CAMP_FILE } from './copies';
import { codeProblem, newKey, open as openSeal, sealWith, WRONG_CODE, type Opened, type SealKey } from './seal';

/** Wrong codes in a row before each next try waits. */
const FREE_TRIES = 5;
const WAIT_MS = 30_000;

const NONE = 'Δεν υπάρχει σχέδιο.';
const EXISTS = 'Υπάρχει ήδη σχέδιο.';
const LOCKED = 'Το σχέδιο είναι κλειδωμένο.';
const NOT_SAVED = 'Το σχέδιο δεν αποθηκεύτηκε.';
const NOT_DONE = 'Δεν έγινε. Δοκίμασε ξανά.';

const fail = (error: string): Fail => ({ ok: false, error });

interface Session {
  file: string;
  dir: string;
  clock: () => number;
  open: { key: SealKey; plans: CampPlan[] } | null;
  wrong: number;
  waitUntil: number;
}

function write(file: string, key: SealKey, plans: CampPlan[]): void {
  writeDurable(file, sealWith(key, JSON.stringify({ v: 1, plans })));
}

function shut(s: Session): void {
  s.open?.key.key.fill(0);
  s.open = null;
}

/** Reads the file with `code`; counts the wrong codes and holds the next try back after `FREE_TRIES`. */
async function unlock(s: Session, code: unknown): Promise<Opened> {
  const left = s.waitUntil - s.clock();
  if (left > 0) return fail('Περίμενε ' + Math.ceil(left / 1000) + ' δευτερόλεπτα.');
  if (!fs.existsSync(s.file)) return fail(NONE);
  const found: Opened = codeProblem(code)
    ? { ok: false, error: WRONG_CODE }
    : await openSeal(fs.readFileSync(s.file), code as string);
  if (found.ok) s.wrong = 0;
  else if (found.error === WRONG_CODE && ++s.wrong >= FREE_TRIES) s.waitUntil = s.clock() + WAIT_MS;
  return found;
}

/** The drawing inside an opened file. */
const plansOf = (json: string): CampPlan[] => readCamp(JSON.parse(json)).plans;

async function create(s: Session, code: string) {
  if (s.open || fs.existsSync(s.file)) return fail(EXISTS);
  const why = codeProblem(code);
  if (why) return fail(why);
  const key = await newKey(code);
  write(s.file, key, []);
  s.open = { key, plans: [] };
  return { ok: true as const, plans: s.open.plans };
}

async function openDrawing(s: Session, code: string) {
  const found = await unlock(s, code);
  if (!found.ok) return found;
  const plans = plansOf(found.json);
  shut(s);
  s.open = { key: found.key, plans };
  return { ok: true as const, plans };
}

function save(s: Session, raw: CampPlan[]) {
  if (!s.open) return fail(LOCKED);
  // anything but a list would read as «no plans» and empty the drawing
  if (!Array.isArray(raw)) return fail(NOT_SAVED);
  const { plans } = readCamp({ plans: raw });
  try {
    write(s.file, s.open.key, plans);
  } catch {
    return fail(NOT_SAVED);
  }
  s.open.plans = plans;
  return { ok: true as const, plans };
}

/** Checks `old` against the file and writes it again with a new salt. Open stays open, locked stays locked. */
async function changeCode(s: Session, old: string, next: string) {
  const why = codeProblem(next);
  if (why) return fail(why);
  const found = await unlock(s, old);
  if (!found.ok) return found;
  const key = await newKey(next);
  const plans = plansOf(found.json);
  found.key.key.fill(0);
  write(s.file, key, plans);
  if (!s.open) key.key.fill(0);
  else {
    shut(s);
    s.open = { key, plans };
  }
  return { ok: true as const };
}

/** The file keeps a dated name, never deleted: a forgotten code can come back to the user. */
function forget(s: Session) {
  const there = fs.existsSync(s.file);
  if (!there && !s.open) return fail(NONE);
  const day = today().split('-').reverse().join('-');
  let kept: string | undefined;
  if (there) {
    const name = (i: number) => path.join(s.dir, 'stratopedo-' + day + (i > 1 ? ' (' + i + ')' : '') + '.gls');
    let i = 1;
    while (fs.existsSync(name(i))) i++;
    kept = name(i);
    fs.renameSync(s.file, kept);
  }
  shut(s);
  s.wrong = 0;
  s.waitUntil = 0;
  return { ok: true as const, ...(kept && { file: path.basename(kept) }) };
}

/** The camp methods of the window, and the open drawing for main's own papers. */
export interface CampService extends CampApi {
  /** The sketches of the open drawing; null while it is locked. In memory only: main's print reads them. */
  plansNow(): CampPlan[] | null;
}

/** Runs the calls one after the other. A thrown error becomes a fixed sentence: it must not carry any content. */
function queue() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(job: () => T | Promise<T>): Promise<T | Fail> => {
    const before = tail;
    const run = (async () => {
      await before;
      try {
        return await job();
      } catch {
        return fail(NOT_DONE);
      }
    })();
    tail = run;
    return run;
  };
}

/**
 * The service of one data folder.
 * @param dir the `data/` folder
 * @param clock milliseconds that never go back (the wait after wrong codes); a test passes its own
 */
export function createCampService(dir: string, clock: () => number = () => performance.now()): CampService {
  const s: Session = { file: path.join(dir, CAMP_FILE), dir, clock, open: null, wrong: 0, waitUntil: 0 };
  const inTurn = queue();
  return {
    campState: () =>
      inTurn(() =>
        s.open
          ? { ok: true as const, state: 'open' as const, plans: s.open.plans }
          : { ok: true as const, state: fs.existsSync(s.file) ? ('locked' as const) : ('none' as const) },
      ),
    campCreate: (code) => inTurn(() => create(s, code)),
    campOpen: (code) => inTurn(() => openDrawing(s, code)),
    campLock: () =>
      inTurn(() => {
        shut(s);
        return { ok: true as const };
      }),
    campSave: (plans) => inTurn(() => save(s, plans)),
    campChangeCode: (old, next) => inTurn(() => changeCode(s, old, next)),
    campForget: () => inTurn(() => forget(s)),
    plansNow: () => s.open?.plans ?? null,
  };
}
