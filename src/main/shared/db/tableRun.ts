// The data of one table of the page «Αναλύσεις»: the own state, one copy, or every office below, and the run.
//
// Purpose: `runTableJob` and `runWhoJob` (the jobs `tableRun` / `tableWho` of the worker, and their local twins in main).
// Does NOT: compute anything (core/tableview), write a copy (`loadMirror` only) or keep its own state: it uses the
//   kept states of copyStates.ts (at most 6 offices stay in memory; with more, one at a time).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: «Όλη η Μονάδα» runs the table on the own state of each office and then joins the answers, so every office
//   counts with its own settings. An office with no app gives the numbers it sent (sums.json).
// Covering test: test/tableview-ipc.test.ts.
import {
  catalogueOf,
  checkedPlan,
  comparedDef,
  decimalsOf,
  joinPeriods,
  orderOffices,
  periodSpans,
  periodTitle,
  periodWho,
  spanDef,
  withDiff,
  isOwnId,
  mergeAnswers,
  isRowId,
  mergeWho,
  ownRowAsk,
  unionWho,
  NO_APP_NOTE,
  NO_OWN_LIST,
  officeDef,
  periodOf,
  runTable,
  testsOf,
  textsOf,
  whoList,
  withAbsent,
  withoutOwn,
  type ColText,
  type OfficePart,
  type TableDef,
  type TableResult,
  type When,
  type WhoAnswer,
  type WhoResult,
} from '../../../core/tableview';
import { isSub } from '../../../core/org/scopeTree';
import type { ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import type { AnalysisScope } from '../../../shared/ipc/analysis';
import { copySig, keptState, stateOf, KEEP_ALL, NO_PACK, type AnalysisEnv } from './copyStates';
import { loadMirror } from './mirror';
import { sumsRow } from '../facts/sums';

const isAll = (scope: AnalysisScope): boolean => scope === 'ALL' || isSub(scope);
const dayOf = (c: ChildOffice): string | null => c.last?.at.slice(0, 10) ?? null;

/** Every column the definition names: the columns, the filters and the sorting. */
const namedCols = (def: TableDef, col?: string): string[] => [
  ...def.cols,
  ...[...(def.who || []), ...(def.rows || [])].flat().map((c) => c.f),
  ...[def.sort?.col, def.then?.col, col].flatMap((x) => (x ? [x] : [])),
];

/** The columns of the own office that the question names, for the offices that may lack one. */
const namedTexts = (own: AppState, def: TableDef, col?: string): ColText[] => {
  const ids = new Set(namedCols(def, col));
  if (def.row.by === 'thing' && def.row.under) ids.add(def.row.under);
  return textsOf(own, def).filter((t) => ids.has(t.id));
};

/** The refusal of a column that exists in one office only; null when the question names none. */
function localError(own: AppState, def: TableDef, col?: string): string | null {
  const c = namedTexts(own, def, col).find((t) => t.local);
  return c ? 'Η στήλη «' + c.name + '» υπάρχει μόνο σε ένα γραφείο' : null;
}

/** Runs `f` on the state of every office that has a copy, one after the other; keeps the states when there are few. */
async function eachState<T>(env: AnalysisEnv, f: (c: ChildOffice, s: AppState | null) => T): Promise<T[]> {
  const sigs = env.children.map((c) => (c.noApp ? '' : copySig(env.dir, c.id)));
  const keep = sigs.filter(Boolean).length <= KEEP_ALL;
  const out: T[] = [];
  for (const [i, c] of env.children.entries()) {
    const sig = sigs[i];
    const s = !sig ? null : keep ? await keptState(env, c.id, sig) : await loadMirror(env.dir, env.wasm, c.id);
    out.push(f(c, s));
  }
  return out;
}

/** The table of every office; the first error of an office stops the question. */
async function allTables(env: AnalysisEnv, own: AppState, def: TableDef, when: When): Promise<OfficePart[] | string> {
  const wanted = namedTexts(own, def);
  const part: TableDef = { ...def, ends: def.row.by === 'day' ? [] : ['total'] };
  let error = '';
  const parts = await eachState(env, (c, s): OfficePart => {
    const base = { id: c.id, name: c.name, day: dayOf(c) };
    if (c.noApp) return { ...base, noApp: true, sums: (d) => sumsRow(env.dir, c.id, d) };
    if (!s) return base;
    const r = runTable(withAbsent(s, wanted), officeDef(part, c.id), when);
    if (!r.ok) error = error || c.name + ': ' + r.error;
    return r.ok ? { ...base, answer: r } : base;
  });
  return error || parts;
}

/**
 * Answers `def` over `scope`. Never throws for a bad question or a missing copy: `{ ok: false, error }` in Greek.
 * @see test/tableview-ipc.test.ts
 */
export async function runTableJob(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  when: When,
): Promise<TableResult> {
  if (!isAll(scope)) {
    const s = await stateOf(scope, env, own);
    if (typeof s === 'string') return { ok: false, error: s };
    return runTable(s, def, when);
  }
  if (!env.children.some((c) => c.noApp || copySig(env.dir, c.id))) return { ok: false, error: NO_PACK };
  const asked = comparedDef(def);
  const plan = checkedPlan(asked, () => textsOf(own, asked), true);
  if (!plan.ok) return plan;
  const answer = plan.finish(await comparedOffices(env, own, plan.base, when));
  return withDiff(
    asked,
    answer,
    decimalsOf(() => textsOf(own, asked), asked),
  );
}

/** `allOffices` of a comparison: one question for each period, or the compared offices in their order. */
async function comparedOffices(env: AnalysisEnv, own: AppState, def: TableDef, when: When): Promise<TableResult> {
  if (def.cmp?.by !== 'period') return orderOffices(def, await allOffices(env, own, def, when));
  const spans = periodSpans(def.cmp.list, when);
  const answers: TableResult[] = [];
  // one after the other: each one reads the copies of the offices
  for (const x of spans) answers.push(await allOffices(env, own, spanDef(def, x), when));
  return joinPeriods(def, spans, answers);
}

/** The joined table of «Όλη η Μονάδα»; `def` has no own columns. */
async function allOffices(env: AnalysisEnv, own: AppState, def: TableDef, when: When): Promise<TableResult> {
  const local = localError(own, def);
  if (local) return { ok: false, error: local };
  // `rows` of days and offices are judged on the joined lines, so their columns are checked here
  const tests = testsOf(own, def);
  if (!tests.ok) return tests;
  const parts = await allTables(env, own, def, when);
  if (typeof parts === 'string') return { ok: false, error: parts };
  const period = periodOf(own, def, when);
  const first = parts.find((p) => p.answer)?.answer;
  if (!first && !period.ok) return period;
  const fallback = period.ok ? period : { from: when.today, to: when.today, ref: when.today };
  return mergeAnswers(def, textsOf(own, def), parts, fallback);
}

const NO_NUMBER = 'Δεν υπάρχουν άτομα για αυτόν τον αριθμό';

/** The list of an office with no app: no names, only the line that says why. */
const noAppWho = (name: string, title: string): { name: string; who: WhoResult } => ({
  name,
  who: { ok: true, title, heads: ['Όνομα'], rows: [], n: 0, note: NO_APP_NOTE },
});

async function officeWho(
  env: AnalysisEnv,
  id: string,
  own: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  const s = await stateOf(id, env, own);
  return typeof s === 'string' ? { ok: false, error: s } : whoList(s, officeDef(def, id), row, col, when);
}

/** `whoList` of one office of «Όλη η Μονάδα»; a family column the office lacks has nobody. */
function absentWho(s: AppState, own: AppState, id: string, def: TableDef, row: string, col: string, when: When) {
  const wanted = namedTexts(own, def, col);
  const lacks = !(def.row.by === 'thing' ? textsOf(s, def) : catalogueOf(s)).some((c) => c.id === col) && wanted.some((t) => t.id === col && t.family);
  const none: WhoResult = { ok: true, title: '', heads: ['Όνομα'], rows: [], n: 0 };
  return lacks ? none : whoList(withAbsent(s, wanted), officeDef(def, id), row, col, when);
}

async function childWho(
  env: AnalysisEnv,
  id: string,
  own: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  const s = await stateOf(id, env, own);
  return typeof s === 'string' ? { ok: false, error: s } : absentWho(s, own, id, def, row, col, when);
}

/** The offices behind «Σύνολο» of a table of offices that leaves some out; null = all of them. */
async function officesOf(env: AnalysisEnv, own: AppState, def: TableDef, when: When): Promise<Set<string> | null> {
  if (def.row.by !== 'office' || !(def.rows || def.hide)) return null;
  const t = await runTableJob('ALL', env, own, def, when);
  return t.ok ? new Set(t.rows.map((r) => r.key)) : null;
}

/** The list behind a number of «Όλη η Μονάδα»: one office (by the key of the row) or all of them joined. */
async function allWho(
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  // `who` cannot cut a plain number: say so before an office with no app answers with an empty list
  const column = catalogueOf(own).find((x) => x.id === col);
  const local = localError(own, def, col);
  if (local) return { ok: false, error: local };
  if (def.who && column?.day && (column.val === 'num' || column.noCut))
    return { ok: false, error: 'Αυτός ο αριθμός δεν χωρίζεται σε στρατιώτες' };
  const cut = row.indexOf('/');
  if (cut > 0) return childWho(env, row.slice(0, cut), own, def, row.slice(cut + 1), col, when);
  if (def.row.by === 'office' && row !== 'total') {
    const c = env.children.find((x) => x.id === row);
    if (!c) return { ok: false, error: NO_NUMBER };
    if (!c.noApp) return childWho(env, c.id, own, def, 'office', col, when);
    return noAppWho(c.name, (column?.name ?? '') + ' · ' + c.name).who;
  }
  const inner = def.row.by === 'office' ? 'office' : row;
  const stay = await officesOf(env, own, def, when);
  const made = await eachState(env, (c, s) => {
    if (stay && !stay.has(c.id)) return null;
    if (c.noApp) return noAppWho(c.name, '');
    return s ? { name: c.name, who: absentWho(s, own, c.id, def, inner, col, when) } : null;
  });
  const lists = made.flatMap((x) => (x?.who.ok ? [{ name: x.name, who: x.who }] : []));
  // the title comes from the first office that has people, not from the empty line of an office with no app
  lists.sort((a, b) => Number(!a.who.title) - Number(!b.who.title));
  const joined = mergeWho(lists);
  if (joined) return joined;
  const bad = made.find((x) => x && !x.who.ok);
  return bad && !bad.who.ok ? bad.who : { ok: false, error: NO_PACK };
}

/** The list behind a number of an own row: the lists of its rows together, asked one after the other. */
async function ownRowWho(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  const table = await runTableJob(scope, env, own, def, when);
  const ask = ownRowAsk(def, row, col, table, textsOf(own, def));
  if ('ready' in ask) return ask.ready;
  const lists: WhoAnswer[] = [];
  for (const key of ask.keys) {
    const l = await runWhoJob(scope, env, own, ask.def, key, col, when);
    if (!l.ok) return l;
    lists.push(l);
  }
  return unionWho(ask.title, lists);
}

/**
 * The list behind one number of the table of `def` over `scope`.
 * @see test/tableview-ipc.test.ts
 */
export async function runWhoJob(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  if (isOwnId(col)) return { ok: false, error: NO_OWN_LIST };
  const period = periodWho(def, row, when);
  if (period) {
    const r = await runWhoJob(scope, env, own, period.def, period.row, col, when);
    return periodTitle(r, catalogueOf(own).find((x) => x.id === col)?.name ?? '', period.label);
  }
  if (isRowId(row)) return ownRowWho(scope, env, own, comparedDef(def), row, col, when);
  const plain = withoutOwn(comparedDef(def));
  return isAll(scope) ? allWho(env, own, plain, row, col, when) : officeWho(env, scope, own, plain, row, col, when);
}
