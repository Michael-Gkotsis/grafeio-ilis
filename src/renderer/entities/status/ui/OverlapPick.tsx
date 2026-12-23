// «Επικάλυψη αδειών»: which of two overlapping leaves the grids show.
//
// Purpose: `OverlapPick`, the question «Στις μέρες …, ποια άδεια φαίνεται στα πλέγματα;» with one radio card per
//   choice.
// Does NOT: save the choice (the declare, fix and approve dialogs pass `top`; «Άλλαξε…» in «Άδειες» runs
//   `setLeaveTop`).
// Owner layer: renderer/entities/status. Why: Michael 28/11: the same question in «Δήλωση», «Διόρθωση…», the request
//   approval and «Άδειες».
// Covering test: test/proanaxorisi-overlap.test.ts.
import type { ReactNode } from 'react';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { useStore } from '../../../shared/model/store';

/** One choice of `OverlapPick`. */
export interface OverlapOpt {
  key: string;
  title: string;
  sub: string;
}
/** Props of `OverlapPick`. */
export interface OverlapPickProps {
  /** The overlapping days as shown, e.g. «03/12–07/12». */
  range: string;
  opts: OverlapOpt[];
  /** The key of the chosen option. */
  value: string;
  onChange: (key: string) => void;
  /** Show the help line under the choices (default yes). */
  note?: boolean;
  /** Another question line in place of «Στις μέρες …, ποια άδεια φαίνεται…» (PR 2.5: «Έχει ήδη Νοσοκομείο από …»). */
  label?: string;
  /** The radio group, when another question uses the same cards (the second penalty): its name, its label for a
   *  screen reader and what stands next to the question. */
  name?: string;
  aria?: string;
  extra?: ReactNode;
}

/** Both choices keep the soldier absent: only what the grids show changes. */
export function OverlapPick(props: OverlapPickProps) {
  const { range, opts, value, onChange, note = true, label, name = 'ovpick', aria = 'Επικάλυψη αδειών', extra } = props;
  const { state } = useStore();
  // «δεν μπαίνει σε υπηρεσία ή έξοδο»: only the open functions are named
  const stays = joinWords(
    [fnShown(state.settings, 'guard') && 'υπηρεσία', fnShown(state.settings, 'outs') && 'έξοδο'],
    'ή',
  );
  return (
    <div className="field overlap-pick" role="radiogroup" aria-label={aria}>
      <span className="field__label">
        {label ?? 'Στις μέρες ' + range + ', ποια άδεια φαίνεται στα πλέγματα;'}
        {extra && <> {extra}</>}
      </span>
      {opts.map((o) => (
        <label key={o.key} className={'overlap-pick__opt' + (value === o.key ? ' overlap-pick__opt--on' : '')}>
          <input
            type="radio"
            className="ui-check"
            name={name}
            checked={value === o.key}
            onChange={() => onChange(o.key)}
          />
          <span>
            <b>{o.title}</b>
            <small>{o.sub}</small>
          </span>
        </label>
      ))}
      {note && (
        <span className="field__help">
          {(stays ? 'Και με τις δύο επιλογές δεν μπαίνει σε ' + stays + ' σε καμία από τις μέρες. ' : '') +
            'Αλλάζεις την επιλογή αργότερα από τις Άδειες.'}
        </span>
      )}
    </div>
  );
}
