// The link «Κανόνες» of a fill result: opens the dialog of the rules at «Οι νέοι στη δύναμη ξεκινούν από τον μέσο όρο».
// Purpose: `RULE_NEW_AVG` (the id of that rule in the dialog) and `openNewAvgRule`.
// Does NOT: draw the dialog (ui/RulesDialog.tsx) or change a rule.
// Owner layer: renderer/pages/guard. Why: PR 2.4 (P-261): the fill result says how many seats went to men with no duty yet
//   and points to the rule that evens it.
// Covering test: test/pr24-no-duty-until.test.ts.

/** The DOM id of the rule `newAvg` in `ui/RulesTab.tsx`. */
export const RULE_NEW_AVG = 'rule-newAvg';

/**
 * Opens the rules and brings the rule into view.
 * @param setRules shows the dialog (`useGuardBase.setRules`)
 */
export function openNewAvgRule(setRules: (open: boolean) => void): void {
  setRules(true);
  // the dialog draws on the next frame: scroll after it
  setTimeout(() => document.getElementById(RULE_NEW_AVG)?.scrollIntoView({ block: 'center' }), 60);
}
