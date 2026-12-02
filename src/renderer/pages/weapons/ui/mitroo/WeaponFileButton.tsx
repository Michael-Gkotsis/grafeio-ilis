// The button «Αρχείο οπλισμού μονάδας…» of the Μητρώο toolbar: picks the weapons file of another unit and opens its mapping.
//
// Purpose: `WeaponFileButton` asks main to pick and read an Excel file (read only), then opens the dialog of
//   features/weapon-map for it.
// Does NOT: write the file of the unit (never) or the register (the dialog does, after a question).
// Owner layer: renderer/pages/weapons. Why: ported from main (#373, screens/assets.ts MitrooView).
// Covering test: test/weapon-unit.test.ts (the engine); the button is driven by hand.
import { useState } from 'react';
import { WeaponMapDialog, type BookIn } from '../../../../features/weapon-map';
import { Button, useToast } from '../../../../shared/ui';

/** The button and, after a file was read, its dialog. */
export function WeaponFileButton() {
  const toast = useToast();
  const [book, setBook] = useState<BookIn | null>(null);
  const pick = async () => {
    const r = await window.api.wpnPick();
    if (!r) return;
    if (!r.ok) {
      toast({ text: r.error });
      return;
    }
    setBook(r);
  };
  return (
    <>
      {book && <WeaponMapDialog book={book} onClose={() => setBook(null)} />}
      <Button
        variant="outline"
        onClick={pick}
        data-tip="Έχει η μονάδα σου δικό της αρχείο οπλισμού (ένα φύλλο ανά τύπο όπλου, με δικές της λέξεις θέσης); Δείξε τι είναι κάθε φύλλο, στήλη και λέξη και πέρασέ το στο Μητρώο. Το αρχείο σου δεν αλλάζει ποτέ"
      >
        Αρχείο οπλισμού μονάδας…
      </Button>
    </>
  );
}
