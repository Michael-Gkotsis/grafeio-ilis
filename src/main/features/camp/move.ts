// The drawing of the camp to and from a file that the user chooses.
//
// Purpose: `exportTo` («Αποθήκευση σε αρχείο…»), `pickFile`, `peekFile` and `importPicked` («Άνοιξε από αρχείο…»).
// Does NOT: show a file dialog (ipc.ts), change the format (the file is the same as `data/stratopedo.gls`) or tell the
//   window the drawing, the code or the path of the file before the import.
// Owner layer: main (architecture), `features/camp`. No Electron, so a test runs it.
// Why: another office opens the file with its code; its services have other ids, so the links are answered first.
// Covering test: test/camp-file-move.test.ts.
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { joinPlans, matchLinks, withLinks, type HereService } from '../../../core/camp/moveLinks';
import { isPlace } from '../../../core/camp/pieces';
import { CAMP_LIMITS } from '../../../core/camp/readCamp';
import type { CampPlan } from '../../../core/camp/types';
import {
  dropFound,
  dropPicked,
  fail,
  LOCKED,
  NOT_DONE,
  NOT_SAVED,
  plansOf,
  setAside,
  stateOf,
  unlock,
  write,
  type Found,
  type Session,
} from './session';

/** A larger file is not a drawing of the app and is not read. */
export const MAX_FILE = 5 * 1024 * 1024;

const NOT_EXPORTED = 'Το αρχείο δεν αποθηκεύτηκε.';
const UNREADABLE = 'Το αρχείο δεν διαβάζεται.';
const TOO_BIG = 'Το αρχείο είναι πολύ μεγάλο για σχέδιο στρατοπέδου.';
const TOO_MANY = `Μαζί με τα δικά σου είναι πάνω από ${CAMP_LIMITS.plans} σχέδια. Δεν προστέθηκε κανένα.`;

/** The open drawing into `target`, locked with the code in use. */
export function exportTo(s: Session, target: string) {
  if (!s.open) return fail(LOCKED);
  try {
    write(target, s.open.key, s.open.plans);
  } catch {
    return fail(NOT_EXPORTED);
  }
  return { ok: true as const };
}

/** Why the file cannot be read (Greek), or null. Looks only at its size. */
function sizeProblem(file: string): string | null {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return UNREADABLE;
    return stat.size > MAX_FILE ? TOO_BIG : null;
  } catch {
    return UNREADABLE;
  }
}

/** Remembers the chosen file; the window gets only its name. */
export function pickFile(s: Session, file: string) {
  dropPicked(s);
  const why = sizeProblem(file);
  if (why) return fail(why);
  s.picked = { path: file, found: null };
  return { ok: true as const, name: path.basename(file) };
}

const isService = (x: unknown): x is HereService => {
  const o = x as Partial<HereService> | null;
  return !!o && (o.t === 'svc' || o.t === 'cadre') && typeof o.id === 'string' && typeof o.name === 'string';
};

const summary = (plans: readonly CampPlan[]) => ({
  sketches: plans.length,
  places: plans.flatMap((p) => p.items.filter(isPlace)).length,
});

/** Opens the chosen file with its code and keeps it in memory. `services` = the services of this office. */
export async function peekFile(s: Session, code: string, services: HereService[]) {
  const picked = s.picked;
  if (!picked) return fail(NOT_DONE);
  dropFound(s);
  const why = sizeProblem(picked.path);
  if (why) return fail(why);
  const opened = await unlock(s, code, picked.path);
  if (!opened.ok) return opened;
  const plans = plansOf(opened.json);
  const here = (Array.isArray(services) ? services : []).filter(isService);
  const found: Found = {
    plans,
    key: opened.key,
    matches: matchLinks(plans, here),
    services: here,
    here: stateOf(s),
  };
  picked.found = found;
  return { ok: true as const, ...summary(plans), matches: found.matches, here: found.here };
}

/** The plans of the file with the answers of the user; a link with no answer keeps what `matchLinks` found. */
function answered(found: Found, answers: Record<string, string | null>): CampPlan[] {
  const pick = found.matches.map((m) => {
    const id = answers?.[m.key];
    const chosen = id === undefined ? m.here : found.services.find((c) => c.t === m.t && c.id === id);
    return [m.key, chosen ?? null] as const;
  });
  return withLinks(found.plans, new Map(pick));
}

/** The file becomes the drawing of the office; a locked drawing keeps a dated name, and gets it back on a failure. */
function replace(s: Session, key: Found['key'], plans: CampPlan[]) {
  const kept = fs.existsSync(s.file) ? setAside(s) : null;
  try {
    write(s.file, key, plans);
  } catch {
    if (kept) fs.renameSync(kept, s.file);
    return fail(NOT_SAVED);
  }
  // why: the key now belongs to the office, so dropping the picked file must not zero it
  s.open = { key: { ...key, key: Buffer.from(key.key) }, plans };
  s.wrong = 0;
  s.waitUntil = 0;
  return { ok: true as const, plans };
}

/** The sketches of the file after the open ones; the code of the office stays. */
function append(s: Session, theirs: CampPlan[]) {
  if (!s.open) return fail(LOCKED);
  const plans = joinPlans(s.open.plans, theirs, randomUUID);
  if (!plans) return fail(TOO_MANY);
  try {
    write(s.file, s.open.key, plans);
  } catch {
    return fail(NOT_SAVED);
  }
  s.open.plans = plans;
  return { ok: true as const, plans };
}

/** Brings the opened file in: added to an open drawing, else the drawing of the office with the code of the file. */
export function importPicked(s: Session, answers: Record<string, string | null>) {
  const found = s.picked?.found;
  // why: the window said what would happen for `found.here`; do nothing else when that changed since
  if (!found || stateOf(s) !== found.here) return fail(NOT_DONE);
  const plans = answered(found, answers);
  const done = found.here === 'open' ? append(s, plans) : replace(s, found.key, plans);
  if (done.ok) dropPicked(s);
  return done;
}
