// The desk positions kept in the `meta` table of the database (L3.3b).
//
// Purpose: `getPos` / `setPos` (a position `<base>:<n>`), `DESK_KEYS` (the key names), `deskPositions` (everything the rules need,
//   read with one query each).
// Does NOT: decide anything (core/org/deskSync.ts), open a transaction (the apply does: the positions are written in the SAME
//   transaction as the rows, so a restore of a copy brings data and positions back together).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a position in `org.json` would survive a restore of the database and then say «got it» for rows the restored file lacks.
//   Main desk: `dgot:<desk>` (that desk's series, its last row applied here), `dack:<desk>` (the last MAIN row that desk said it
//   applied, with the base of main's series), `dat:<desk>` = `<base>:<next>` (the journal head of its newest file read, so an older copy of the same series is skipped; never the PC clock),
//   `dfull:<desk>` (the main position inside the full database written for it). Other desk: `mgot` (main's series, the last main row applied here),
//   `macked` (the last OWN row main confirmed, with the base of the own series), `mat` (like `dat`, for main's file). No schema change, no KV key.
// Covering test: test/levels-desk-sync.test.ts.
import type { Database } from 'sql.js';
import { posText, readPos, type Seq } from '../../../core/org';
import { getMeta, setMeta } from './journal';

/** The `meta` key of each position (a desk id goes after the colon). */
export const DESK_KEYS = {
  got: (d: string) => `dgot:${d}`,
  ack: (d: string) => `dack:${d}`,
  at: (d: string) => `dat:${d}`,
  full: (d: string) => `dfull:${d}`,
  /** The series a desk started by itself (a restore of its copy) and has not replaced by the full database yet. */
  lost: (d: string) => `dlost:${d}`,
  /** Main desk: the id in the full databases written for a desk, until it has opened one. */
  fid: (d: string) => `dfid:${d}`,
  /** A desk: `<id>@<series>` of the full database it opened (the series is added by `journalRenew`). */
  mfull: 'mfull',
  mgot: 'mgot',
  macked: 'macked',
  mat: 'mat',
  /** Main desk: the state of the data check of a desk (JSON, core/org/deskData.ts). */
  data: (d: string) => `dpr:${d}`,
  /** A desk: records whose main row it held back, with the main position before it (JSON `{rowId: n}`). */
  saw: 'msaw',
} as const;

/** A position from `meta`, or undefined. */
export const getPos = (db: Database, key: string): Seq | undefined => readPos(getMeta(db, key));

/** Writes a position into `meta`. */
export const setPos = (db: Database, key: string, s: Seq): void => setMeta(db, key, posText(s));

/** The positions of the main desk for the desks `ids`: `got` and `ack` of each. */
export function mainPositions(
  db: Database,
  ids: readonly string[],
): { got: Record<string, Seq | undefined>; ack: Record<string, Seq | undefined> } {
  const got: Record<string, Seq | undefined> = {};
  const ack: Record<string, Seq | undefined> = {};
  for (const d of ids) {
    got[d] = getPos(db, DESK_KEYS.got(d));
    ack[d] = getPos(db, DESK_KEYS.ack(d));
  }
  return { got, ack };
}
