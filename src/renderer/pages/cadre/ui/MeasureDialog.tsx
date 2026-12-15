// The dialog «Νέο ευεργετικό μέτρο» / «Άλλαξε το μέτρο» (B14): a name, what it stops, how long, the warning, a reason.
// Purpose: `MeasureDialog` keeps the draft, shows the sentence of what the measure will do at the bottom (live) and saves with
//   the command `saveMeasure` (through `onSave`).
// Does NOT: write anything itself or hold a rule (model/measureDraft.ts, model/measuresView.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12, B14).
// Covering test: test/pa4-measures-screen.test.ts.
import { useState } from 'react';
import type { MeasureIn } from '../../../../core/commands/measureCmds';
import type { CadreService } from '../../../../core/model/cadreRecord';
import type { Measure } from '../../../../core/model/measures';
import { Alert, Button, Dialog, useDirty, Why } from '../../../shared/ui';
import {
  draftOf,
  draftProblem,
  lengthOfDraft,
  measureOfDraft,
  stopsOfDraft,
  type MeasureDraft,
} from '../model/measureDraft';
import { liveSentence, type SvcNames } from '../model/measuresView';
import { MeasureStopsFields } from './MeasureStopsFields';

/** Props of `MeasureDialog`. `measure` = the one to change; none = a new measure. */
export interface MeasureDialogProps {
  measure?: Measure;
  svcs: CadreService[];
  names: SvcNames;
  onSave: (m: MeasureIn) => Promise<boolean>;
  onClose: () => void;
}

/** The dialog. */
export function MeasureDialog({ measure, svcs, names, onSave, onClose }: MeasureDialogProps) {
  const [d, setD] = useState<MeasureDraft>(() => draftOf(measure));
  const dirty = useDirty(d);
  const set = <K extends keyof MeasureDraft>(k: K, v: MeasureDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const problem = draftProblem(d);
  const warn = Number(d.warn);
  const save = async () => {
    const m = measureOfDraft(d);
    if (m && (await onSave(m))) onClose();
  };
  return (
    <Dialog
      title={measure ? 'Μέτρο «' + measure.name + '»' : 'Νέο ευεργετικό μέτρο'}
      onClose={onClose}
      dirty={dirty && 'Δεν αποθηκεύτηκαν οι αλλαγές. Αν κλείσεις, χάνονται.'}
      footer={
        <>
          <Why text={problem} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!problem} why={problem} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="ms-name">
          Όνομα
        </label>
        <input id="ms-name" className="ui-input" value={d.name} onChange={(e) => set('name', e.target.value)} />
        <span className="field__help">Έτσι φαίνεται στη λίστα.</span>
      </div>
      <MeasureStopsFields d={d} set={set} svcs={svcs} />
      <div className="field">
        <span className="field__label">Πόσο κρατά</span>
        {(
          [
            ['none', 'Χωρίς λήξη'],
            ['until', 'Ως μια μέρα που λες (για κάθε στέλεχος)'],
            ['months', 'Για N μήνες από την αρχή'],
          ] as const
        ).map(([k, l]) => (
          <label key={k} className="check meas__tick">
            <input type="radio" name="ms-len" checked={d.len === k} onChange={() => set('len', k)} />
            <span>{k === 'months' ? 'Για' : l}</span>
            {k === 'months' && (
              <>
                <input
                  className="ui-input meas__num"
                  type="number"
                  min={1}
                  aria-label="Μήνες"
                  value={d.months}
                  onFocus={() => set('len', 'months')}
                  onChange={(e) => set('months', e.target.value)}
                />
                <span>μήνες από την αρχή</span>
              </>
            )}
          </label>
        ))}
      </div>
      {d.len !== 'none' && (
        <div className="field">
          <label className="field__label" htmlFor="ms-warn">
            Ειδοποίηση πριν λήξει
          </label>
          <span className="duty__row">
            <input
              id="ms-warn"
              className="ui-input meas__num"
              type="number"
              min={0}
              value={d.warn}
              onChange={(e) => set('warn', e.target.value)}
            />
            <span>μέρες, στις «Λήξεις»</span>
          </span>
        </div>
      )}
      <label className="check meas__tick">
        <input type="checkbox" checked={d.ask} onChange={(e) => set('ask', e.target.checked)} />
        <span>Να ζητά αιτία (π.χ. γνωμάτευση)</span>
      </label>
      <Alert tone="info">
        <span>{liveSentence(d.name, stopsOfDraft(d), lengthOfDraft(d), Number.isFinite(warn) ? warn : 14, names)}</span>
      </Alert>
    </Dialog>
  );
}
