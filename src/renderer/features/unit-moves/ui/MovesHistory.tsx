// The «Προηγούμενες κινήσεις» list of the soldier card (unit mode).
// Purpose: `MovesHistory`, every move of a person, newest first, with «Ακύρωση» on the ones that wait.
// Does NOT: add a move (MoveDialog does).
// Owner layer: renderer/features/unit-moves. Why: the card and the move dialog show the same list.
// Covering test: test/unit-moves.test.ts.
import type { Move, Person } from '../../../../shared/domain';
import { useStore, Writable } from '../../../shared/model';
import { Button, useToast } from '../../../shared/ui';
import { moveTxt } from '../model/moveText';

/** Props of `MovesHistory`. */
export interface MovesHistoryProps {
  p: Person;
}

/** The moves of one person; nothing when there are none. */
export function MovesHistory({ p }: MovesHistoryProps) {
  const { run } = useStore();
  const toast = useToast();
  const list = [...(p.moves || [])].sort((a: Move, b: Move) => b.on.localeCompare(a.on));
  if (!list.length) return null;
  const cancel = async (m: Move) => {
    if (await run({ t: 'cancelMove', pid: p.id, id: m.id }, false)) toast({ text: 'Ακυρώθηκε η κίνηση' });
  };
  return (
    <section>
      <h3 style={{ fontSize: '15px', marginBottom: '8px' }}>Προηγούμενες κινήσεις</h3>
      <ul className="hist">
        {list.map((m) => (
          <li key={m.id}>
            {moveTxt(m)}
            {/* «Ακύρωση» writes: none in a read-only office (Office levels 1.7) */}
            <Writable>
              {!m.done && (
                <>
                  {' '}
                  <Button size="sm" variant="ghost" onClick={() => cancel(m)}>
                    Ακύρωση
                  </Button>
                </>
              )}
            </Writable>
          </li>
        ))}
      </ul>
    </section>
  );
}
