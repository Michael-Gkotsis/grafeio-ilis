// «Μοίρασε όσους λείπουν»: the whole proposal, then one press.
//
// Purpose: `SpreadDialog` = two ticks, the list, who is left and why, and ONE `spreadPlaces`.
// Does NOT: choose the places (core/rooms/spread.ts through model/spreadView.ts).
// Owner layer: renderer/pages/rooms. Why: the user sees everything before one undo applies it.
// Covering test: test/rooms-people.test.ts.
import { useMemo, useState } from 'react';
import type { RoomPlan } from '../../../../core/model/roomPlan';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import type { Kinds } from '../model/kinds';
import { leftLines, type Proposal, proposal, type SpreadOpts } from '../model/spreadView';

function Tick({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="rooms__tick">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}

function List({ p }: { p: Proposal }) {
  return (
    <>
      {p.rows.length > 0 && (
        <table className="rooms__table">
          <thead>
            <tr>
              <th>Όνομα</th>
              <th>Κρεβάτι</th>
              <th>Φοριαμός</th>
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <tr key={r.who}>
                <td>{r.name}</td>
                <td>
                  {r.bed}
                  {r.moves && <b className="rooms__moves"> {r.moves}</b>}
                </td>
                <td>{r.locker}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {p.left.length > 0 && (
        <>
          <h3 className="rooms__h">Μένουν</h3>
          <ul className="rooms__left">
            {leftLines(p.left).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * @param plan - one θάλαμος, or null for all of them
 * @param kinds - whose people are given places
 */
export function SpreadDialog({ plan, kinds, onClose }: { plan: RoomPlan | null; kinds: Kinds; onClose: () => void }) {
  const { state, run } = useStore();
  const [opts, setOpts] = useState<SpreadOpts>({ move: false, share: false });
  const p = useMemo(() => proposal(state, plan, opts, kinds), [state, plan, opts, kinds.s, kinds.c]);
  const give = async () => {
    if (await run({ t: 'spreadPlaces', beds: p.beds, lockers: p.lockers })) onClose();
  };
  return (
    <Dialog
      title="Μοίρασε όσους λείπουν"
      size="lg"
      dirty={false}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!p.rows.length} why="Δεν υπάρχει θέση να δοθεί" onClick={() => void give()}>
            Βάλ' τους ({p.rows.length})
          </Button>
        </>
      }
    >
      <div className="rooms__opts">
        <Tick
          label="Και σε άλλον θάλαμο όταν ο δικός τους είναι γεμάτος"
          on={opts.move}
          set={(move) => setOpts({ ...opts, move })}
        />
        <Tick
          label="Δύο άτομα σε έναν φοριαμό όταν δεν φτάνουν"
          on={opts.share}
          set={(share) => setOpts({ ...opts, share })}
        />
      </div>
      <List p={p} />
    </Dialog>
  );
}
