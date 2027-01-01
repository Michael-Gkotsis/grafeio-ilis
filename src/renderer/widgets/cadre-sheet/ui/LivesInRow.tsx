// The row «Μένει στη μονάδα» of the cadre card.
//
// Purpose: `LivesInRow`: the switch that says who of the cadre sleeps in the unit; one press = one `setLivesIn`, one undo.
// Does NOT: give a bed (the screen «Θάλαμοι» does) or show with no stored κάτοψη.
// Owner layer: renderer/widgets/cadre-sheet. Covering test: test/room-cards.test.ts.
import type { Cadre } from '../../../../shared/domain';
import { fnShown } from '../../../shared/lib/functions';
import { Writable, useReadOnly, useStore } from '../../../shared/model';
import { Switch } from '../../../shared/ui';

export function LivesInRow({ c }: { c: Cadre }) {
  const { state, run } = useStore();
  const ro = useReadOnly('order');
  if (!state.roomPlans?.length || !fnShown(state.settings, 'rooms', 'c')) return null;
  const word = c.livesIn ? 'Ναι' : 'Όχι';
  return (
    <>
      <dt className="kv__full">Μένει στη μονάδα</dt>
      <dd className="kv__full">
        <Writable order>
          <Switch
            checked={!!c.livesIn}
            label="Μένει στη μονάδα"
            onChange={(on) => void run({ t: 'setLivesIn', cids: [c.id], on })}
          >
            {word}
          </Switch>
        </Writable>
        {ro && word}
      </dd>
    </>
  );
}
