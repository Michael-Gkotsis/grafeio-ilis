// A window «Εκτύπωση…»: the choices at the left, the paper at the right, the ways out at the bottom.
//
// Purpose: `PrintWindow` = a full-window dialog; `children` = the left column.
// Does NOT: hold state or make any file.
// Owner layer: renderer/shared/ui/print. Why: the θάλαμοι and the weapons room have the same window.
// Covering test: test/room-print-window.test.ts, test/armory-print-window.test.ts.
import type { ReactNode } from 'react';
import type { CardHow } from '../../../../core/card';
import type { FormPv } from '../../../../shared/api';
import { Button, Dialog } from '..';
import { PrintPaper } from './PrintPaper';
import './printWindow.css';

export interface PrintWindowProps {
  title: string;
  children: ReactNode;
  preview: { pv: FormPv | null; busy: boolean; err: string };
  /** Why nothing can be printed, or ''. */
  why: string;
  busy: boolean;
  run(how: CardHow): Promise<unknown>;
  onClose(): void;
  /** No «Excel» and no «PDF»: a paper that must not stay on the disk. */
  printOnly?: boolean;
}

export function PrintWindow(p: PrintWindowProps) {
  const off = !!p.why || p.busy;
  const tip = p.why || undefined;
  return (
    <Dialog
      size="full"
      title={p.title}
      onClose={p.onClose}
      dirty={false}
      footer={
        <>
          {!p.printOnly && (
            <>
              <Button variant="outline" disabled={off} data-tip={tip} onClick={() => void p.run('xlsx')}>
                Excel
              </Button>
              <Button variant="outline" disabled={off} data-tip={tip} onClick={() => void p.run('pdf')}>
                PDF
              </Button>
            </>
          )}
          <Button disabled={off} data-tip={tip} onClick={() => void p.run('print')}>
            Εκτύπωση
          </Button>
        </>
      }
    >
      <div className="rprint">
        <div className="rprint__side">{p.children}</div>
        <PrintPaper {...p.preview} />
      </div>
    </Dialog>
  );
}
