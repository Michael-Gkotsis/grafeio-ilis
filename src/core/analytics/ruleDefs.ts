// The rules of the findings strip «Η εικόνα της Ίλης» that the user can change: their numbers, tone, on/off and hidden findings.
//
// Purpose: `RuleDef` (the stored shape, kind 'rule' of `AnaDef`), `RULE_IDS`, `RULE_DEFAULTS`, `readRule` (the reader of one
//   stored entry: never throws, drops unknown properties), `ruleSet` (the numbers in force for one rule: the stored change
//   over the default), `ruleDefId`, `hideKey`.
// Does NOT: run a rule (findings*.ts), know the other kinds of `AnaDef` (defs.ts reads them and calls `readRule` for this
//   one) or write anything (commands/handlers/anaDefs.ts, through the same `saveDef`).
// Owner layer: core/analytics (pure: no fs, no Electron, no React). It imports nothing, so defs.ts and the command
//   handlers (the renderer's first chunk) can read a rule without the engine.
// Why: users upgrade in place. A rule is ONE small entry in kv «anaDefs»; a missing entry = the defaults, so nothing is
//   written until the user changes something. An older version reads kind 'rule' as unknown and drops it from its list
//   (`readDefs`), and the next save of that older version writes the list without it: the user's rule numbers are then
//   lost and the defaults come back. Nothing else is touched.
// Covering test: test/analytics-rules.test.ts.

/** The five built-in rules, in the order the strip shows ties. */
export const RULE_IDS = ['emptyTomorrow', 'roomMean', 'measureLimit', 'noDuty', 'oldOffice'] as const;
export type RuleId = (typeof RULE_IDS)[number];
/** The tone the user may choose for a rule; a finding that is fine is 'ok' (only the strip makes it). */
export type RuleTone = 'bad' | 'warn';

/**
 * What the user changed for one rule. `num` and `days` mean what the rule says (`RULE_DEFAULTS`); `hide` holds the keys
 * `hideKey(finding)` of the findings the user hid (a hidden finding comes back when its numbers change, so the key has them).
 */
export interface RuleDef {
  /** 'rule:' + the rule id (one entry for each rule). */
  id: string;
  kind: 'rule';
  rule: RuleId;
  on: boolean;
  num?: number;
  days?: number;
  tone?: RuleTone;
  hide?: string[];
}

/** The numbers in force for one rule. */
export interface RuleSet {
  on: boolean;
  num: number;
  days: number;
  tone: RuleTone;
  hide: string[];
}

/**
 * The defaults. `emptyTomorrow.num` = at least this many empty seats; `roomMean.num` = percent above the mean of the rooms;
 * `noDuty.days` = days with no duty and `noDuty.num` = at least this many people; `oldOffice.days` = days since the newest
 * package; `measureLimit` has no number (the limit is the one of the followed measure).
 */
export const RULE_DEFAULTS: Record<RuleId, RuleSet> = {
  emptyTomorrow: { on: true, num: 1, days: 1, tone: 'bad', hide: [] },
  roomMean: { on: true, num: 10, days: 0, tone: 'warn', hide: [] },
  measureLimit: { on: true, num: 0, days: 0, tone: 'bad', hide: [] },
  noDuty: { on: true, num: 1, days: 10, tone: 'warn', hide: [] },
  oldOffice: { on: true, num: 0, days: 3, tone: 'warn', hide: [] },
};

/** The name of a rule in a history line («Αποθήκευση κανόνα «Κενές θέσεις αύριο»»); the screens use their own longer words. */
export const RULE_NAMES: Record<RuleId, string> = {
  emptyTomorrow: 'Κενές θέσεις αύριο',
  roomMean: 'Θάλαμος πάνω από τον μέσο όρο',
  measureLimit: 'Δείκτης εκτός ορίου',
  noDuty: 'Χωρίς υπηρεσία για μέρες',
  oldOffice: 'Παλιά στοιχεία γραφείου',
};

/** The most the user can type for a number or for days. */
export const RULE_MAX = 365;
/** The id of the stored entry of a rule. */
export const ruleDefId = (rule: RuleId): string => 'rule:' + rule;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const whole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= RULE_MAX;

/** One rule from a stored entry, or null when it has no known rule id. Only the known properties are kept. */
export function readRule(e: Record<string, unknown>): RuleDef | null {
  const rule = RULE_IDS.find((r) => r === e.rule);
  if (!rule || !isObj(e)) return null;
  const d: RuleDef = { id: ruleDefId(rule), kind: 'rule', rule, on: e.on !== false };
  if (whole(e.num)) d.num = e.num;
  if (whole(e.days)) d.days = e.days;
  if (e.tone === 'bad' || e.tone === 'warn') d.tone = e.tone;
  if (Array.isArray(e.hide)) {
    const hide = e.hide.filter((k): k is string => typeof k === 'string' && k !== '').slice(0, 200);
    if (hide.length) d.hide = hide;
  }
  return d;
}

/** The numbers in force for `rule`: what `defs` hold for it over the defaults. */
export function ruleSet(defs: readonly RuleDef[], rule: RuleId): RuleSet {
  const base = RULE_DEFAULTS[rule];
  const d = defs.find((x) => x.rule === rule);
  if (!d) return base;
  return {
    on: d.on,
    num: d.num ?? base.num,
    days: d.days ?? base.days,
    tone: d.tone ?? base.tone,
    hide: d.hide ?? [],
  };
}
/** The key of a hidden finding: its own key and its numbers, so a new number shows it again. */
export const hideKey = (f: { key: string; sig: string }): string => f.key + '@' + f.sig;
