// The reader of the drawing of the camp.
//
// Purpose: `readCamp`: never throws; drops junk and repeats, cuts texts and lists to `CAMP_LIMITS`, keeps kinds, fields and
//   link types this version does not know.
// Does NOT: judge a size or move a piece into the sketch, or check that a linked service still exists.
// Owner layer: core/camp (pure: no fs, no Electron, no React).
// Why: the data is additive, so a newer version may have written pieces and fields this one does not know.
// Covering test: test/camp-file.test.ts.
import { withPoints } from '../plan/lines';
import type { CampFile, CampItem, CampLink, CampPlan } from './types';

/** The most a drawing holds: plans, pieces of a plan, points of a line, letters of a name, phone and note. */
export const CAMP_LIMITS = { plans: 20, items: 500, points: 200, name: 60, phone: 30, note: 300 } as const;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isId = (x: unknown): x is string => typeof x === 'string' && x !== '';

/** A text cut to `max` letters (never inside a surrogate pair); '' when `x` is not a text. */
const cut = (x: unknown, max: number): string => (typeof x === 'string' ? Array.from(x).slice(0, max).join('') : '');

/** One link, or null: junk, or a known type with no id. An unknown type stays as it came. */
function readLink(raw: unknown): CampLink | null {
  if (!isObj(raw) || !isId(raw.t)) return null;
  if (raw.t !== 'svc' && raw.t !== 'cadre') return raw as unknown as CampLink;
  const { t, id, seats, name, ...rest } = raw;
  if (!isId(id)) return null;
  const list = t === 'svc' && Array.isArray(seats) ? seats.filter(isId) : null;
  return {
    ...rest,
    t: raw.t,
    id,
    ...(list?.length && { seats: list }),
    ...(t === 'cadre' && seats !== undefined && { seats }),
    name: cut(name, CAMP_LIMITS.name),
  } as CampLink;
}

/** The points of a line: the finite pairs, at most `CAMP_LIMITS.points`. */
function readPoints(raw: unknown): [number, number][] {
  const pairs: unknown[] = Array.isArray(raw) ? raw : [];
  return pairs
    .flatMap((p): [number, number][] => (Array.isArray(p) && isNum(p[0]) && isNum(p[1]) ? [[p[0], p[1]]] : []))
    .slice(0, CAMP_LIMITS.points);
}

/** One piece, or null: no id, kind or size, or a line (it has `pts`) with under 2 points. */
function readItem(raw: unknown): CampItem | null {
  if (!isObj(raw)) return null;
  const { id, k, x, y, w, h, r, no, label, pts, closed, links, phone, note, ...rest } = raw;
  if (!isId(id) || !isId(k) || !isNum(x) || !isNum(y) || !isNum(w) || !isNum(h)) return null;
  const points = pts === undefined ? null : readPoints(pts);
  if (points && points.length < 2) return null;
  const list = (Array.isArray(links) ? links : []).flatMap((l) => readLink(l) ?? []);
  const texts = {
    no: cut(no, CAMP_LIMITS.name).trim(),
    label: cut(label, CAMP_LIMITS.name),
    phone: cut(phone, CAMP_LIMITS.phone).trim(),
    note: cut(note, CAMP_LIMITS.note),
  };
  const item: CampItem = {
    ...rest,
    id,
    k,
    x,
    y,
    w,
    h,
    ...((r === 90 || r === 180 || r === 270) && { r }),
    ...Object.fromEntries(Object.entries(texts).filter(([, text]) => text)),
    ...(closed === true && { closed }),
    ...(list.length && { links: list }),
  };
  // why: the box of a line is the tight box of its points, whatever the file says
  return points
    ? withPoints(
        item,
        points.map(([px, py]) => [x + px, y + py]),
      )
    : item;
}

/** The first of each id among the entries that `read` accepts, at most `max`. */
function readList<T extends { id: string }>(raw: unknown, read: (x: unknown) => T | null, max: number): T[] {
  const seen = new Set<string>();
  const list = (Array.isArray(raw) ? raw : []).flatMap((x) => {
    const entry = read(x);
    if (!entry || seen.has(entry.id)) return [];
    seen.add(entry.id);
    return [entry];
  });
  return list.slice(0, max);
}

/** One sketch, or null when it has no id or size. */
function readPlan(raw: unknown): CampPlan | null {
  if (!isObj(raw)) return null;
  const { id, name, w, h, items, ...rest } = raw;
  if (!isId(id) || !isNum(w) || !isNum(h)) return null;
  return {
    ...rest,
    id,
    name: cut(name, CAMP_LIMITS.name).trim(),
    w,
    h,
    items: readList(items, readItem, CAMP_LIMITS.items),
  };
}

/** The drawing of a parsed value: never throws; anything that is not a drawing gives no plans. */
export function readCamp(raw: unknown): CampFile {
  return { v: 1, plans: readList(isObj(raw) ? raw.plans : null, readPlan, CAMP_LIMITS.plans) };
}
