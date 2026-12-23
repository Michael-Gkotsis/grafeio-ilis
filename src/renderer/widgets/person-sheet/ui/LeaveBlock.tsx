// The block «Άδειες» of the soldier card (G1 part 3, mockup 4): what he took, what is left, the ΤΑΠ due and his own fields.
// Purpose: `LeaveBlock` draws `leaveBlock` (a row with a bar for each kind, the common limit, the field lines) and the one
//   button «Άλλαξε» that opens `LeaveFieldsDialog`.
// Does NOT: count days (core/leaves) or save (the window runs ONE `updatePerson`). In a read-only office it shows numbers only.
// Owner layer: renderer/widgets/person-sheet. Why: Michael 17/12: the clerk sees the balance without opening a list.
// Covering test: test/leave-balance-ui.test.ts.
import { useMemo, useState } from 'react';
import { setRuleId } from '../../../../core/fek/rules';
import { leaveSetOf } from '../../../../core/leaves/sets';
import type { Person } from '../../../../shared/domain';
import { FekLink, Writable, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { leaveBlock, type LeaveRow } from '../model/leaveBlock';
import { LeaveFieldsDialog } from './LeaveFieldsDialog';

/** One row of the kv list: the kind, its sentence and the bar. */
const row = (r: LeaveRow) => (
  <div className="lvb__row" key={r.key}>
    <dt>{r.name}</dt>
    <dd>
      {r.text}
      {r.share !== null && (
        <span className="lvb__bar" role="presentation">
          <i style={{ '--lvb-share': String(r.share) } as never} />
        </span>
      )}
    </dd>
  </div>
);

/** The block; the numbers are made once for a state and a day (`useMemo`). */
export function LeaveBlock({ p }: { p: Person }) {
  const { state, today } = useStore();
  const [open, setOpen] = useState(false);
  const d = useMemo(() => leaveBlock(state, p, today), [state.statuses, state.settings, p, today]);
  return (
    <section className="lvb" aria-label="Άδειες">
      <h4 className="lvb__title">
        Άδειες <FekLink id={setRuleId(leaveSetOf(p, state.settings.lists))} />
      </h4>
      <dl className="lvb__list">
        {d.rows.map(row)}
        {d.common && row(d.common)}
        {d.fields.map((f) => (
          <div className="lvb__row" key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.text}</dd>
          </div>
        ))}
      </dl>
      <Writable>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Άλλαξε
        </Button>
      </Writable>
      {open && <LeaveFieldsDialog p={p} onClose={() => setOpen(false)} />}
    </section>
  );
}
