// «Μια τιμή της εφαρμογής»: how many people of each ΗΚΑΙ row a value of the app has on a day (PC.6b).
//
// Purpose: `hkValueCounts` gives, for one `HkValSrc` (a post, a role, a room, the exits of the day, the men who stay, a duty of
//   the day, a condition on an own field), the number of people of each ΗΚΑΙ row; `hkValueName` is the same value in words; `hkSumCounts` adds columns.
// Does NOT: put anybody in a column of the ΗΚΑΙ (such a column belongs to no group: it is in no total and «Διαθέσιμοι» stay
//   Σύνολο − Απόντες), write the Excel (main/shared/forms/hkaiInfoCols.ts) or count a person who has no row.
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: Michael 15/12 (mockup C13). The row of each person is the one `hkaiClassify` gives, so the numbers line up with the
//   paper; soldiers and cadre members with a row are counted, a person with no row is not.
// Covering test: test/pc6b-cols.test.ts.
import { svcIds } from '../model/splitLy';
import { ruleReady } from '../conds/valueRule';
import type { ISODate } from '../lib/dates';
import { postBy } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { type HkClass, type HkWho, hkaiClassify } from '../duty/hkaiCount';
import type { HkValSrc } from '../model/lists';
import { roomLong } from '../model/roomNames';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { withAutoOuts } from '../outs/autoOut';
import { outsAndStay } from '../outs/outsStay';
import { itemKey } from '../people/ranks';
import { OWN_KEY } from '../reports/ownCols';
import { OWN_GONE, condField, condWords, ownTest, ruleType } from '../reports/ownConds';

const same = (a: string | null | undefined, b: string): boolean => !!a && itemKey(a) === itemKey(b);

/** The soldiers on a seat of the duty `block` on `day`. */
function onDuty(s: AppState, day: ISODate, block: string): Set<number> {
  const seats = dayGuards(s, day) || {};
  const ids = svcIds(block);
  return new Set(
    Object.entries(seats)
      .filter(([seat]) => ids.includes(postBy(s, seat)?.block ?? ''))
      .map(([, pid]) => Number(pid)),
  );
}

/**
 * A test for one person of the classification, made once for the value (also used by the table of PC.6d, which counts by room
 * and company and so needs the person, not the ΗΚΑΙ row).
 */
export function hkValueTest(s: AppState, day: ISODate, val: HkValSrc): (w: HkWho) => boolean {
  switch (val.k) {
    case 'post':
      return (w) => (w.kind === 'soldier' ? same(w.p?.post, val.v) : false);
    case 'role':
      return (w) => same(w.kind === 'soldier' ? w.p?.role : w.c?.role, val.v);
    case 'room':
      return (w) => w.kind === 'soldier' && w.p?.room === val.v;
    case 'own': {
      // a field that is gone or a rule with no answer counts nobody (an unready rule would pass everybody)
      const f = condField(s, OWN_KEY + val.f);
      if (!f || !ruleReady(ruleType(f), val.rule)) return () => false;
      const pass = ownTest(s, [{ k: OWN_KEY + val.f, rule: val.rule }], day)!;
      return (w) => pass(w.kind === 'soldier' ? 'p:' + w.p!.id : 'c:' + w.c!.id);
    }
    case 'svc': {
      const ids = onDuty(s, day, val.v);
      return (w) => w.kind === 'soldier' && ids.has(w.p!.id);
    }
    default: {
      // the exits as the screen «Εξοδούχοι» shows them (with the virtual exits of «Αυτόματοι εξοδούχοι»)
      const r = outsAndStay(withAutoOuts(s, day), day);
      const ids = new Set((val.k === 'outs' ? r.outs.map((o) => o.p) : r.stay.map((o) => o.p)).map((p) => p.id));
      return (w) => w.kind === 'soldier' && ids.has(w.p!.id);
    }
  }
}

/**
 * The people of each ΗΚΑΙ row that have `val` on `day`.
 * @param cls  the classification of the day when the caller has it (one `hkaiClassify` serves many columns)
 * @param rowOf  the row of the paper that counts a person (PR 3 «Μετρά ως»; default his ΗΚΑΙ row)
 * @returns row name → number; a row with nobody is missing
 * @see test/pc6b-cols.test.ts
 */
export function hkValueCounts(
  s: AppState,
  day: ISODate,
  val: HkValSrc,
  cls: HkClass = hkaiClassify(s, day),
  rowOf: (w: HkWho) => string = (w) => w.row,
): Record<string, number> {
  const test = hkValueTest(s, day, val);
  const out: Record<string, number> = {};
  for (const w of cls.who.filter((x) => x.row && test(x))) {
    const row = rowOf(w);
    out[row] = (out[row] || 0) + 1;
  }
  return out;
}

/** The number of one row of a «Άθροισμα άλλων στηλών»: the people of the listed columns in `row` (`c` = `Hkai.rank[row].c`). */
export const hkSumCounts = (c: Record<string, number> | undefined, keys: string[]): number =>
  keys.reduce((a, k) => a + (c?.[k] || 0), 0);

/** True for the value of an own field that is hidden or deleted: it counts nobody. */
export const hkValueGone = (s: Pick<AppState, 'ownFields'>, val: HkValSrc): boolean =>
  val.k === 'own' && !condField(s, OWN_KEY + val.f);

/** The warning of the export for a column whose field is gone. */
export const hkGoneWarning = (column: string): string => 'Η στήλη «' + column + '» ζητά πεδίο που δεν υπάρχει πια.';

/**
 * The value in words, for the panel and the history: «Πόστο «ΚΨΜ»», «Θάλαμος Θ4», «Δίπλωμα: Γ ή Δ»…
 * @param fields  the state that holds the own fields; only a value of an own field reads it
 */
export function hkValueName(
  val: HkValSrc,
  st: Settings,
  svcName?: (id: string) => string,
  fields: Pick<AppState, 'ownFields'> = {},
): string {
  switch (val.k) {
    case 'own': {
      const f = condField(fields, OWN_KEY + val.f);
      // a rule with no answer yet has no words: the field name alone
      return f ? (condWords(fields, [{ k: OWN_KEY + val.f, rule: val.rule }])[0] ?? f.name) : OWN_GONE;
    }
    case 'post':
      return 'Πόστο «' + val.v + '»';
    case 'role':
      return 'Ρόλος «' + val.v + '»';
    case 'room':
      return roomLong(st, val.v);
    case 'outs':
      return 'Εξοδούχοι της μέρας';
    case 'stay':
      return 'Παραμένοντες της μέρας';
    default:
      return 'Υπηρεσία της μέρας: ' + (svcName?.(val.v) || val.v);
  }
}
