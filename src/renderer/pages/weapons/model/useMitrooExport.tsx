// The «Excel» and «Εκτύπωση» buttons of the «Μητρώο» tab.
// Purpose: `useMitrooExport` runs `exportAssets` for what the screen shows (category, filter, search) and tells the
//   result in a toast; print = preview only.
// Does NOT: build the file (main/excelAssets.ts does).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts exportXl, #346).
// Covering test: test/screens-assets.test.ts.
import { useState } from 'react';
import type { AssetFilter } from '../../../../core/assets/assets';
import { useToast } from '../../../shared/ui';

/** @returns `xl` (an export is running) and `exportXl(print)` */
export function useMitrooExport(cat: string, filter: AssetFilter, q: string) {
  const toast = useToast();
  const [xl, setXl] = useState(false);
  const exportXl = async (print: boolean) => {
    setXl(true);
    try {
      const r = await window.api.exportAssets(print, { cat: cat || undefined, filter, q });
      if (!r.ok)
        toast({
          text: (
            <span>
              <b>Δεν βγήκε.</b> {r.error}
            </span>
          ),
        });
      else if (r.warnings.length) toast({ text: r.warnings.join(' · ') });
      else if (!print)
        toast({
          text:
            'Βγήκε ' +
            r.file.split(/[\\/]/).pop() +
            ': ένα φύλλο ανά τύπο όπλου, ένα ανά κατηγορία υλικού και ΣΥΝΟΛΑ (όπως φαίνεται το φίλτρο).',
        });
    } finally {
      setXl(false);
    }
  };
  return { xl, exportXl };
}
