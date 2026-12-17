// The switch «Οργανική / ΕΣΣΟ / Όλοι» (PD.2b, Michael 15/12, mockup A27).
// Purpose: `EssoSplit` draws the three buttons of a unit that hosts a ΕΣΣΟ; a split-aware screen puts it near its head.
// Does NOT: hold state or filter rows (`useEssoSplit` and each screen do); draws nothing when the unit has no guests.
// Owner layer: renderer/features/esso-split. Why: one look for the four screens, the shared `Segmented` group.
// Covering test: test/pd2b-split-screen.test.ts.
import { splitButtons, type SplitVal } from '../../../../core/esso/guestSplit';
import { Segmented } from '../../../shared/ui';
import type { EssoSplitState } from '../model/useEssoSplit';

/** Props of `EssoSplit`. */
export interface EssoSplitProps {
  /** The state of `useEssoSplit`. */
  E: EssoSplitState;
  /** A short line next to the switch while a group is chosen (e.g. «το χαρτί έχει όλους»). */
  note?: string;
}

/** The switch, or nothing when `E.split` is null. */
export function EssoSplit({ E, note }: EssoSplitProps) {
  if (!E.split) return null;
  const items = splitButtons(E.split).map(([value, label]) => ({ value, label }));
  return (
    <div className="esplit">
      <Segmented<SplitVal> value={E.val} onChange={E.pick} items={items} label="Ποιοι" small />
      {note && <span className="esplit__note">{note}</span>}
    </div>
  );
}
