// «Γιατί πρώτος»: ONE line for each name of the picker «Ποιος μπαίνει στη θέση;» (PR 2.19, P-108, P-201).
//
// Purpose: `orderWhy` gives, for a list of people in the order of the fairness (`orderFor`), a short line with the numbers
//   that put each one where he is: days without duty, duties and what is due to him, holidays, and an absence that ended
//   in the last days (Q2, Michael: the order stays, the picker only says why).
// Does NOT: change the order, judge a rule or write anything.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: ΔΕΛΗΣ was first one day after his ΕΥ and the sergeant could not tell why. The numbers are the ones `whyText` and
//   the order use (`fairMap`), read once for the whole list, not once for each person.
// Covering test: test/pr219-rules.test.ts.
import { addDays, daysBetween, dm, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { type Status, TYPES } from '../model/status';
import { noDutyOf, statusLbl } from '../people/kinds';
import { type Fair, fairMap } from './fairness';
import { isHol } from './holidays';
import { dutyPool } from './indexes';
import { planFor } from './monthPlan';
import { statusesOf } from './statuses';

const r1 = (x: number) => (Math.round(x * 10) / 10).toString().replace('.', ',');
/** Days back that an ended absence is still said in the line. */
const RECENT = 7;

/** The absence (leave, ΕΥ, hospital…, not an exit) that ended in the last days before `date`: «είχε ΕΥ 21–22/01». */
function recentAbsence(s: AppState, pid: number, date: ISODate): string {
  const from = addDays(date, -RECENT);
  const x = statusesOf(s.statuses, pid)
    .filter(
      (y: Status) =>
        !y.pending &&
        !y.open &&
        TYPES[y.type].cat !== 'out' &&
        noDutyOf(y, s.settings.lists) &&
        y.to < date &&
        y.to >= from,
    )
    .sort((a, b) => (a.to < b.to ? 1 : -1))[0];
  if (!x) return '';
  return 'είχε ' + statusLbl(x, s.settings.lists) + ' ' + dm(x.from) + (x.to !== x.from ? '–' + dm(x.to) : '');
}

/**
 * The numbers of one man as words, without the rank. With weights (`f.load`) the count is said alone and the weight
 * after it, always with the word «βάρος»; `fewest` then speaks of the weight.
 */
function factsOf(s: AppState, date: ISODate, pid: number, f: Fair, fewest: boolean): string {
  const parts: string[] = [];
  const n = (x: number) => (f.avg ? r1(x) : String(x));
  const weighed = f.load !== undefined;
  const least = fewest && !weighed ? ', η λιγότερη' : '';
  const load = (x: number) => r1(x) + (fewest ? ', το μικρότερο' : '');
  if (isHol(s.settings, date)) {
    parts.push(n(f.hol) + (f.hol === 1 ? ' αργία' : ' αργίες') + least);
    parts.push(f.lastHolBefore ? 'τελευταία αργία ' + dm(f.lastHolBefore) : 'καμία αργία ως τώρα');
  } else {
    parts.push(n(f.total) + (f.total === 1 ? ' υπηρεσία' : ' υπηρεσίες') + least);
    if (f.share != null && !weighed) parts.push('αναλογούν ' + r1(f.share));
    const off = f.lastBefore ? daysBetween(f.lastBefore, date) - 2 : 0;
    parts.push(f.lastBefore ? off + (off === 1 ? ' μέρα' : ' μέρες') + ' χωρίς υπηρεσία' : 'καμία υπηρεσία ως τώρα');
  }
  if (weighed) {
    const hol = isHol(s.settings, date);
    parts.push((hol ? 'βάρος αργιών ' : 'βάρος ') + load(hol ? f.loadHol! : f.load!));
  }
  const ab = recentAbsence(s, pid, date);
  if (ab) parts.push(ab);
  return parts.join(' · ');
}

/**
 * One line for each person of `ids` (in the order of the fairness: the first of `ref` has the turn).
 * Cadre and ΕΠΟΠ/ΟΒΑ (not in the pool: they enter by hand) get «μόνο με το χέρι».
 * @param ids the people to describe
 * @param ref everybody the picker lists, in order: its first man is «πρώτος», and «η λιγότερη» is judged among them
 * @returns person id → «Γιατί πρώτος: …» for the first of `ref`, «Σειρά: …» for the others
 */
export function orderWhy(
  s: AppState,
  date: ISODate,
  ids: readonly number[],
  ref: readonly number[] = ids,
): Map<number, string> {
  const out = new Map<number, string>();
  if (!ids.length) return out;
  const people = dutyPool(s);
  const pool = new Set(people.map((p) => p.id));
  const fair = fairMap(s, people, date, planFor(s, date));
  const key = isHol(s.settings, date) ? (f: Fair) => f.loadHol ?? f.hol : (f: Fair) => f.load ?? f.total;
  const inPool = ref.filter((id) => pool.has(id) && fair.has(id));
  const least = inPool.length ? Math.min(...inPool.map((id) => key(fair.get(id)!))) : 0;
  for (const id of ids) {
    const f = fair.get(id);
    if (!pool.has(id) || !f) {
      out.set(id, 'Στέλεχος ή ΕΠΟΠ/ΟΒΑ: μπαίνει μόνο με το χέρι');
      continue;
    }
    const few = inPool.length > 1 && key(f) === least && inPool.filter((q) => key(fair.get(q)!) === least).length === 1;
    out.set(id, (id === ref[0] ? 'Γιατί πρώτος: ' : 'Σειρά: ') + factsOf(s, date, id, f, few));
  }
  return out;
}
