// The «Αποθήκευση σε Excel» button of a form.
// Purpose: `ExcelButton` calls the export context and shows «Δημιουργία…» while this form is made.
// Does NOT: pick the header (the caller passes `take`) or print (PrintButton does).
// Owner layer: renderer/widgets/export. Why: `ExportButton` and `ExportDock` both have it, in a different order.
// Covering test: test/reports-flow.test.ts, test/ux-shared-parts.test.ts.
import { useExport, useExportBusy } from '../../../shared/model';
import { Button, Icon } from '../../../shared/ui';
import type { ExportButtonProps } from './PrintButton';

/** The Excel button. `icon` puts the save sign before the words (the dock does, the old bars do not). */
export function ExcelButton({
  kind,
  date,
  label,
  variant,
  size,
  disabled,
  take,
  icon,
}: ExportButtonProps & { icon?: boolean }) {
  const ex = useExport();
  const busy = useExportBusy();
  return (
    <Button
      variant={variant}
      size={size}
      disabled={!!busy || disabled}
      onClick={() => ex(kind, date, label, false, undefined, take?.())}
    >
      {icon ? Icon.save : null}
      {busy === kind ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
    </Button>
  );
}
