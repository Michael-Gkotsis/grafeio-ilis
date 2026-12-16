// The choice «Ποιοι γράφονται» of the panel «ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ»: the officers inside the camp, or one line for each cadre service.
// Purpose: `OffSvc` shows the two options and, for the second, a tick box for each service of the cadre.
// Does NOT: save (the panel does) or decide the text (`hkOffLine` does).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14). Covering test: test/pc6c-parts-screen.test.ts.
import { dutyCfgOf } from '../../../../../core/cadre/dutyCfg';
import type { HkOffFmt } from '../../../../../core/model/hkaiSettings';
import { useStore } from '../../../../shared/model';
import { Segmented } from '../../../../shared/ui';

/** `mode` is the choice on the screen; `svc` of the draft is filled only by the ticks. */
export interface OffSvcProps {
  draft: HkOffFmt;
  mode: 'yp' | 'svc';
  onMode: (mode: 'yp' | 'svc') => void;
  onSvc: (svc: string[]) => void;
}

/** The two options and the tick boxes. With no cadre service the second option stays off and says why. */
export function OffSvc({ draft, mode, onMode, onSvc }: OffSvcProps) {
  const { state } = useStore();
  const services = dutyCfgOf(state.settings).groups.flatMap((g) => g.services);
  const ids = draft.svc ?? [];
  return (
    <div className="field">
      <span className="field__label">Ποιοι γράφονται</span>
      <Segmented
        value={mode}
        onChange={(v) => onMode(v === 'svc' && services.length ? 'svc' : 'yp')}
        items={[
          { value: 'yp', label: 'Όσοι έχουν υπηρεσία εντός στρατοπέδου' },
          { value: 'svc', label: 'Μία γραμμή για κάθε υπηρεσία στελέχους' },
        ]}
      />
      {!services.length && <p className="note">Δεν έχεις υπηρεσίες στελεχών.</p>}
      {mode === 'svc' && services.length > 0 && (
        <fieldset className="field hkback__svcs">
          <legend className="field__label">Υπηρεσίες</legend>
          {services.map((v) => (
            <label key={v.id} className="rule">
              <input
                type="checkbox"
                className="ui-check"
                aria-label={v.name}
                checked={ids.includes(v.id)}
                onChange={(e) => onSvc(e.target.checked ? [...ids, v.id] : ids.filter((x) => x !== v.id))}
              />
              <span>{v.name}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
