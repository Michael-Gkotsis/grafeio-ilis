// The action «Αρχείο οπλισμού μονάδας…» of the registry menu: picks the weapons file of another unit and opens its mapping.
//
// Purpose: `useWeaponFile` asks main to pick and read an Excel file (read only), then shows the dialog of
//   features/weapon-map for it; it returns the `pick` action and the dialog node.
// Does NOT: write the file of the unit (never) or the register (the dialog does, after a question).
// Owner layer: renderer/pages/weapons. Why: ported from main (#373, screens/assets.ts MitrooView; the button moved into the
//   «Περισσότερα ▾» menu in #382).
// Covering test: test/weapon-unit.test.ts (the engine); the menu item is driven by hand.
import { useState } from 'react';
import { WeaponMapDialog, type BookIn } from '../../../features/weapon-map';
import { useToast } from '../../../shared/ui';

/** @returns `pick` (the menu action) and `dialog` (what to render, empty until a file was read) */
export function useWeaponFile() {
  const toast = useToast();
  const [book, setBook] = useState<BookIn | null>(null);
  const pick = async () => {
    const r = await window.api.wpnPick();
    if (!r) return;
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    setBook(r);
  };
  const dialog = book ? <WeaponMapDialog book={book} onClose={() => setBook(null)} /> : null;
  return { pick, dialog };
}
