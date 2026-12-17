// «Τι άλλαξε» του latest.json: οι γραμμές User-Note των commits (trailer στο τέλος του μηνύματος).
// Καθαρή λογική: το git περνιέται ως συνάρτηση, ώστε το test να δίνει ψεύτικη έξοδο.
// Δεν διαβάζει τίτλους commits: ένας αγγλικός τίτλος δεν φτάνει ποτέ στον χρήστη.
export const MAX_LINE = 200;
export const MAX_LOG_TAGS = 60;
export const MAX_LOG_LINES = 300;
export const MAX_NOTES = 20;

/** Lines of a `%(trailers:key=User-Note,valueonly)` output: trimmed, no empty line, each cut to 200 characters. */
export const parseNotes = (out) =>
  String(out || '')
    .split('\n')
    .map((s) => s.trim().slice(0, MAX_LINE))
    .filter(Boolean);

/** `log` of the manifest from consecutive tag pairs; `pairs` = [{ v, notes }] newest first. Versions with no note are left out; at most 60 versions and 300 lines. */
export function buildLog(pairs) {
  const log = [];
  let lines = 0;
  for (const { v, notes } of pairs) {
    if (log.length >= MAX_LOG_TAGS || !notes.length) continue;
    const room = MAX_LOG_LINES - lines;
    if (room <= 0) break;
    const kept = notes.slice(0, room);
    log.push({ v, notes: kept });
    lines += kept.length;
  }
  return log;
}

const noteLines = (git, range) =>
  parseNotes(git('log', '--no-merges', '--format=%(trailers:key=User-Note,valueonly)', range));

/**
 * The `notes` and `log` of `latest.json`. `git(...args)` returns the stdout text.
 * `notes` = User-Note lines since the previous tag (none = []); `log` = the same for the last tags, newest first.
 */
export function manifestNotes(git, version) {
  let tags = [];
  try {
    tags = git('tag', '--list', 'v*', '--sort=-version:refname')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    /* no git or no tags */
  }
  const older = tags.filter((t) => t !== 'v' + version);
  const notes = older.length ? noteLines(git, `${older[0]}..HEAD`).slice(0, MAX_NOTES) : [];
  const pairs = [];
  const chain = [...older];
  for (let i = 0; i < Math.min(chain.length - 1, MAX_LOG_TAGS * 2); i++) {
    pairs.push({ v: chain[i].slice(1), notes: noteLines(git, `${chain[i + 1]}..${chain[i]}`) });
  }
  return { notes, log: buildLog([{ v: version, notes }, ...pairs]) };
}
