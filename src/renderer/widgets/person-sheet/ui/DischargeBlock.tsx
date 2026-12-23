// The block «Θητεία και απόλυση» of the soldier card (G2 part 5, mockup 6): Κατάταξη, Θητεία, the exact Απόλυση and why.
// Purpose: `DischargeBlock` draws `dischargeBlock` and the one button «Άλλαξε» that opens `ServeDialog`.
// Does NOT: count days (core/leaves) or save (the window runs ONE `updatePerson`). In a read-only office it shows the numbers only.
// Owner layer: renderer/widgets/person-sheet. Why: Michael 17/12: the clerk sees the day and the reason without a calculator.
// Covering test: test/leave-discharge-ui.test.ts.
import { useMemo, useState } from 'react';
import type { Person } from '../../../../shared/domain';
import { FekLink, Writable, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { dischargeBlock } from '../model/dischargeBlock';
import { ServeDialog } from './ServeDialog';

/** One row: the label and its words. */
const row = (label: string, text: string) => (
  <div className="lvb__row" key={label}>
    <dt>{label}</dt>
    <dd>{text || '—'}</dd>
  </div>
);

/** The block; the words are made once for a state and a day (`useMemo`). */
export function DischargeBlock({ p }: { p: Person }) {
  const { state, today } = useStore();
  const [open, setOpen] = useState(false);
  const d = useMemo(
    () => dischargeBlock(state, p, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.statuses, state.settings, p, today],
  );
  return (
    <section className="lvb" aria-label="Θητεία και απόλυση">
      <h4 className="lvb__title">
        Θητεία και απόλυση <FekLink id="discharge" />
      </h4>
      <dl className="lvb__list">
        {row('Κατάταξη', d.enlist)}
        {d.serve && row('Θητεία', d.serve)}
        {d.day ? (
          <div className="lvb__row">
            <dt>Απόλυση</dt>
            <dd>
              {d.day.text} · {d.day.left}
              {d.day.why.map((w) => (
                <span className="lvb__why" key={w}>
                  {w}
                </span>
              ))}
            </dd>
          </div>
        ) : (
          row(d.none ? 'Απόλυση' : 'Απόλυση περίπου', d.none || d.approx)
        )}
      </dl>
      <Writable>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Άλλαξε
        </Button>
      </Writable>
      {open && <ServeDialog p={p} onClose={() => setOpen(false)} />}
    </section>
  );
}
