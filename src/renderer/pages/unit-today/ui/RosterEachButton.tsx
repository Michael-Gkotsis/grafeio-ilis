// The button «Δυναμολόγιο ανά λόχο…» of «Σήμερα · Όλη η Μονάδα» (office levels, L2.4).
//
// Purpose: `RosterEachButton` opens a dialog with one tick for each office below (an office with no copy is disabled),
//   the names of the files and the main button «Αποθήκευση N αρχείων».
// Does NOT: build a file (main does: `exportRosterEach`), choose the day or hold any data of an office.
// Owner layer: renderer/pages/unit-today. Why: the state is `model/useRosterEach.ts`, the words `model/rosterEachView.ts`.
// @decision Michael 15/12: the same Δυναμολόγιο that each office makes, from its copy, one file for each office.
// Covering test: test/levels-lists.test.ts.
import { useState } from 'react';
import { Button, Dialog } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import type { ISODate } from '../../../../core/lib/dates';
import { dayLine, eachLine, eachNames, eachRows, eachTitle, filesLine, saveWord } from '../model/rosterEachView';
import { useRosterEach } from '../model/useRosterEach';

/** @param date the day of the Δυναμολόγιο (ISO); `word` = the title with the level word, from the offices below («Δυναμολόγιο ανά λόχο») */
export function RosterEachButton({ date, word }: { date: ISODate; word: string }) {
  const [open, setOpen] = useState(false);
  const { state } = useStore();
  const { lines, ticked, toggle, busy, make } = useRosterEach(date, open);
  const rows = lines ? eachRows(lines) : [];
  const names = eachNames(state.settings, rows, ticked, date);
  const go = async () => {
    setOpen(false);
    await make();
  };
  return (
    <>
      <Button variant="outline" disabled={busy} onClick={() => setOpen(true)}>
        {word}…
      </Button>
      {open && (
        <Dialog
          title={lines ? eachTitle(lines) : word}
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Άκυρο
              </Button>
              <Button disabled={!ticked.length} data-tip="Διάλεξε τουλάχιστον ένα γραφείο" onClick={go}>
                {saveWord(ticked.length)}
              </Button>
            </>
          }
        >
          <div className="ut__ask">
            <p>
              <b>{dayLine(date)}</b>
            </p>
            {lines ? <p>{eachLine(lines)}</p> : <p>Φορτώνει…</p>}
            {rows.map((r) => (
              <label key={r.id} className="ut__tick">
                <input
                  type="checkbox"
                  className="ui-check"
                  disabled={!r.copy}
                  checked={ticked.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <span>{r.name}</span>
                <span className="ut__behind">{r.copy ? 'στοιχεία της ' + r.at : 'χωρίς αντίγραφο'}</span>
              </label>
            ))}
            {names.length > 0 && <p>{filesLine(names)}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
