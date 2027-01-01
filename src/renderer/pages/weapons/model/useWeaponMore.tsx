// The rows of «Περισσότερα ▾» of «Όπλα ανά άτομο», and the dialogs they open.
// Purpose: `useWeaponMore`: «Νέα όπλα…» (features/weapon-entry), «Αρχείο οπλισμού μονάδας…» (the mapping of the weapons
//   file of another unit), «Τύπος σε N χωρίς τύπο…» and the switch «Γράψε στον πίνακα».
// Does NOT: write anything itself (the dialogs and `typeAll` do).
// Owner layer: renderer/pages/weapons. Why: P-047, P-050, P-253 b: the file is looked for on «Όπλα ανά άτομο» first.
// Covering test: test/pr222-weapons.test.ts.
import { useState, type ReactNode } from 'react';
import { WeaponEntryDialog } from '../../../features/weapon-entry';
import { useReadOnly } from '../../../shared/model';
import type { MoreSection } from '../../../shared/ui';
import { useWeaponFile } from './useWeaponFile';

/** What the menu reads from the screen. */
export interface WeaponMoreIn {
  types: string[];
  /** People shown who have a number and no type. */
  noType: number;
  typeAll: (t: string) => void;
  write: boolean;
  setWrite: (f: (w: boolean) => boolean) => void;
}

/** @returns `sections` of the menu and `node` (the dialogs, empty until one is open) */
export function useWeaponMore({ types, noType, typeAll, write, setWrite }: WeaponMoreIn): {
  sections: MoreSection[];
  node: ReactNode;
} {
  const file = useWeaponFile();
  const [entry, setEntry] = useState(false);
  const readOnly = useReadOnly();
  const sections: MoreSection[] = [
    {
      key: 'new',
      rows: readOnly
        ? []
        : [
            {
              key: 'entry',
              label: 'Νέα όπλα…',
              onClick: () => setEntry(true),
              tip: 'Γράψε αριθμούς όπλων για πολλούς στρατιώτες μαζί, με τύπο και οπλοβαστό. Ένα Αναίρεση τα γυρίζει όλα',
            },
            {
              key: 'file',
              label: 'Αρχείο οπλισμού μονάδας…',
              onClick: file.pick,
              tip: 'Έχει η μονάδα σου δικό της αρχείο οπλισμού; Δείξε τι είναι κάθε φύλλο και στήλη. Το αρχείο σου δεν αλλάζει ποτέ',
            },
          ],
    },
    {
      key: 'types',
      title: noType ? 'Τύπος σε ' + noType + ' χωρίς τύπο…' : undefined,
      rows:
        readOnly || !noType
          ? []
          : types.map((t) => ({
              key: t,
              label: t,
              onClick: () => typeAll(t),
              tip: 'Βάζει τον τύπο σε όσους φαίνονται και έχουν αριθμό όπλου αλλά όχι τύπο. Νέοι τύποι στις Ρυθμίσεις › Λίστες.',
            })),
    },
    {
      key: 'view',
      rows: readOnly
        ? []
        : [
            {
              key: 'write',
              label: 'Γράψε στον πίνακα',
              checked: write,
              onClick: () => setWrite((w) => !w),
              tip: 'Κάθε κελί τύπου, αριθμού, οπλοβαστού και θέσης γίνεται πεδίο, για γρήγορη καταχώρηση',
            },
          ],
    },
  ];
  return {
    sections,
    node: readOnly ? null : (
      <>
        {file.dialog}
        {entry && <WeaponEntryDialog onClose={() => setEntry(false)} />}
      </>
    ),
  };
}
