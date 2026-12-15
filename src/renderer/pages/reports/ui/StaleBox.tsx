// Έντυπα › «Τα χαρτιά της μέρας»: the papers that were written with old settings and not written again by themselves.
// Purpose: `StaleBox` lists them with the words of main («Γράφτηκε με τις παλιές ρυθμίσεις…»), the badge «παλιό» and
//   the button «Ξαναγράψε το», which makes the paper again now with the same signatures and header.
// Does NOT: decide what is old (main marks `FormOut.stale`) or write a file (`exportFile` with `again`).
// Owner layer: renderer/pages/reports. Why: a change of the settings must not change a printed paper by itself
//   (plan sim-fixes-r3 2a, P-200).
// Covering test: test/forms-stale-box.test.ts.
import { useState } from 'react';
import type { FormOut } from '../../../../shared/api';
import { dayName, dmy } from '../../../../shared/dates';
import { base, useSourceStatus } from '../../../widgets/sources-alert';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';
import { useStore } from '../../../shared/model';
import { Badge, Button, useToast } from '../../../shared/ui';

/** The forms that wait for «Ξαναγράψε το» (a record from an older main has no `kind` and is never listed). */
export const staleForms = (forms: FormOut[]): FormOut[] => forms.filter((f) => f.stale && f.kind);

/** The list; draws nothing when no paper is old. */
export function StaleBox() {
  const { today, sync } = useStore();
  const st = useSourceStatus();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const list = staleForms(st.forms);
  if (!list.length) return null;
  const again = async (f: FormOut) => {
    if (!f.kind) return;
    setBusy(f.file);
    const r = await window.api.exportFile(f.kind, f.date, { again: true, ack: true });
    setBusy('');
    sync();
    toast(
      r.ok
        ? { text: 'Ξαναγράφτηκε το ' + fileWhere(r.file) + '.', actions: [folderAction()] }
        : { text: 'Δεν ξαναγράφτηκε: ' + r.error },
    );
  };
  return (
    <ul className="replist-box" aria-label="Χαρτιά που γράφτηκαν με παλιές ρυθμίσεις">
      {list.map((f) => (
        <li key={f.file} className="replist-row">
          <div className="replist-row__txt">
            <b className="replist-row__name">{base(f.file)}</b>
            <span className="replist-row__say">
              {dayName(f.date, today)} {dmy(f.date)} · γράφτηκε {f.at}. {f.stale}
            </span>
          </div>
          <Badge tone="warn">παλιό</Badge>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => again(f)}>
            Ξαναγράψε το
          </Button>
        </li>
      ))}
    </ul>
  );
}
