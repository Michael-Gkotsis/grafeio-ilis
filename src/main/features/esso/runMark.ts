// «Επαναφορά ΕΣΣΟ» there and back: no new archive copy when the running series is the one that was just restored (P-248).
//
// Purpose: `keepRunning` archives the running series before a restore, unless it is still the archive it came from;
//   `markRunning` remembers, after a restore, which archive the running series came from and a fingerprint of its data.
// Does NOT: restore anything (restore.ts) or decide the archive folder rules (archive.ts).
// Owner layer: main (architecture), `features/esso`. Imports app/*; never main.ts.
// Why: one look into the old series made two more full copies of about 5 MB each. `meta.json` gets the key `essoRun`
//   (additive; an older version ignores it).
// Covering test: test/pr22-esso-stay.test.ts (`essoFingerprint`).
import crypto from 'crypto';
import path from 'path';
import { readArchive } from '../../esso';
import { archiveRoot, writableDir } from '../../app/paths';
import { readMeta, writeMeta } from '../../app/meta';
import { serial } from '../../app/serial';
import { msgOf } from '../../app/errors';
import { store } from '../../app/state';
import type { AppState } from '../../../core/model/state';
import { archiveNow } from './archive';

/** JSON with the keys in order, so the same data gives the same text after a trip through the database. */
const canon = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>)
            .filter(([, x]) => x !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, x]) => [k, canon(x)]),
        )
      : v;

/** A short fingerprint of the data a series is made of (people, states, seats, caps, notes, requests, register, series). */
export function essoFingerprint(s: AppState): string {
  const part = [s.people, s.statuses, s.guards, s.caps, s.notes, s.requests, s.assets, s.settings.essos];
  return crypto
    .createHash('sha1')
    .update(JSON.stringify(canon(part)))
    .digest('hex');
}

/** After a restore: the running series came from the archive `from`, with these data. */
export function markRunning(from: string) {
  writeMeta({ essoRun: { dir: from, fp: essoFingerprint(store.state) } });
}

/**
 * Archives the running series before a restore. When it is still the series of the archive it was restored from
 * (same fingerprint, the archive is still there), nothing is written and that archive is the answer.
 * @param s0 the running state
 * @param dir the archive the user restores (its folder tells where a new copy goes)
 * @returns `{ ok: true, dir }` with the folder that keeps the running series ('' when there is nothing to keep)
 */
export async function keepRunning(
  s0: AppState,
  dir: string,
): Promise<{ ok: true; dir: string } | { ok: false; error: string }> {
  if (!s0.people.length && !Object.keys(s0.settings.sources || {}).length) return { ok: true, dir: '' };
  const run = readMeta().essoRun;
  if (run && run.fp === essoFingerprint(s0) && readArchive(run.dir).ok) return { ok: true, dir: run.dir };
  const root = writableDir(path.dirname(dir)) ? path.dirname(dir) : archiveRoot();
  try {
    return { ok: true, dir: (await serial(async () => archiveNow(root))).dir };
  } catch (err) {
    return { ok: false, error: 'Δεν γράφτηκε αρχείο της τωρινής ΕΣΣΟ, οπότε δεν έγινε η επαναφορά: ' + msgOf(err) };
  }
}
