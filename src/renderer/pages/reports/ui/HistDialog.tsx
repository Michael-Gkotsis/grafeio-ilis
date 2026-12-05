// Έντυπα: «Ιστορικό», the last times a form came out (up to 30), with «Ξαναβγάλε» (the same people, the same day,
// with their data of now).
// Purpose: `HistDialog`.
// Does NOT: keep the history (main does, IPC `repHist`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/screens-dialogs-forms.test.ts.
import { useEffect, useState } from 'react';
import type { RepHistEntry } from '../../../../shared/api';
import { dayName, dm } from '../../../../shared/dates';
import { rowNoun, type Report } from '../../../../shared/reports';
import { usePrintFile, useStore } from '../../../shared/model';
import { Button, Dialog, Icon } from '../../../shared/ui';
import { fileName, lastTxt } from '../model/text';
import { useRunReport } from '../model/useRunReport';

/** Props of `HistDialog`. */
export interface HistDialogProps {
  r: Report;
  onClose: () => void;
}

/** The dialog «Ιστορικό: <form>»: when, for which day, how many, the file, and «Άνοιξε» / «Τύπωσε» / «Ξαναβγάλε». */
export function HistDialog({ r, onClose }: HistDialogProps) {
  const { state, today } = useStore();
  const runReport = useRunReport();
  const printFile = usePrintFile();
  const [list, setList] = useState<RepHistEntry[] | null>(null);
  useEffect(() => {
    window.api.repHist(r.id).then(setList, () => setList([]));
  }, [r.id]);
  const again = async (h: RepHistEntry) => {
    if (await runReport(state, r, h.ids, h.date, false, false, true)) onClose();
  };
  return (
    <Dialog
      size="lg"
      title={'Ιστορικό: ' + r.name}
      description="Οι τελευταίες φορές που βγήκε (έως 30). «Ξαναβγάλε» φτιάχνει ξανά το έντυπο με τους ίδιους και για την ίδια μέρα, με τα τωρινά τους στοιχεία."
      onClose={onClose}
      footer={
        <Button data-autofocus="" onClick={onClose}>
          Κλείσιμο
        </Button>
      }
    >
      {!list ? (
        <div className="empty">Φορτώνει…</div>
      ) : !list.length ? (
        <div className="empty">Δεν έχει βγει ακόμα.</div>
      ) : (
        <table className="rep-table">
          <thead>
            <tr>
              <th>Πότε</th>
              <th>Για</th>
              <th>Πόσοι</th>
              <th>Αρχείο</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((h, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
              <tr key={i}>
                <td className="nw">{lastTxt(h.at, today)}</td>
                <td className="nw">
                  {dayName(h.date, today)} {dm(h.date)}
                </td>
                <td>
                  {h.n} {rowNoun(r.kind)}
                </td>
                <td>
                  {fileName(h.file)}
                  {h.sheets?.length ? (
                    <small>{h.sheets.length > 1 ? h.sheets.length + ' φύλλα' : 'φύλλο ' + h.sheets[0]}</small>
                  ) : (
                    ''
                  )}
                  {!h.exists ? <small className="muted">δεν υπάρχει πια</small> : ''}
                </td>
                <td className="rep-table__acts">
                  {h.exists && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => window.api.openPath(h.file)}>
                        Άνοιξε
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => printFile(h.file, h.sheets)}>
                        {Icon.print}Τύπωσε
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => again(h)}
                    data-tip="Ίδιοι, ίδια μέρα, με τα τωρινά στοιχεία"
                  >
                    Ξαναβγάλε
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Dialog>
  );
}
