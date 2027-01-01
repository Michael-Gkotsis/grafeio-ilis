// Έντυπα: «Ιστορικό», the last times a form came out (up to 30), one row in words for each, with «Άνοιξε», «Εκτύπωση»
// and «Βγάλ' το ξανά ίδιο» (the same people, the same day, with their data of now).
// Purpose: `HistDialog`.
// Does NOT: keep the history (main does, IPC `repHist`) or write the words of a row (model/listView.ts).
// Owner layer: renderer/pages/reports. Why: the table of five columns became rows in words (Έντυπα redesign, plan
//   section 5, picture 22).
// Covering test: test/screens-dialogs-forms.test.ts, test/reports-list.test.ts.
import { useEffect, useState } from 'react';
import type { RepHistEntry } from '../../../../shared/api';
import type { Report } from '../../../../shared/reports';
import { usePrintFile, useStore } from '../../../shared/model';
import { Button, Dialog, Icon } from '../../../shared/ui';
import { histSay, histWhen } from '../model/listView';
import { useRunReport } from '../model/useRunReport';

/** Props of `HistDialog`. */
export interface HistDialogProps {
  r: Report;
  onClose: () => void;
}

// one output: when, in words what came out, and its three buttons (a file that is gone can only come out again)
function histRow(h: RepHistEntry, i: number, r: Report, acts: { print: () => void; again: () => void }) {
  return (
    // the entries have no id and never change place while the dialog is open: the position is the key
    <li key={i} className="replist-row">
      <div className="replist-row__txt">
        <b className="replist-row__name">{histWhen(h.at)}</b>
        <span className="replist-row__say">{histSay(h, r)}</span>
      </div>
      <span className="replist-row__acts">
        {h.exists && (
          <>
            <Button size="sm" variant="outline" onClick={() => window.api.openPath(h.file)}>
              Άνοιξε
            </Button>
            <Button size="sm" variant="outline" onClick={acts.print}>
              {Icon.print}Εκτύπωση
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={acts.again}
          data-tip={r.rec ? 'Η ίδια μέρα, με τα τωρινά στοιχεία' : 'Τα ίδια άτομα, η ίδια μέρα, με τα τωρινά τους στοιχεία'}
        >
          Βγάλ' το ξανά ίδιο
        </Button>
      </span>
    </li>
  );
}

/** The dialog «Ιστορικό: <form>»: one row for each output, newest first, and how many there are. */
export function HistDialog({ r, onClose }: HistDialogProps) {
  const { state } = useStore();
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
      description={
        "Οι τελευταίες φορές που βγήκε (ως 30). Το «Βγάλ' το ξανά ίδιο» φτιάχνει ξανά το έντυπο " +
        (r.rec ? 'για την ίδια μέρα, με τα τωρινά στοιχεία.' : 'με τα ίδια άτομα και για την ίδια μέρα, με τα τωρινά τους στοιχεία.')
      }
      onClose={onClose}
      footer={
        <>
          {list?.length ? (
            <span className="replist-count">
              {list.length === 1 ? '1 φορά ως τώρα.' : list.length + ' φορές ως τώρα.'}
            </span>
          ) : null}
          <Button data-autofocus="" onClick={onClose}>
            Κλείσε
          </Button>
        </>
      }
    >
      {!list ? (
        <div className="empty">Φορτώνει…</div>
      ) : !list.length ? (
        <div className="empty">Δεν έχει βγει ακόμα.</div>
      ) : (
        <ul className="replist-box" aria-label="Οι φορές που βγήκε">
          {list.map((h, i) => histRow(h, i, r, { print: () => printFile(h.file, h.sheets), again: () => again(h) }))}
        </ul>
      )}
    </Dialog>
  );
}
