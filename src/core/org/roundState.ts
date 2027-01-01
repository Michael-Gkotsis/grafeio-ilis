// When the exchange of the shared folder stops: the memory of the rounds of one PC and the words for a stop.
//
// Purpose: `whyOf`, `noteRound`, `readRoundState` (never throws), `stoppedOf`, `folderLine`, `stopTitle`, `stopSub`.
// Does NOT: run a round, touch a file or know Electron (main/features/org/roundLog.ts does).
// Owner layer: core. Why: a folder that went away left no trace on the screen; the clerk must know since when.
// Covering test: test/exchange-stop.test.ts.

/** The two rounds of the poll: the desks of one office, and the packages between offices. */
export type RoundKind = 'desks' | 'packs';
export type RoundWhy = 'gone' | 'denied' | 'full' | 'other';
/** One kind of round. Times are local 'YYYY-MM-DDTHH:MM:SS'; `since` = the first failed round of the run. */
export interface RoundLog {
  good?: string;
  fails?: number;
  why?: RoundWhy;
  since?: string;
}
/** What one PC remembers. `folder` = the folder the logs are about; `bad` = office or desk id → what went wrong with its file. */
export interface RoundState {
  folder?: string;
  desks?: RoundLog;
  packs?: RoundLog;
  bad?: Record<string, string>;
}

/** Failed rounds in a row before «Σήμερα» says it (15 minutes). */
export const STOP_AFTER = 3;

const KINDS: readonly RoundKind[] = ['desks', 'packs'];
const WHYS: readonly RoundWhy[] = ['gone', 'denied', 'full', 'other'];

/** The error code of Node as one of the four reasons. */
export function whyOf(code: string | undefined): RoundWhy {
  if (
    ['ENOENT', 'ENOTDIR', 'ENODEV', 'ENXIO', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', 'UNKNOWN'].includes(code ?? '')
  )
    return 'gone';
  if (['EACCES', 'EPERM', 'EROFS'].includes(code ?? '')) return 'denied';
  return code === 'ENOSPC' || code === 'EDQUOT' ? 'full' : 'other';
}

/** The log after one round: good = no `why`. */
export function noteRound(log: RoundLog | undefined, at: string, why?: RoundWhy): RoundLog {
  if (!why) return { good: at };
  return { ...(log?.good && { good: log.good }), fails: (log?.fails ?? 0) + 1, why, since: log?.since ?? at };
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function readLog(v: unknown): RoundLog | undefined {
  const o = obj(v);
  const good = str(o.good);
  const since = str(o.since);
  const why = WHYS.find((w) => w === o.why);
  const fails = typeof o.fails === 'number' && o.fails > 0 ? o.fails : undefined;
  if (!good && !why) return undefined;
  return { ...(good && { good }), ...(why && { why, fails: fails ?? 1 }), ...(why && since && { since }) };
}

/** A stored state, junk dropped. */
export function readRoundState(v: unknown): RoundState {
  const o = obj(v);
  const folder = str(o.folder);
  const bad = Object.entries(obj(o.bad)).filter((e): e is [string, string] => !!str(e[1]));
  const logs = KINDS.flatMap((k) => {
    const log = readLog(o[k]);
    return log ? [[k, log] as const] : [];
  });
  return {
    ...(folder && { folder }),
    ...Object.fromEntries(logs),
    ...(bad.length && { bad: Object.fromEntries(bad) }),
  };
}

/** The exchange that does not work now. `good` = the last time every round worked; `at` = what the job says. */
export interface Stopped {
  why: RoundWhy;
  fails: number;
  good?: string;
  at: string;
}

/** Null when every round works, or when the state is about another folder (or there is none). */
export function stoppedOf(state: RoundState, folder: string | undefined): Stopped | null {
  if (!folder || state.folder !== folder) return null;
  const failed = KINDS.flatMap((k): RoundLog[] => {
    const log = state[k];
    return log?.why ? [log] : [];
  });
  const bad = failed.sort((a, b) => (b.fails ?? 0) - (a.fails ?? 0));
  const worst = bad[0];
  if (!worst?.why) return null;
  const good = bad
    .map((l) => l.good)
    .filter(Boolean)
    .sort()[0];
  return { why: worst.why, fails: worst.fails ?? 1, ...(good && { good }), at: good ?? worst.since ?? '' };
}

/** The newest good time, when nothing fails. */
export function goodOf(state: RoundState, folder: string | undefined): string | undefined {
  if (!folder || state.folder !== folder) return undefined;
  return KINDS.map((k) => state[k]?.good)
    .filter(Boolean)
    .sort()
    .pop();
}

/** «10:45» today, «31/12 10:45» another day. */
export const roundTime = (at: string, today: string): string =>
  (at.slice(0, 10) === today ? '' : at.slice(8, 10) + '/' + at.slice(5, 7) + ' ') + at.slice(11, 16);

const WORDS: Record<RoundWhy, (folder: string) => string> = {
  gone: (f) => `Ο φάκελος ${f} δεν ανοίγει.`,
  denied: (f) => `Δεν έχεις δικαίωμα να γράψεις στον φάκελο ${f}.`,
  full: (f) => `Ο δίσκος του φακέλου ${f} είναι γεμάτος.`,
  other: (f) => `Η ανταλλαγή στον φάκελο ${f} δεν έγινε.`,
};

/** Why the shared folder cannot be used, in words. */
export const folderWords = (why: RoundWhy, folder: string): string => WORDS[why](folder);

/** The red line of the card «Κοινός φάκελος». */
export const errorLine = (s: Stopped, folder: string, today: string): string =>
  WORDS[s.why](folder) + (s.good ? ` Τελευταία καλή ανταλλαγή ${roundTime(s.good, today)}.` : '');

/** The title of the job of «Σήμερα». */
export const stopTitle = (s: Stopped, today: string): string =>
  'Η ανταλλαγή σταμάτησε ' +
  (s.at.slice(0, 10) === today ? 'στις ' + roundTime(s.at, today) : 'από ' + roundTime(s.at, today));

/** The second line of the job. */
export const stopSub = (s: Stopped, folder: string): string =>
  WORDS[s.why](folder).replace(/^Ο φάκελος/, 'Ο κοινός φάκελος') +
  ' Οι αλλαγές σου μένουν εδώ και θα φύγουν μόλις ' +
  (s.why === 'gone' ? 'ανοίξει.' : 'διορθωθεί.');
