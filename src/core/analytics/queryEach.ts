// «Όλη η Μονάδα» from the full copy of every office: the rows of each office, joined, then the normal table.
//
// Purpose: `officeBuilt` (the rows of ONE office for a question, in the language of the joined state), `joinBuilt`
//   (the rows of all offices as one `Built`), `runQueryEach` (= both, then `tableOf`).
// Does NOT: read a file, hold a state between questions (main/shared/db/analysisAll.ts does), or change a state it is
//   given: the office name goes into a SHALLOW copy of the people, never into the copy of the office.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the joined state of `mergeStates` carries only people, statuses, requests and cadre, so duties, caps, registers
//   and the ΗΚΑΙ numbers were empty in «Όλη η Μονάδα». Here every source runs on each office's own state (its own
//   settings, duties and registers) and only the rows are joined. A row of a soldier gets the keys the joined state
//   uses (`remapPid`, the office id before a cadre id), so a drill from «Ποιοι είναι» finds the same person.
//   Day sources (one row per day): `hkai` and `metrics` add the numbers of the offices into ONE row per day (a
//   count is additive: strength, absent, a «μέγεθος» of people; yes/no fields are «any office»); `papers` are
//   events, so their rows just join.
// Covering test: test/analytics-each.test.ts.
import type { AppState } from '../model/state';
import { remapPid } from '../org/merge';
import { answer, early } from './query';
import { cached } from './formulaRun';
import { SOURCES, fieldIn } from './sources';
import { makeCtx, type Built } from './srcCommon';
import { valOf, type FactRow, type FieldDef, type Query, type Result, type SourceId, type Val } from './types';

/** One office with a copy: its name, its id, its place among the offices whose copy loaded (as in `mergeStates`), its state. */
export interface EachPart {
  name: string;
  officeId: string;
  index: number;
  state: AppState;
}

/** The sources whose rows are one per day: the offices' rows of the same day become one row. */
const FOLD: readonly SourceId[] = ['hkai', 'metrics'];

/** The key of a person as the joined state of `mergeStates` names him. */
function remapKey(key: string, index: number, officeId: string): string {
  if (key.startsWith('c:')) return 'c:' + officeId + ':' + key.slice(2);
  if (key.startsWith('p:')) {
    const n = Number(key.slice(2));
    return Number.isFinite(n) ? 'p:' + remapPid(index, n) : key;
  }
  return key;
}
/** A shallow copy of the state where every person and cadre member has `sub` = the office name. */
function named(p: EachPart): AppState {
  const s = p.state;
  const tag = <T extends { sub?: string }>(x: T): T => ({ ...x, sub: p.name });
  return { ...s, people: s.people.map(tag), gone: (s.gone ?? []).map(tag), cadreList: s.cadreList.map(tag) };
}
/** A NEW row in the language of the joined state; the `v` and `pv` of the source (cached, shared) are not changed. */
function remapRow(r: FactRow, p: EachPart, hasOffice: boolean, fold: boolean): FactRow {
  const key = (k: string) => remapKey(k, p.index, p.officeId);
  const mark = hasOffice && valOf(r, 'office') !== p.name;
  return {
    ...r,
    id: fold ? r.id : p.officeId + ':' + r.id,
    office: fold ? r.office : p.name,
    ...(r.who !== undefined && { who: key(r.who) }),
    ...(r.members && { members: r.members.map(key) }),
    ...(mark ? { v: { ...r.v, office: p.name } } : {}),
  };
}
/** The rows of ONE office for question `q`, ready to be joined with the rows of the other offices. */
export function officeBuilt(p: EachPart, q: Query): Built {
  const built = SOURCES[q.source].build(makeCtx(named(p), q.range), q);
  const hasOffice = !!fieldIn(SOURCES[q.source], 'office');
  const fold = FOLD.includes(q.source);
  return { rows: built.rows.map((r) => remapRow(r, p, hasOffice, fold)), ...(built.extra && { extra: built.extra }) };
}
/** One row for a day from the rows of the offices: numbers add up, yes/no is «any», the people join. */
function foldRows(rows: FactRow[]): FactRow {
  const [first, ...rest] = rows;
  const v: Record<string, Val> = { ...first.v };
  const members = new Set(first.members);
  for (const r of rest) {
    for (const [k, x] of Object.entries(r.v)) {
      const y = v[k];
      if (typeof x === 'number' && typeof y === 'number') v[k] = y + x;
      else if (typeof x === 'boolean') v[k] = !!y || x;
      else if (y === undefined) v[k] = x;
    }
    for (const m of r.members || []) members.add(m);
  }
  return { ...first, v, ...(first.members || rest.some((r) => r.members) ? { members: [...members] } : {}) };
}
/** The built rows of all offices as one `Built`: day sources fold by id, the others join; `extra` fields once each. */
export function joinBuilt(source: SourceId, builts: Built[]): Built {
  const extra = new Map<string, FieldDef>();
  for (const b of builts) for (const f of b.extra || []) if (!extra.has(f.key)) extra.set(f.key, f);
  const tail = extra.size ? { extra: [...extra.values()] } : {};
  if (!FOLD.includes(source)) return { rows: builts.flatMap((b) => b.rows), ...tail };
  const byId = new Map<string, FactRow[]>();
  for (const r of builts.flatMap((b) => b.rows)) {
    const l = byId.get(r.id);
    if (l) l.push(r);
    else byId.set(r.id, [r]);
  }
  return { rows: [...byId.values()].map((l) => (l.length === 1 ? l[0] : foldRows(l))), ...tail };
}
/**
 * Answers `q` over the offices in `parts`: each office's rows from its own state, joined (see the header).
 * Same answers as `runQuery` for the shape; `{ ok: false, error }` for a bad question.
 * @see test/analytics-each.test.ts
 */
export function runQueryEach(parts: EachPart[], q: Query): Result {
  const err = early(q);
  if (err) return { ok: false, error: err };
  return answer(
    q,
    cached((source, sq) =>
      joinBuilt(
        source,
        parts.map((p) => officeBuilt(p, sq)),
      ),
    ),
  );
}
