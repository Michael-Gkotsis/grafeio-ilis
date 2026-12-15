// Width of the side windows (PE.6): the pure rule.
// Purpose: the two choices «Στενό» / «Φαρδύ» of the side cards (soldier, cadre, weapon), how a saved pref is read, the words.
// Does NOT: touch the window, localStorage or React (prefs.ts applies it as the attribute `data-dock`; the CSS sets `--dock-w`).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so `dock` is an OPTIONAL field;
//   a prefs object without it reads as «Φαρδύ» (@decision Michael 15/12, mockup C21).
// Covering test: test/pe6-dock.test.ts.

/** `narrow` = 420 px (before PE.6), `wide` = 560 px (the new default). The pixels are in tokens.css / base.css, `--dock-w`. */
export type Dock = 'narrow' | 'wide';

/** The words of the two choices in Ρυθμίσεις › Εμφάνιση. */
export const DOCK_LABEL: Record<Dock, string> = { narrow: 'Στενό', wide: 'Φαρδύ' };

/** The saved width; a missing or unknown value is `wide`. */
export function dockOf(p: { dock?: string }): Dock {
  return p.dock === 'narrow' ? 'narrow' : 'wide';
}
