// «Θέσεις στο χαρτί»: the request and the result of the paper-layout preview; part of the IPC contract.
//
// Purpose: `LayoutReq` (a form as it will come out, or one of the «Έντυπα») and `LayoutPv` (its sheets as HTML); also
//   `FormPvReq` and `FormPv` (the preview of the same file the export writes, #377).
// Does NOT: build the preview (src/main/features/reports/previewIpc.ts, formPreviewIpc.ts) or move the blocks (core/forms/layout.ts).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/layout.test.ts.
import type { ISODate } from '../../core/lib/dates';
import type { TplStop } from './results';
import type { ExportKind } from '../../core/model/exportKind';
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
/**
 * The preview of the same file the export writes (@decision Michael 24/11: «πάντα να αντικατοπτρίζεται το σωστό έντυπο»).
 * `kind` and `date` as in `exportFile`; `sheet`: only this sheet; `sigs`, `headId`: for this time only.
 */
export interface FormPvReq {
  kind: ExportKind;
  date: ISODate;
  sheet?: string;
  sigs?: Sig[];
  headId?: string;
}
/** The file as pages. `marks`: cells (as they came out, first sheet) of the empty seats, for the screen only; `ms`: how long it took (0 = from memory). */
export interface FormPv {
  css: string;
  sheets: { name: string; html: string; pages: number }[];
  warnings: string[];
  marks: string[];
  ms: number;
  /** Seats of the day the unit's form has no place for (P-151): how many, and the way to the map screen. */
  offPaper?: number;
  mapOpen?: TplStop;
}
