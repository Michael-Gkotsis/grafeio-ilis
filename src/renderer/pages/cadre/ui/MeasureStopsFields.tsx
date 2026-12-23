// The part «Τι σταματά» of the dialog «Νέο ευεργετικό μέτρο» (B14): nine tick boxes, some with a choice.
// Purpose: `MeasureStopsFields` draws «Όλες τις υπηρεσίες», «Όλες εκτός από…», «24ωρες», «τελειώνουν μετά τις ΩΩ:ΛΛ»,
//   «Κάποιες μέρες», «Τις αργίες» and the three night rules (ΦΕΚ, Michael 23/12).
// Does NOT: hold the draft (the dialog does) or check it (model/measureDraft.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12, B14); split from the dialog to keep it short.
// Covering test: test/pa4-measures-screen.test.ts.
import { DOW_FULL } from '../../../../core/lib/dates';
import { DOW_INI, DOW_ORDER } from '../../../../core/cadre/dutyEligible';
import type { CadreService } from '../../../../core/model/cadreRecord';
import { TimeField } from '../../../shared/ui';
import type { MeasureDraft } from '../model/measureDraft';

/** Props of `MeasureStopsFields`. */
export interface MeasureStopsFieldsProps {
  d: MeasureDraft;
  set: <K extends keyof MeasureDraft>(k: K, v: MeasureDraft[K]) => void;
  svcs: CadreService[];
}

const toggle = <T,>(a: T[], v: T): T[] => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);

/** The tick boxes. */
export function MeasureStopsFields({ d, set, svcs }: MeasureStopsFieldsProps) {
  const box = (
    k: 'all' | 'except' | 'h24' | 'ends' | 'dows' | 'holidays' | 'night' | 'nightMaxOn' | 'pairNight',
    label: string,
  ) => (
    <label className="check meas__tick">
      <input type="checkbox" checked={d[k]} onChange={(e) => set(k, e.target.checked)} />
      <span>{label}</span>
    </label>
  );
  return (
    <div className="field">
      <span className="field__label">Τι σταματά (διάλεξε ένα ή περισσότερα)</span>
      {box('all', 'Όλες τις υπηρεσίες (καμία υπηρεσία)')}
      {box('except', 'Όλες εκτός από:')}
      {d.except && (
        <div className="duty__chips">
          {svcs.length ? (
            svcs.map((v) => (
              <button
                key={v.id}
                type="button"
                className="ui-chip"
                aria-pressed={d.exceptSvc.includes(v.id)}
                onClick={() => set('exceptSvc', toggle(d.exceptSvc, v.id))}
              >
                {v.short} · {v.name}
              </button>
            ))
          ) : (
            <span className="muted">Δεν υπάρχουν υπηρεσίες στελεχών.</span>
          )}
        </div>
      )}
      {box('h24', 'Τις 24ωρες υπηρεσίες')}
      {box('ends', 'Υπηρεσίες που τελειώνουν μετά τις:')}
      {d.ends && <TimeField id="ms-ends" label="Ώρα" value={d.endsAt} onChange={(v) => set('endsAt', v)} />}
      {box('dows', 'Κάποιες μέρες:')}
      {d.dows && (
        <div className="duty__chips">
          {DOW_ORDER.map((w) => (
            <button
              key={w}
              type="button"
              className="ui-chip duty__dow"
              aria-pressed={d.days.includes(w)}
              aria-label={DOW_FULL[w]}
              onClick={() => set('days', toggle(d.days, w))}
            >
              {DOW_INI[w]}
            </button>
          ))}
        </div>
      )}
      {box('holidays', 'Τις αργίες')}
      {box('night', 'Νυχτερινές (22:00–06:00)')}
      {box('nightMaxOn', 'Ως … νυχτερινές τον μήνα')}
      {d.nightMaxOn && (
        <input
          className="ui-input meas__num"
          type="number"
          min="1"
          max="31"
          aria-label="Πόσες νυχτερινές τον μήνα"
          value={d.nightMax}
          onChange={(e) => set('nightMax', e.target.value)}
        />
      )}
      {box('pairNight', 'Όχι την ίδια νύχτα με τον/τη σύζυγο')}
    </div>
  );
}
