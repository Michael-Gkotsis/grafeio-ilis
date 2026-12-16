// Editing the three boxes of one header: the selected piece, and what adding, changing, deleting and moving a piece makes.
// Purpose: `useZonesEdit(head, commit)` gives `pick` (the selected [box, place]), `item`, and the actions of the toolbar and
//   the side panel. WHERE the new boxes go is the caller's `commit`: «Ρυθμίσεις › Επικεφαλίδες εγγράφων» saves them at once
//   with `setSettings` (pages/settings/model/useHeadEdit.ts), the wizard «Πρώτο άνοιγμα» keeps them in its draft.
//   A picture picked here is stored at that moment by the picture IPC (`pickImage`), in both places.
// Does NOT: draw anything, drag with the mouse (ui/HeadPaper.tsx does) or create/delete whole headers.
// Owner layer: renderer/entities/doc-head. Why: PB.1b moved it from pages/settings/model/useHeadEdit.ts (the same code; only
//   the save is now a parameter) so the wizard reuses the designer instead of a second one.
// Covering test: test/doc-head.test.ts (the pure rules), test/settings-heads-view.test.ts, test/pb1-first-start-ui.test.ts.
import { useEffect, useState } from 'react';
import {
  IMG_H,
  TODAY,
  ZONE_NAMES,
  canAddItem,
  cloneZones,
  moveItem,
  type DocHead,
  type HeadItem,
  type HeadZones,
} from '../../../../core/forms/docHead';
import { useToast } from '../../../shared/ui';

/** The selected piece: [box 0..2, place in the box]. */
export type HeadPickAt = [number, number] | null;

/** What the caller does with the new boxes: `what` names the change in words (the history line of the settings). */
export type ZonesCommit = (z: HeadZones, what: string) => unknown;

/** The state and actions for editing `head` (not «Όπως σήμερα»: there nothing is selected or changed). */
export function useZonesEdit(head: DocHead, commit: ZonesCommit) {
  const toast = useToast();
  const [pick, setPick] = useState<HeadPickAt>(null);
  useEffect(() => setPick(null), [head.id]);
  const item = head.id !== TODAY && pick ? head.z[pick[0]]?.[pick[1]] : undefined;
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

/** What `useZonesEdit` gives. */
export type HeadEdit = ReturnType<typeof useZonesEdit>;
