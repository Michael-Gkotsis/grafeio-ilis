// The printed papers of the weapons room in the IPC contract: their preview and their export.
//
// Purpose: `ArmoryPrintApi` (`armoryPreview`, `armoryExport`, part of `Api`).
// Does NOT: make the file (src/main/features/armoryPrint does).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/armory-print-ipc.test.ts.
import type { CardHow } from '../../core/card/types';
import type { WeaponPaper } from '../../core/armory/paper';
import type { CardResult } from './card';
import type { FormPv } from './layout';
import type { Fail } from './results';

export interface ArmoryPrintApi {
  /** The real file in memory, as pages. Nothing is written on disk. */
  armoryPreview(paper: WeaponPaper): Promise<FormPv | Fail>;
  /** The same file as Excel, PDF or in the print window; `null` = the save window was closed. */
  armoryExport(paper: WeaponPaper, how: CardHow): Promise<CardResult>;
}
