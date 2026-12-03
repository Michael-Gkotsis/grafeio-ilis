// The question «Αιτία» when a duty has ⚠.
// Purpose: `DutyWhyDialog` lists the ⚠ reasons and asks for a cause; with one the duty is written anyway.
// Does NOT: write anything itself (it calls `onSave`) and never blocks: a cause is all it asks.
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts WhyDialog, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useState } from 'react';
import { dm, dmy } from '../../../../shared/dates';
import { rankTxt } from '../../../../shared/ranks';
import { Alert, Button, Dialog, Why, useDirty } from '../../../shared/ui';
import type { DutyAsk } from '../model/useDutyWrite';

/** Props of `DutyWhyDialog`. */
export interface DutyWhyDialogProps {
  ask: DutyAsk;
  onClose: () => void;
  onSave: (why: string) => void;
}

/** The dialog. */
export function DutyWhyDialog({ ask, onClose, onSave }: DutyWhyDialogProps) {
  const [why, setWhy] = useState('');
  const dirty = useDirty(why);
  const ds = ask.days;
  return (
    <Dialog
      title={'Υπηρεσία ' + ask.svc.short + ': ' + rankTxt(ask.c) + ' ' + ask.c.last}
      onClose={onClose}
      dirty={dirty && 'Δεν αποθηκεύτηκε η υπηρεσία. Αν κλείσεις, χάνεται.'}
      footer={
        <>
          <Why text={!why.trim() && 'Λείπει: Αιτία'} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!why.trim()} why="Λείπει: Αιτία" onClick={() => onSave(why.trim())}>
            Βάλ' το παρά τα ⚠
          </Button>
        </>
      }
    >
      <Alert tone="warn">
        <span>
          {ds.length === 1 ? dmy(ds[0]) : dm(ds[0]) + '–' + dm(ds[ds.length - 1]) + ' (' + ds.length + ' μέρες)'}:{' '}
          {ask.reasons.map((r) => (
            <span key={r.text} style={{ display: 'block' }}>
              ⚠ {r.text}
            </span>
          ))}
        </span>
      </Alert>
      <div className="field">
        <label className="field__label" htmlFor="cd-why">
          Αιτία *
        </label>
        <input
          id="cd-why"
          className="ui-input"
          data-autofocus=""
          placeholder="π.χ. αλλαγή με συνάδελφο, εντολή Ταξιαρχίας"
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
        <span className="field__help">
          Γράφεται στο Ιστορικό και φαίνεται στο κελί. Δεν σταματά ποτέ: αν χρειάζεται, μπαίνει.
        </span>
      </div>
    </Dialog>
  );
}
