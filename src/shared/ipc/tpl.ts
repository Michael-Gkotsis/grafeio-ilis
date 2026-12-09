// The unit's own ΗΚΑΙ/ΗΚΑΛ template («Πρότυπο μονάδας»): part of `Api`.
//
// Purpose: `TplApi` (`tplModel`, `tplTry`, `tplSave`, `tplRestore`, `listModel`, `listTry`) and `AdaptInfo`, what the form dialog shows about
//   the template.
// Does NOT: read or fill a file (src/main/tplAdapt.ts does) or save the mapping (the command `adaptTpl` does).
// Owner layer: shared/ipc (architecture).
// Why: ported from main (#349–#351); kept out of types.ts, which is at its size limit.
// Covering test: test/tpl-map.test.ts, test/ipc-contract.test.ts.
import type { ModelRes, TplReq, TryRes } from '../../core/excel-in/tplMap';
import type { MapKnown } from '../../core/excel-in/cellMapKnown';
import type { ListModel, ListReq, ListTryRes } from '../../core/excel-in/listMap';
import type { FormKind, HkaiMap } from '../sources';
import type { CmdResult, Fail } from './results';

/** What the engine understood of a template: counts of sure, suggested and unknown columns/rows, and the mapping state. */
export interface AdaptInfo {
  sure: number;
  suggest: number;
  unknown: number;
  /** A mapping is needed (something the engine could not place). */
  needs: boolean;
  /** A mapping is saved already. */
  saved: boolean;
}

/** What the form dialog shows about a template file: its sheets, where the ΗΚΑΙ rows and columns are, what the engine understood. */
export interface FormInfo {
  ok: true;
  file: string;
  custom: boolean;
  sheets: string[];
  sheet: string;
  sheet2?: string;
  hkai?: { map: HkaiMap; found: number; total: number; missing: string[] };
  /** Only for the unit's own ΗΚΑΙ/ΗΚΑΛ file (Πρότυπο μονάδας). */
  adapt?: AdaptInfo;
  /** A file just picked that the app knows: its map is kept, not finished, or the map of an earlier form of the file exists. */
  map?: MapKnown;
}

export interface TplApi {
  /** The model of the mapping screen: the columns and rows of the file with the answer of the engine. */
  tplModel(form: FormKind, file?: string, sheet?: string): Promise<ModelRes | Fail>;
  /** A trial fill with today's data, to show what the mapping would write. */
  tplTry(form: FormKind, req: TplReq): Promise<TryRes | Fail>;
  /** Saves the mapping (the command `adaptTpl`: one undo). */
  tplSave(form: FormKind, req: TplReq): Promise<CmdResult>;
  /** A copy of the file with the lost formulas back (save dialog; `null` = cancelled). The original never changes. */
  tplRestore(form: FormKind, req: TplReq): Promise<{ ok: true; file: string; applied: number } | Fail | null>;
  /** The model of the screen «Αντιστοίχιση…» for the lists of another unit (service list, outs and leaves, rooms); saving is the command `adaptTpl`. */
  listModel(form: FormKind, file?: string, sheet?: string): Promise<ListModel | Fail>;
  /** A trial fill of such a list with today's data. */
  listTry(form: FormKind, req: ListReq): Promise<ListTryRes | Fail>;
}
