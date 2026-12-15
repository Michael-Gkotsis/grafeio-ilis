// «Βοήθεια στα πεδία» (PE.5): the pure rule of the pref.
// Purpose: the three choices «Με «?»» / «Μόνο με το ποντίκι» / «Κλειστή», how a saved pref is read, the words of the row.
// Does NOT: touch the window, localStorage or React (prefs.ts applies it as the attribute `data-tips`; the CSS draws the «?»;
//   shared/ui/tips.ts reads the same attribute to show or skip a field tip).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so `tips` is an OPTIONAL field;
//   a prefs object without it reads as `q` (@decision Michael 15/12, mockup C20).
// Covering test: test/pe5-tips.test.ts.

/** `q` = a «?» after the label and the tip on hover or F1; `hover` = no «?», the tip on hover or F1; `off` = nothing (F1 = the guide). */
export type Tips = 'q' | 'hover' | 'off';

/** The words of the three choices in Ρυθμίσεις › Εμφάνιση. */
export const TIPS_LABEL: Record<Tips, string> = { q: 'Με «?»', hover: 'Μόνο με το ποντίκι', off: 'Κλειστή' };

/** Title and help line of the row in Ρυθμίσεις › Εμφάνιση. */
export const TIPS_ROW = { title: 'Βοήθεια στα πεδία', help: 'Μια σύντομη εξήγηση δίπλα σε κάθε πεδίο.' };

/** The saved mode; a missing or unknown value is `q`. */
export function tipsOf(p: { tips?: string }): Tips {
  return p.tips === 'hover' || p.tips === 'off' ? p.tips : 'q';
}
