// Έντυπα › form page: the line «Πίνακες της σελίδας» under the steps, on a form with two or more tables. A button per
// table («1 · Στρατιώτες · 42», «Αριθμοί 1»), «+ Πίνακας», «+ Πίνακας με αριθμούς» and «Όλοι με μια ματιά». The steps
// «Ποιους αφορά», «Ποιοι μπαίνουν» and «Στήλες» then speak about the table the user chose here.
// Purpose: `TablesLine`.
// Does NOT: make the words or change a table (model/pageTables.ts), or show on a form with one table (there the two
//   «+» buttons are on «Η σελίδα»).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step F (plan section 4.5, picture 13): one place for the
//   tables, in place of the list of «Στήλες», the tabs of «Ποιοι μπαίνουν» and the box «με μια ματιά».
// Covering test: test/reports-tables-line.test.ts.
import { useState } from 'react';
import { Button } from '../../../shared/ui';
import { STEP } from '../model/flow';
import { MAX_TABLES, MAX_VALS, glanceRows, rowTables, tableChips, type TableChip } from '../model/pageTables';
import type { ReportPageModel } from '../model/useReportPage';
import { valsTip } from '../model/repShown';

/** The line of the tables of the form. */
export function TablesLine({ m }: { m: ReportPageModel }) {
  const [glance, setGlance] = useState(false);
  const { r, mode, build, tinfo, vals, vsel, cti, step, goStep, setTi, setVi, addTable, addVal } = m;
  const a = { r, mode, build, tinfo, st: m.state.settings };
  // a table with numbers has no «Ποιους αφορά» and no «Ποιοι μπαίνουν»: it opens on «Στήλες»
  const nums = step === STEP.cols && vsel >= 0;
  const pick = (c: TableChip) => {
    if (c.vi != null) {
      if (step !== STEP.cols) goStep(STEP.cols);
      setVi(c.vi);
      return;
    }
    setTi(c.ti ?? 0);
    setVi(-1);
  };
  return (
    <section className="reptabs" aria-label="Πίνακες της σελίδας">
      <b className="reptabs__l">Πίνακες της σελίδας</b>
      {tableChips(a).map((c) => (
        <button
          key={c.key}
          type="button"
          className="reptabs__chip"
          aria-pressed={c.vi != null ? nums && vsel === c.vi : !nums && cti === c.ti}
          onClick={() => pick(c)}
        >
          {c.label}
        </button>
      ))}
      <Button
        size="sm"
        variant="outline"
        className="reptabs__add"
        disabled={rowTables(a) >= MAX_TABLES}
        why={'Ως ' + MAX_TABLES + ' πίνακες'}
        data-tip={
          mode === 'upload'
            ? 'Κι άλλος πίνακας στο ίδιο φύλλο, κάτω από τον πρώτο: μετά κάνε κλικ στη γραμμή με τις επικεφαλίδες του'
            : 'Κι άλλος πίνακας κάτω από τους άλλους, με δικές του στήλες και δικούς του όρους'
        }
        onClick={addTable}
      >
        + Πίνακας
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="reptabs__add"
        disabled={vals.length >= MAX_VALS}
        why={'Ως ' + MAX_VALS + ' πίνακες με αριθμούς'}
        data-tip={valsTip(m.state.settings) + ' Μπαίνει στο τέλος του εντύπου, πριν τις υπογραφές.'}
        onClick={() => {
          if (step !== STEP.cols) goStep(STEP.cols);
          addVal();
        }}
      >
        + Πίνακας με αριθμούς
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="reptabs__all"
        aria-expanded={glance}
        onClick={() => setGlance(!glance)}
      >
        Όλοι με μια ματιά
      </Button>
      {glance && (
        <ul className="reptabs__glance" aria-label="Όλοι οι πίνακες με μια ματιά">
          {glanceRows(a).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
