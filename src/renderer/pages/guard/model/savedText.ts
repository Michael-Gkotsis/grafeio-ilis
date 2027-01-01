// The message after «Αποθήκευση» of the rules dialog: it names the part that changed (P-018).
// Purpose: `savedText` says «ο κύκλος ξεκινά στις 13:00» when the cycle start changed, the rules line when a rule changed
//   and «οι ώρες εξόδου της εβδομάδας» when the week table changed.
// Does NOT: save anything or read the store.
// Owner layer: renderer/pages/guard (pure). Why: a change of the cycle start used to toast the rest rule only.
// Covering test: test/pr217-rules-toast.test.ts.
import type { RulesDraft } from './rulesView';
import type { WeekDraft } from './weekRules';

/** The three parts of the dialog. */
export interface RulesParts {
  r: RulesDraft;
  ds: string;
  wk: WeekDraft;
}

/**
 * The text of the toast.
 * @param before what the dialog opened with (`undefined` = unknown: the whole rules line is said)
 * @param after what is saved (`ds` already as `HH:MM`)
 * @param rulesTxt the line of the rules (`RULE_TXT`)
 * @param weights true when the weight of a service changed
 */
export function savedText(
  before: RulesParts | undefined,
  after: RulesParts,
  rulesTxt: string,
  weights = false,
): string {
  if (!before) return 'Οι κανόνες άλλαξαν: ' + rulesTxt;
  const hour = before.ds !== after.ds;
  const rules = JSON.stringify(before.r) !== JSON.stringify(after.r);
  const week = JSON.stringify(before.wk) !== JSON.stringify(after.wk);
  const parts = [
    hour ? 'ο κύκλος ξεκινά στις ' + after.ds : '',
    rules ? rulesTxt : '',
    week ? 'άλλαξαν οι ώρες εξόδου της εβδομάδας' : '',
    weights ? 'άλλαξαν οι βαριές υπηρεσίες' : '',
  ].filter(Boolean);
  return parts.length ? 'Άλλαξε: ' + parts.join(' · ') : 'Οι κανόνες μένουν όπως ήταν: ' + rulesTxt;
}
