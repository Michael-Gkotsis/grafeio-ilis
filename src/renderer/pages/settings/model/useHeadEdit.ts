// Editing one header on the paper: the selected piece, and what adding, changing, deleting and moving a piece writes.
// Purpose: `useHeadEdit(head)` gives `pick` (the selected [box, place]), `item`, and the actions of the toolbar and the
//   side panel. Every change is saved at once with `setSettings`, so the history can undo it.
// Does NOT: draw anything, drag with the mouse (ui/heads/HeadPaper.tsx does) or create/delete whole headers (useHeadList.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts DesignTab) as a hook.
// Covering test: test/doc-head.test.ts (the pure rules), test/settings-heads-view.test.ts.
import { useEffect, useState } from 'react';
import {
  IMG_H,
  TODAY,
  ZONE_NAMES,
  canAddItem,
  cloneZones,
  moveItem,
  setZones,
  type DocHead,
  type HeadItem,
  type HeadZones,
} from '../../../../shared/docHead';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** The selected piece: [box 0..2, place in the box]. */
export type HeadPickAt = [number, number] | null;

/** The state and actions for editing `head` (not «Όπως σήμερα»: there nothing is selected or changed). */
export function useHeadEdit(head: DocHead) {
  const { state, run } = useStore();
  const toast = useToast();
  const st = state.settings;
  const [pick, setPick] = useState<HeadPickAt>(null);
  useEffect(() => setPick(null), [head.id]);
  const item = head.id !== TODAY && pick ? head.z[pick[0]]?.[pick[1]] : undefined;
  const commit = (z: HeadZones, what: string) =>
    run(
      {
        t: 'setSettings',
        settings: { heads: setZones(st, head.id, z) },
        text: 'επικεφαλίδα «' + head.name + '»: ' + what,
      },
      false,
    );
  const edit = (patch: Partial<HeadItem>, what: string) => {
    if (!pick || !item) return;
    const z = cloneZones(head.z);
    z[pick[0]][pick[1]] = { ...item, ...patch } as HeadItem;
    return commit(z, what);
  };
  const add = (it: HeadItem, what: string) => {
    const zi = pick ? pick[0] : 0;
    if (!canAddItem(head.z, zi)) {
      toast({ text: 'Το κουτί «' + ZONE_NAMES[zi] + '» είναι γεμάτο' });
      return;
    }
    const z = cloneZones(head.z);
    z[zi].push(it);
    setPick([zi, z[zi].length - 1]);
    return commit(z, what);
  };
  /** Picks a picture file; `onId` gets its id (a new piece, or another picture for the selected one). */
  const pickImage = async (onId: (id: string) => unknown) => {
    const r = await window.api.pickImage();
    if (!r) return;
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    onId(r.id);
  };
  const addImg = () => pickImage((id) => add({ k: 'img', id, h: IMG_H.def, al: 'c' }, 'νέα εικόνα'));
  const otherImg = () => pickImage((id) => edit({ id } as Partial<HeadItem>, 'άλλη εικόνα'));
  const del = () => {
    if (!pick) return;
    const z = cloneZones(head.z);
    z[pick[0]].splice(pick[1], 1);
    setPick(null);
    commit(z, 'σβήστηκε κομμάτι');
  };
  const move = (from: [number, number], to: [number, number]) => {
    const z = moveItem(head.z, from, to);
    if (z === head.z) return;
    // dropping after itself in the same box: the removal shifts the place by one
    const at = Math.min(z[to[0]].length - 1, from[0] === to[0] && to[1] > from[1] ? to[1] - 1 : to[1]);
    setPick([to[0], Math.max(0, at)]);
    commit(z, 'μετακινήθηκε κομμάτι');
  };
  const step = (d: 'u' | 'd' | 'l' | 'r') => {
    if (!pick) return;
    const [z, i] = pick;
    if (d === 'u') move(pick, [z, i - 1]);
    else if (d === 'd') move(pick, [z, i + 2]);
    else {
      const nz = z + (d === 'l' ? -1 : 1);
      if (nz >= 0 && nz <= 2) move(pick, [nz, head.z[nz].length]);
    }
  };
  return { pick, setPick, item, edit, add, addImg, otherImg, del, move, step };
}

/** What `useHeadEdit` gives. */
export type HeadEdit = ReturnType<typeof useHeadEdit>;
