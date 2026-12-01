// «Θέσεις στο χαρτί»: the request and the result of the paper-layout preview; part of the IPC contract.
//
// Purpose: `LayoutReq` (a form as it will come out, or one of the «Έντυπα») and `LayoutPv` (its sheets as HTML).
// Does NOT: build the preview (src/main/features/reports/previewIpc.ts) or move the blocks (core/forms/layout.ts).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/layout.test.ts.
import type { ISODate } from '../../core/lib/dates';
import type { Layout, LayoutForm, LayoutSheet } from '../layout';
import type { BuildOpts, Report } from '../reports';
import type { Sig } from '../sigs';

/**
 * The form as it will come out (with the layout/sigs positions if given), or one of the «Έντυπα». `headId`: the
 * document header for this time only.
 */
export type LayoutReq =
  | { form: LayoutForm; date: ISODate; sigs?: Sig[]; layout?: Layout; headId?: string }
  | { report: Report; file?: string; build?: BuildOpts; ids: (number | string)[]; date: ISODate; headId?: string };
export interface LayoutPv {
  css: string;
  sheets: (LayoutSheet & { html: string; pages: number })[];
  warnings: string[];
}
