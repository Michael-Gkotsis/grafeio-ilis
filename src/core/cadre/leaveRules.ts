// The rules of the ready leaves of the στελέχη: the defaults of the ΚΥΑ, what the unit changed, and which kind has which.
//
// Purpose: `CADRE_RULE_DEFAULTS`, `readCadreLeaveRules` (never throws), `cadreRuleOf` (merged), `cadreRuleIdOf` (a
//   status → its rule), `cadreFreeAllowed` (are non-working days free for it).
// Does NOT: count days (leaveDays.ts) or write the warnings (leaveNotes.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: ΚΥΑ 2808/2016 (ΦΕΚ Β΄), the leaves of the officers and NCOs: άρθρο 2 (Κανονική, 5 μέρες το λιγότερο), 3
//   (μικρής διάρκειας, ως 4, όχι μετά από Κανονική, ως 30/12), 5 (μετάθεσης, ως 10), 13 (γάμου, ως 10), 14 (γέννησης
//   τέκνου, ως 5), 15 (θανάτου συγγενούς, ως 4), 7 (αιμοδοσίας, ως 3 εργάσιμες), 12 (φοιτητική, 10 τον χρόνο), 20
//   (σχολική, 5 τη σχολική χρονιά, 1 ανά δίμηνο), άρθρο 44 παρ. 3 (οι αργίες στα άκρα δεν χρεώνονται); the leave for a
//   sick child (30 τον χρόνο) has no article number here. The 30 and 10 days a year of Κανονική and μικρής διάρκειας are
//   the quotas (balance.ts), not repeated here.
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη): the rules only warn.
// Covering test: test/cadre-leave-rules.test.ts.
import type { CadreLeaveRule, CadreLeaveRules, CadreRuleId } from '../model/cadreLeaveRule';
import type { Settings } from '../model/settings';
import type { UserLists } from '../model/lists';
import { readyCadreOf } from '../people/cadreAbsOwn';
import { cadreAbsOf } from '../people/kinds';

export type { CadreLeaveRule, CadreLeaveRules, CadreRuleId };

/** The rules of the law, in the order of the table of the settings. */
export const CADRE_RULE_DEFAULTS: Readonly<Record<CadreRuleId, CadreLeaveRule>> = {
  ka: { least: 5, offDays: true, carryUntil: '01-31' }, // ΚΥΑ 2016 άρθρο 2
  amd: { most: 4, apart: true, until: '12-30' }, // άρθρο 3
  move: { most: 10, offDays: true }, // άρθρο 5
  marriage: { most: 10, offDays: true }, // άρθρο 13
  birth: { most: 5 }, // άρθρο 14
  death: { most: 4 }, // άρθρο 15
  blood: { most: 3, work: true }, // άρθρο 7
  study: { year: 10 }, // άρθρο 12
  school: { year: 5, period: 'school', perTwo: 1 }, // άρθρο 20
  sick: { year: 30 }, // ΚΥΑ 2016 (ασθένεια τέκνου)
};

/** The ids in the order of the table. */
export const CADRE_RULE_IDS = Object.keys(CADRE_RULE_DEFAULTS) as CadreRuleId[];

/** The days a ready μετάθεσης leave has when the new unit is in the same garrison (the hint of the window). */
export const MOVE_SAME_GARRISON_DAYS = 3;

const NUMS = ['year', 'least', 'most', 'perTwo'] as const;
const BOOLS = ['work', 'offDays', 'apart'] as const;
const DAYS = ['until', 'carryUntil'] as const;
const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// the usable fields of one stored rule; undefined when nothing is left
function readRule(raw: unknown): CadreLeaveRule | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of NUMS) {
    const v = r[k];
    if (v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0)) out[k] = v;
  }
  for (const k of BOOLS) if (typeof r[k] === 'boolean') out[k] = r[k];
  for (const k of DAYS)
    if (r[k] === null || (typeof r[k] === 'string' && MONTH_DAY.test(r[k] as string))) out[k] = r[k];
  if (r.period === 'year' || r.period === 'school') out.period = r.period;
  return Object.keys(out).length ? (out as CadreLeaveRule) : undefined;
}

/** The stored changes with the junk left out. Never throws. */
export function readCadreLeaveRules(raw: unknown): CadreLeaveRules {
  if (!raw || typeof raw !== 'object') return {};
  const r = raw as Record<string, unknown>;
  return Object.fromEntries(
    CADRE_RULE_IDS.flatMap((id) => {
      const x = readRule(r[id]);
      return x ? [[id, x]] : [];
    }),
  );
}

/** The rule in force: the law with the unit's changes; a turned-off check is left out. */
export function cadreRuleOf(settings: Pick<Settings, 'cadreLeaveRules'>, id: CadreRuleId): CadreLeaveRule {
  const all = { ...CADRE_RULE_DEFAULTS[id], ...readCadreLeaveRules(settings.cadreLeaveRules)[id] };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== null && v !== false)) as CadreLeaveRule;
}

/** The rule a status follows: Κανονική, μικρής διάρκειας or a ready kind; undefined for all others. */
export function cadreRuleIdOf(kind: string, lists?: UserLists): CadreRuleId | undefined {
  const k = cadreAbsOf(kind, lists);
  if (!k) return undefined;
  return k[0] === 'ka' || k[0] === 'amd' ? k[0] : readyCadreOf(lists).get(k[0])?.rule;
}

/**
 * True when a new leave of this status does not charge the non-working days at its two ends: its rule says so and the unit
 * counts calendar days (with working days they are never counted).
 */
export function cadreFreeAllowed(settings: Settings, kind: string): boolean {
  if (settings.cadreLeave?.count === 'working') return false;
  const id = cadreRuleIdOf(kind, settings.lists);
  return !!id && !!cadreRuleOf(settings, id).offDays;
}
