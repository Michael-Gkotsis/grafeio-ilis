// The ΗΚΑΙ classification of a joined state: every office by its own lists and ΗΚΑΙ time, then put together.
//
// Purpose: `classifyJoined` (the `hkaiClassify` of a state with `joined`), `movedOf` (PR 3 «Μετρά ως»).
// Does NOT: count (hkaiCount.ts) or join the states (core/org/merge.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: offices read the same column key, rank or status kind in their own way. Counting each office with its own rules
//   makes every number of the joined ΗΚΑΙ the sum of the offices.
// Covering test: test/levels-joined-state.test.ts.
import type { ISODate } from '../lib/dates';
import type { UserLists } from '../model/lists';
import type { JoinedPart } from '../model/joined';
import type { AppState } from '../model/state';
import { absKeysOf, hkRowList } from '../people/hkRows';
import { hasRankSides, isMoved } from '../people/rankSide';
import type { HkaiRow, HkClass, HkWho } from './hkaiTypes';

/** Row → the numbers of the people whose rank counts in the other group; undefined when nobody is moved. */
export function movedOf(lists: UserLists | undefined, who: HkWho[]): Record<string, HkaiRow> | undefined {
  if (!hasRankSides(lists)) return undefined;
  const out: Record<string, HkaiRow> = {};
  for (const w of who.filter((x) => isMoved(lists, x))) {
    const row = (out[w.row] ||= { n: 0, attached: 0, c: {} });
    row.n++;
    if (w.attached) row.attached++;
    if (w.col) row.c[w.col] = (row.c[w.col] || 0) + 1;
  }
  return Object.keys(out).length ? out : undefined;
}

const slotOfPid = (pid: number): number => Math.floor(Math.abs(pid) / 1_000_000) - 1;

/**
 * The joined state as one office's ΗΚΑΙ sees it: its people, statuses and cadre, its lists, its ΗΚΑΙ time, its typed
 * cadre numbers and its hand-written cells.
 */
function partState(s: AppState, part: JoinedPart, prefixes: string[]): AppState {
  const soldier = (x: { pid: number }) => slotOfPid(x.pid) === part.slot;
  const prefix = part.own ? undefined : part.id + ':';
  // the own office has no prefix: what no other office claims
  const cadre = (id: string) => (prefix ? id.startsWith(prefix) : !prefixes.some((p) => id.startsWith(p)));
  return {
    ...s,
    joined: undefined,
    people: s.people.filter((p) => slotOfPid(p.id) === part.slot),
    statuses: s.statuses.filter(soldier),
    cadreList: s.cadreList.filter((c) => cadre(c.id)),
    cadreAbs: s.cadreAbs.filter((a) => cadre(a.cid)),
    settings: { ...s.settings, lists: part.lists, cadre: part.cadreFixed },
    hkaiManual: part.manual,
    rules: { ...s.rules, hkTime: part.hkTime },
  };
}

const partsOf = new WeakMap<AppState, AppState[]>();

/** One state for each office of a joined state, in the order of `joined.parts` (made once per state). */
export function partStates(s: AppState): AppState[] {
  let v = partsOf.get(s);
  if (!v) {
    const parts = s.joined!.parts;
    const prefixes = parts.filter((p) => !p.own).map((p) => p.id + ':');
    v = parts.map((p) => partState(s, p, prefixes));
    partsOf.set(s, v);
  }
  return v;
}

function addRows(into: Record<string, HkaiRow>, rows: Record<string, HkaiRow> | undefined): void {
  for (const [name, r] of Object.entries(rows ?? {})) {
    const sum = (into[name] ||= { n: 0, attached: 0, c: {} });
    sum.n += r.n;
    sum.attached += r.attached;
    for (const [k, v] of Object.entries(r.c)) sum.c[k] = (sum.c[k] || 0) + v;
  }
}

/**
 * @param classify `hkaiClassify`, given by the caller so that the two files do not import each other
 * @returns the classification of all the offices; rows and columns are the joined ones
 */
export function classifyJoined(s: AppState, date: ISODate, classify: (s: AppState, date: ISODate) => HkClass): HkClass {
  const states = partStates(s);
  const found = states.map((part) => ({ part, cls: classify(part, date) }));
  const moved: Record<string, HkaiRow> = {};
  for (const x of found) addRows(moved, movedOf(x.part.settings.lists, x.cls.who));
  const lists = s.settings.lists;
  const rows = hkRowList(lists);
  return {
    who: found.flatMap((x) => x.cls.who),
    rows,
    absKeys: absKeysOf(lists),
    fixed: Object.fromEntries(rows.map((r) => [r, s.joined!.cadreFixed[r] || 0])),
    manual: s.hkaiManual?.[date]?.cells || {},
    noCol: found.flatMap((x) => x.cls.noCol),
    ...(Object.keys(moved).length && { moved }),
  };
}
