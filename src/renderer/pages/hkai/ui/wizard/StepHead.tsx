// Step 3 «Κεφαλίδα και υπογραφές» of the «Οδηγός ΗΚΑΙ»: the 2 header lines, the header of the document, the signatures.
//
// Purpose: `StepHead` (mockup A13): `HkHeadCard` (the 2 lines, same command as the ΗΚΑΙ screen), the document header
//   picker (`HeadPick`, for the preview of this visit) and `SigEditor` for the ΗΚΑΙ form with its own save.
// Does NOT: save the header (the card does) or change the signatures of another form.
// Owner layer: renderer/pages/hkai. Why: PB.2a.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import type { ReactNode } from 'react';
import { HkHeadCard } from '../../../../features/hk-rows';
import { SigEditor } from '../../../../features/sigs-edit';
import { HK } from '../../../../../shared/unit';
import { Button, Card } from '../../../../shared/ui';
import type { HkSigs } from '../../model/useHkSigs';

/**
 * The step; `headPick` is the picker made by `useHeadPick('hkai')` in the dialog (its choice is shown on the paper);
 * `sg` = the signatures, held by the dialog so a change is saved when the user goes to another step.
 */
export function StepHead({ headPick, sg }: { headPick: ReactNode; sg: HkSigs }) {
  return (
    <div className="hkwiz__step">
      <HkHeadCard />
      {headPick && <div className="hkwiz__pick">{headPick}</div>}
      <Card title={'Υπογραφές της ' + HK()}>
        <SigEditor value={sg.list} onChange={sg.setList} id="hkwiz-sg" />
        {sg.changed && (
          <div className="toolbar">
            <Button size="sm" onClick={sg.save}>
              Αποθήκευση
            </Button>
            <Button size="sm" variant="ghost" onClick={sg.reset}>
              Άκυρο
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
