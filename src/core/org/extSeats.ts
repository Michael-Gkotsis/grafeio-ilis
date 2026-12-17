// The unit's seats held by soldiers of one company, as that company keeps them (L4.4, Phase 4).
//
// Purpose: `extRows` (the unit's seats of the men of ONE office below, with the company's own ids), `extSig` (a short mark of
//   them), `readExt` (the field of an answer, never throws), `planExt` / `withExt` (the company's new `dutyLog`: the entries
//   of the unit in the window replaced by the new rows) and the words of the history line.
// Does NOT: write files or answers (main/features/org/receipts.ts), run a command (handlers/takeExt.ts), show anything (L4.5)
//   or change the unit's state. The unit never writes in a company's copy: it sends these rows down and the company takes them.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: a unit fill can put a company soldier in a unit seat. The company must count that duty (rest days, fairness, «Ήδη …»),
//   so it keeps the seat as a duty without a seat marked `x` = the id of the unit. Entries of other offices and plain duties
//   from Excel (no `x`) are never touched. The pool (pool.ts) leaves `x === selfId` out when the copy comes back up.
// Covering test: test/levels-ext-seats.test.ts.
import { postBy } from '../duty/posts';
import { addDays, type ISODate } from '../lib/dates';
import { postTxt } from '../model/blocks';
import { KIND_NAME, type DutyKind } from '../model/duty';
import type { DutyLog, SeatlessDuty } from '../model/records';
import type { AppState } from '../model/state';
import { hashOf, canon } from './analysesShared';
import { belowIndex, POOL_AHEAD } from './pool';

const BELOW_SLOT = 1_000_000;
/** The fixed Greek text of a `takeExt` that changes nothing: main treats it as quiet. */
export const NO_NEW_EXT = 'Δεν άλλαξαν οι υπηρεσίες από το γραφείο πάνω από εσένα.';

/** One seat of the unit held by a soldier of the company that gets it. `pid` = the company's OWN soldier id. */
export interface ExtSeat {
  d: ISODate;
  pid: number;
  kind: DutyKind;
  /** The label for screens: «ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα». */
  l: string;
  /** The hours of the seat, when it has some. */
  h?: string;
  /** An armed seat (`Post.armed`): the company's weapons show the man's weapon out for it (L4.5). */
  a?: true;
  /** The unit seat is the fixed «Δ/Υ» post (key 'dy', the same key in every office): papers write «ΔΥ» (L4.6). */
  dy?: true;
}

/** The field of an answer (`Answer.ext`): the days it covers and every seat of the unit in them. */
export interface ExtPayload {
  from: ISODate;
  to: ISODate;
  rows: ExtSeat[];
}

/** The days the unit sends: the 1st day of last month (past seats count in the month papers) to today + `POOL_AHEAD`. */
export function extWindow(today: ISODate): { from: ISODate; to: ISODate } {
  const [y, m] = today.split('-').map(Number);
  const first = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
  return { from: first, to: addDays(today, POOL_AHEAD) };
}

const hasTime = (text: string | undefined): text is string => !!text && /\d{1,2}:\d{2}/.test(text);

/**
 * The seats of `s.guards` in `from`…`to` held by soldiers of the office at `index` of `org.children` (`belowIndex`), with the
 * company's own ids. `kind` is the kind of the post; the unit's own service id is NOT sent (it means nothing in the company: a foreign `b:` key
 * would be stored in its data), so the company counts the seat under its kind and L4.5 shows it by `x`. Cadre seats (pid ≤ 0) never. Sorted by day, then seat key.
 * @param unitName - the name of this unit, put after the label.
 */
export function extRows(s: AppState, index: number, unitName: string, from: ISODate, to: ISODate): ExtSeat[] {
  return Object.keys(s.guards)
    .filter((d) => d >= from && d <= to)
    .sort()
    .flatMap((d) =>
      Object.entries(s.guards[d] ?? {})
        .filter(([, pid]) => !!pid && pid > 0 && belowIndex(pid) === index)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, pid]): ExtSeat => {
          const post = postBy(s, k);
          const kind = post?.kind ?? 'other';
          const hours = post?.hours;
          return {
            d,
            pid: pid - (index + 1) * BELOW_SLOT,
            kind,
            l: (post ? postTxt(post) : k) + ' · ' + unitName,
            ...(hasTime(hours) && { h: hours }),
            ...(post?.armed && { a: true as const }),
            ...(k === 'dy' && { dy: true as const }),
          };
        }),
    );
}

/** A short stable mark of the rows (8 hex digits); '' for none, so an answer mark with no `ext` equals an empty list. */
export const extSig = (rows: readonly ExtSeat[]): string => (rows.length ? hashOf(canon(rows)) : '');

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function readRow(v: unknown): ExtSeat | null {
  if (!isObj(v) || !isDay(v.d) || !Number.isInteger(v.pid) || (v.pid as number) <= 0) return null;
  if (typeof v.kind !== 'string' || !(v.kind in KIND_NAME) || typeof v.l !== 'string' || !v.l) return null;
  return {
    d: v.d,
    pid: v.pid as number,
    kind: v.kind as DutyKind,
    l: v.l,
    ...(typeof v.h === 'string' && v.h && { h: v.h }),
    ...(v.a === true && { a: true as const }),
    ...(v.dy === true && { dy: true as const }),
  };
}

/** The field of an answer from unknown JSON; a bad row is dropped, a field with no good window is `undefined` (= not there). Never throws. */
export function readExt(json: unknown): ExtPayload | undefined {
  if (!isObj(json) || !isDay(json.from) || !isDay(json.to) || json.from > json.to || !Array.isArray(json.rows))
    return undefined;
  const { from, to } = json;
  const rows = json.rows.flatMap((r) => {
    const x = readRow(r);
    return x && x.d >= from && x.d <= to ? [x] : [];
  });
  return { from, to, rows };
}

const keyOf = (r: ExtSeat): string => [r.d, r.pid, r.kind, r.l, r.h ?? '', r.a ? 'a' : '', r.dy ? 'dy' : ''].join('|');
const asRow = (d: ISODate, e: SeatlessDuty): ExtSeat => ({
  d,
  pid: e.pid,
  kind: e.kind,
  l: e.l ?? '',
  ...(e.h && { h: e.h }),
  ...(e.a && { a: true as const }),
  ...(e.dy && { dy: true as const }),
});

/** What taking the rows would do: the new log (`s.dutyLog` itself when nothing changes), the rows now held, and how many came and went. */
export interface ExtPlan {
  log: DutyLog | undefined;
  total: number;
  added: number;
  gone: number;
}

/** `a` minus `b` as multisets: how many keys of `a` have no partner in `b`. */
function surplus(a: readonly string[], b: readonly string[]): number {
  const left = new Map<string, number>();
  for (const k of b) left.set(k, (left.get(k) ?? 0) + 1);
  return a.filter((k) => {
    const n = left.get(k) ?? 0;
    if (n > 0) left.set(k, n - 1);
    return n === 0;
  }).length;
}

/**
 * The company state `s` after the unit `office` says its seats for `from`…`to`: every entry with `x === office` in those days
 * leaves, then one entry per row comes (`x`, `l`, `h`, `kind`). Entries of other offices and with no `x` stay.
 */
export function planExt(s: AppState, office: string, rows: readonly ExtSeat[], from: ISODate, to: ISODate): ExtPlan {
  const log = s.dutyLog;
  const inWin = (d: ISODate) => d >= from && d <= to;
  const old = Object.entries(log ?? {}).flatMap(([d, list]) =>
    inWin(d) ? list.filter((e) => e.x === office).map((e) => keyOf(asRow(d, e))) : [],
  );
  const now = rows.filter((r) => inWin(r.d)).map(keyOf);
  const added = surplus(now, old);
  const gone = surplus(old, now);
  if (added === 0 && gone === 0) return { log, total: now.length, added, gone };
  const next: DutyLog = {};
  for (const [d, list] of Object.entries(log ?? {})) {
    const kept = inWin(d) ? list.filter((e) => e.x !== office) : list;
    if (kept.length) next[d] = kept;
  }
  for (const r of rows) {
    if (!inWin(r.d)) continue;
    const e: SeatlessDuty = {
      pid: r.pid,
      kind: r.kind,
      x: office,
      l: r.l,
      ...(r.h && { h: r.h }),
      ...(r.a && { a: true as const }),
      ...(r.dy && { dy: true as const }),
    };
    next[r.d] = [...(next[r.d] ?? []), e];
  }
  return { log: next, total: now.length, added, gone };
}

/** The company's new `dutyLog` (see `planExt`); `s.dutyLog` itself when nothing changes. */
export const withExt = (
  s: AppState,
  office: string,
  rows: readonly ExtSeat[],
  from: ISODate,
  to: ISODate,
): DutyLog | undefined => planExt(s, office, rows, from, to).log;

/** The history line of a take: «Υπηρεσίες Μονάδας: 12 θέσεις από «Μονάδα» (3 νέες, 1 έφυγε)». */
export function extText(name: string, plan: ExtPlan): string {
  const parts = [plan.added ? `${plan.added} νέες` : '', plan.gone ? `${plan.gone} έφυγαν` : ''].filter(Boolean);
  return `Υπηρεσίες Μονάδας: ${plan.total} θέσεις από «${name}»` + (parts.length ? ` (${parts.join(', ')})` : '');
}
