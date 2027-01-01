// «Στήλες…»: which own fields show as columns of a list, on this PC.
//
// Purpose: `OwnColsDialog`: a tick for each visible field, at most `OWN_COLS_MAX`, kept with «Αποθήκευση».
// Does NOT: change data, papers or the Excel of the list.
// Owner layer: renderer/features/own-find. Why: opened from the menu of Στρατιώτες and of Στελέχη.
// Covering test: test/own-fields-find-ui.test.ts.
import { useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { OWN_COLS_MAX } from '../../../shared/lib/ownColPrefs';
import { Button, Dialog } from '../../../shared/ui';
import './ownCols.css';

export interface OwnColsDialogProps {
  /** The visible fields of this side. */
  fields: OwnField[];
  /** The ids shown now. */
  shown: string[];
  onSave: (ids: string[]) => void;
  onClose: () => void;
}

export function OwnColsDialog({ fields, shown, onSave, onClose }: OwnColsDialogProps) {
  const [ids, setIds] = useState(shown);
  const full = ids.length >= OWN_COLS_MAX;
  const flip = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <Dialog
      title="Στήλες"
      description={`Ως ${OWN_COLS_MAX} δικά σου πεδία ως στήλες της λίστας.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            onClick={() => {
              onSave(ids);
              onClose();
            }}
          >
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="owncols">
        {fields.map((f) => (
          <label key={f.id} className="owncols__row">
            <input
              type="checkbox"
              className="ui-check"
              checked={ids.includes(f.id)}
              disabled={full && !ids.includes(f.id)}
              onChange={() => flip(f.id)}
            />
            <span>{f.name}</span>
          </label>
        ))}
      </div>
    </Dialog>
  );
}
