// The data of one table of the page «Αναλύσεις»: the own state, one copy, or every office below, and the run.
//
// Purpose: `runTableJob` and `runWhoJob` (the jobs `tableRun` / `tableWho` of the worker, and their local twins in main).
// Does NOT: compute anything (core/tableview), write a copy (`loadMirror` only) or keep its own state: it uses the
//   kept states of copyStates.ts (at most 6 offices stay in memory; with more, one at a time).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: «Όλη η Μονάδα» runs the table on the own state of each office and then joins the answers, so every office
//   counts with its own settings. An office with no app gives the numbers it sent (sums.json).
// Covering test: test/tableview-ipc.test.ts.
import { unitKindOf } from '../../../core/model/unit';
import { canBeAbsent } from '../../../core/tableview/catalogue';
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
  officesUnder,
  treeAnswers,
  nounOf,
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
  dayDefOf,
  foldSteps,
  joinBuckets,
  splitPlan,
  sumsOver,
  whoList,
  withAbsent,
  withoutOwn,
  type ColText,
  type OfficePart,
  type TableAnswer,
  type TableDef,
  type TableResult,
  type When,
  type WhoAnswer,
  type WhoResult,
  groupWords,
  isOwnKey,
} from '../../../core/tableview';
import { isSub } from '../../../core/org/scopeTree';
import { isOwnOffice } from '../../../core/org/ownLine';
import { officeLabel } from '../../../core/org/poolView';
import type { BelowOffice, ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import type { AnalysisScope } from '../../../shared/ipc/analysis';
import { copySig, keptState, stateOf, KEEP_ALL, NO_PACK, type AnalysisEnv } from './copyStates';
import { loadMirror } from './mirror';
import { totalFields } from './tableFields';
import { sumsRow } from '../facts/sums';

const isAll = (scope: AnalysisScope): boolean => scope === 'ALL' || isSub(scope);
const dayOf = (c: ChildOffice): string | null => c.last?.at.slice(0, 10) ?? null;
/** The office right above, for an office two or more steps down (`OrgFile.below`). */
const upOf = (c: ChildOffice): string | undefined => (c as Partial<BelowOffice>).up;

/** How a list names an office: «2η Διμοιρία (1ος Λόχος)» for one two or more steps down. */
function nameOf(offices: ChildOffice[], c: ChildOffice): string {
  const up = upOf(c);
  return officeLabel({ name: c.name, via: offices.find((x) => x.id === up)?.name });
}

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
  // lines made by an own field are lines of one office too
  const group = def.row.by === 'group' ? def.row.key : def.row.by === 'person' ? def.row.under : undefined;
  const name =
    group && isOwnKey(group) && !own.ownFields?.some((f) => f.common && 'of:' + f.id === group)
      ? groupWords(own, group).head
      : namedTexts(own, def, col).find((t) => t.local)?.name;
  return name ? 'Η στήλη «' + name + '» υπάρχει μόνο σε ένα γραφείο' : null;
}

/** Runs `f` on the state of every office that has one, one after the other; keeps the copies when there are few. */
async function eachState<T>(
  env: AnalysisEnv,
  own: AppState,
  f: (c: ChildOffice, s: AppState | null) => T,
): Promise<T[]> {
  // the own office is read from the live state, never from a copy
  const sigs = env.children.map((c) => (c.noApp || isOwnOffice(c) ? '' : copySig(env.dir, c.id)));
  const keep = sigs.filter(Boolean).length <= KEEP_ALL;
  const out: T[] = [];
  for (const [i, c] of env.children.entries()) {
    const sig = sigs[i];
    const copy = !sig ? null : keep ? await keptState(env, c.id, sig) : await loadMirror(env.dir, env.wasm, c.id);
    out.push(f(c, isOwnOffice(c) ? own : copy && (env.view?.(c.id, copy) ?? copy)));
  }
  return out;
}

/** The table of every office; the first error of an office stops the question. */
async function allTables(env: AnalysisEnv, own: AppState, def: TableDef, when: When): Promise<OfficePart[] | string> {
  const wanted = namedTexts(own, def);
  const part: TableDef = { ...def, ends: def.row.by === 'day' ? [] : ['total'] };
  let error = '';
  const parts = await eachState(env, own, (c, s): OfficePart => {
    const up = upOf(c);
    const base = {
      id: c.id,
      name: nameOf(env.children, c),
      plain: c.name,
      day: isOwnOffice(c) ? when.today : dayOf(c),
      office: c,
      ...(isOwnOffice(c) ? { self: true } : {}),
      ...(up ? { up } : {}),
    };
    if (c.noApp) return { ...base, noApp: true, sums: (d) => sumsRow(env.dir, c.id, d) };
    if (!s) return base;
    const kind = unitKindOf(s.settings);
    const r = runTable(withAbsent(s, wanted), officeDef(part, c.id), when);
    if (!r.ok) error = error || c.name + ': ' + r.error;
    return r.ok ? { ...base, kind, answer: r } : { ...base, kind };
  });
  return error || parts;
}

/**
 * Answers `def` over `scope`. Never throws for a bad question or a missing copy: `{ ok: false, error }` in Greek.
 * @see test/tableview-ipc.test.ts
 */
export async function runTableJob(
  scope: AnalysisScope,
  given: AnalysisEnv,
  state: AppState,
  def: TableDef,
  when: When,
): Promise<TableResult> {
  const { env, own } = isAll(scope) ? await totalFields(given, state, def) : { env: given, own: state };
  if (!isAll(scope)) {
    const s = await stateOf(scope, env, own);
    if (typeof s === 'string') return { ok: false, error: s };
    return runTable(s, def, when);
  }
  const some = env.children.some((c) => isOwnOffice(c) || c.noApp || copySig(env.dir, c.id));
  if (!some) return { ok: false, error: NO_PACK };
  const asked = comparedDef(def);
  const plan = checkedPlan(asked, () => textsOf(own, asked), true);
  if (!plan.ok) return plan;
  const split = splitPlan(own, asked, plan.base, () => textsOf(own, asked), when, true);
  if (!split.ok) return split;
  // «<child> · όλο»: that child is the root of the lines, except when it is one of the compared offices
  const rooted = isSub(scope) && !asked.cmp;
  const answer = split.finish(plan.finish(await comparedOffices(env, own, split.base, when, rooted)));
  return withDiff(
    asked,
    answer,
    decimalsOf(() => textsOf(own, asked), asked),
  );
}

/** `allOffices` of a comparison: one question for each period, or the compared offices in their order. */
async function comparedOffices(
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  when: When,
  rooted: boolean,
): Promise<TableResult> {
  if (def.row.by === 'day' && def.row.step) {
    const tests = testsOf(own, def);
    if (!tests.ok) return tests;
    return foldSteps(def, await allOffices(env, own, dayDefOf(def), when, rooted), textsOf(own, def), when);
  }
  if (def.cmp?.by !== 'period') return orderOffices(def, await allOffices(env, own, def, when, rooted));
  const spans = periodSpans(def.cmp.list, when);
  const answers: TableResult[] = [];
  // one after the other: each one reads the copies of the offices
  for (const x of spans) answers.push(await allOffices(env, own, spanDef(def, x), when, rooted));
  return joinPeriods(def, spans, answers);
}

/** The joined table of «Όλη η Μονάδα»; `def` has no own columns. */
async function allOffices(
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  when: When,
  rooted: boolean,
): Promise<TableResult> {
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
  const named = (a: TableAnswer) => withNoun(def, parts, a);
  if (!def.per) return named(treeAnswers(def, textsOf(own, def), parts, fallback, rooted));
  // a day number of the whole period folds the days, also for an office with no app
  const whole = def.per.fold.length ? sumsOver(parts, fallback.from, fallback.to, when) : parts;
  const answer = treeAnswers(def, textsOf(own, def), whole, fallback, rooted);
  const buckets = joinBuckets(def, textsOf(own, def), parts, answer, fallback, when, rooted);
  return { ...named(answer), buckets };
}

/** The lines of a table of offices say their level («λόχοι»), also with no office two steps down. */
const withNoun = (def: TableDef, parts: OfficePart[], a: TableAnswer): TableAnswer =>
  def.row.by === 'office' ? { ...a, officeWords: a.officeWords ?? nounOf(parts) } : a;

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
  const lacks =
    !(def.row.by === 'thing' ? textsOf(s, def) : catalogueOf(s)).some((c) => c.id === col) &&
    wanted.some((t) => t.id === col && canBeAbsent(t));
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
  const s = env.children.some((c) => c.id === id && isOwnOffice(c)) ? own : await stateOf(id, env, own);
  if (typeof s === 'string') return { ok: false, error: s };
  return absentWho(s === own ? own : (env.view?.(id, s) ?? s), own, id, def, row, col, when);
}

/** The offices behind «Σύνολο» of a table of offices that leaves some out; null = all of them. */
async function officesOf(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  when: When,
): Promise<Set<string> | null> {
  if (def.row.by !== 'office' || !(def.rows || def.hide)) return null;
  const t = await runTableJob(scope, env, own, def, when);
  if (!t.ok) return null;
  const offices = env.children.map((c) => ({ id: c.id, up: upOf(c) }));
  return new Set(t.rows.filter((r) => !r.depth).flatMap((r) => officesUnder(offices, r.key)));
}

/** The list behind a number of «Όλη η Μονάδα»: one office (by the key of the row) or all of them joined. */
async function allWho(
  scope: AnalysisScope,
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
  // the offices behind the line of an office; null = the line is not one of an office
  let line: string[] | null = null;
  if (def.row.by === 'office' && row !== 'total') {
    const offices = env.children.map((c) => ({ id: c.id, up: upOf(c) }));
    line = officesUnder(offices, row);
    const c = env.children.find((x) => x.id === line?.[0]);
    if (!c) return { ok: false, error: NO_NUMBER };
    if (line.length === 1) {
      if (!c.noApp) return childWho(env, c.id, own, def, 'office', col, when);
      return noAppWho(c.name, (column?.name ?? '') + ' · ' + c.name).who;
    }
  }
  const inner = def.row.by === 'office' ? 'office' : row;
  const stay = line ? new Set(line) : await officesOf(scope, env, own, def, when);
  const some = stay ? { ...env, children: env.children.filter((c) => stay.has(c.id)) } : env;
  const made = await eachState(some, own, (c, s) => {
    const name = nameOf(env.children, c);
    if (c.noApp) return noAppWho(name, '');
    return s ? { name, who: absentWho(s, own, c.id, def, inner, col, when) } : null;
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
  given: AnalysisEnv,
  state: AppState,
  def: TableDef,
  row: string,
  col: string,
  when: When,
): Promise<WhoResult> {
  if (isOwnId(col)) return { ok: false, error: NO_OWN_LIST };
  const { env, own } = isAll(scope) ? await totalFields(given, state, def, col) : { env: given, own: state };
  const period = periodWho(def, row, when);
  if (period) {
    const r = await runWhoJob(scope, env, own, period.def, period.row, col, when);
    return periodTitle(r, catalogueOf(own).find((x) => x.id === col)?.name ?? '', period.label);
  }
  if (isRowId(row)) return ownRowWho(scope, env, own, comparedDef(def), row, col, when);
  const plain = withoutOwn(comparedDef(def));
  return isAll(scope)
    ? allWho(scope, env, own, plain, row, col, when)
    : officeWho(env, scope, own, plain, row, col, when);
}
