// The printed paper of the sketch of the camp in the IPC contract: its preview and its print.
//
// Purpose: `CampPrintApi` (`campPreview`, `campPrint`, part of `Api`).
// Does NOT: make the file (src/main/features/campPrint/ipc.ts does). No Excel and no PDF file: only the printer.
// Owner layer: shared/ipc (architecture).
// Why: a saved file would be an unlocked copy of a locked drawing.
// Covering test: test/ipc-contract.test.ts, test/camp-print-ipc.test.ts.
import type { CampPaper } from '../../core/camp/paper';
import type { CardResult } from './card';
import type { FormPv } from './layout';
import type { Fail } from './results';

export type { CampPaper, CampShow } from '../../core/camp/paper';

export interface CampPrintApi {
  /** The real file in memory, as pages. Nothing is written on disk. */
  campPreview(paper: CampPaper): Promise<FormPv | Fail>;
  /** The same file in the print window. */
  campPrint(paper: CampPaper): Promise<CardResult>;
}
