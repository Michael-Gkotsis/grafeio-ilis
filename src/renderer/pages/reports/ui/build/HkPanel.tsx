// Έντυπα › form page, «Στήλες» of a table that comes from the wizard «Νέα ΗΚΑΙ»: what it is, and the way back to the wizard.
//
// Purpose: `HkPanel` says «Από ΗΚΑΙ: <λέξη>», what the table is, and has «Άλλαξε στον οδηγό» in place of the column editor.
// Does NOT: change the columns, the rows or the numbers (they come from the definition when the paper is made, core/reports/hkResolve.ts).
// Owner layer: renderer/pages/reports. Why: PC.6d2 (Michael 15/12): a column editor or a grid would break the table
//   («Ο πίνακας ΗΚΑΙ άλλαξε στήλες»); to change it the user goes back to the wizard.
// Covering test: test/pc6d2-hk-panel.test.ts.
import type { HkTableDef } from '../../../../../core/hkai/hkTableDef';
import { fnShown } from '../../../../shared/lib/functions';
import { isShown } from '../../../../shared/lib/shown';
import { useNav, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { hkTitle, hkWhat } from '../../model/hkWords';

/** Props of `HkPanel`; `formId` = the form the wizard opens on (empty for a table 2, 3…: the wizard edits the first table only). */
export interface HkPanelProps {
  hk: HkTableDef;
  formId?: string;
}

/** The panel. */
export function HkPanel({ hk, formId }: HkPanelProps) {
  const nav = useNav();
  // the panel also draws with no store (its own test): then nothing is closed
  const st = useStore()?.state.settings ?? {};
  return (
    <div className="stack repana">
      <div className="reprows__txt">
        <b>{hkTitle(hk, st)}</b>
        <span>{hkWhat(hk, st)}</span>
      </div>
      <p className="note repana__note">
        {'Οι στήλες, οι γραμμές και οι αριθμοί βγαίνουν από ' +
          (fnShown(st, 'hkai') ? 'την ΗΚΑΙ της μέρας' : 'τα δεδομένα της μέρας') +
          ' του εντύπου.'}
      </p>
      {formId && isShown(st, 'hkai') && (
        <div>
          <Button variant="outline" size="sm" onClick={() => nav.go('hkai', { hknew: formId })}>
            Άλλαξε στον οδηγό
          </Button>
        </div>
      )}
    </div>
  );
}
