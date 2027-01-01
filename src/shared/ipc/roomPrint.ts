// The printed papers of the θάλαμοι in the IPC contract: their preview and their export.
//
// Purpose: `RoomPrintApi` (`roomPreview`, `roomExport`, part of `Api`).
// Does NOT: make the file (src/main/features/roomPrint does).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/room-print-ipc.test.ts.
import type { CardHow } from '../../core/card/types';
import type { RoomPaper } from '../../core/rooms/paper';
import type { CardApi, CardResult } from './card';
import type { FormPv } from './layout';
import type { Fail } from './results';

export interface RoomPrintApi extends CardApi {
  /** The real file in memory, as pages. Nothing is written on disk. */
  roomPreview(paper: RoomPaper): Promise<FormPv | Fail>;
  /** The same file as Excel, PDF or in the print window; `null` = the save window was closed. */
  roomExport(paper: RoomPaper, how: CardHow): Promise<CardResult>;
}
