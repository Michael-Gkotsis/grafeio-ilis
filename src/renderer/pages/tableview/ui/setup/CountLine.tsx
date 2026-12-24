// «Μετράνε Στρατιώτες | Στελέχη | Όλοι» at the top of «Τι», and the line of the columns a choice took out.
//
// Purpose: `CountLine`. A table that cannot choose has the control closed with the reason as tip; the guide leaves
//   it out. A unit that uses only soldiers or only cadre has no control.
// Does NOT: say which columns can count the cadre (core/tableview/count.ts) or change them (model/countEdit.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-guide.test.ts.
import { useState } from 'react';
import { type CountWho, countWhy } from '../../../../../core/tableview';
import { sidesOf } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { setCount } from '../../model/countEdit';
import { colOf } from '../../model/edit';
import type { Hand } from '../../model/hand';
import { COUNT_WORDS } from '../../model/countWords';

const CHOICES: (CountWho | undefined)[] = [undefined, 'cadre', 'all'];

/** The control. */
export function CountLine({ hand }: { hand: Hand }) {
  const { state } = useStore();
  const [gone, setGone] = useState<{ cols: string; names: string[] } | null>(null);
  const why = countWhy(hand.def);
  if (sidesOf(state.settings) !== 'all' || (why && hand.guide)) return null;
  const pick = (count: CountWho | undefined) => {
    if (why || hand.def.count === count) return;
    const next = setCount(state, hand.def, count);
    const out = hand.def.cols.filter((id) => !next.cols.includes(id));
    setGone({ cols: next.cols.join(), names: out.map((id) => colOf(state, hand.def, id)?.name ?? id) });
    hand.change((d) => setCount(state, d, count));
  };
  return (
    <>
      <fieldset className="tv__where tv__counted" aria-label="Μετράνε">
        <span>Μετράνε</span>
        {CHOICES.map((c) => (
          <button
            key={c ?? 'men'}
            type="button"
            className="tv__pick"
            aria-pressed={hand.def.count === c}
            aria-disabled={why ? true : undefined}
            data-tip={why ?? undefined}
            onClick={() => pick(c)}
          >
            {COUNT_WORDS[c ?? 'soldiers']}
          </button>
        ))}
      </fieldset>
      {gone && gone.names.length > 0 && gone.cols === hand.def.cols.join() && (
        <p className="tv__note">Βγήκαν: {gone.names.join(', ')}</p>
      )}
    </>
  );
}
