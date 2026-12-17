// One read-only state that joins the states of several offices.
//
// Purpose: `mergeStates`, `remapPid`.
// Does NOT: copy duties, guards, ΗΚΑΙ data or registers (they stay empty), and never changes its inputs.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the collective lists of a higher office read one state; two offices use the same soldier numbers, so every
//   soldier id gets an office slot and every cadre / status / request id gets the office id as a prefix.
// Covering test: test/levels-core.test.ts.
import type { Cadre, CadreAbs } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { PersonRequest } from '../model/records';
import type { Settings } from '../model/settings';
import { emptyState, type AppState } from '../model/state';
import type { Status } from '../model/status';
import type { Office } from './types';

/** Soldier or cadre seat number of office `index` (0-based): `(index+1) * 1_000_000 + id`; the sign is kept. */
export const remapPid = (index: number, id: number): number => {
  const v = (index + 1) * 1_000_000 + Math.abs(id);
  return id < 0 ? -v : v;
};

/** One person of office `i` with the remapped id and `sub` = the office name (shared with the pool of L4.1). */
export const mergePerson = (p: Person, i: number, prefix: string, name: string): Person => ({
  ...p,
  id: remapPid(i, p.id),
  sub: name,
  ...(p.cid !== undefined && { cid: prefix + p.cid }),
  ...(p.moves && { moves: p.moves.map((m) => ({ ...m, ...(m.st !== undefined && { st: prefix + m.st }) })) }),
});

/** One status of office `i` with the remapped pid and the prefixed ids (shared with the pool of L4.1). */
export const mergeStatus = (s: Status, i: number, prefix: string): Status => ({
  ...s,
  id: prefix + s.id,
  pid: remapPid(i, s.pid),
  ...(s.req !== undefined && { req: prefix + s.req }),
});

const mergeRequest = (r: PersonRequest, i: number, prefix: string): PersonRequest => ({
  ...r,
  id: prefix + r.id,
  pid: remapPid(i, r.pid),
  ...(r.sid !== undefined && { sid: prefix + r.sid }),
});

const mergeCadre = (c: Cadre, i: number, prefix: string, name: string): Cadre => ({
  ...c,
  id: prefix + c.id,
  sub: name,
  ...(c.pid !== undefined && { pid: remapPid(i, c.pid) }),
});

const mergeAbs = (a: CadreAbs, prefix: string): CadreAbs => ({ ...a, id: prefix + a.id, cid: prefix + a.cid });

/**
 * One state for the collective lists. Carries people, gone, statuses, requests, cadreList and cadreAbs of every office
 * (in the order given); everything else is the empty state. `person.sub` and `cadre.sub` = the office name; settings = `own` with
 * `mode: 'unit'`. Ids that point to a record of the same office follow the record (see the header).
 */
export function mergeStates(offices: { office: Office; state: AppState }[], own: Settings): AppState {
  const out = emptyState();
  const parts = offices.map(({ office, state }, i) => ({ i, prefix: office.id + ':', name: office.name, state }));
  out.people = parts.flatMap(({ i, prefix, name, state }) => state.people.map((p) => mergePerson(p, i, prefix, name)));
  out.gone = parts.flatMap(({ i, prefix, name, state }) =>
    (state.gone ?? []).map((p) => mergePerson(p, i, prefix, name)),
  );
  out.statuses = parts.flatMap(({ i, prefix, state }) => state.statuses.map((s) => mergeStatus(s, i, prefix)));
  out.requests = parts.flatMap(({ i, prefix, state }) => state.requests.map((r) => mergeRequest(r, i, prefix)));
  out.cadreList = parts.flatMap(({ i, prefix, name, state }) =>
    state.cadreList.map((c) => mergeCadre(c, i, prefix, name)),
  );
  out.cadreAbs = parts.flatMap(({ prefix, state }) => state.cadreAbs.map((a) => mergeAbs(a, prefix)));
  out.settings = { ...own, mode: 'unit' };
  return out;
}
