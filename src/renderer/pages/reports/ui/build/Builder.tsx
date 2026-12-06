// Έντυπα › form page, a form the app makes. «Στήλες»: the editor of the table that is open (the first table, a table
// 2, 3…, or a table with numbers). «Η σελίδα»: the rows of the page (ui/build/PageRows.tsx).
// Purpose: `Builder`.
// Does NOT: keep the options (model/builder.ts holds the actions; the page holds the state), choose the open table
//   (the line «Πίνακες της σελίδας», ui/TablesLine.tsx) or make the Excel (main).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step F took the list of
//   tables out of «Στήλες» (plan section 4.5).
// Covering test: test/rep-page.test.ts, test/reports-page-step.test.ts, test/reports-cols-step.test.ts.
import { sigsCustom, sigsSaved } from '../../../../../shared/sigs';
import { useStore } from '../../../../shared/model';
import { useToast } from '../../../../shared/ui';
import { builderCtx, type BuilderProps } from '../../model/builder';
import { colsOf, tableEditor } from './BuilderTables';
import { ColAdd } from './ColsEditor';
import { pageRows } from './PageRows';

/** A form the app makes: the columns of the open table («Στήλες»), or title, signatures and paper («Η σελίδα»). */
export function Builder(props: BuilderProps) {
  const { state } = useStore();
  const st = state.settings;
  const toast = useToast();
  const c = builderCtx(props, toast);
  const page = props.part === 'page';
  // «+ Πρόσθεσε στήλη»: the list takes the place of the step
  const cols = !page && c.cv.add ? colsOf(c) : null;
  if (cols)
    return (
      <div className="rep-build">
        <ColAdd {...cols} />
      </div>
    );
  return (
    <div className="rep-build">
      {page ? pageRows(c, { st, base: sigsSaved(st, 'reports'), custom: sigsCustom(st, 'reports') }) : tableEditor(c)}
    </div>
  );
}
