// The button «Συγκεντρωτική δύναμη (Excel)» of «Σήμερα · Όλη η Μονάδα» and of the panel «Διάλεξε γραφείο» of «Δύναμη».
//
// Purpose: `UnitSumButton` opens a small dialog for the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ»: the day, one sentence for each office
//   whose package is older than the day, and the buttons «Δες το χαρτί» (print preview) and «Αποθήκευση σε Excel».
// Does NOT: build the file (main does: `exportUnitSum`), choose the day or hold any data of an office; it has no header
//   picker (the header and signatures are the ones of the other papers).
// Owner layer: renderer/pages/unit-today. Why: both screens need the same button; the state is `model/useUnitSum.ts`.
// @decision Michael 15/12: the paper is made from this screen, for the day the screen shows, after a short dialog.
// Covering test: test/levels-paper.test.ts.
import { useState } from 'react';
import { Button, Dialog } from '../../../shared/ui';
import { dmy, type ISODate } from '../../../../core/lib/dates';
import { useUnitSum } from '../model/useUnitSum';

/** @param date the day of the numbers (ISO) */
export function UnitSumButton({ date }: { date: ISODate }) {
  const [open, setOpen] = useState(false);
  const { stale, busy, make } = useUnitSum(date, open);
  const go = async (print: boolean) => {
    setOpen(false);
    await make(print);
  };
  return (
    <>
      <Button variant="outline" disabled={busy} onClick={() => setOpen(true)}>
        Συγκεντρωτική δύναμη (Excel)
      </Button>
      {open && (
        <Dialog
          title="Συγκεντρωτική δύναμη"
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Άκυρο
              </Button>
              <Button variant="outline" onClick={() => go(true)}>
                Δες το χαρτί
              </Button>
              <Button onClick={() => go(false)}>Αποθήκευση σε Excel</Button>
            </>
          }
        >
          <div className="ut__ask">
            <p>
              <b>Μέρα {dmy(date)}</b>
            </p>
            {stale === null ? (
              <p>Φορτώνει…</p>
            ) : stale.length ? (
              stale.map((s) => <p key={s}>{s}</p>)
            ) : (
              <p>Για όλα τα γραφεία υπάρχουν νούμερα της μέρας.</p>
            )}
            <p>Επικεφαλίδα και υπογραφές: όπως στα άλλα έντυπα (Ρυθμίσεις › Υπογραφές).</p>
          </div>
        </Dialog>
      )}
    </>
  );
}
