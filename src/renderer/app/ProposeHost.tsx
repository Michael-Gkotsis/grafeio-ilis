// The host of «Πρόταση αλλαγής»: opens the dialog when a refused command asks for it (L3.4).
// Purpose: `ProposeHost` listens to `onPropose` (the toast button «Στείλε ως πρόταση…») and shows `ProposeDialog`.
// Does NOT: decide who can get a proposal (main sends `proposeTo`) or draw anything while no ask is open.
// Owner layer: renderer/app. Why: a feature may not be imported by shared/ or by the store; the app layer may.
// Covering test: test/levels-proposals-ui.test.ts.
import { useEffect, useState } from 'react';
import { ProposeDialog } from '../features/propose';
import { onPropose, type ProposeAsk } from '../shared/model';

/** Mount once inside the store of the page and the org provider (Shell does: a refused command is of that store). */
export function ProposeHost() {
  const [ask, setAsk] = useState<ProposeAsk | null>(null);
  useEffect(() => onPropose(setAsk), []);
  return ask ? <ProposeDialog ask={ask} onClose={() => setAsk(null)} /> : null;
}
