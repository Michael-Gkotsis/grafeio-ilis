// A service that asks for a value of an own field («Ζητά από τα δικά μου πεδία»): who has it on the day of the duty.
//
// Purpose: `needMiss` (what a person is missing), `needBlock` (the hard bar of a «Αυστηρά» seat), `needWarn` (the warning
//   of a «Χαλαρά» seat), `needOrder` (the seats that ask are filled first), `needText`, `needNames`, `readNeed` and
//   `needProblem` (what is stored and when a rule is not ready).
// Does NOT: judge a value (core/conds/valueRule.ts through core/reports/ownConds.ts) or choose anybody.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: one place, so the fill, the picker, the checks and the screens say the same. A HIDDEN field is still judged with its
//   stored values (hiding a field must not change who does duty without notice); a field that is not in the data at all is
//   held by nobody. It is called thousands of times in a month fill, so the tests are kept per data, rule and day.
// Covering test: test/own-fields-duty.test.ts.
import { everyBlock } from '../model/settingsAccess';
import type { ISODate } from '../lib/dates';
import type { BlockNeed, Post } from '../model/duty';
import type { OwnField } from '../model/ownField';
import type { OwnCond } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { ruleReady } from '../conds/valueRule';
import { condWords, ownTest, ruleType } from '../reports/ownConds';
import { OWN_KEY } from '../reports/ownCols';
import { serviceNeedOf } from './cadreOnly';
import { cadreOf } from './indexes';
import { readNeed } from './needData';

export { readNeed };

type Who = Pick<AppState, 'ownFields' | 'cadreList' | 'settings'>;
type Seat = Pick<Post, 'need'> & Partial<Pick<Post, 'k'>>;

const NONE: OwnField[] = [];

const fieldOf = (fields: readonly OwnField[] | undefined, c: OwnCond): OwnField | undefined =>
  fields?.find((f) => OWN_KEY + f.id === c.k);

/** Why the rule cannot be saved (`''` = it can): a field that is not there, or a condition with no value yet. */
export function needProblem(fields: readonly OwnField[] | undefined, list: readonly OwnCond[]): string {
  for (const c of list) {
    const f = fieldOf(fields, c);
    if (!f) return 'Το πεδίο ενός όρου δεν υπάρχει πια: βγάλε τον όρο';
    if (!ruleReady(ruleType(f), c.rule)) return 'Συμπλήρωσε τον όρο «' + f.name + '»';
  }
  return '';
}

/** One condition ready to judge: who passes it, and its words. */
interface Test {
  pass: (ref: string) => boolean;
  words: string;
}
interface Judge {
  data: Pick<AppState, 'ownFields'>;
  tests: WeakMap<BlockNeed, Map<ISODate, Test[]>>;
}
const judges = new WeakMap<OwnField[], Judge>();

function judgeOf(fields: OwnField[]): Judge {
  let j = judges.get(fields);
  if (!j) {
    j = { data: { ownFields: fields.map(({ hidden: _h, ...f }) => f) }, tests: new WeakMap() };
    judges.set(fields, j);
  }
  return j;
}

function testsOf(s: Pick<AppState, 'ownFields'>, need: BlockNeed, day: ISODate): Test[] {
  const j = judgeOf(s.ownFields || NONE);
  let days = j.tests.get(need);
  if (!days) {
    days = new Map();
    j.tests.set(need, days);
  }
  let tests = days.get(day);
  if (!tests) {
    tests = (readNeed(need)?.list || []).map((c) => {
      const f = fieldOf(j.data.ownFields, c);
      // a rule with no value would pass everybody in `ownTest`: here nobody has it (the commands refuse such a rule)
      const pass = f && ruleReady(ruleType(f), c.rule) ? ownTest(j.data, [c], day) : null;
      return { pass: pass || (() => false), words: condWords(j.data, [c]).join('') || (f?.name ?? '') };
    });
    days.set(day, tests);
  }
  return tests;
}

/** The person as the values of the own fields know him: `p:<pid>` for a soldier, `c:<cid>` for a cadre member. */
const refOf = (s: Who, pid: number): string => (pid < 0 ? 'c:' + (cadreOf(s, pid)?.id ?? '') : 'p:' + pid);

/**
 * The words of what `ref` does not have on `day` («Δίπλωμα: Γ ή Δ»), or null when he has everything the service asks for.
 * @param ref - `p:<pid>` or `c:<cid>`
 * @param day - the day of the DUTY: a licence that ends before it does not count for «μετά από»
 */
export function needMiss(s: Pick<AppState, 'ownFields'>, need: BlockNeed, ref: string, day: ISODate): string | null {
  const miss = testsOf(s, need, day).filter((t) => !t.pass(ref));
  return miss.length ? miss.map((t) => t.words).join(' και ') : null;
}

/**
 * What the seat asks of this person: the need of its duty; for a cadre member in a «Μόνο στελέχη» post with none, the need
 * of the cadre service it counts as.
 */
const seatNeed = (s: Who, pid: number, post?: Seat | null): BlockNeed | undefined =>
  post?.need ?? (pid < 0 && post?.k ? serviceNeedOf(s.settings, post.k) : undefined);

/** «Αυστηρά»: why the seat is closed for him, or null. It is a hard bar (`capBlock`). */
export function needBlock(s: Who, date: ISODate, pid: number, post?: Seat | null): string | null {
  const need = seatNeed(s, pid, post);
  if (!need || need.loose) return null;
  const miss = needMiss(s, need, refOf(s, pid), date);
  return miss && 'Ζητά ' + miss;
}

/** «Χαλαρά»: the warning of a man without the value, or null. He is a last choice, like «Αυστηρά άοπλη». */
export function needWarn(s: Who, date: ISODate, pid: number, post?: Seat | null): string | null {
  const need = seatNeed(s, pid, post);
  if (!need?.loose) return null;
  const miss = needMiss(s, need, refOf(s, pid), date);
  return miss && 'Χαλαρά: δεν έχει ' + miss;
}

/** The warning of the seat with the one of the need, when there is one: both are said, neither is lost. */
export const withNeed = (need: string | null, other: string | null): string | null =>
  need && other ? need + ' · ' + other : need || other;

// «Αυστηρά» seats first (they can stay empty), then «Χαλαρά», then «Αυστηρά άοπλη», then all the others
const rank = (x: Post): number => (x.need ? (x.need.loose ? 1 : 0) : x.only ? 2 : 3);

/**
 * The order in which the seats of a day are filled: those that ask for a value first, so that the few who have it are not
 * used elsewhere, then the «Αυστηρά άοπλη» ones (main #527). Without either the order stays exactly as it is.
 */
export const needOrder = (order: Post[]): Post[] =>
  order.some((x) => x.only || x.need) ? [...order].sort((a, b) => rank(a) - rank(b)) : order;

/** «Δίπλωμα: Γ ή Δ»: the conditions in words; `''` with no condition. */
export function needNames(s: Pick<AppState, 'ownFields'>, need: BlockNeed | undefined): string {
  const rule = readNeed(need);
  if (!rule) return '';
  const j = judgeOf(s.ownFields || NONE);
  const words = rule.list.map((c) => condWords(j.data, [c]).join('') || (fieldOf(j.data.ownFields, c)?.name ?? ''));
  return words.filter(Boolean).join(' και ');
}

/** «Δίπλωμα: Γ ή Δ · αυστηρά»: the rule of a service in one line (badge, review, glance); `''` with no condition. */
export function needText(s: Pick<AppState, 'ownFields'>, need: BlockNeed | undefined): string {
  const names = needNames(s, need);
  return names && names + ' · ' + (need?.loose ? 'χαλαρά' : 'αυστηρά');
}

/**
 * The names of the services that ask for the field (each once; deleted duties left out): «Απόκρυψη» of a field names
 * them before it hides it, because they go on asking for it.
 */
export function servicesAsking(s: Pick<AppState, 'settings'>, fieldId: string): string[] {
  const k = OWN_KEY + fieldId;
  const names = everyBlock(s.settings)
    .filter((b) => !b.gone && b.need?.list?.some((c) => c.k === k))
    .map((b) => b.name);
  const cadre = (s.settings.cadreDuty?.groups || [])
    .flatMap((g) => g.services || [])
    .filter((v) => v.need?.list?.some((c) => c.k === k))
    .map((v) => v.name);
  return [...new Set([...names, ...cadre])];
}
