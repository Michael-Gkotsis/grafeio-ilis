// The faded sample under a header: how it sits above a form (only a picture; nothing is written).
// Purpose: `Sample` draws the title of a form and a small table.
// Does NOT: read data.
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts Sample).
// Covering test: test/screens-settings-guide.test.ts.
import type { SigForm } from '../../../../core/forms/sigs';
import { formLabel } from '../model/headsView';

/** The sample for `form`. */
export function Sample({ form }: { form: SigForm }) {
  return (
    <div className="hd-sample" aria-hidden="true">
      <div className="hd-sample__t">{formLabel(form).toLocaleUpperCase('el-GR')}</div>
      <table>
        <tbody>
          <tr>
            <th>Α/Α</th>
            <th>ΒΑΘΜΟΣ</th>
            <th>ΕΠΩΝΥΜΟ</th>
            <th>ΟΝΟΜΑ</th>
          </tr>
          <tr>
            <td>1</td>
            <td>ΣΤΡ</td>
            <td>ΠΑΠΑΔΟΠΟΥΛΟΣ</td>
            <td>ΓΕΩΡΓΙΟΣ</td>
          </tr>
          <tr>
            <td>2</td>
            <td>ΣΤΡ</td>
            <td>ΝΙΚΟΛΑΟΥ</td>
            <td>ΔΗΜΗΤΡΙΟΣ</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
