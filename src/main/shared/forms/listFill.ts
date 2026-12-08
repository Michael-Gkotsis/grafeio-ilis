// The ΦΡΟΥΡΑ and Εξοδούχοι fills of the form engine, with the lists of another unit tried first.
//
// Purpose: `fillFroura` and `fillOuts` (the names the importers know): a file with a template map is filled only at the
//   cells of the map (cellFill.ts); else, when the user saved a list mapping for the file
//   (`settings.tplProfiles`), the file is filled from it (src/main/tplLists.ts); otherwise, or when no mapping fits the file,
//   the old fill of `froura.ts` / `outs.ts` runs as before. ΦΡΟΥΡΑ first takes the state of the day (`stateOn`).
// Does NOT: fill any cell itself or change the old fills; with no saved profile it only calls them.
// Owner layer: main (architecture), `shared/forms`.
// Why: ported from main (#371), where `fillFroura` / `fillOuts` start with this check. Here it sits in its own file because
//   `fillFroura` and `fillOuts` are at their size limit in architecture/baseline.json and may not grow.
// Covering test: test/unit-lists.test.ts (the fill through these functions), test/exports.test.ts (the old way).
import type { AppState } from '../../../core/model/state';
import type { Phase } from '../../../core/model/duty';
import type { ISODate } from '../../../core/lib/dates';
import type { Sig } from '../../../core/forms/sigs';
import { fileNameOf, frouraName } from '../../../core/forms/fileNames';
import { listsFill } from '../../tplLists';
import { stateOn } from '../../../core/duty/posts';
import { withAutoOuts } from '../../../core/outs/autoOut';
import { fillFroura as fillFrouraOwn } from './froura';
import { fillOuts as fillOutsOwn } from './outs';
import type { ExportResult } from './types';
import type { CellMap } from '../../../core/excel-in/cellMap';
import { fillByMap } from './cellFill';
import { TemplateError } from './templateError';

/**
 * ΦΡΟΥΡΑ: the cells of the template map when the file has one, else the unit's service list when a mapping is saved for
 * the file, else the usual fill. Same arguments as `froura.ts`, and `cellMap`: the template map the main process chose
 * for this file («Το αρχείο άλλαξε», `fillByMap` `use`).
 * @throws TemplateError when the map of the file is not complete; UnknownFormError when the file is not a form of the app
 */
export async function fillFroura(
  tpl: Buffer,
  s0: AppState,
  d: ISODate,
  phase: Phase = s0.settings.phase || 'sven',
  sheet?: string,
  sigs?: Sig[] | null,
  headId?: string | null,
  cellMap?: CellMap | null,
): Promise<ExportResult> {
  // duties with dates (BlockDef.from/to, main #433): out of their days they are not on the form of the day
  const s = stateOn(s0, phase, d);
  // template map (cellFill.ts): a form of another unit that has a map is filled only at the cells of the map
  const mapped = await fillByMap(tpl, s, d, 'services', phase, cellMap);
  if (mapped && 'stop' in mapped) throw new TemplateError(mapped.stop);
  if (mapped) return { name: frouraName(s.settings, phase, d), ...mapped };
  if (s.settings.tplProfiles?.length) {
    const ad = await listsFill(tpl, s, d, { kind: 'services', sigs });
    if (ad) return { name: frouraName(s.settings, phase, d), data: ad.data, warnings: ad.warnings, sheet: ad.sheet };
  }
  return fillFrouraOwn(tpl, s, d, phase, sheet, sigs, headId);
}

/**
 * Εξοδούχοι: the cells of the template map when the file has one (step 5b; the lists of the map take the «Αυτόματοι
 * εξοδούχοι» themselves, core/excel-in/cellMapLists.ts `listRows`), else the unit's outs and leaves lists when a
 * mapping is saved for the file, else the usual fill. Same arguments as `outs.ts`, and `cellMap` as in `fillFroura`.
 * @throws TemplateError when the map of the file is not complete; UnknownFormError when no list is found on any sheet
 */
export async function fillOuts(
  tpl: Buffer,
  s0: AppState,
  d: ISODate,
  sheets: { outs?: string; stay?: string } = {},
  sigs?: Sig[] | null,
  headId?: string | null,
  cellMap?: CellMap | null,
): Promise<ExportResult> {
  const mapped = await fillByMap(tpl, s0, d, 'outs', undefined, cellMap);
  if (mapped && 'stop' in mapped) throw new TemplateError(mapped.stop);
  if (mapped) return { name: fileNameOf(s0.settings, 'outs', d), ...mapped };
  // «Αυτόματοι εξοδούχοι» (core/outs/autoOut.ts): only this form, with the setting on (otherwise the same state)
  const s = withAutoOuts(s0, d);
  if (s.settings.tplProfiles?.length) {
    const ad = await listsFill(tpl, s, d, { kind: 'outs', sigs });
    if (ad) return { name: fileNameOf(s.settings, 'outs', d), data: ad.data, warnings: ad.warnings, sheet: ad.sheet };
  }
  return fillOutsOwn(tpl, s, d, sheets, sigs, headId);
}
