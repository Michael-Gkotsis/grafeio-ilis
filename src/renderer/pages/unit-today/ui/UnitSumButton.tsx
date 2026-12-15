// The button «Συγκεντρωτική δύναμη (Excel)» of «Σήμερα · Όλη η Μονάδα» and of the panel «Διάλεξε γραφείο» of «Δύναμη».
//
// Purpose: `UnitSumButton` makes the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» for the day it is given and tells the result in a toast
//   (the same toast as the other app papers: «Δεν βγήκε.», «Βγήκε, με N προσοχές» with the sentences, or «Βγήκε …»).
// Does NOT: build the file (main does: `exportUnitSum`), choose the day or hold any data of an office.
// Owner layer: renderer/pages/unit-today. Why: both screens need the same button; the sentence about an office whose
//   package is older than the day comes from main as a warning of the export (core/org/unitSum.ts `unitSumStale`).
// @decision Michael 15/12: the paper is made from this screen, for the day the screen shows.
// Covering test: test/levels-paper.test.ts.
import { Button, useToast, warnN } from '../../../shared/ui';
import type { ISODate } from '../../../../core/lib/dates';

/** @param date the day of the numbers (ISO) */
export function UnitSumButton({ date }: { date: ISODate }) {
  const toast = useToast();
  const make = async () => {
    const r = await window.api.exportUnitSum(date);
    if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
    else if (r.warnings.length)
      toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
    else toast({ text: 'Βγήκε ' + r.file.split(/[\\/]/).pop() + ': συγκεντρωτική δύναμη των γραφείων.' });
  };
  return (
    <Button variant="outline" onClick={make}>
      Συγκεντρωτική δύναμη (Excel)
    </Button>
  );
}
