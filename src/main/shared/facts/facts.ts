// The facts copy of one office below: its day numbers, made once and kept as a small file.
//
// Purpose: `factsFile`, `copyFile`, `statOf`, `readFacts`, `staleFacts`. File: `data/cache/facts/<id>.days.json.gz` = gzip JSON
//   `{ v, id, src: { size, mtimeMs }, made, series }`.
// Does NOT: change the copy `data/orgs/<id>/ilh.db` (read only), nor `data/ilh.db`; never throws (a bad file = null).
// Owner layer: main (architecture), `shared/facts`. Run by the worker (`makeFacts`, `staleFacts`); `readFacts` also
//   runs inside `officeRowsOf`.
// Why: opening a copy costs ~70-95 ms; the numbers of a day cost nothing once they are in a file. The file knows the
//   size and time of the copy it was made from, so a new package makes it stale with no other bookkeeping.
//   It is a cache: it may be deleted at any time.
// (`makeFacts`, which opens the copy, is in make.ts: mirror.ts reads facts, so this file must not import mirror.ts.)
// Covering test: test/levels-facts.test.ts.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { factsWindow, FACTS_VERSION, type DaySeries } from '../../../core/facts';
import type { ChildOffice } from '../../../core/org';
import type { ISODate } from '../../../shared/dates';

/** The copy file it was made from. */
export interface FactsSrc {
  size: number;
  mtimeMs: number;
}

/** What the file holds. */
export interface Facts {
  v: number;
  id: string;
  src: FactsSrc;
  made: string;
  series: DaySeries;
}

const GOOD_ID = /^[\w-]{1,64}$/;
/** A window that starts more than this many days before the wanted start is stale. */
const BEHIND_DAYS = 7;

/** The copy file of office `id` in the data folder. */
export const copyFile = (dataDir: string, id: string): string => path.join(dataDir, 'orgs', id, 'ilh.db');

/** The path of the facts file of office `id`, or null when the id is not a plain folder name. */
export const factsFile = (dataDir: string, id: string): string | null =>
  GOOD_ID.test(id) ? path.join(dataDir, 'cache', 'facts', `${id}.days.json.gz`) : null;

/** Size and time of a file, or null when it is missing. */
export const statOf = (file: string): FactsSrc | null => {
  try {
    const st = fs.statSync(file);
    return { size: st.size, mtimeMs: st.mtimeMs };
  } catch {
    return null;
  }
};

/** The facts of office `id`, or null when missing, unreadable, of another version, or made from another copy file. */
export function readFacts(dataDir: string, id: string): Facts | null {
  try {
    const file = factsFile(dataDir, id);
    const src = statOf(copyFile(dataDir, id));
    if (!file || !src || !fs.existsSync(file)) return null;
    const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as Facts;
    if (f.v !== FACTS_VERSION || f.series?.v !== FACTS_VERSION || f.id !== id) return null;
    if (f.src?.size !== src.size || f.src.mtimeMs !== src.mtimeMs) return null;
    return f;
  } catch {
    return null;
  }
}

/** The ids of the children that have a copy and no fresh facts: none, another copy file, or a window too far behind. */
export function staleFacts(dataDir: string, children: ChildOffice[], today: ISODate): string[] {
  const want = factsWindow(today);
  return children
    .filter((c) => statOf(copyFile(dataDir, c.id)) !== null)
    .filter((c) => {
      const f = readFacts(dataDir, c.id);
      if (!f) return true;
      const behind = (Date.parse(want.from) - Date.parse(f.series.from)) / 86_400_000;
      const last = Date.parse(f.series.from) + (f.series.n - 1) * 86_400_000;
      return behind > BEHIND_DAYS || last < Date.parse(today);
    })
    .map((c) => c.id);
}
