// The memory of the camp service and the steps that its two parts share.
//
// Purpose: `Session` (the open drawing, the picked file, the wrong codes), `write`, `shut`, `unlock`, `setAside`,
//   `plansOf` and `dropPicked`.
// Does NOT: answer the window (service.ts, move.ts) or encrypt (seal.ts).
// Owner layer: main (architecture), `features/camp`. No Electron.
// Why: service.ts and move.ts both need them, and neither may import the other. One place counts the wrong codes.
// Covering test: test/camp-file.test.ts, test/camp-file-move.test.ts.
import fs from 'fs';
import path from 'path';
import type { HereService, LinkMatch } from '../../../core/camp/moveLinks';
import { readCamp } from '../../../core/camp/readCamp';
import type { CampPlan } from '../../../core/camp/types';
import type { Fail } from '../../../shared/ipc/results';
import { today } from '../../../shared/dates';
import { writeDurable } from '../../files';
import { codeProblem, open as openSeal, sealWith, WRONG_CODE, type Opened, type SealKey } from './seal';

/** Wrong codes in a row before each next try waits. */
const FREE_TRIES = 5;
const WAIT_MS = 30_000;

export const NONE = 'Δεν υπάρχει σχέδιο.';
export const LOCKED = 'Το σχέδιο είναι κλειδωμένο.';
export const NOT_SAVED = 'Το σχέδιο δεν αποθηκεύτηκε.';
export const NOT_DONE = 'Δεν έγινε. Δοκίμασε ξανά.';

export const fail = (error: string): Fail => ({ ok: false, error });

/** What a picked file holds once its code was right. Memory only. */
export interface Found {
  plans: CampPlan[];
  /** The key of that file; it becomes the key of the office when the office had no open drawing. */
  key: SealKey;
  matches: LinkMatch[];
  services: HereService[];
  /** The state of the office that the window was told about. */
  here: 'none' | 'locked' | 'open';
}

export interface Session {
  file: string;
  dir: string;
  clock: () => number;
  open: { key: SealKey; plans: CampPlan[] } | null;
  /** The file the user chose in «Άνοιξε από αρχείο…»; its path never leaves main. */
  picked: { path: string; found: Found | null } | null;
  wrong: number;
  waitUntil: number;
}

export function write(file: string, key: SealKey, plans: CampPlan[]): void {
  writeDurable(file, sealWith(key, JSON.stringify({ v: 1, plans })));
}

export function shut(s: Session): void {
  s.open?.key.key.fill(0);
  s.open = null;
}

/** Zeroes the key of the picked file and drops its content; the choice of the file stays. */
export function dropFound(s: Session): void {
  if (!s.picked?.found) return;
  s.picked.found.key.key.fill(0);
  s.picked.found = null;
}

export function dropPicked(s: Session): void {
  dropFound(s);
  s.picked = null;
}

/** The state of the office's own drawing. */
export const stateOf = (s: Session): Found['here'] => (s.open ? 'open' : fs.existsSync(s.file) ? 'locked' : 'none');

/**
 * Reads `file` with `code`; counts the wrong codes of every file and holds the next try back after `FREE_TRIES`.
 * Only a right code of the office's own file starts the count again.
 */
export async function unlock(s: Session, code: unknown, file: string = s.file): Promise<Opened> {
  const left = s.waitUntil - s.clock();
  if (left > 0) return fail('Περίμενε ' + Math.ceil(left / 1000) + ' δευτερόλεπτα.');
  if (!fs.existsSync(file)) return fail(NONE);
  const found: Opened = codeProblem(code)
    ? { ok: false, error: WRONG_CODE }
    : await openSeal(fs.readFileSync(file), code as string);
  if (found.ok) {
    if (file === s.file) s.wrong = 0;
  } else if (found.error === WRONG_CODE && ++s.wrong >= FREE_TRIES) s.waitUntil = s.clock() + WAIT_MS;
  return found;
}

/** The drawing inside an opened file. */
export const plansOf = (json: string): CampPlan[] => readCamp(JSON.parse(json)).plans;

/** Gives the office's file a dated name; it is never deleted. Returns the new path. */
export function setAside(s: Session): string {
  const day = today().split('-').reverse().join('-');
  const name = (i: number) => path.join(s.dir, 'stratopedo-' + day + (i > 1 ? ' (' + i + ')' : '') + '.gls');
  let i = 1;
  while (fs.existsSync(name(i))) i++;
  fs.renameSync(s.file, name(i));
  return name(i);
}
