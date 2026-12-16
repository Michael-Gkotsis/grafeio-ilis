// Editing one header on the paper of «Ρυθμίσεις › Επικεφαλίδες εγγράφων»: every change is saved at once.
// Purpose: `useHeadEdit(head)` = `useZonesEdit` (entities/doc-head) with `setSettings` as the save, so the history can undo it.
// Does NOT: hold the editing rules (entities/doc-head/model/useZonesEdit.ts), draw, or create/delete whole headers (useHeadList.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts DesignTab); the editing part moved to the
//   entity in PB.1b with no change of behaviour.
// Covering test: test/doc-head.test.ts (the pure rules), test/settings-heads-view.test.ts.
import { setZones, type DocHead, type HeadZones } from '../../../../core/forms/docHead';
import { useZonesEdit, type HeadEdit, type HeadPickAt } from '../../../entities/doc-head';
import { useStore } from '../../../shared/model';

export type { HeadEdit, HeadPickAt };

/** The state and actions for editing `head` (not «Όπως σήμερα»: there nothing is selected or changed). */
export function useHeadEdit(head: DocHead) {
  const { state, run } = useStore();
  const st = state.settings;
  const commit = (z: HeadZones, what: string) =>
    run(
      {
        t: 'setSettings',
        settings: { heads: setZones(st, head.id, z) },
        text: 'επικεφαλίδα «' + head.name + '»: ' + what,
      },
      false,
    );
  return useZonesEdit(head, commit);
}
