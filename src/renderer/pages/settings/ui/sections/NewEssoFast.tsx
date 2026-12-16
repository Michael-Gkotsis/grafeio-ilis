// Step 2 «Στρατιώτες» of «Νέα ΕΣΣΟ…», the choice «Γράψε τους γρήγορα» (PB.4b, mockup A23): a table to type or paste into.
// Purpose: `FastTable` = a plain HTML table of inputs (ΑΣΜ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ, ΠΑΤΡΩΝΥΜΟ, ΕΙΔΙΚΟΤΗΤΑ, ΘΑΛΑΜΟΣ, ΤΗΛΕΦΩΝΟ), an
//   empty last row that is always there, Ctrl+V of rows from Excel, and the sentence under it.
// Does NOT: hold state (model/useEssoRooms.ts), parse the paste (core/esso/fastRows.ts) or import anything (main does).
// Owner layer: renderer/pages/settings. Why: light on a 2 GB PC: no grid library, at most 300 rows.
// Covering test: test/pb4b-esso-wizard-ui.test.ts.
import type { ChangeEvent, ClipboardEvent } from 'react';
import {
  FAST_COLS,
  MAX_FAST,
  fastText,
  pasteRows,
  setCell,
  toImportRows,
  type FastKey,
} from '../../../../../core/esso/fastRows';
import type { WizardModel } from './wizardModel';

/** The table of the soldiers the sergeant writes (or pastes from Excel) instead of bringing a file. */
export function FastTable({ m }: { m: WizardModel }) {
  const { table, setTable, e, hasRooms } = m;
  const onPaste = (r: number, c: number) => (ev: ClipboardEvent<HTMLInputElement>) => {
    const next = pasteRows(table, r, c, ev.clipboardData.getData('text'));
    if (!next) return; // one plain cell: the browser pastes it
    ev.preventDefault();
    setTable(next);
  };
  return (
    <div className="field">
      <div className="essofast__box">
        <table className="essofast">
          <thead>
            <tr>
              <th scope="col" className="essofast__h">
                α/α
              </th>
              {FAST_COLS.map((c) => (
                <th key={c.key} scope="col" className="essofast__h">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((row, r) => (
              // the rows have no id: a row keeps its place, so its index is its key
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are only ever added at the end or pasted over
              <tr key={r}>
                <td className="essofast__c essofast__n">{r + 1}</td>
                {FAST_COLS.map((c, ci) => (
                  <td key={c.key} className="essofast__c">
                    <input
                      className="essofast__cell"
                      aria-label={c.label + ', γραμμή ' + (r + 1)}
                      inputMode={c.key === 'asm' || c.key === 'phone' || c.key === 'room' ? 'numeric' : undefined}
                      value={row[c.key as FastKey]}
                      onChange={(ev: ChangeEvent<HTMLInputElement>) =>
                        setTable(setCell(table, r, c.key, ev.target.value))
                      }
                      onPaste={onPaste(r, ci)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="field__help">
        Γράψε ή επικόλλησε (Ctrl+V) γραμμές από Excel: μπαίνουν από το κελί που είσαι. Το πολύ {MAX_FAST} γραμμές.
        Γραμμή χωρίς ΕΠΩΝΥΜΟ αγνοείται.
      </span>
      <span className="essofast__say">{fastText(toImportRows(table, e), hasRooms)}</span>
    </div>
  );
}
