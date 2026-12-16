// The screen «Χάρτης…» of a services form of another unit: part of `Api`.
//
// Purpose: `MapApi` (`mapModel`, `mapTry`, `mapSave`, `mapCopy`) and what its calls answer: `MapScreen` (the model with the picture
//   of the sheet) and `MapTried` (the result of a trial with the picture of the filled sheet).
// Does NOT: read or fill a file (src/main/cellMapModel.ts does) or save the map (the command `setCellMap` does).
// Owner layer: shared/ipc (architecture).
// Why: ported from main (#585); kept out of types.ts, which is at its size limit.
// Covering test: test/cell-map-screen.test.ts, test/ipc-contract.test.ts.
import type { RowOp } from '../../core/excel-in/cellMap';
import type { SetMark } from '../../core/excel-in/cellMapShare';
import type { MapModel, MapSaveReq, MapTryReq, MapTryRes } from '../../core/excel-in/cellMapEdit';
import type { FormKind } from '../sources';
import type { FormPv } from './layout';
import type { CmdResult, Fail } from './results';

/**
 * The model of the screen with the picture of the sheet as it prints (every `td` carries its cell in `data-a`) and the
 * services forms that this template gives (`phases`: the app's ΣΒΕΝ or ΣΠΕΝ form and the user's forms on the same base).
 * `pvWas` («Το αρχείο άλλαξε»): the picture of the form as it went out before the unit changed the file.
 * `setMarks` (PC.5b): only for the general services file: every set that comes out from it (`phases` are the same sets) with
 * its ✓ and its seats without an answer, for the buttons of the set switch.
 */
export type MapScreen = MapModel & {
  phases: { id: string; name: string }[];
  pv: FormPv;
  pvWas?: FormPv;
  setMarks?: SetMark[];
};

/** The result of a trial with the picture of the filled sheet. */
export type MapTried = MapTryRes & { pv: FormPv };

/**
 * What `mapModel` may be asked for. `file` empty = the bound template. `ops` = the row changes of the draft: the picture
 * and the texts come as the form is after them; without `ops` the ones of the saved map apply. `moveTo` = «Μετάφερε τον
 * χάρτη σε αυτό το φύλλο» («Το αρχείο άλλαξε»): the earlier map is carried onto `sheet`. `side` (step 5) = `sheet` as
 * ANOTHER sheet of the file, as it is in the unit's file (no saved map, no row changes).
 */
export interface MapModelOpts {
  file?: string;
  sheet?: string;
  phase?: string;
  ops?: RowOp[];
  moveTo?: boolean;
  side?: boolean;
}

/** What `mapCopy` is asked for. `file` empty = the bound template; `ops` = the changes of the draft. */
export interface MapCopyOpts {
  file?: string;
  sheet: string;
  ops: RowOp[];
}

export interface MapApi {
  /** The file of the form with the proposals of the app and the saved map. */
  mapModel(form: FormKind, o?: MapModelOpts): Promise<MapScreen | Fail>;
  /** The form filled for a real day with the draft, in memory: nothing is saved and the file does not change. */
  mapTry(form: FormKind, req: MapTryReq): Promise<MapTried | Fail>;
  /** Saves the draft as the map of this file (the command `setCellMap`: one undo). */
  mapSave(form: FormKind, req: MapSaveReq): Promise<CmdResult>;
  /**
   * «Αποθήκευση αντιγράφου ως…»: the unit's form with the row and column changes of the draft, in a NEW file the user
   * picks (never over the unit's own file).
   * @returns the path of the new file; null when the user cancelled
   */
  mapCopy(form: FormKind, o: MapCopyOpts): Promise<{ ok: true; file: string } | Fail | null>;
}
