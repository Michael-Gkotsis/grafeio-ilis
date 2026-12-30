// The page «Αναλύσεις» for the browser mode (no Electron): the same engine, run on the fake state of the page.
//
// Purpose: `mockTableRun` and `mockTableWho` are the `tableRun` / `tableWho` of `mockApi`; the own office is the page
//   state, an office below is its fake copy, «Όλη η Μονάδα» is a table for each fake copy, joined as the app does.
// Does NOT: use a worker or keep a cache (the page is the only user).
// Owner layer: renderer/shared/api.
// Why: `npm run ds:local` shows the page with real numbers; the engine is the one the app runs.
// Covering test: test/tableview-ipc.test.ts.
import {
  checkedPlan,
  isRowId,
  ownRowAsk,
  unionWho,
  type WhoAnswer,
  comparedDef,
  decimalsOf,
  isOwnId,
  joinPeriods,
  orderOffices,
  periodSpans,
  periodTitle,
  catalogueOf,
  dayDefOf,
  foldSteps,
  joinBuckets,
  periodOf,
  splitPlan,
  periodWho,
  spanDef,
  withDiff,
  type TableDef,
  NO_OWN_LIST,
  withoutOwn,
  treeAnswers,
  nounOf,
  officesUnder,
  mergeWho,
  officeDef,
  readDef,
  runTable,
  testsOf,
  textsOf,
  whoList,
  type OfficePart,
} from '../../../core/tableview';
import { apply, type Ctx } from '../../../shared/commands';
import type { Api } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { mockMirror, orgMock } from './orgMock';
import { unitKindOf } from '../../../core/model/unit';
import { selfOffice } from '../../../core/org/ownLine';
import { officeLabel } from '../../../core/org/poolView';
import { isSub, scopeList } from '../../../core/org/scopeTree';
import type { ChildOffice } from '../../../core/org';

type Scope = Parameters<Api['tableRun']>[0];

const stateOf = (state: AppState, scope: Scope) =>
  scope === 'own' ? { ok: true as const, state } : mockMirror(state, scope);

interface Copy {
  id: string;
  /** «1η Διμοιρία (1ος Λόχος)» for an office two or more steps down. */
  name: string;
  plain: string;
  up?: string;
  office: ChildOffice;
  state: AppState;
  self?: true;
}

/** The fake copies of the offices the scope reads, in tree order. */
async function copies(state: AppState, scope: Scope): Promise<Copy[]> {
  const read = await orgMock.orgRead();
  const list = 'org' in read ? scopeList(read.org, scope) : [];
  const self = 'org' in read && scope === 'ALL' ? selfOffice(read.org, state) : null;
  // in the total the own office is one more, first, read from the page state
  const mine: Copy[] = self ? [{ id: self.id, name: self.name, plain: self.name, office: self, state, self: true }] : [];
  const below = list.flatMap((c) => {
    const r = mockMirror(state, c.id);
    if (!r.ok) return [];
    const up = (c as { up?: string }).up;
    const name = officeLabel({ name: c.name, via: list.find((x) => x.id === up)?.name });
    return [{ id: c.id, name, plain: c.name, ...(up ? { up } : {}), office: c, state: r.state }];
  });
  return [...mine, ...below];
}

/** «Όλη η Μονάδα»: a table of each fake copy, joined; a comparison as the app joins it. */
async function everyOffice(
  state: AppState,
  scope: Scope,
  def: TableDef,
  when: Parameters<Api['tableRun']>[2],
): ReturnType<Api['tableRun']> {
  const asked = comparedDef(def);
  const plan = checkedPlan(asked, () => textsOf(state, asked), true);
  if (!plan.ok) return plan;
  const split = splitPlan(state, asked, plan.base, () => textsOf(state, asked), when, true);
  if (!split.ok) return split;
  const tests = testsOf(state, plan.base);
  if (!tests.ok) return tests;
  const offices = await copies(state, scope);
  const asPeriod = periodOf(state, asked, when);
  const period = asPeriod.ok ? asPeriod : { from: when.today, to: when.today, ref: when.today };
  const joined = (d: TableDef) => {
    const parts = offices.map((c): OfficePart => {
      const a = runTable(c.state, officeDef(d, c.id), when);
      const { state: _state, ...part } = c;
      return { ...part, day: when.today, kind: unitKindOf(c.state.settings), ...(a.ok ? { answer: a } : {}) };
    });
    const texts = textsOf(state, d);
    const rooted = isSub(scope) && !asked.cmp;
    const tree = treeAnswers(d, texts, parts, period, rooted);
    const answer = d.row.by === 'office' ? { ...tree, officeWords: tree.officeWords ?? nounOf(parts) } : tree;
    return d.per ? { ...answer, buckets: joinBuckets(d, texts, parts, answer, period, when, rooted) } : answer;
  };
  const base = split.base;
  const stepped = base.row.by === 'day' && base.row.step;
  const spans = base.cmp?.by === 'period' ? periodSpans(base.cmp.list, when) : null;
  const answer = spans
    ? joinPeriods(
        base,
        spans,
        spans.map((x) => joined(spanDef(base, x))),
      )
    : stepped
      ? foldSteps(base, joined(dayDefOf(base)), textsOf(state, base), when)
      : orderOffices(base, joined(base));
  return withDiff(
    asked,
    split.finish(plan.finish(answer)),
    decimalsOf(() => textsOf(state, asked), asked),
  );
}

/** Answers `def` over the data of `scope` of the page (`state` is read when asked: it changes with every command). */
export async function mockTableRun(
  state: AppState,
  scope: Scope,
  def: Parameters<Api['tableRun']>[1],
  when: Parameters<Api['tableRun']>[2],
): ReturnType<Api['tableRun']> {
  const read = readDef(def);
  if (!read.ok) return read;
  if (scope === 'ALL' || isSub(scope)) return everyOffice(state, scope, read.def, when);
  const r = stateOf(state, scope);
  return r.ok ? runTable(r.state, read.def, when) : { ok: false, error: r.error };
}

/** The list behind one number (the `tableWho` of `mockApi`). */
export async function mockTableWho(
  state: AppState,
  scope: Scope,
  def: Parameters<Api['tableWho']>[1],
  row: string,
  col: string,
  when: Parameters<Api['tableWho']>[4],
): ReturnType<Api['tableWho']> {
  const read = readDef(def);
  if (!read.ok) return read;
  if (isOwnId(col)) return { ok: false, error: NO_OWN_LIST };
  if (scope === 'ALL' || isSub(scope)) {
    if (isRowId(row)) return mockOwnRowWho(state, scope, read.def, row, col, when);
    const period = periodWho(read.def, row, when);
    if (period) {
      const r = await mockTableWho(state, scope, period.def, period.row, col, when);
      return periodTitle(r, catalogueOf(state).find((x) => x.id === col)?.name ?? '', period.label);
    }
    const def = withoutOwn(comparedDef(read.def));
    const byOffice = def.row.by === 'office';
    // «Σύνολο» of a table of offices counts only the offices that stay
    const t = byOffice && row === 'total' ? await mockTableRun(state, scope, def, when) : null;
    const offices = await copies(state, scope);
    const stay = t?.ok
      ? new Set(t.rows.filter((r) => !r.depth).flatMap((r) => officesUnder(offices, r.key)))
      : byOffice && row !== 'total'
        ? new Set(officesUnder(offices, row))
        : null;
    const lists = offices.flatMap((c) => {
      if (stay && !stay.has(c.id)) return [];
      const cut = row.indexOf('/');
      if (cut > 0 && row.slice(0, cut) !== c.id) return [];
      const who = whoList(c.state, officeDef(def, c.id), byOffice ? 'office' : row.slice(cut + 1), col, when);
      return who.ok ? [{ name: c.name, who }] : [];
    });
    return mergeWho(lists) ?? { ok: false, error: 'Δεν υπάρχουν άτομα για αυτόν τον αριθμό' };
  }
  const r = stateOf(state, scope);
  return r.ok ? whoList(r.state, read.def, row, col, when) : { ok: false, error: r.error };
}

/** The list of a number of an own row in «Όλη η Μονάδα»: the lists of its rows together (as main does). */
async function mockOwnRowWho(
  state: AppState,
  scope: Scope,
  def: TableDef,
  row: string,
  col: string,
  when: Parameters<Api['tableWho']>[4],
): ReturnType<Api['tableWho']> {
  const table = await mockTableRun(state, scope, def, when);
  const ask = ownRowAsk(def, row, col, table, textsOf(state, def));
  if ('ready' in ask) return ask.ready;
  const lists: WhoAnswer[] = [];
  for (const key of ask.keys) {
    const l = await mockTableWho(state, scope, ask.def, key, col, when);
    if (!l.ok) return l;
    lists.push(l);
  }
  return unionWho(ask.title, lists);
}

/** The `viewCmd` of `mockApi`: the new state (the old one when the command was refused) and the answer. */
export function mockViewCmd(
  state: AppState,
  cmd: Parameters<Api['viewCmd']>[0],
  ctx: Ctx,
): { state: AppState; answer: Awaited<ReturnType<Api['viewCmd']>> } {
  try {
    const r = apply(state, cmd, ctx);
    return { state: r.state, answer: { ok: true, text: r.text, views: r.state.tableViews ?? [] } };
  } catch (e) {
    return { state, answer: { ok: false, error: e instanceof Error ? e.message : String(e) } };
  }
}
