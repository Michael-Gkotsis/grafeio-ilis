// The personal card part of the IPC contract: its preview and its export.
//
// Purpose: `CardApi` (`cardPreview`, `cardExport`, part of `Api`) and `CardResult`.
// Does NOT: make the file (src/main/features/card does).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/card-export-ipc.test.ts.
import type { CardHow, CardPick, CardWho } from '../../core/card/types';
import type { FormPv } from './layout';
import type { Fail } from './results';

/** The answer of `cardExport`; `null` = the save window was closed. */
export type CardResult = { ok: true; file: string; warnings: string[] } | (Fail & { locked?: boolean }) | null;

export interface CardApi {
  /** The real file in memory, as pages. Nothing is written on disk. */
  cardPreview(who: CardWho, pick: CardPick): Promise<FormPv | Fail>;
  /** The same file as Excel, PDF or in the print window. */
  cardExport(who: CardWho, pick: CardPick, how: CardHow): Promise<CardResult>;
}
