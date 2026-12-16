// Step 4 «Πίσω σελίδα» of the «Οδηγός ΗΚΑΙ»: which parts the back page has, the vehicles and the «Προβλέπονται».
//
// Purpose: `StepBack` (mockup A14) shows the card «Ενότητες της ΗΚΑΙ» of the ΗΚΑΙ screen (`HkaiSectionsCard`): the same
//   switches and the same saves; the back page on the right changes with them.
// Does NOT: hold state or save (the card does).
// Owner layer: renderer/pages/hkai. Why: PB.2a.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { HkaiSectionsCard } from '../HkaiSectionsCard';

/** The step. */
export function StepBack() {
  return (
    <div className="hkwiz__step">
      <HkaiSectionsCard />
    </div>
  );
}
