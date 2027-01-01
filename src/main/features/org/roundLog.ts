// What this PC remembers about the rounds of the shared folder, and the probe that finds a folder that does not open.
//
// Purpose: `pollRounds` (probe, run both rounds, note the result), `noteByHand`, `loadRoundState`, `brokenOf`, `folderStop`.
// Does NOT: run a timer or know Electron (poll.ts, deskSyncIpc.ts), or decide the words (core/org/roundState.ts).
// Owner layer: main (architecture), `features/org`.
// Why: the state is per PC: `data/cache/exchange.json`, not the database and not org.json, so it never travels (no package, no
//   USB copy). Losing it only loses the «last good time». The rounds read a folder that is gone as an empty one, so the
//   folder is opened first.
// Covering test: test/exchange-stop.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import {
  MAIN_DESK,
  desksOf,
  folderWords,
  isMainDesk,
  noteRound,
  readDeskPack,
  readRoundState,
  selfDesk,
  whyOf,
  type OrgFile,
  type RoundKind,
  type RoundState,
  type RoundWhy,
} from '../../../core/org';
import { writeDurable } from '../../files';
import { deskPackName } from './deskPack';

const fileOf = (dataDir: string): string => path.join(dataDir, 'cache', 'exchange.json');

/** The state on disk; empty when there is none or it cannot be read. */
export function loadRoundState(dataDir: string): RoundState {
  try {
    return readRoundState(JSON.parse(fs.readFileSync(fileOf(dataDir), 'utf8')));
  } catch {
    return {};
  }
}

function save(dataDir: string, state: RoundState): void {
  try {
    fs.mkdirSync(path.dirname(fileOf(dataDir)), { recursive: true });
    writeDurable(fileOf(dataDir), Buffer.from(JSON.stringify(state)));
  } catch (e) {
    console.error('org: κατάσταση ανταλλαγής', e);
  }
}

const codeOf = (e: unknown): string | undefined => (e as NodeJS.ErrnoException)?.code;

/** Null when the folder opens. */
export function probeFolder(dir: string): RoundWhy | null {
  try {
    fs.readdirSync(dir);
    return null;
  } catch (e) {
    return whyOf(codeOf(e));
  }
}

/** The error of a press when there is no shared folder or it does not open, or null. The app never makes that folder. */
export function folderStop(dir: string | undefined): string | null {
  if (!dir) return 'Δεν έχεις βάλει κοινό φάκελο.';
  const why = probeFolder(dir);
  return why && folderWords(why, dir);
}

/** The desks whose file is in `dir` and cannot be read (the main desk reads all; another desk reads only the main one). */
export function brokenOf(dir: string, org: OrgFile): Record<string, string> {
  const main = isMainDesk(org);
  const read = desksOf(org).filter((d) => d.id !== selfDesk(org) && (main || d.id === MAIN_DESK));
  return Object.fromEntries(
    read.flatMap((d) => {
      const file = path.join(dir, deskPackName(org.self.id, d.id));
      try {
        if (!fs.existsSync(file) || readDeskPack(JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'))))
          return [];
      } catch {
        // falls through: the file is there and does not open
      }
      return [[d.id, 'Το αρχείο του στον κοινό φάκελο δεν διαβάζεται.']];
    }),
  );
}

/** What one round said: `code` of the error that stopped it, and what went wrong with the files of single offices. */
export interface RoundSaid {
  ok: boolean;
  code?: string;
  bad?: Record<string, string>;
}

/** What the screen must be told about: everything but the good times. */
const shown = (s: RoundState): string =>
  JSON.stringify([s.folder, s.desks?.why, s.desks?.fails, s.packs?.why, s.packs?.fails, s.bad]);

export interface Rounds {
  dataDir: string;
  folder: string;
  at: string;
  desks?: () => Promise<RoundSaid>;
  packs?: () => Promise<RoundSaid>;
}

/**
 * The rounds of one poll, noted. A round never stops the other one and this never throws.
 * @returns true when the screen has something new to show.
 */
export async function pollRounds(r: Rounds): Promise<boolean> {
  const was = loadRoundState(r.dataDir);
  const prev = was.folder === r.folder ? was : {};
  const gone = probeFolder(r.folder);
  const next: RoundState = { folder: r.folder };
  let bad: Record<string, string> = {};
  for (const kind of ['desks', 'packs'] as const satisfies readonly RoundKind[]) {
    const run = r[kind];
    if (!run) continue;
    let said: RoundSaid = { ok: false };
    // a folder that does not open gets no round: a writer makes the folder it is given, and nobody else would read that one
    if (!gone) {
      try {
        said = await run();
      } catch (e) {
        console.error('org: κοινός φάκελος', e);
        said = { ok: false, code: codeOf(e) };
      }
    }
    next[kind] = noteRound(prev[kind], r.at, gone ?? (said.ok ? undefined : whyOf(said.code)));
    bad = { ...bad, ...said.bad };
  }
  if (gone) bad = prev.bad ?? {}; // nothing was read: what was known stays
  if (Object.keys(bad).length) next.bad = bad;
  save(r.dataDir, next);
  return shown(was) !== shown(next);
}

/** A press that worked on the shared folder (`kind` = what it did): the stop is over. @returns true when the screen has something new. */
export function noteByHand(dataDir: string, folder: string, at: string, kind: RoundKind = 'desks'): boolean {
  const was = loadRoundState(dataDir);
  const good = { good: at };
  const next: RoundState = {
    folder,
    ...((kind === 'desks' || (was.folder === folder && was.desks)) && { desks: good }),
    ...((kind === 'packs' || (was.folder === folder && was.packs)) && { packs: good }),
    ...(was.folder === folder && was.bad && { bad: was.bad }),
  };
  save(dataDir, next);
  return shown(was) !== shown(next);
}
