// The rules of one value on all desks, applied to the rows of a desk file inside their transaction (improvement 1).
//
// Purpose: `mainReview` (the main desk reads the file of desk D: corrections for what it does not take, whole lists taken
//   record by record, clashes noted) and `deskReview` (a desk reads the file of the main desk: whole lists keep its waiting
//   records; own rows go in only when they still change something).
// Does NOT: pick the rows of a file (core/org/deskSync.ts `mainTake` / `deskTake`), check areas or write (remoteApply.ts).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: the ONE order of changes is the journal of the main desk. Whatever main does not take as it was sent, it writes again
//   with ITS value (a correction), so the sender gets it; whatever a desk holds back, its own waiting row answers at main.
//   Only the main desk sees every row, so only it can tell that two desks changed one record before they exchanged.
// Covering test: test/levels-desk-one-value.test.ts, test/levels-desk-clash.test.ts.
import { randomBytes } from 'crypto';
import type { Database } from 'sql.js';
import {
  CLASH_VALUE_MAX,
  addClashes,
  expandWhole,
  readClashes,
  rowDeskArea,
  rowId,
  sameData,
  type ChangeRow,
  type DeskClash,
} from '../../../core/org';
import { fixNumbers } from './deskFix';
import { valueReader } from './deskValue';
import { journalSince } from './journal';
import { KV_ENTRIES } from './kv';
import type { RemoteOpts, Review } from './remoteApply';

type Read = ReturnType<typeof valueReader>;

const CLASH = 'kv|deskClash';
/** Records the app writes by itself: two desks writing them is no clash. */
const BOOKKEEPING = [CLASH, 'kv|lastExpire', 'kv|printed'];

const wholeList = (r: ChangeRow): 'ids' | 'obj' | undefined =>
  r.tbl === 'kv' && !r.key.includes('|') ? KV_ENTRIES[r.key] : undefined;

/** The rows with each whole list taken record by record where `held` says so. */
function expandLists(rows: readonly ChangeRow[], read: Read, held: (id: string, at: number) => boolean) {
  const out: ChangeRow[] = [];
  const kept: string[] = [];
  const touched = new Set<string>();
  for (const r of rows) {
    const kind = wholeList(r);
    const x = kind ? expandWhole(r, read(r), kind, (id) => held(id, r.n), touched) : null;
    for (const row of x ? x.rows : [r]) {
      out.push(row);
      touched.add(rowId(row));
    }
    if (x) kept.push(...x.kept);
  }
  return { rows: out, kept };
}

/** What main has now for the records of `ids`, as rows. */
const current = (ids: Iterable<string>, read: Read, n = 0): ChangeRow[] =>
  [...new Set(ids)].map((id) => {
    const at = id.indexOf('|');
    const r = { tbl: id.slice(0, at), key: id.slice(at + 1) };
    return { n, ...r, data: read(r) };
  });

export interface MainReview {
  /** The desk whose file is read. */
  desk: string;
  /** The last main row that desk says it applied, of the CURRENT series; null = it cannot be told what it has seen. */
  got: number | null;
  /** For records whose main row it held back: the main position before that row. */
  saw: Record<string, number>;
  /** `YYYY-MM-DDTHH:MM` for the clash records. */
  at: string;
}

/** The records of the clashes as rows: the new ones, and null for those that leave the list. */
function clashRows(read: Read, found: DeskClash[]): ChangeRow[] {
  if (!found.length) return [];
  const old = readClashes(JSON.parse(read({ tbl: 'kv', key: 'deskClash' }) ?? '[]'));
  const again = new Set(found.map((c) => c.key));
  const next = addClashes(
    old.filter((c) => !again.has(c.key)),
    found,
  );
  const stays = new Set(next.map((c) => c.id));
  const row = (id: string, c: DeskClash | null): ChangeRow => ({
    n: 0,
    tbl: 'kv',
    key: `deskClash|${id}`,
    data: c && JSON.stringify(c),
  });
  return [
    ...old.filter((c) => !stays.has(c.id)).map((c) => row(c.id, null)),
    ...next.filter((c) => again.has(c.key) && found.includes(c)).map((c) => row(c.id, c)),
  ];
}

const clashOf = (id: string, win: string | null, lose: string | null, who: [string, string], at: string): DeskClash => {
  const big = (win?.length ?? 0) > CLASH_VALUE_MAX || (lose?.length ?? 0) > CLASH_VALUE_MAX;
  const [tbl, ...rest] = id.split('|');
  const area = rowDeskArea(tbl, rest.join('|'));
  return {
    id: randomBytes(8).toString('hex'),
    key: id,
    area: area === undefined || area === 'local' ? 'any' : area,
    desk: who[0],
    other: who[1],
    at,
    win: big ? null : win,
    lose: big ? null : lose,
    ...(big && { big: true as const }),
  };
};

/** The main desk reads the file of a desk. */
export function mainReview(o: MainReview): NonNullable<RemoteOpts['review']> {
  return (db: Database, ok, refused): Review => {
    const read = valueReader(db);
    const known = refused.filter((r) => {
      const area = rowDeskArea(r.tbl, r.key);
      return area !== undefined && area !== 'local';
    });
    const fix = current(known.map(rowId), read);
    if (o.got === null) return { rows: ok, fix };
    const got = o.got;
    const pos = (id: string): number => Math.min(got, o.saw[id] ?? got);
    const fixed = fixNumbers(db);
    const latest = new Map<string, { n: number; desk: string }>();
    const floor = Object.values(o.saw).reduce((a, b) => Math.min(a, b), got);
    for (const r of journalSince(db, floor)) if (!fixed.has(r.n)) latest.set(rowId(r), r);
    /** The desk (not the sender) that changed the record after what the sender has seen. */
    const other = (id: string): string | undefined => {
      const x = latest.get(id);
      return x && x.n > pos(id) && x.desk !== o.desk ? x.desk : undefined;
    };
    const { rows, kept } = expandLists(ok, read, (id) => other(id) !== undefined);
    const last = new Map(rows.map((r) => [rowId(r), r]));
    const found = [...last].flatMap(([id, r]) => {
      const loser = other(id);
      if (loser === undefined || wholeList(r) || BOOKKEEPING.some((b) => id === b || id.startsWith(b + '|'))) return [];
      const lose = read(r);
      return sameData(lose, r.data) ? [] : [clashOf(id, r.data, lose, [o.desk, loser], o.at)];
    });
    return { rows, main: clashRows(read, found), fix: [...fix, ...current(kept, read)] };
  };
}

export interface DeskReview {
  self: string;
  /** Records with an own row main has not confirmed. */
  waiting: ReadonlySet<string>;
  /** The number of the last own row of each record in the file. */
  mineAt: ReadonlyMap<string, number>;
  /** Called with each record (and the row number) that a whole list would have changed and that stays. */
  held: (id: string, n: number) => void;
}

/** A desk reads the file of the main desk (`ok` may hold own rows that are the last word of the file). */
export function deskReview(o: DeskReview): NonNullable<RemoteOpts['review']> {
  return (db: Database, ok): Review => {
    const read = valueReader(db);
    const news = ok.filter((r) => (r as ChangeRow & { desk?: string }).desk !== o.self || !sameData(read(r), r.data));
    const { rows } = expandLists(news, read, (id, n) => {
      const stays = o.waiting.has(id) || (o.mineAt.get(id) ?? -1) > n;
      if (stays && o.waiting.has(id)) o.held(id, n);
      return stays;
    });
    return { rows, same: ok.length - news.length };
  };
}
