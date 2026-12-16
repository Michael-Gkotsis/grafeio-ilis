// The seat of the words and the form of the hours of a «Κείμενο» cell on the screen «Χάρτης…» (PC.2, mockup C5).
//
// Purpose: `HoursField` shows «Θέση», «Πώς γράφονται οι ώρες» (the ready forms with the shifts of the seat as example, the one
//   that looks like the old text of the cell first, and «Δική σου μορφή…») and the choice of the shifts of the day.
// Does NOT: hold the state (model/useHours.ts) or make the text.
// Owner layer: renderer/features/cell-map.
// Why: a text cell on a seat row may say the shifts of the seat. The paper then follows the service when its shifts change.
// Covering test: test/pc2-screen.test.ts.
import {
  DEFAULT_HOURS,
  OWN_HOURS,
  OWN_SEP,
  formatShifts,
  isOwnHours,
  orderedForms,
} from '../../../../core/excel-in/cellMapHours';
import { seatFacts, seatShifts } from '../../../../core/excel-in/cellMapSeatWords';
import type { Phase } from '../../../../core/model/duty';
import { dutyStartOf } from '../../../../core/model/settingsAccess';
import { useStore } from '../../../shared/model';
import { Select, Switch, type ValueEvent } from '../../../shared/ui';
import type { Hours } from '../model/useHours';

const OWN = '__own';

/** Props of `HoursField`. */
export interface HoursFieldProps {
  hours: Hours;
  set: (patch: Partial<Hours>) => void;
  phase: Phase;
  /** The seats of the services, for «Θέση». */
  seats: { k: string; label: string }[];
  /** The text of the cell in the file: the form that looks like it comes first. */
  oldText: string;
  /** The text has `{hours}`: the form of the hours is asked. */
  showHours: boolean;
}

/** The field. */
export function HoursField({ hours, set, phase, seats, oldText, showHours }: HoursFieldProps) {
  const { state } = useStore();
  const facts = hours.k ? seatFacts(state.settings, phase, hours.k) : null;
  const shifts = facts ? seatShifts(facts, state.settings, hours.hn) : [];
  const own = isOwnHours(hours.hf);
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-hseat">
          Θέση
        </label>
        <Select
          id="cm-hseat"
          className="ui-input"
          value={hours.k}
          onChange={(e: ValueEvent) => set({ k: e.target.value })}
        >
          <option value="">Διάλεξε θέση</option>
          {seats.map((seat) => (
            <option key={seat.k} value={seat.k}>
              {seat.label}
            </option>
          ))}
        </Select>
      </div>
      {showHours && (
        <div className="field">
          <label className="field__label" htmlFor="cm-hform">
            Πώς γράφονται οι ώρες
          </label>
          <Select
            id="cm-hform"
            className="ui-input"
            value={own ? OWN : hours.hf}
            onChange={(e: ValueEvent) => set({ hf: e.target.value === OWN ? OWN_HOURS : e.target.value })}
          >
            {orderedForms(oldText).map((form) => (
              <option key={form.id} value={form.id}>
                {formatShifts(shifts, form.id) || form.label}
                {form.same ? '  (σαν το κείμενο του εντύπου)' : ''}
              </option>
            ))}
            <option value={OWN}>Δική σου μορφή…</option>
          </Select>
          {own && (
            <div className="cmap__own">
              <input
                className="ui-input"
                aria-label="Μορφή μιας βάρδιας"
                placeholder={OWN_HOURS}
                value={hours.hf}
                onChange={(e) => set({ hf: e.target.value || DEFAULT_HOURS })}
              />
              <input
                className="ui-input"
                aria-label="Ανάμεσα στις βάρδιες"
                placeholder={OWN_SEP}
                value={hours.hs}
                onChange={(e) => set({ hs: e.target.value })}
              />
            </div>
          )}
          <Switch
            checked={hours.hn}
            onChange={(on: boolean) => set({ hn: on })}
            label={'Μόνο οι βάρδιες που αρχίζουν σήμερα ως αύριο ' + dutyStartOf(state.settings)}
          />
        </div>
      )}
    </div>
  );
}
