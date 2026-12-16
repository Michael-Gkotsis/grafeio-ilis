// The toast button «Στείλε ως πρόταση…» of a refused or cut command (L3.4).
//
// Purpose: `proposeActions` gives the toast actions for a command result that carries `proposeTo`, or none.
// Does NOT: open the dialog itself (it asks through `askPropose`, the host in app/ProposeHost.tsx listens).
// Owner layer: renderer/app. Why: kept out of useStoreValue.tsx.
// Covering test: test/levels-proposals-ui.test.ts.
import type { Command } from '../../shared/commands';
import type { ToastAction } from '../shared/ui';
import { askPropose } from '../shared/model';

/** The button for a command that main refused or cut, or [] when no desk can take it. */
export function proposeActions(
  cmd: Command,
  text: string,
  to: { id: string; name: string } | undefined,
): ToastAction[] {
  if (!to) return [];
  return [{ label: 'Στείλε ως πρόταση…', fn: () => askPropose({ cmd, error: text, to }) }];
}
