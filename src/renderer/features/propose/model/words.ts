// The words and rules of «Πρόταση αλλαγής» (L3.4): pure, so a test reads them with no screen.
//
// Purpose: `proposeTitle`, `proposeIntro`, `sendLabel`, `whyProblem`, `proposeCmd` (the command `propose` the dialog sends).
// Does NOT: send (ui/ProposeDialog.tsx) or know the desks (the caller gives ids and names).
// Owner layer: renderer/features/propose.
// Covering test: test/levels-proposals-ui.test.ts.
import { deskNoun } from '../../../../core/org/officeWord';
import type { Command } from '../../../../shared/commands';
import type { ProposeAsk } from '../../../shared/model';

/** The title of the dialog. */
export const proposeTitle = 'Πρόταση αλλαγής';

/** What main said, and what the button does. */
export const proposeIntro = (ask: ProposeAsk): string =>
  `${ask.error} Μπορείς να στείλεις την ίδια αλλαγή στο ${deskNoun(ask.to.name)}. Αν πει «Ναι», γίνεται στα δικά του στοιχεία.`;

/** The label of the main button. */
export const sendLabel = (ask: ProposeAsk): string => `Στείλε στο ${deskNoun(ask.to.name)}`;

/** Why the button is closed, or null when it may send. */
export const whyProblem = (why: string): string | null => (why.trim() ? null : 'Γράψε γιατί το ζητάς');

/** The command `propose` for this ask, from the desk of this PC (`from`, `fromName`) and the reason. */
export const proposeCmd = (ask: ProposeAsk, why: string, from: { id: string; name: string }): Command => ({
  t: 'propose',
  cmd: ask.cmd,
  why: why.trim(),
  from: from.id,
  fromName: from.name,
  to: ask.to.id,
  toName: ask.to.name,
});
