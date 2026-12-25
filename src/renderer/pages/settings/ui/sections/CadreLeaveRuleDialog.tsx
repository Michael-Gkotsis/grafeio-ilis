// The window «Άλλαξε» of the rule of one cadre leave.
// Purpose: `CadreLeaveRuleDialog` has only the fields the kind uses; an empty box turns that check off.
// Does NOT: save (the card sends ONE `setSettings`).
// Owner layer: renderer/pages/settings.
// @decision Michael 23/12 (ΦΕΚ proposal 15).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import type { CadreLeaveRule, CadreRuleId } from '../../../../../core/model/cadreLeaveRule';
import type { Settings } from '../../../../../core/model/settings';
import { Button, Dialog, Switch } from '../../../../shared/ui';
import {
  BOOL_FIELDS,
  DAY_FIELDS,
  draftOf,
  FIELD_LABEL,
  NUM_FIELDS,
  ruleName,
  ruleOfDraft,
} from '../../model/cadreLeaveRulesView';

/** Props of `CadreLeaveRuleDialog`. */
export interface CadreLeaveRuleDialogProps {
  id: CadreRuleId;
  settings: Pick<Settings, 'cadreLeaveRules'>;
  onSave: (rule: CadreLeaveRule) => void;
  onClose: () => void;
}

export function CadreLeaveRuleDialog({ id, settings, onSave, onClose }: CadreLeaveRuleDialogProps) {
  const [d, setD] = useState(() => draftOf(settings, id));
  const res = ruleOfDraft(d);
  return (
    <Dialog
      title={'Κανόνας άδειας: ' + ruleName(id)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={() => res.ok && onSave(res.rule)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="stack lrules__form">
        {[...NUM_FIELDS, ...DAY_FIELDS].map(
          (k) =>
            d.text[k] !== undefined && (
              <div className="field lrules__num" key={k}>
                <label className="field__label" htmlFor={'clr-' + k}>
                  {FIELD_LABEL[k]}
                </label>
                <input
                  id={'clr-' + k}
                  className="ui-input"
                  inputMode={k === 'until' || k === 'carryUntil' ? 'text' : 'numeric'}
                  placeholder={k === 'carryUntil' ? 'όλη τη χρονιά' : 'χωρίς έλεγχο'}
                  value={d.text[k]}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setD({ ...d, text: { ...d.text, [k]: e.target.value } })
                  }
                />
              </div>
            ),
        )}
        {BOOL_FIELDS.map(
          (k) =>
            d.on[k] !== undefined && (
              <Switch
                key={k}
                checked={!!d.on[k]}
                onChange={(on) => setD({ ...d, on: { ...d.on, [k]: on } })}
                label={FIELD_LABEL[k]}
              >
                {FIELD_LABEL[k]}
              </Switch>
            ),
        )}
      </div>
    </Dialog>
  );
}
