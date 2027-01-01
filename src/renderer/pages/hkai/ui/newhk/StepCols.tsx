// Step 2 «Ποιες στήλες έχει;» of the wizard «Νέα ΗΚΑΙ»: the strength, the states of the ΗΚΑΙ, the values of the app, the order.
//
// Purpose: `StepCols` (mockup C15) = three groups of ticks («Δύναμη», «Καταστάσεις της ΗΚΑΙ», «Τιμές της εφαρμογής») and the
//   list «Σειρά των στηλών» with ▲ ▼ and «✕». The picture of the paper grows with each tick.
// Does NOT: count or save; the values pick is `ColsValues`.
// Owner layer: renderer/pages/hkai. Why: PC.6d2.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { hkValueName } from '../../../../../core/hkai/hkValueCounts';
import { blocksOf } from '../../../../../core/model/settingsAccess';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { dropCol, hasState, moveCol, setTotal, stateChoices, toggleState } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';
import { ColsValues } from './ColsValues';
import { Tick } from './Tick';

/** «Σειρά των στηλών»: the columns as the user chose them, with ▲ ▼ and «✕». */
function Order({ m }: { m: NewHk }) {
  const { state } = useStore();
  const st = state.settings;
  const name = (i: number): string => {
    const c = m.draft.def.cols[i];
    if (c.k === 'state')
      return (
        stateChoices(state)
          .kol.concat(stateChoices(state).abs)
          .find((x) => x[0] === c.col)?.[1] || c.col
      );
    // an own field says its condition too: two columns of one field have the same heading
    const words = hkValueName(c.val, st, (id) => blocksOf(st).find((b) => b.id === id)?.name || id, state);
    return c.val.k === 'own' ? words : c.head || words;
  };
  const cols = m.draft.def.cols;
  if (!cols.length) return <p className="hknew__help">Δεν διάλεξες ακόμα στήλη.</p>;
  return (
    <ol className="hknew__order" aria-label="Σειρά των στηλών">
      {cols.map((c, i) => (
        <li key={c.k === 'state' ? 's:' + c.col : 'v:' + JSON.stringify(c.val)} className="hknew__orow">
          <span className="hknew__oname">{name(i)}</span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Πάνω: ' + name(i)}
            disabled={i === 0}
            onClick={() => m.edit((d) => moveCol(d, i, -1))}
          >
            ▲
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Κάτω: ' + name(i)}
            disabled={i === cols.length - 1}
            onClick={() => m.edit((d) => moveCol(d, i, 1))}
          >
            ▼
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Βγάλε: ' + name(i)}
            onClick={() => m.edit((d) => dropCol(d, i))}
          >
            ✕
          </Button>
        </li>
      ))}
    </ol>
  );
}

/** The step. */
export function StepCols({ m }: { m: NewHk }) {
  const { state } = useStore();
  const def = m.draft.def;
  const ch = stateChoices(state);
  const states = (title: string, list: [string, string][]) => (
    <div className="hknew__group">
      <b>{title}</b>
      {list.map(([k, label]) => (
        <Tick key={k} on={hasState(def, k)} label={label} onChange={() => m.edit((d) => toggleState(d, k))} />
      ))}
    </div>
  );
  return (
    <div className="hknew__step">
      <div className="hknew__group">
        <b>Δύναμη</b>
        <Tick
          on={!!def.totals.total}
          label="Σύνολο δύναμης"
          onChange={(on) => m.edit((d) => setTotal(d, 'total', on))}
        />
      </div>
      <b>Καταστάσεις της ΗΚΑΙ</b>
      {states('Κωλυόμενοι', ch.kol)}
      {states('Απόντες', ch.abs)}
      <ColsValues m={m} />
      <b>Σειρά των στηλών</b>
      <Order m={m} />
    </div>
  );
}
