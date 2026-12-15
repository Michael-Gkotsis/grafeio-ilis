// The «Excel» and «Εκτύπωση» buttons of the «Οχήματα» screen.
// Purpose: `useVehicleExport` runs `exportVehicles` (print = preview only) and tells the result in a toast.
// Does NOT: build the file (main/excelAssets.ts does) or know which vehicles show (the book has all of them).
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts exportXl, #348).
// Covering test: test/screens-assets.test.ts.
import { useState } from 'react';
import { useToast, warnN } from '../../../shared/ui';
import { fileWhere } from '../../../shared/lib/folderTail';

/** @returns `xl` (an export is running) and `exportXl(print)` */
export function useVehicleExport() {
  const toast = useToast();
  const [xl, setXl] = useState(false);
  const exportXl = async (print: boolean) => {
    setXl(true);
    try {
      const r = await window.api.exportVehicles(print);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': ένα φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ και ΣΥΝΤΗΡΗΣΕΙΣ.' });
    } finally {
      setXl(false);
    }
  };
  return { xl, exportXl };
}
