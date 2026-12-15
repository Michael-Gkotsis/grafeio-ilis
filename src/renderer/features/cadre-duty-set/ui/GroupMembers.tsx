// «Ποιοι είναι στην ομάδα;» of a cadre-duty group: one list with tick boxes (PR 2.18, P-030).
// Purpose: `GroupMembers` shows the members in the strength with a tick box, ticked when in the group, and saves ALL the
//   changes with ONE command (`setCadreGroup`, one undo).
// Does NOT: define the group (the card does) or change any other option of a member.
// Owner layer: renderer/features/cadre-duty-set. Why: a member joined a group only from his own card (5 presses each, 13 people).
// Covering test: test/pr218-cadre-group.test.ts.
import { useMemo, useState } from 'react';
import { useStore } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';
import { memberIds, memberLine, memberRows } from '../model/groupMembers';

/** Props of `GroupMembers`. */
export interface GroupMembersProps {
  gid: string;
  name: string;
  onClose: () => void;
}

/** The dialog with the list. «Αποθήκευση» is closed until a tick changes. */
export function GroupMembers({ gid, name, onClose }: GroupMembersProps) {
  const { state, run } = useStore();
  const toast = useToast();
  const rows = useMemo(() => memberRows(state, gid), [state.cadreList, state.cadreDutyOf, state.settings, gid]);
  const start = useMemo(() => new Set(rows.filter((r) => r.in).map((r) => r.id)), [rows]);
  const [ticked, setTicked] = useState(start);
  const changed = ticked.size !== start.size || [...ticked].some((id) => !start.has(id));
  const save = async () => {
    const ok = await run({ t: 'setCadreGroup', gid, cids: [...ticked] }, false);
    if (ok) {
      toast({ text: 'Αποθηκεύτηκε η ομάδα «' + name + '»' });
      onClose();
    }
  };
  return (
    <Dialog
      title={'Ποιοι είναι στην ομάδα «' + name + '»;'}
      description="Βάλε τικ στα στελέχη που ανήκουν στην ομάδα. Όποιος είναι σε άλλη ομάδα, περνά σε αυτήν· για να μείνει και στην άλλη, χρησιμοποίησε το μέρος «Ομάδες»."
      onClose={onClose}
      dirty={changed && 'Δεν αποθηκεύτηκε η ομάδα. Αν κλείσεις, χάνονται οι αλλαγές.'}
      footer={
        <>
          <span className="muted">{memberLine(rows, ticked)}</span>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!changed} why="Καμία αλλαγή" onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <ul className="cdset__members">
        {rows.map((r) => (
          <li key={r.id}>
            <label className="check">
              <input type="checkbox" checked={ticked.has(r.id)} onChange={() => setTicked(memberIds(ticked, r.id))} />
              <span>{r.name}</span>
              {r.other && <small className="muted"> (τώρα στην ομάδα «{r.other}»)</small>}
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
