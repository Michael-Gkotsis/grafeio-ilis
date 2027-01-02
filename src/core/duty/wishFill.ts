// Wishes and pairs after a day fill: a last look at the seats, the fallback, and the warnings.
//
// Purpose: `applyWishes` (moves a man who got a seat against a wish or a pair when somebody else can take it, then the
//   warnings) and `bestFill` (a full day is always better than a kept wish).
// Does NOT: order the candidates (rotation.ts does) and never empties a seat or breaks a rule.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the repair passes of the fill may put a «no duty» man in a seat to fill another one; if that was not needed, this
//   puts him out again.
// Covering tests: test/wishes-rules.test.ts, test/wishes-units.test.ts.
import { skipsPost } from '../model/blocks';
import { dm, type ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import { type Person, shortName } from '../model/person';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { guardUnavailable } from './dutyCheck';
import type { Fair } from './fairness';
import { personMap } from './indexes';
import { lastResort, statusWarn } from './leaveHours';
import { needWarn } from './needRule';
import { deniedByShare } from './wishOrder';
import { candidates } from './rotation';
import { isUnarmed, skBar, strictOnly } from './strictUnarmed';
import { apartWith, hasWishesOn, seatWishWarns, wishNo, wishPenalty, wishYes } from './wishes';

/** What `keepWishes` needs from the fill: the day as it is now, and how to change it. */
interface KeepCtx {
  date: ISODate;
  g: Record<string, number>;
  /** The posts this fill put in: only these move (teams and permanent people stay). */
  mine: ReadonlySet<string>;
  posts: Post[];
  /** The state with the day as it is now. */
  now: () => AppState;
  /** The people who can take the post now, best first. */
  list: (x: Post) => Person[];
  take: (k: string) => void;
  put: (k: string, id: number) => void;
}

// The existing last choices (and an unarmed man where the strict rule keeps him out) are never used to keep a wish.
function worse(s: AppState, date: ISODate, pid: number, x: Post, old: number): boolean {
  return (
    !!(
      lastResort(live(s), date, pid, x, s.settings.lists) ||
      statusWarn(s, date, pid) ||
      strictOnly(s, date, pid, x) ||
      needWarn(s, date, pid, x)
    ) ||
    (!!s.rules.strictUnarmed && skBar(x) && isUnarmed(s, date, pid) && !isUnarmed(s, date, old))
  );
}

// A free man with a smaller penalty takes the seat.
function replace(c: KeepCtx, x: Post, penalty: number): boolean {
  const old = c.g[x.k];
  c.take(x.k);
  const s = c.now();
  const next = c
    .list(x)
    .find((p) => p.id !== old && wishPenalty(s, c.date, p.id, x, c.g) < penalty && !worse(s, c.date, p.id, x, old));
  c.put(x.k, next ? next.id : old);
  return !!next;
}

// Two seats of this fill change men when the two together go less against the wishes.
function swap(c: KeepCtx, x: Post, y: Post): boolean {
  const a = c.g[x.k],
    b = c.g[y.k];
  const pen = () => wishPenalty(c.now(), c.date, c.g[x.k], x, c.g) + wishPenalty(c.now(), c.date, c.g[y.k], y, c.g);
  const before = pen();
  c.take(x.k);
  c.take(y.k);
  const fits = (p: Post, id: number, old: number) =>
    c.list(p).some((m) => m.id === id) && !worse(c.now(), c.date, id, p, old);
  if (fits(x, b, a)) {
    c.put(x.k, b);
    if (fits(y, a, b)) {
      c.put(y.k, a);
      if (pen() < before) return true;
      c.take(y.k);
    }
    c.take(x.k);
  }
  c.put(x.k, a);
  c.put(y.k, b);
  return false;
}

/** Moves the men who got a seat against a wish or a pair, when a rule-abiding choice with less of it exists. */
function keepWishes(c: KeepCtx): void {
  const posts = c.posts.filter((x) => c.mine.has(x.k));
  for (const x of posts) {
    if (!c.g[x.k]) continue;
    const penalty = wishPenalty(c.now(), c.date, c.g[x.k], x, c.g);
    if (!penalty || replace(c, x, penalty)) continue;
    for (const y of posts) if (y.k !== x.k && c.g[y.k] && c.g[y.k] !== c.g[x.k] && swap(c, x, y)) break;
  }
}

/** The result of one fill, as far as `bestFill` needs it. */
interface Filled {
  n: number;
  guards: Record<ISODate, Record<string, number>>;
}

// How many of the seats this fill put in go against a wish or a pair.
function cost(s: AppState, date: ISODate, r: Filled, posts: Post[]): number {
  const g = r.guards[date] || {};
  return posts.reduce(
    (sum, x) => sum + (g[x.k] && g[x.k] !== s.guards[date]?.[x.k] ? wishPenalty(s, date, g[x.k], x, g) : 0),
    0,
  );
}

/**
 * Runs the fill with the wishes; when a seat stays empty or goes against a wish, also without the «yes» wishes and
 * without any wish. The result with the most filled seats wins, then the one that goes less against the wishes.
 * A «yes» never pushes a «no» man in, and a wish never leaves a seat empty.
 */
export function bestFill<T extends Filled & { empty: string[] }>(
  s: AppState,
  date: ISODate,
  posts: Post[],
  run: (state: AppState) => T,
): T {
  const first = run(s);
  if (!first.empty.length && !cost(s, date, first, posts)) return first;
  const noYes = s.wishes?.some((w) => w.want === 'yes')
    ? [{ ...s, wishes: s.wishes.filter((w) => w.want === 'no') }]
    : [];
  const plain = { ...s, wishes: undefined, apart: undefined };
  return [...noYes, plain].reduce((best, state) => {
    const r = run(state);
    return r.n > best.n || (r.n === best.n && cost(s, date, r, posts) < cost(s, date, best, posts)) ? r : best;
  }, first);
}

/** What the fill needs for its warnings about wishes. */
interface WarnCtx {
  date: ISODate;
  g: Record<string, number>;
  posts: Post[];
  /** The fairness numbers of the fill (for «over his share»). */
  fair: Map<number, Fair>;
  /** The soldiers this fill may use (chosen rooms). */
  pool: Person[];
  idx: Map<number, Set<ISODate>>;
  /** «Επόμενη ομάδα»: only some seats; no lines about «yes» wishes. */
  partial: boolean;
}

// One line for each seat this fill put in against a wish; one line for each broken pair.
function seatLines(s: AppState, c: WarnCtx): string[] {
  const pm = personMap(s.people);
  const pairs = new Set<string>();
  return c.posts.flatMap((x) => {
    const pid = c.g[x.k];
    if (!pid || pid === s.guards[c.date]?.[x.k]) return [];
    const ap = apartWith(s, c.date, pid, x, c.g);
    const told = !!ap && pairs.has(ap.rule.id);
    if (ap) pairs.add(ap.rule.id);
    const lines = seatWishWarns(s, c.date, pid, x, c.g);
    return (told ? lines.slice(0, -1) : lines).map((w) => shortName(pm.get(pid)!) + ' (' + x.label + '): ' + w);
  });
}

// He asked for a duty on this day and did not get one: why.
function missed(s: AppState, c: WarnCtx, p: Person): string[] {
  const w = wishYes(s, c.date, p.id);
  if (!w || wishNo(s, c.date, p.id) || Object.values(c.g).includes(p.id)) return [];
  // a holder of a post is not put on Λ/Υ or Δ/Υ by the fill (as `candidates` in rotation.ts)
  const posts = c.posts.filter((x) => !skipsPost(x, p));
  const why = posts.map((x) => guardUnavailable(s, c.date, p.id, x.k, c.idx));
  const f = c.fair.get(p.id);
  const reason = why.every(Boolean)
    ? why[0]
    : f && deniedByShare(s, c.date, p.id, f)
      ? 'είναι ήδη πάνω από το μερίδιό του'
      : 'δεν έμεινε θέση για αυτόν';
  return [shortName(p) + ': Ήθελε υπηρεσία ' + dm(c.date) + ': ' + reason];
}

/** The warnings of a fill about wishes and pairs. */
function wishWarnings(s: AppState, c: WarnCtx): string[] {
  const after = { ...s, guards: { ...s.guards, [c.date]: c.g } };
  return [...seatLines(s, c), ...(c.partial || !c.posts.length ? [] : c.pool.flatMap((p) => missed(after, c, p)))];
}

/** What `applyWishes` gets from the fill after all its passes. */
export interface ApplyCtx extends Omit<WarnCtx, 'posts'> {
  /** The state the fill started from. */
  s: AppState;
  mine: ReadonlySet<string>;
  /** The posts of the fill, in fill order. */
  posts: Post[];
  now: () => AppState;
  setDay: () => void;
  mark: (id: number) => void;
  unmark: (id: number) => void;
  people: Person[];
  fair: Map<number, Fair & { pid: number }>;
  fixed: Set<number>;
}

/** The last step of a fill with wishes or pairs: `keepWishes`, then the warnings. Without them nothing happens. */
export function applyWishes(c: ApplyCtx): string[] {
  if (!hasWishesOn(c.s, c.date)) return [];
  keepWishes({
    ...c,
    list: (x) => candidates(c.now(), c.date, x, c.people, c.fair, c.idx, c.fixed),
    take: (k) => {
      const id = c.g[k];
      delete c.g[k];
      c.setDay();
      if (!Object.values(c.g).includes(id)) c.unmark(id);
    },
    put: (k, id) => {
      c.g[k] = id;
      c.setDay();
      c.mark(id);
    },
  });
  return wishWarnings(c.s, c);
}
