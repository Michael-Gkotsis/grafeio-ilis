// The words, the form and the stored change of «Κανόνες αδειών στελεχών».
//
// Purpose: `ruleRows` (one row per kind, with what differs from the law), `ruleSentence`, `draftOf` / `ruleOfDraft` (the
//   window of one kind, which has only the fields the kind uses; an empty field = no check), `ruleCmd` (ONE
//   `setSettings` that stores only what differs from the law).
// Does NOT: draw anything (ui/sections/CadreLeaveRulesCard.tsx) or judge a leave (core/cadre/leaveNotes.ts).
// Owner layer: renderer/pages/settings (pure).
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import {
  CADRE_RULE_DEFAULTS,
  CADRE_RULE_IDS,
  cadreRuleOf,
  readCadreLeaveRules,
} from '../../../../core/cadre/leaveRules';
import type { CadreLeaveRule, CadreRuleId } from '../../../../core/model/cadreLeaveRule';
import type { Settings } from '../../../../core/model/settings';
import { READY_CADRE_LEAVES } from '../../../../core/people/readyItems';

const NAMED: Partial<Record<CadreRuleId, string>> = { ka: 'Κανονική άδεια', amd: 'Άδεια μικρής διάρκειας' };

/** The name of a kind as the table shows it. */
export const ruleName = (id: CadreRuleId): string =>
  NAMED[id] || READY_CADRE_LEAVES.find((r) => r.rule === id)!.item.name;

/** The number fields of the window, in the order they show. */
export const NUM_FIELDS = ['year', 'least', 'most', 'perTwo'] as const;
/** The switches. */
export const BOOL_FIELDS = ['work', 'offDays', 'apart'] as const;
/** The «ΗΗ/ΜΜ» fields. */
export const DAY_FIELDS = ['until', 'carryUntil'] as const;
export type NumField = (typeof NUM_FIELDS)[number];
export type BoolField = (typeof BOOL_FIELDS)[number];
export type DayField = (typeof DAY_FIELDS)[number];

export const FIELD_LABEL: Record<NumField | BoolField | DayField, string> = {
  year: 'Μέρες τη χρονιά',
  least: 'Κάθε φορά τουλάχιστον (μέρες)',
  most: 'Κάθε φορά ως (μέρες)',
  perTwo: 'Σε κάθε δίμηνο ως (μέρες)',
  work: 'Μετρούν μόνο οι εργάσιμες',
  offDays: 'Οι αργίες και τα ΣΚ στην αρχή και στο τέλος δεν χρεώνονται',
  apart: 'Όχι αμέσως μετά από Κανονική',
  until: 'Δίνεται ως (ΗΗ/ΜΜ)',
  carryUntil: 'Οι μέρες από πέρσι ισχύουν ως (ΗΗ/ΜΜ)',
};

/** The fields of the window of a kind: those the law uses for it. */
export const fieldsOf = (id: CadreRuleId): string[] =>
  Object.keys(CADRE_RULE_DEFAULTS[id]).filter((k) => k !== 'period');

const dayText = (md: string): string => md.slice(3) + '/' + md.slice(0, 2);
const days = (n: number): string => (n === 1 ? '1 μέρα' : n + ' μέρες');

/** The rule of the kind `id` in one short sentence; «Χωρίς έλεγχο.» when every check is off. */
export function ruleSentence(r: CadreLeaveRule, id?: CadreRuleId): string {
  const work = r.work ? ' εργάσιμες' : '';
  const parts = [
    r.year != null ? days(r.year) + (r.period === 'school' ? ' τη σχολική χρονιά' : ' τη χρονιά') : '',
    r.least != null ? days(r.least) + ' και πάνω κάθε φορά' : '',
    r.most != null ? 'ως ' + (work ? r.most + work + ' μέρες' : days(r.most)) + ' κάθε φορά' : '',
    r.perTwo != null ? 'ως ' + r.perTwo + ' ανά δίμηνο' : '',
    r.apart ? 'όχι μετά από Κανονική' : '',
    r.until ? 'ως ' + dayText(r.until) : '',
    r.offDays ? 'οι αργίες στις άκρες δεν χρεώνονται' : '',
    r.carryUntil ? 'οι μέρες από πέρσι φεύγουν πρώτες ως ' + dayText(r.carryUntil) : '',
    id === 'ka' && !r.carryUntil ? 'οι μέρες από πέρσι φεύγουν πρώτες όλη τη χρονιά' : '',
  ].filter(Boolean);
  if (!parts.length) return 'Χωρίς έλεγχο.';
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}

/** One row of the table. `diff` = the rule of the law when the unit's differs, else ''. */
export interface CadreRuleRow {
  id: CadreRuleId;
  name: string;
  sentence: string;
  diff: string;
}

export function ruleRows(settings: Pick<Settings, 'cadreLeaveRules'>): CadreRuleRow[] {
  const changed = readCadreLeaveRules(settings.cadreLeaveRules);
  return CADRE_RULE_IDS.map((id) => {
    const law = ruleSentence(CADRE_RULE_DEFAULTS[id], id);
    const sentence = ruleSentence(cadreRuleOf(settings, id), id);
    return {
      id,
      name: ruleName(id),
      sentence,
      diff: changed[id] && sentence !== law ? 'Άλλαξε από το ΦΕΚ: ' + law : '',
    };
  });
}

/** The window: numbers and days as typed, the switches as they are. */
export interface CadreRuleDraft {
  text: Partial<Record<NumField | DayField, string>>;
  on: Partial<Record<BoolField, boolean>>;
}

export function draftOf(settings: Pick<Settings, 'cadreLeaveRules'>, id: CadreRuleId): CadreRuleDraft {
  const r = cadreRuleOf(settings, id);
  const fields = fieldsOf(id);
  return {
    text: Object.fromEntries([
      ...NUM_FIELDS.filter((k) => fields.includes(k)).map((k) => [k, r[k] == null ? '' : String(r[k])]),
      ...DAY_FIELDS.filter((k) => fields.includes(k)).map((k) => [k, r[k] ? dayText(r[k]!) : '']),
    ]),
    on: Object.fromEntries(BOOL_FIELDS.filter((k) => fields.includes(k)).map((k) => [k, !!r[k]])),
  };
}

// «31/01» → '01-31'; null for an empty box; undefined for junk
function dayOf(v: string): string | null | undefined {
  if (!v.trim()) return null;
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(v.trim());
  if (!m) return undefined;
  const md = m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  const real = !Number.isNaN(Date.parse('2028-' + md)) && new Date('2028-' + md).toISOString().slice(5, 10) === md;
  return real ? md : undefined;
}

export type CadreRuleResult = { ok: true; rule: CadreLeaveRule } | { ok: false; error: string };

/** The rule of a draft: `null` = that check is off. */
export function ruleOfDraft(d: CadreRuleDraft): CadreRuleResult {
  const rule: Record<string, unknown> = { ...d.on };
  for (const k of NUM_FIELDS) {
    const v = d.text[k];
    if (v === undefined) continue;
    const n = v.trim() === '' ? null : Number(v);
    if (n !== null && !(Number.isInteger(n) && n >= 0 && n <= 366))
      return { ok: false, error: 'Γράψε ακέραιο αριθμό ημερών' };
    rule[k] = n;
  }
  for (const k of DAY_FIELDS) {
    const v = d.text[k];
    if (v === undefined) continue;
    const md = dayOf(v);
    if (md === undefined) return { ok: false, error: 'Γράψε τη μέρα ως ΗΗ/ΜΜ, π.χ. 31/01' };
    rule[k] = md;
  }
  return { ok: true, rule: rule as CadreLeaveRule };
}

/** The `setSettings` for one kind: only what differs from the law is stored; `null` rule = back to the law. */
export function ruleCmd(settings: Pick<Settings, 'cadreLeaveRules'>, id: CadreRuleId, rule: CadreLeaveRule | null) {
  const law = CADRE_RULE_DEFAULTS[id] as Record<string, unknown>;
  const diff = Object.entries(rule || {}).filter(([k, v]) => v !== (law[k] ?? null) && !(law[k] === undefined && !v));
  const { [id]: _old, ...rest } = readCadreLeaveRules(settings.cadreLeaveRules);
  const next = { ...rest, ...(diff.length ? { [id]: Object.fromEntries(diff) as CadreLeaveRule } : {}) };
  return {
    t: 'setSettings' as const,
    settings: { cadreLeaveRules: Object.keys(next).length ? next : undefined },
  };
}
