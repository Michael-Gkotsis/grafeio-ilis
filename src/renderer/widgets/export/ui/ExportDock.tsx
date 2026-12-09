// The «Το χαρτί» dock of a screen that makes a paper: «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel».
// Purpose: `ExportDock` puts the export buttons of a form in the `PaperDock` bar, the same three on every screen
//   (UX v2, rule R3), and keeps «Υπογραφές στο χαρτί…» next to them as a quiet button.
// Does NOT: make the file (the export context does), draw the preview (`onView` opens it: the screen owns the viewer) or
//   decide the state words (the screen passes `status` and `tone`).
// Owner layer: renderer/widgets/export. Why: the dock is shared/ui and has no export context; this widget connects them.
// Covering test: test/ux-shared-parts.test.ts, test/reports-flow.test.ts.
import type { ReactNode } from 'react';
import { sigFormOf } from '../../../../shared/sigs';
import { READ_ONLY } from '../../../../shared/ipc/guard';
import { useReadOnly } from '../../../shared/model';
import { useHeadPick, type HeadPickState } from '../../../entities/doc-head';
import { Button, Icon, PaperDock } from '../../../shared/ui';
import { ExcelButton } from './ExcelButton';
import { PrintButton, type ExportButtonProps } from './PrintButton';
import { SigsButton } from './SigsButton';

/** Props of `ExportDock`. `title` is the name of the paper with its day; `onView` is «Δες το χαρτί» (none: no button). */
export interface ExportDockProps extends Pick<ExportButtonProps, 'kind' | 'date' | 'label' | 'disabled'> {
  title: ReactNode;
  status?: ReactNode;
  tone?: 'ok' | 'warn' | 'bad';
  onView?: () => void;
  /** The «Επικεφαλίδα:» choice of the screen (the same box also shows the preview); without it the dock has its own. */
  pick?: HeadPickState;
  /** A screen's own choice that shapes the paper (e.g. the Excel format of the outs): drawn first in the dock, before the buttons. */
  extra?: ReactNode;
  /** The paper with its day as the print button says it: «ΦΡΟΥΡΑ Τετ 23/12» (the button reads «Εκτύπωση ΦΡΟΥΡΑ Τετ 23/12»). */
  printName?: string;
}

/** The dock with the header choice, «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel» and the signatures. */
export function ExportDock({ kind, date, label, disabled, title, status, tone, onView, pick, extra, printName }: ExportDockProps) {
  const own = useHeadPick(sigFormOf(kind));
  const hp = pick || own;
  // a child office shown read only makes no paper: one quiet line says why
  if (useReadOnly())
    return (
      <PaperDock title={title}>
        <span className="paper-dock__ro">{READ_ONLY}</span>
      </PaperDock>
    );
  const same = { kind, date, label, disabled, size: 'sm', take: hp.take };
  return (
    <PaperDock title={title} status={status} tone={tone}>
      {extra}
      {hp.node}
      {onView ? (
        <Button variant="outline" size="sm" onClick={onView}>
          {Icon.eye}Δες το χαρτί
        </Button>
      ) : null}
      <PrintButton {...same} variant="outline" printName={printName} />
      <ExcelButton {...same} variant="outline" icon={true} />
      <SigsButton {...same} headId={hp.headId} />
    </PaperDock>
  );
}
