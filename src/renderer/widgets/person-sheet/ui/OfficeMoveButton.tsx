// «Μετάθεση / Απόσπαση σε άλλο γραφείο…» of the soldier card (L3.7).
// Purpose: `OfficeMoveButton` shows the button only in the view of ONE office below, when the unit has 2 or more offices with a copy,
//   and opens `OfficeMoveDialog`.
// Does NOT: write anything itself and is NOT a `<Writable>` button: it calls `window.api.orgOrder` (the dialog does), which the guard lets through.
// Owner layer: renderer/widgets/person-sheet. Covering test: test/levels-office-move-ui.test.ts.
import { useState } from 'react';
import type { Person } from '../../../../shared/domain';
import { MOVE_BUTTON, OfficeMoveDialog } from '../../../features/office-move';
import { useOrg, useScope, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';

/** The button, or nothing: in the own office, in «Όλη η Μονάδα», for a man out of the strength or with fewer than 2 offices. */
export function OfficeMoveButton({ p }: { p: Person }) {
  const { office, all, below } = useScope();
  const { org } = useOrg();
  const { today } = useStore();
  const [open, setOpen] = useState(false);
  const others = (org?.children ?? []).filter((c) => c.last && !c.noApp && c.id !== office?.id);
  if (!office || all || below || !p.active || !office.last || others.length < 1) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {MOVE_BUTTON}
      </Button>
      {open && (
        <OfficeMoveDialog
          p={p}
          from={{ id: office.id, name: office.name }}
          offices={others.map((c) => ({ id: c.id, name: c.name }))}
          today={today}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
