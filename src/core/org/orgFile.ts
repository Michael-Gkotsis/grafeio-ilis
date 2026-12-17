// Reading and checking the office tree files.
//
// Purpose: `readOrg`, `readInvite`, `readPackMeta`, `childById`, `addChild`, `freshness`.
// Does NOT: touch the disk or the clock (the caller gives the id maker and today).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: org.json, invitations and packages come from disk or from another PC: they can be junk, so nothing here throws.
// Covering test: test/levels-core.test.ts.
import { daysBetween, type ISODate } from '../lib/dates';
import { AREA_IDS, MAIN_DESK, MAIN_DESK_NAME } from './desks';
import { levelOfTier } from './tiers';
import type {
  AnsweredMark,
  ChangeSeq,
  ChildOffice,
  Desk,
  Invite,
  Office,
  OrgFile,
  OrgLevel,
  PackMeta,
  Seq,
} from './types';

const LEVELS: readonly OrgLevel[] = ['company', 'unit', 'brigade'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** An office from unknown JSON: needs a non-empty id and a known level; the name may be empty. */
export const readOffice = (v: unknown): Office | null => {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const level = LEVELS.find((l) => l === v.level);
  if (!id || !level) return null;
  const tier = v.tier;
  const keep = typeof tier === 'number' && levelOfTier(tier) === level;
  return { id, level, name: str(v.name) ?? '', ...(keep && { tier }) };
};

const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** A position `{ base, n }` from unknown JSON, or undefined when it is not well formed (L2.6). */
export const readSeq = (v: unknown): Seq | undefined =>
  isObj(v) && str(v.base) && whole(v.n) ? { base: str(v.base) as string, n: v.n } : undefined;

const PLACES = ['folder', 'usb', 'file'] as const;

/** The mark of the last answer written down (L2.8) from unknown JSON; a bad part is dropped, a mark with no good `at` or `place` is dropped whole. */
const readAnswered = (v: unknown): AnsweredMark | undefined => {
  if (!isObj(v)) return undefined;
  const at = str(v.at);
  const place = PLACES.find((p) => p === v.place);
  if (!at || !place) return undefined;
  const base = str(v.base);
  return {
    at,
    place,
    ...(base && whole(v.n) && { base, n: v.n }),
    ...(v.needFull === true && { needFull: true as const }),
    ...(str(v.an) && { an: str(v.an) }),
    ...(str(v.ext) && { ext: str(v.ext) }),
  };
};

const readBad = (e: unknown): { id: string; why: string }[] => {
  const id = isObj(e) ? str(e.id) : undefined;
  return id ? [{ id, why: str((e as Record<string, unknown>).why) ?? '' }] : [];
};

const readChild = (v: unknown): ChildOffice | null => {
  const office = readOffice(v);
  if (!office) return null;
  const last = isObj(v) && isObj(v.last) ? v.last : null;
  const at = last && str(last.at);
  const file = last && str(last.file);
  const rows = last && whole(last.rows) ? last.rows : undefined;
  const seq = isObj(v) ? readSeq(v.seq) : undefined;
  const answered = isObj(v) ? readAnswered(v.answered) : undefined;
  const done =
    isObj(v) && Array.isArray(v.ordersDone) ? v.ordersDone.filter((x): x is string => typeof x === 'string') : [];
  const bad = isObj(v) && Array.isArray(v.ordersBad) ? v.ordersBad.flatMap(readBad) : [];
  return {
    ...office,
    ...(at &&
      file && {
        last: { at, file, ...(rows !== undefined && { rows }), ...(last.full === true && { full: true as const }) },
      }),
    ...(seq && { seq }),
    ...(answered && { answered }),
    ...(done.length > 0 && { ordersDone: done }),
    ...(bad.length > 0 && { ordersBad: bad }),
    ...(isObj(v) && v.needFull === true && { needFull: true as const }),
  };
};

/**
 * The desks from unknown JSON (L3.1a): a desk with no id or a repeated id is dropped, junk areas go, an area listed by two
 * desks stays with the first, the main desk has no areas and is always first. Undefined when `v` is not a list.
 */
export const readDesks = (v: unknown): Desk[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const seen = new Set<string>();
  const taken = new Set<string>();
  const list = v.flatMap((d): Desk[] => {
    const id = isObj(d) ? str(d.id) : undefined;
    if (!isObj(d) || !id || seen.has(id)) return [];
    seen.add(id);
    const name = str(d.name) ?? '';
    if (id === MAIN_DESK) return [{ id, name }];
    const listed = Array.isArray(d.areas) ? d.areas : [];
    const areas = AREA_IDS.filter((a) => listed.includes(a) && !taken.has(a));
    for (const a of areas) taken.add(a);
    return [{ id, name, areas }];
  });
  const main = list.find((d) => d.id === MAIN_DESK) ?? { id: MAIN_DESK, name: MAIN_DESK_NAME };
  return [main, ...list.filter((d) => d.id !== MAIN_DESK)];
};

/**
 * The org file from unknown JSON. Missing or bad input = a company with a new id. Junk fields are dropped; children
 * with a bad shape, a repeated id or the id of `self` are dropped. Never throws.
 */
export function readOrg(json: unknown, newId: () => string): OrgFile {
  const o = isObj(json) ? json : {};
  const self = readOffice(o.self) ?? { id: newId(), level: 'company' as const, name: '' };
  const seen = new Set([self.id]);
  const children = (Array.isArray(o.children) ? o.children : []).flatMap((c) => {
    const child = readChild(c);
    if (!child || seen.has(child.id)) return [];
    seen.add(child.id);
    return [child];
  });
  const days = o.remindDays;
  const out: OrgFile = {
    self,
    children,
    remindDays: typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 30 ? days : 1,
  };
  const parent = readOffice(o.parent);
  if (parent) out.parent = parent;
  if (str(o.folder)) out.folder = str(o.folder);
  if (str(o.inviteId)) out.inviteId = str(o.inviteId);
  const sent = isObj(o.sent) ? o.sent : null;
  if (sent && str(sent.at) && str(sent.to)) {
    const seq = readSeq(sent.seq);
    out.sent = {
      at: str(sent.at) as string,
      to: str(sent.to) as string,
      ...(seq && { seq }),
      ...(whole(sent.rows) && { rows: sent.rows }),
      ...(sent.full === true && { full: true as const }),
    };
  }
  const full = readSeq(o.full);
  if (full) out.full = full;
  const acked = readSeq(o.acked);
  if (acked) out.acked = acked;
  if (str(o.ackedAt)) out.ackedAt = str(o.ackedAt);
  if (o.askedFull === true) out.askedFull = true;
  const desks = readDesks(o.desks);
  if (desks) out.desks = desks;
  if (str(o.desk)) out.desk = str(o.desk);
  const deskSeen = readDeskSeen(o.deskSeen);
  if (deskSeen) out.deskSeen = deskSeen;
  return out;
}

/** `deskSeen` from unknown JSON (L3.3b): only text times and `full: true` stay; undefined when nothing is left. */
function readDeskSeen(v: unknown): OrgFile['deskSeen'] {
  if (!isObj(v)) return undefined;
  const out: NonNullable<OrgFile['deskSeen']> = {};
  for (const [id, e] of Object.entries(v)) {
    if (!isObj(e)) continue;
    const mark = {
      ...(str(e.in) && { in: str(e.in) as string }),
      ...(str(e.out) && { out: str(e.out) as string }),
      ...(e.full === true && { full: true as const }),
    };
    if (Object.keys(mark).length) out[id] = mark;
  }
  return Object.keys(out).length ? out : undefined;
}

/** An invitation from unknown JSON, or null. */
export function readInvite(json: unknown): Invite | null {
  if (!isObj(json) || json.v !== 1) return null;
  const from = readOffice(json.from);
  const to = readOffice(json.to);
  return from && to ? { v: 1, from, to } : null;
}

const readChangeSeq = (v: unknown): ChangeSeq | undefined =>
  isObj(v) && str(v.base) && whole(v.from) && whole(v.to) && v.from >= 1 && v.to >= v.from - 1
    ? { base: str(v.base) as string, from: v.from, to: v.to }
    : undefined;

/** The meta of a package from unknown JSON, or null. `schema` must be a whole number >= 1. */
export function readPackMeta(json: unknown): PackMeta | null {
  if (!isObj(json) || json.v !== 1) return null;
  const from = readOffice(json.from);
  const to = readOffice(json.to);
  const at = str(json.at);
  const appVersion = str(json.appVersion);
  const schema = json.schema;
  if (!from || !to || !at || appVersion === undefined) return null;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) return null;
  const invite = str(json.invite);
  const changes = json.kind === 'changes';
  const seq = changes ? readChangeSeq(json.seq) : readSeq(json.seq);
  if (changes && !seq) return null; // a package of changes with no good position is junk
  const desk = str(json.desk);
  return {
    v: 1,
    from,
    to,
    at,
    schema,
    appVersion,
    ...(invite && { invite }),
    ...(changes && { kind: 'changes' as const }),
    ...(seq && { seq }),
    ...(changes && desk && { desk }),
  };
}

/** The child with this id, if any. */
export const childById = (org: OrgFile, id: string): ChildOffice | undefined => org.children.find((c) => c.id === id);

/** A new OrgFile with the child added. Refuses the id of a child already there and the id of this office. */
export function addChild(org: OrgFile, child: Office): { ok: true; org: OrgFile } | { ok: false; error: string } {
  if (child.id === org.self.id) return { ok: false, error: 'Αυτό είναι το δικό σου γραφείο.' };
  if (childById(org, child.id)) return { ok: false, error: 'Αυτό το γραφείο υπάρχει ήδη στη λίστα.' };
  return { ok: true, org: { ...org, children: [...org.children, child] } };
}

/**
 * Is the newest package of an office recent enough? `last` = 'YYYY-MM-DDTHH:MM'; only the date part counts.
 * `late` = whole days since that date; -1 = no package yet (days unknown). Fine while `late <= remindDays`.
 */
export function freshness(
  last: string | undefined,
  today: ISODate,
  remindDays: number,
): { ok: true } | { ok: false; late: number } {
  if (!last) return { ok: false, late: -1 };
  const days = daysBetween(last.slice(0, 10), today) - 1; // daysBetween counts both ends
  return days <= remindDays ? { ok: true } : { ok: false, late: days };
}
