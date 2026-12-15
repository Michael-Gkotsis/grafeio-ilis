// The «Αποθήκευση σε Excel» button of a form, with «Εκτύπωση» and «Υπογραφές στο χαρτί…» beside it.
// Purpose: `ExportButton` is the three buttons every exportable form has; the first calls the export context.
// Does NOT: make the file (the export context does).
// Owner layer: renderer/widgets/export. Why: moved verbatim from renderer/common.ts (Phase 5.3b).
// Covering test: test/reports-flow.test.ts, test/sigs-all-forms.test.ts.
import { sigFormOf } from '../../../../shared/sigs';
import { useHeadPick } from '../../../entities/doc-head';
import type { HeadPickState } from '../../../entities/doc-head';
import { ExcelButton } from './ExcelButton';
import { PrintButton, type ExportButtonProps } from './PrintButton';
import { SigsButton } from './SigsButton';

/**
 * The Excel button (shows «Δημιουργία…» while this form is made), then print and signatures.
 * @param pick the «Επικεφαλίδα:» choice of the screen (the same box also shows the preview); without it the button has its own
 */
export function ExportButton({
  kind,
  date,
  label,
  variant,
  size,
  disabled,
  pick,
}: ExportButtonProps & { pick?: HeadPickState }) {
  const own = useHeadPick(sigFormOf(kind));
  const hp = pick || own;
  return (
    <>
      {hp.node}
      <ExcelButton
        kind={kind}
        date={date}
        label={label}
        variant={variant}
        size={size}
        disabled={disabled}
        take={hp.take}
      />
      <PrintButton kind={kind} date={date} label={label} size={size} disabled={disabled} take={hp.take} />
      <SigsButton
        kind={kind}
        date={date}
        label={label}
        size={size}
        disabled={disabled}
        headId={hp.headId}
        take={hp.take}
      />
    </>
  );
}
