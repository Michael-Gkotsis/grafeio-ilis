// «Χώρισε τον χρόνο» of the tab «Περίοδος»: the size of the step, and the column that is split.
//
// Purpose: `TimeSplit`: a table of days chooses the size of its rows; any other table gets steps as columns.
// Does NOT: decide what can be split (model/timeSplit.ts asks the engine).
// Owner layer: renderer/pages/tableview.
// Why: one place for the time of a table, under its period.
// Covering test: test/tableview-time-screen.test.ts.
import type { TimeStep } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { Segmented, Select, type TabItem } from '../../../../shared/ui';
import { setSplit, splitOffer, STEP_LABELS, STEPS, type SplitOffer } from '../../model/timeSplit';
import type { TableviewModel } from '../../model/useTableview';

/** A table of days: the step is the size of its rows. */
function RowStep({ m }: { m: TableviewModel }) {
  const row = m.def.row;
  if (row.by !== 'day') return null;
  return (
    <Segmented<TimeStep>
      small
      label="Χώρισε τον χρόνο"
      value={row.step ?? 'day'}
      onChange={(step) => m.setup.setRow(step === 'day' ? { by: 'day' } : { by: 'day', step })}
      items={STEPS.map((step) => ({ value: step, label: STEP_LABELS[step] }))}
    />
  );
}

/** The closed steps, each with its reason; one reason once. */
const reasons = (offer: SplitOffer): string =>
  offer.closed || [...new Set(STEPS.map((s) => offer.off[s]).filter(Boolean))].join(' · ');

function ColumnSteps({ m }: { m: TableviewModel }) {
  const { state, today } = useStore();
  const offer = splitOffer(state, m.def, m.allOffices, today);
  const value = m.def.split?.step ?? '';
  const items: TabItem<TimeStep | ''>[] = [
    { value: '', label: 'Όχι' },
    ...STEPS.map((step) => ({
      value: step,
      label: STEP_LABELS[step],
      off: !!(offer.closed || offer.off[step]),
    })),
  ];
  const say = reasons(offer);
  return (
    <>
      <Segmented<TimeStep | ''>
        small
        label="Χώρισε τον χρόνο"
        value={value}
        onChange={(step) => m.setup.change((d) => setSplit(d, step || null, offer.col))}
        items={items}
      />
      {say && <p className="tv__note">{say}</p>}
      {value && offer.choices.length > 1 && (
        <>
          <h3 className="tv__lbl">Ποια στήλη</h3>
          <Select
            aria-label="Ποια στήλη"
            value={offer.col}
            onChange={(e) => {
              const col = e.target.value;
              m.setup.change((d) => setSplit(d, value, col));
            }}
          >
            {offer.choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </>
      )}
    </>
  );
}

/** The part under «Ή από – έως». */
export function TimeSplit({ m }: { m: TableviewModel }) {
  return (
    <>
      <h3 className="tv__lbl">Χώρισε τον χρόνο</h3>
      {m.def.row.by === 'day' ? <RowStep m={m} /> : <ColumnSteps m={m} />}
    </>
  );
}
