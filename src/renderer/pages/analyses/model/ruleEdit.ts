// The changes of a rule, as the `RuleDef` to save: numbers, tone, on/off, hide a finding, show it again.
//
// Purpose: pure `rulesOf` (the stored rules), `patchRule`, `hideFinding`, `showFinding`, `showAllOf`, `numberOf` (the text of
//   a number box → a whole number or null).
// Does NOT: save (useFindings.ts runs ONE `saveDef` for each change, so one undo), ask the worker or draw.
// Owner layer: renderer/pages/analyses. Why: a change is plain data, so a test checks what is written for each press.
// Covering test: test/analyses-findings-screen.test.ts.
import type { AnaDef } from '../../../../core/analytics/defs';
import { hideKey, ruleDefId, type RuleDef, type RuleId, type RuleTone } from '../../../../core/analytics/ruleDefs';
import type { Finding } from '../../../../core/analytics/findingTypes';
import { FIELD_MAX } from './findingsView';

/** The stored rules. */
export const rulesOf = (defs: readonly AnaDef[]): RuleDef[] => defs.filter((d): d is RuleDef => d.kind === 'rule');
const current = (defs: readonly AnaDef[], rule: RuleId): RuleDef =>
  rulesOf(defs).find((d) => d.rule === rule) ?? { id: ruleDefId(rule), kind: 'rule', rule, on: true };

/** The entry to save after the user changed `patch` of `rule`. */
export function patchRule(
  defs: readonly AnaDef[],
  rule: RuleId,
  patch: Partial<{ on: boolean; num: number; days: number; tone: RuleTone }>,
): RuleDef {
  return { ...current(defs, rule), ...patch };
}
/** «Κρύψε»: the finding goes into the list of hidden ones with its numbers (an older hiding of the same finding is replaced). */
export function hideFinding(defs: readonly AnaDef[], f: Finding): RuleDef {
  const d = current(defs, f.rule);
  return { ...d, hide: [...(d.hide ?? []).filter((k) => !k.startsWith(f.key + '@')), hideKey(f)] };
}
/** The finding shown again. */
export function showFinding(defs: readonly AnaDef[], f: Finding): RuleDef {
  const d = current(defs, f.rule);
  return { ...d, hide: (d.hide ?? []).filter((k) => k !== hideKey(f)) };
}
/** Every hidden finding of the rule shown again. */
export const showAllOf = (defs: readonly AnaDef[], rule: RuleId): RuleDef => {
  const { hide: _hide, ...rest } = current(defs, rule);
  return rest;
};
/** A whole number from `min` to the most a field takes, from the text of the box; null for anything else. */
export function numberOf(text: string, min: number): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text.trim());
  return n >= min && n <= FIELD_MAX ? n : null;
}
