// Wishes for duties and «Όχι μαζί»: the data, what holds on a day, and the words.
//
// Purpose: `readWishes` / `readApart` (never throw), `pruneWishes`, `withoutMen`, `hasWishesOn`, `wishNo` / `wishYes`,
//   `apartWith`, `wishPenalty`, `seatWishWarns`, and the lines of the screens (`wishesOf`, `apartOf`, `wishLine`,
//   `apartLine`, `pickerLines`).
// Does NOT: order people (rotation.ts reads `wishPenalty`), repair a fill (wishFill.ts) or judge a rule: a wish never
//   changes who CAN take a seat, only who is CHOSEN.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 01/01/2027 (15 improvements, 13 and 14): soft rules, the order of fairness and the rules first.
// Covering tests: test/wishes-rules.test.ts, test/wishes-data.test.ts.
import { addDays, dm, type ISODate } from '../lib/dates';
import { type Person, shortName } from '../model/person';
import type { Post } from '../model/duty';
import type { AppState } from '../model/state';
import type { Apart, Wish } from '../model/wish';
import { live } from '../people/kinds';
import { rankTxt } from '../people/ranks';
import { fixedOnDay } from './fixedWeekend';
import { personMap, seatMap } from './indexes';
import { dutyBlock } from './leaveHours';
import { postBy, postsOn } from './posts';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** Days an ended wish or pair is kept (the windows fold them at the bottom). */
export const WISH_KEEP_DAYS = 60;

type Raw = Record<string, unknown>;
const rows = (v: unknown): Raw[] =>
  Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === 'object' && typeof (x as Raw).id === 'string') : [];
const textOf = (v: unknown): { text?: string } => (typeof v === 'string' && v ? { text: v } : {});
const day = (v: unknown): v is string => typeof v === 'string' && ISO.test(v);
const man = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

/** The stored list of wishes; junk entries are dropped. */
export const readWishes = (v: unknown): Wish[] =>
  rows(v).flatMap((x): Wish[] =>
    man(x.pid) && day(x.from) && day(x.to) && x.from <= x.to && (x.want === 'no' || x.want === 'yes')
      ? [{ id: x.id as string, pid: x.pid, from: x.from, to: x.to, want: x.want, ...textOf(x.text) }]
      : [],
  );

/** The stored list of pairs; junk entries are dropped. */
export const readApart = (v: unknown): Apart[] =>
  rows(v).flatMap((x): Apart[] =>
    man(x.a) && man(x.b) && x.a !== x.b && (x.how === 'svc' || x.how === 'day')
      ? [{ id: x.id as string, a: x.a, b: x.b, how: x.how, ...(day(x.to) ? { to: x.to } : {}), ...textOf(x.text) }]
      : [],
  );

/** The lists without what ended more than `WISH_KEEP_DAYS` days before `today`; only the keys the state has. */
export function pruneWishes(s: AppState, today: ISODate): AppState {
  const limit = addDays(today, -WISH_KEEP_DAYS);
  const out = { ...s };
  if (s.wishes) out.wishes = s.wishes.filter((w) => w.to >= limit);
  if (s.apart) out.apart = s.apart.filter((a) => !a.to || a.to >= limit);
  return out;
}

/**
 * The wishes and pairs after soldiers go. Without `from` everything about them goes (delete). With `from` (the day they
 * leave the strength) only what is left from that day: a wish ends the day before, a pair too.
 * @returns the same state object when nothing changes
 */
export function withoutMen(s: AppState, ids: ReadonlySet<number>, from?: ISODate): AppState {
  const end = from ? addDays(from, -1) : '';
  const hitW = (w: Wish) => ids.has(w.pid) && (!from || w.to > end);
  const hitA = (a: Apart) => (ids.has(a.a) || ids.has(a.b)) && (!from || !a.to || a.to > end);
  const wishes = s.wishes?.some(hitW)
    ? s.wishes.flatMap((w): Wish[] => (!hitW(w) ? [w] : from && w.from <= end ? [{ ...w, to: end }] : []))
    : s.wishes;
  const apart = s.apart?.some(hitA)
    ? s.apart.flatMap((a): Apart[] => (!hitA(a) ? [a] : from ? [{ ...a, to: end }] : []))
    : s.apart;
  if (wishes === s.wishes && apart === s.apart) return s;
  return { ...s, ...(wishes ? { wishes } : {}), ...(apart ? { apart } : {}) };
}

const covers = (w: Wish, d: ISODate) => w.from <= d && d <= w.to;
const holds = (a: Apart, d: ISODate) => !a.to || d <= a.to;

/** Is there any wish or pair that holds on `date`? False = every fill and order is as if there were none. */
export const hasWishesOn = (s: AppState, date: ISODate): boolean =>
  !!(s.wishes?.some((w) => covers(w, date)) || s.apart?.some((a) => holds(a, date)));

/** The «I do not want» wish of `pid` for `date`, if any. */
export const wishNo = (s: AppState, date: ISODate, pid: number): Wish | undefined =>
  s.wishes?.find((w) => w.pid === pid && w.want === 'no' && covers(w, date));

/** The «I want» wish of `pid` for `date`; a «no» of the same day wins. */
export const wishYes = (s: AppState, date: ISODate, pid: number): Wish | undefined =>
  wishNo(s, date, pid) ? undefined : s.wishes?.find((w) => w.pid === pid && w.want === 'yes' && covers(w, date));

const partner = (a: Apart, pid: number): number => (a.a === pid ? a.b : a.b === pid ? a.a : 0);

// Where `other` is on the day: in a seat of `g` (not `k`), in an empty permanent post of his, or on a duty with no seat.
function onDay(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  k: string,
  other: number,
  block?: string,
): boolean {
  // Λ/Υ and Δ/Υ are ONE service for «Όχι μαζί», as before they were two
  const ly = !!block && postBy(s, k)?.kind === 'ly';
  const same = (x: { block?: string; kind: string } | undefined) => x?.block === block || (ly && x?.kind === 'ly');
  for (const kk in g) if (kk !== k && g[kk] === other && (!block || same(postBy(s, kk)))) return true;
  const fixed = s.settings.fixed || {};
  const own = postsOn(s.settings, date).some(
    (x) =>
      x.k !== k &&
      !g[x.k] &&
      fixed[x.k] === other &&
      (!block || same(x)) &&
      fixedOnDay(s, date, x.k) &&
      !dutyBlock(live(s), date, other, x, s.settings.lists),
  );
  return own || (!block && !!s.dutyLog?.[date]?.some((e) => e.pid === other));
}

/**
 * The first pair that `pid` would break in seat `post` on `date`: the other man is on the day (for 'svc': in the same
 * service).
 * @param g the seats of the day; the seat `post.k` itself is not counted
 */
export function apartWith(
  s: AppState,
  date: ISODate,
  pid: number,
  post: Pick<Post, 'k' | 'block'>,
  g: Record<string, number> = s.guards[date] || {},
): { other: number; rule: Apart } | null {
  for (const a of s.apart || []) {
    const other = partner(a, pid);
    if (other && holds(a, date) && onDay(s, date, g, post.k, other, a.how === 'svc' ? post.block : undefined))
      return { other, rule: a };
  }
  return null;
}

/**
 * How much a seat goes against the wishes: 0 = nothing, 1 = he wanted no duty, 2 = a pair, 3 = both. The people with a
 * higher number go later in the order, and the existing last choices (weapon, statuses) stay after all of them.
 */
export function wishPenalty(
  s: AppState,
  date: ISODate,
  pid: number,
  post: Pick<Post, 'k' | 'block'>,
  g?: Record<string, number>,
): number {
  if (!s.wishes?.length && !s.apart?.length) return 0;
  return (wishNo(s, date, pid) ? 1 : 0) + (apartWith(s, date, pid, post, g) ? 2 : 0);
}

const noText = (w: { text?: string }) => (w.text ? ' (' + w.text + ')' : '');
const nameOf = (s: AppState, pid: number): string => {
  const p: Person | undefined = personMap(s.people).get(pid) || seatMap(s).get(pid);
  return p ? rankTxt(p) + ' ' + shortName(p) : '?';
};

/** «24/12», «24–25/12» or «30/12–02/01». */
export const wishSpan = (from: ISODate, to: ISODate): string =>
  from === to
    ? dm(from)
    : from.slice(0, 7) === to.slice(0, 7)
      ? dm(from).slice(0, 2) + '–' + dm(to)
      : dm(from) + '–' + dm(to);

/** «Δεν θέλει υπηρεσία 24–25/12 (Οικογενειακό)» / «Θέλει υπηρεσία 31/12». */
export const wishLine = (w: Wish): string =>
  (w.want === 'no' ? 'Δεν θέλει υπηρεσία ' : 'Θέλει υπηρεσία ') + wishSpan(w.from, w.to) + noText(w);

/** «Όχι μαζί με ΣΤΡ ΓΚΙΚΑΣ Α.», seen from `pid`. */
export const apartLine = (s: AppState, a: Apart, pid: number): string => 'Όχι μαζί με ' + nameOf(s, partner(a, pid));

/**
 * The warnings of `pid` in seat `post` on `date` (a hand choice, a swap, a fill): never a block. They reach the history,
 * so they never hold the free text of a wish (privacy: it shows only on the screens).
 * @returns e.g. «Ήθελε να μην έχει υπηρεσία», «Όχι μαζί με ΣΤΡ ΓΚΙΚΑΣ Α.»; [] = none
 */
export function seatWishWarns(
  s: AppState,
  date: ISODate,
  pid: number,
  post: Pick<Post, 'k' | 'block'>,
  g?: Record<string, number>,
): string[] {
  const no = wishNo(s, date, pid);
  const ap = apartWith(s, date, pid, post, g);
  return [...(no ? ['Ήθελε να μην έχει υπηρεσία'] : []), ...(ap ? [apartLine(s, ap.rule, pid)] : [])];
}

/** The wishes of `pid` that end on `from` or later (all = ''), by first day. */
export const wishesOf = (s: AppState, pid: number, from: ISODate = ''): Wish[] =>
  (s.wishes || []).filter((w) => w.pid === pid && w.to >= from).sort((a, b) => a.from.localeCompare(b.from));

/** The pairs of `pid` that hold on `from` or later (all = ''). */
export const apartOf = (s: AppState, pid: number, from: ISODate = ''): Apart[] =>
  (s.apart || []).filter((a) => !!partner(a, pid) && (!a.to || a.to >= from));

/** The lines of one row of the seat picker: his wish of the day, and the pairs this seat would break. */
export function pickerLines(s: AppState, date: ISODate, pid: number, post: Pick<Post, 'k' | 'block'>): string[] {
  const w = wishNo(s, date, pid) || wishYes(s, date, pid);
  const ap = apartWith(s, date, pid, post);
  return [...(w ? [wishLine(w)] : []), ...(ap ? [apartLine(s, ap.rule, pid)] : [])];
}

/** For a sort of two soldier ids for one seat: the one who goes less against the wishes first; 0 with no wishes. */
export const byWish = (
  s: AppState,
  date: ISODate,
  post: Pick<Post, 'k' | 'block'>,
  g: Record<string, number>,
  a: number,
  b: number,
): number => wishPenalty(s, date, a, post, g) - wishPenalty(s, date, b, post, g);

/** The tail of a history text for a hand choice: « (warnings)», '' = none. `seats` = [pid, the seat he takes]. */
export function wishNote(s: AppState, date: ISODate, seats: [number, Pick<Post, 'k' | 'block'>][]): string {
  const w = [...new Set(seats.flatMap(([pid, post]) => seatWishWarns(s, date, pid, post)))];
  return w.length ? ' (' + w.join(' · ') + ')' : '';
}
