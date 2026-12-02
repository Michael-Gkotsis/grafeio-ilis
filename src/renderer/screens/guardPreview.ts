// biome-ignore-all format: htm template markup, kept as in the other htm screens
// The real preview in the screen «Υπηρεσίες»: the ΦΡΟΥΡΑ of the day and the monthly check.
//
// Purpose: `FrouraPv` (the note with the empty seats + the preview of the ΦΡΟΥΡΑ file) and `CheckPvButton` (the button and the
//   dialog of the monthly check file).
// Does NOT: fill a form (main does: `formPreview`) or hold the state of the screen.
// Owner layer: renderer/screens (htm, not moved yet). Why: ported from main (#377, screens/guard.ts); guard.ts is over its size limit, so
//   the new markup lives here. The preview is the SAME file the export writes (@decision Michael 24/11).
// Covering test: test/real-preview.test.ts, test/screens-main.test.ts.
import { useState } from 'react';
import { html, cx, Button, Dialog } from '../ui';
import { RealPreview } from '../widgets/real-preview';
import { fileNameOf } from '../../shared/fileNames';
import { norm } from '../../shared/text';
import type { AppState } from '../../shared/domain';

/** The ΦΡΟΥΡΑ of the day: the empty seats (pink on the screen, empty in the Excel too), the file name and the preview. */
export function FrouraPv({ empty, fileName, date, headId, state }: { empty: { label: string }[]; fileName: string; date: string; headId?: string; state: AppState }) {
  const msg = empty.length ? '⚠ ' + empty.length + (empty.length === 1 ? ' κενή' : ' κενές') + ' · ' + empty.map((x) => x.label).join(', ') + ' (ροζ στην οθόνη, κενές και στο Excel)' : '✓ Πλήρης';
  return html`<div className="guard__pv"><p className=${cx('note', 'guard__pvinfo', empty.length && 'is-warn')} role="status">${msg} · ${fileName}</p>
    <${RealPreview} req=${{ kind: 'froura', date, headId }} watch=${state}/></div>`;
}

/** The button «Προεπισκόπηση αρχείου» of the monthly check and its dialog. `mon` is the name of the month. */
export function CheckPvButton({ state, ym, mon }: { state: AppState; ym: string; mon: string }) {
  const [open, setOpen] = useState(false);
  return html`<${Button} size="sm" variant="outline" onClick=${() => setOpen(true)} data-tip="Το ίδιο αρχείο που βγαίνει στο Excel, σε σελίδες όπως θα τυπωθεί">Προεπισκόπηση αρχείου<//>
    ${open && html`<${Dialog} size="xl" title=${'Προεπισκόπηση · ' + fileNameOf(state.settings, 'check', { text: norm(mon) })} description="Είναι το ίδιο αρχείο που βγαίνει στο Excel (το πλέγμα εδώ πάνω φιλτράρεται, το αρχείο έχει πάντα όλους)." onClose=${() => setOpen(false)}
      footer=${html`<${Button} variant="outline" onClick=${() => setOpen(false)}>Κλείσε<//>`}><${RealPreview} req=${{ kind: 'check', date: ym + '-01' }} watch=${state}/><//>`}`;
}
