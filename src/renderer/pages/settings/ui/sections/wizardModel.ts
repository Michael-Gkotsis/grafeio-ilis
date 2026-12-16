// The model every step of the «Νέα ΕΣΣΟ» wizard reads.
// Purpose: the type `WizardModel` = what `useNewEsso` returns. Does NOT: hold code. Owner layer: renderer/pages/settings.
// Why: the steps import it from here, so NewEssoSteps.tsx (which draws the fast table) and NewEssoFast.tsx do not import each other.
// Covering test: test/pb4-esso-wizard-ui.test.ts.
import type { useNewEsso } from '../../model/useNewEsso';

export type WizardModel = ReturnType<typeof useNewEsso>;
