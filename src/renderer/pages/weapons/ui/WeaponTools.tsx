// Two buttons of the pick bar of «Όπλα ανά άτομο»: «Νέα όπλα…» and «Αρχείο οπλισμού μονάδας…».
// Purpose: `WeaponTools` opens the table of new weapons (features/weapon-entry) and the mapping of the weapons file of
//   another unit (features/weapon-map) from the screen where the soldiers' weapons are, not only from the Μητρώο menu.
// Does NOT: write anything itself (the two dialogs do, after a question).
// Owner layer: renderer/pages/weapons. Why: P-047, P-050, P-253 b: he looked for the file in «Όπλα ανά άτομο» first.
// Covering test: test/pr222-weapons.test.ts.
import { useState } from 'react';
import { WeaponEntryDialog } from '../../../features/weapon-entry';
import { Writable } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { useWeaponFile } from '../model/useWeaponFile';

/** The two buttons and the dialogs they open. */
export function WeaponTools() {
  const file = useWeaponFile();
  const [entry, setEntry] = useState(false);
  return (
    <Writable>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setEntry(true)}
        data-tip="Γράψε αριθμούς όπλων για πολλούς στρατιώτες μαζί, με τύπο και οπλοβαστό. Ένα Αναίρεση τα γυρίζει όλα"
      >
        Νέα όπλα…
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={file.pick}
        data-tip="Έχει η μονάδα σου δικό της αρχείο οπλισμού; Δείξε τι είναι κάθε φύλλο και στήλη. Το αρχείο σου δεν αλλάζει ποτέ"
      >
        Αρχείο οπλισμού μονάδας…
      </Button>
      {file.dialog}
      {entry && <WeaponEntryDialog onClose={() => setEntry(false)} />}
    </Writable>
  );
}
