// The records of one office with the joined numbers and ids: what is written by hand and the cadre schedule.
//
// Purpose: `addHandData` (`dutyOnce`, `dutyHand`, `baseline`, `imer`, hand-written ΗΚΑΙ cells) and `addCadreDuties`
//   (`cadreDuties`, `cadreDutyOf`, `cadreNoDuty`, `cadreGrants`, the duty groups).
// Does NOT: join people, statuses or duties (merge.ts, joinDuties.ts), and never changes its input.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: every number and id of an office must stay apart from the same number or id of another office.
// Covering test: test/levels-joined-state.test.ts.
import { dutyCfgOf } from '../cadre/dutyCfg';
import type { CadreDutyGroup, CadreDutyPerson } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { isAbsCol, isKolCol } from '../people/hkRows';
import type { OfficeLists } from './joinLists';

export interface RecordSource {
  state: AppState;
  /** '' for the own office, else the office id and «:». */
  prefix: string;
  /** '' for the own office, else « · » and the office name (after a duty group name). */
  suffix: string;
  pid(id: number): number;
  svc(key: string): string;
  names: OfficeLists;
}

const rekey = <T>(r: Record<string, T> | undefined, key: (k: string) => string): [string, T][] =>
  Object.entries(r ?? {}).map(([k, v]) => [key(k), v]);

const counts = <T extends object>(r: T, svc: (k: string) => string): T =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k.startsWith('b:') ? svc(k) : k, v])) as T;

/** Adds the hand-written cells of the office to the cells of the joined state. */
function addCells(out: AppState, src: RecordSource): void {
  const lists = src.state.settings.lists;
  for (const [d, m] of Object.entries(src.state.hkaiManual ?? {})) {
    for (const [name, cells] of Object.entries(m.cells ?? {})) {
      const row = src.names.row(name);
      if (!row) continue;
      const day = (out.hkaiManual[d] ||= { cells: {}, text: {} });
      const into = (day.cells[row] ||= {});
      for (const [k, v] of Object.entries(cells)) {
        const key = src.names.col(k);
        // a column that is gone counts in no total at home either: only the column `ab` has no group
        if (v && (k === 'ab' || isKolCol(k, lists) || isAbsCol(k, lists))) into[key] = (into[key] || 0) + v;
      }
    }
  }
}

/** The hand-written ΗΚΑΙ cells of one office alone, with the joined rows and columns. */
export function manualOf(src: RecordSource): AppState['hkaiManual'] {
  const one = { hkaiManual: {} } as AppState;
  addCells(one, src);
  return one.hkaiManual;
}

export function addHandData(out: AppState, src: RecordSource): void {
  const s = src.state;
  const pid = (k: string) => String(src.pid(Number(k)));
  const once = (k: string) => (k.startsWith('c:') ? 'c:' + src.prefix + k.slice(2) : pid(k));
  out.dutyOnce ||= {};
  for (const [d, keys] of Object.entries(s.dutyOnce ?? {}))
    out.dutyOnce[d] = [...(out.dutyOnce[d] ?? []), ...keys.map(once)];
  for (const [ym, rows] of Object.entries(s.dutyHand ?? {}))
    out.dutyHand[ym] = Object.assign(
      out.dutyHand[ym] ?? {},
      Object.fromEntries(rekey(rows, pid).map(([k, v]) => [k, { ...v, n: counts(v.n, src.svc) }])),
    );
  Object.assign(out.baseline, Object.fromEntries(rekey(s.baseline, pid).map(([k, v]) => [k, counts(v, src.svc)])));
  for (const [d, cells] of Object.entries(s.imer ?? {}))
    (out.imer ||= {})[d] = Object.assign(out.imer[d] ?? {}, Object.fromEntries(rekey(cells, pid)));
  addCells(out, src);
}

function member(p: CadreDutyPerson, prefix: string): CadreDutyPerson {
  const id = (x: string) => prefix + x;
  return {
    ...p,
    ...(p.group && { group: id(p.group) }),
    ...(p.more && { more: p.more.map(id) }),
    ...(p.only && { only: { ...p.only, services: p.only.services.map(id) } }),
    ...(p.skip && { skip: p.skip.map(id) }),
  };
}

/** The duty groups of the office, when it has a schedule of its own. */
function groupsOfOffice(src: RecordSource): CadreDutyGroup[] {
  const s = src.state;
  if (!s.settings.cadreDuty && !s.cadreDuties?.length) return [];
  return dutyCfgOf(s.settings).groups.map((g) => ({
    id: src.prefix + g.id,
    name: g.name + src.suffix,
    // `need` is left out: the own fields of an office do not travel into the joined state, so nobody would have the value
    services: g.services.map(({ need: _need, ...v }) => ({
      ...v,
      id: src.prefix + v.id,
      ...(v.hkCol && { hkCol: src.names.col(v.hkCol) }),
    })),
  }));
}

export function addCadreDuties(out: AppState, src: RecordSource, groups: CadreDutyGroup[]): void {
  const s = src.state;
  const id = (x: string) => src.prefix + x;
  const rec = <T extends { id: string; cid: string }>(x: T): T => ({ ...x, id: id(x.id), cid: id(x.cid) });
  out.cadreDuties = (out.cadreDuties ?? []).concat((s.cadreDuties ?? []).map((x) => ({ ...rec(x), svc: id(x.svc) })));
  out.cadreNoDuty = (out.cadreNoDuty ?? []).concat((s.cadreNoDuty ?? []).map(rec));
  out.cadreGrants = (out.cadreGrants ?? []).concat((s.cadreGrants ?? []).map(rec));
  out.cadreDutyOf = Object.assign(
    out.cadreDutyOf ?? {},
    Object.fromEntries(Object.entries(s.cadreDutyOf ?? {}).map(([cid, p]) => [id(cid), member(p, src.prefix)])),
  );
  groups.push(...groupsOfOffice(src));
}
