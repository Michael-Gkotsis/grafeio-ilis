// Which template and which folder each form (ΦΡΟΥΡΑ, ΗΚΑΙ, Εξοδούχοι, check grid) is filled from and written to.
//
// Purpose: `formBinding`, `formOf`, `formTpl`, `appFormTpl`, `formDir`, `tplStopOf` and `templates`, the lookups of
//   the forms export.
// Does NOT: fill a template, write a file or know the export queue (build.ts / service.ts); store any binding (the
//   Settings command does).
// Owner layer: main (architecture), `features/exports`. Imports app/*, shared/* and core files, never main.ts.
// Why: the form export, the saved-forms refresh, the form settings and the boot answer all ask the same questions;
//   moved verbatim from main.ts (Phase 4.2b) so they share one home.
// Covering test: test/forms*.test.ts and test/exports*.test.ts for the rules; `npm run bench:golden` for the files.
import fs from 'fs';
import path from 'path';
import { ownBinding } from '../../files';
import type { ISODate } from '../../../shared/dates';
import type { AppState } from '../../../shared/domain';
import { phaseBase } from '../../../shared/domain';
import { svcFileOf, type SvcFrom } from '../../../core/forms/svcSource';
import type { ExportKind, TemplateInfo, TplStop } from '../../../shared/api';
import { TemplateError } from '../../exports';
import { hkOwnFormOf } from '../../../core/hkai/hkOwnForm';
import { dnWarned } from '../../../core/excel-in/cellMapDn';
import { goneWarned } from '../../../core/excel-in/cellMapGone';
import { goneFieldWarned } from '../../../core/excel-in/cellMapOwn';
import { oldWarned } from '../../../core/excel-in/cellMapOld';
import { seenWarned } from '../../../core/excel-in/cellMapSeen';
import { noCellWarned } from '../../../core/excel-in/cellMapAdvice';
import { skipCountOf, unplacedCountOf } from '../../../core/excel-in/cellMapSkip';
import type { FormBinding, FormKind } from '../../../shared/sources';
import { hasAppForm, unitKindOf, unitText } from '../../../shared/unit';
import { defaultOutputDir, outputDir } from '../../app/dirs';
import { USER_TPL, tplPath } from '../../app/paths';
import { store } from '../../app/state';
import { FORM_FILE, TPL } from '../../app/tables';
import { outDirFor } from './keptTpl';
import { folderWarn, isRemovable } from './dirProblem';

/**
 * Forms: which template and which folder (Αρχεία Excel). Without a choice: the app's own templates.
 * @returns the binding of form `f` from Settings, or an empty one when none was chosen.
 */
export const formBinding = (f: FormKind): FormBinding => ownBinding(store.state.settings.forms?.[f]);
/** The form (template family) an export kind is filled from: `froura`/`frouraSpen` follow the phase. */
export const formOf = (kind: ExportKind, s: AppState): FormKind =>
  kind === 'froura' || kind === 'frouraPsk'
    ? phaseBase(s.settings) === 'spen'
      ? 'frouraSpen'
      : 'froura'
    : kind === 'hkai'
      ? 'hkai'
      : kind === 'check'
        ? 'check'
        : 'outs';
/**
 * Path of the app's own template of form `f` in `templates/`, whatever file the unit chose.
 * @throws Error with a Greek message when the file is missing.
 */
export function appFormTpl(f: Exclude<FormKind, 'check'>): string {
  const file = tplPath(FORM_FILE[f]);
  if (!fs.existsSync(file)) throw new Error('Λείπει το έντυπο ' + FORM_FILE[f] + ' από τον φάκελο templates');
  return file;
}
/**
 * Path of the template file of form `f`: the chosen one, else the app's own in `templates/`.
 * @throws Error with a Greek message when the chosen or bundled file is missing.
 */
export const formTpl = (f: Exclude<FormKind, 'check'>): string => formTplOf(f, formBinding(f));
/**
 * The same for a binding already chosen (PC.5a: a set that comes out from the general file).
 * @throws Error with a Greek message when the chosen or bundled file is missing.
 */
export function formTplOf(f: Exclude<FormKind, 'check'>, b: FormBinding): string {
  if (b.file) {
    if (!fs.existsSync(b.file)) throw new MissingTplError(b.file);
    return b.file;
  }
  return appFormTpl(f);
}
/**
 * The binding a services export of the set in force is filled from (PC.5a): the general file with the folder of the form,
 * the file of its own form (as always), or none for the app's form.
 * @returns `from` and the binding; for any form but ΦΡΟΥΡΑ the binding of the form as always
 */
export function exportBinding(kind: ExportKind, s: AppState): { from: SvcFrom; b: FormBinding } {
  const form = formOf(kind, s);
  const own = formBinding(form);
  if (form !== 'froura' && form !== 'frouraSpen') return { from: 'own', b: own };
  const r = svcFileOf(s.settings, s.settings.phase || 'sven');
  if (r.from === 'app') return { from: 'app', b: { ...own, file: undefined, sheet: undefined } };
  if (r.from === 'gen') return { from: 'gen', b: { ...own, file: r.file, sheet: r.sheet } };
  return { from: 'own', b: own };
}
/**
 * The unit's form file is not on this PC and the app has no kept copy of it (P-224; with a kept copy `produce` fills
 * that one and never calls `formTpl` for the file). A `TemplateError`, so the window offers the form of the app.
 */
export class MissingTplError extends TemplateError {
  constructor(public file: string) {
    super(
      'Δεν βρέθηκε το αρχείο ' +
        file +
        ". Διάλεξε το αρχείο ξανά στις Ρυθμίσεις › Αρχεία Excel, ή βγάλ' το με το έντυπο της εφαρμογής.",
    );
  }
}
/** What the screens say when ΗΚΑΠ has no file of the unit (PB.2b). */
export const OWN_ONLY_TEXT = 'Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας. Διάλεξέ το στον Οδηγό ΗΚΑΠ.';
/**
 * A πυροβολαρχία has no Excel of its own for the ΗΚΑΠ and the app has no ΗΚΑΠ form (PB.2b): nothing is written. A
 * `TemplateError`, so every caller of `produce` already handles it as a stop.
 */
export class OwnOnlyError extends TemplateError {
  constructor() {
    super(OWN_ONLY_TEXT);
  }
}
/**
 * The stop for an ΗΚΑΙ/ΗΚΑΠ export of a unit that has no form of the app and no file of its own.
 * @returns undefined for every other kind and form, and for a πυροβολαρχία that chose its file
 */
export function ownOnlyStop(kind: ExportKind, s: AppState): TplStop | undefined {
  return kind === 'hkai' && !hasAppForm(s.settings) && !ownBinding(s.settings.forms?.hkai).file && !hkOwnFormOf(s.settings)
    ? { form: 'hkai', file: '', ownOnly: true }
    : undefined;
}
/** The failed result of an export that `ownOnlyStop` stops: the window shows the text as a ✕ check and the wizard button. */
export function ownOnlyFail(kind: ExportKind, s: AppState) {
  const tplStop = ownOnlyStop(kind, s);
  return tplStop
    ? { ok: false as const, error: OWN_ONLY_TEXT, checks: [{ level: 'err' as const, text: OWN_ONLY_TEXT }], tplStop }
    : undefined;
}
/**
 * The unit's services file, ΗΚΑΙ file or Εξοδούχοι file was not filled (map not finished, a row change that cannot be
 * done, unknown form): what the screen needs to show the button to its «Χάρτης…».
 * @param e the error of the export or of the preview
 * @returns undefined when `e` is not a template error, the form is not Υπηρεσίες, ΗΚΑΙ or Εξοδούχοι, the unit has no
 *   own file, or the file is an old .xls (the map screen does not read it)
 * @decision Michael 4/12 (template map, step 2d; ΗΚΑΙ since step 3b; Εξοδούχοι since step 5b): the stop gives the way
 *   to the map screen.
 * @see test/cell-map-stop.test.ts
 */
export function tplStopOf(kind: ExportKind, s: AppState, e: unknown): TplStop | undefined {
  if (e instanceof OwnOnlyError) return { form: 'hkai', file: '', ownOnly: true };
  if (e instanceof MissingTplError) {
    return MAPPED.includes(kind) ? { form: formOf(kind, s), file: path.basename(e.file), missing: true } : undefined;
  }
  return e instanceof TemplateError ? mapButton(kind, s) : undefined;
}
/** The exports of a form that the unit can fill from its own file. */
const MAPPED: ExportKind[] = ['froura', 'frouraPsk', 'hkai', 'outs', 'outsPsk'];
/** The way to the map screen of the unit's own file of `kind`; undefined when the form has no map screen or no own file. */
export function mapButton(kind: ExportKind, s: AppState): TplStop | undefined {
  if (!MAPPED.includes(kind)) return undefined;
  const form = formOf(kind, s);
  const file = exportBinding(kind, s).b.file;
  return file && !/\.xls$/i.test(file) ? { form, file: path.basename(file) } : undefined;
}
/**
 * The button «Άνοιξε τον χάρτη…» for a file that WAS written but says some seats of the day are not on the paper (P-151),
 * the ΔΝ are in two lists (P-178) or the unit or a signer changed after the map was saved (P-213).
 * @param warnings the warnings of the export or of the preview
 * @returns undefined when no warning says so
 * @see test/cell-map-skip.test.ts
 */
export function mapOpenOf(kind: ExportKind, s: AppState, warnings: string[]): TplStop | undefined {
  const open =
    skipCountOf(warnings) + unplacedCountOf(warnings) > 0 ||
    dnWarned(warnings) ||
    seenWarned(warnings) ||
    warnings.some(goneWarned) ||
    warnings.some(goneFieldWarned) ||
    noCellWarned(warnings);
  const button = open || warnings.some(oldWarned) ? mapButton(kind, s) : undefined;
  // old cells alone: the button says «Δες τα» (PR 2.15)
  return button && !open ? { ...button, see: true } : button;
}
/**
 * Folder a form of `date` is written to: the form's folder (else the general output folder), plus a `YYYY-MM` subfolder
 * unless `monthly` is turned off.
 * @param date ISODate, local time
 */
export const formDir = (f: FormKind, date: ISODate) => {
  const b = formBinding(f);
  const dir = b.dir || outputDir();
  return b.monthly === false ? dir : path.join(dir, date.slice(0, 7));
};
/**
 * `formDir`, but a folder that does not exist on this PC and cannot be made (its drive or parent is missing) gives the
 * default folder of the app (P-224). The warning says so.
 * @param date ISODate, local time
 */
export function formDirChecked(f: FormKind, date: ISODate): { dir: string; warn?: string } {
  const b = formBinding(f);
  const month = (dir: string) => (b.monthly === false ? dir : path.join(dir, date.slice(0, 7)));
  const base = b.dir || outputDir();
  const r = outDirFor(month(base), month(defaultOutputDir()), base);
  // a stick that is out: «Το USB δεν είναι στη θέση του», and where the paper went instead (P-173)
  return r.warn ? { ...r, warn: folderWarn(base, isRemovable(base), r.dir, r.warn) } : r;
}
/** The template list shown in Settings: the app's own or the chosen file per form, plus the generated check grid. */
export const templates = (): TemplateInfo[] => [
  ...TPL.map((t) => {
    const f: FormKind =
      t.file === 'froura.xlsx'
        ? 'froura'
        : t.file === 'froura-spen.xlsx'
          ? 'frouraSpen'
          : t.id === 'hkai'
            ? 'hkai'
            : 'outs';
    const b = ownBinding(store?.state.settings.forms?.[f]);
    const name = unitText(t.name, unitKindOf(store?.state.settings));
    return b?.file
      ? { id: t.id, name, file: b.file, ok: fs.existsSync(b.file), custom: true }
      : {
          id: t.id,
          name,
          file: t.file,
          ok: fs.existsSync(tplPath(t.file)),
          custom: fs.existsSync(path.join(USER_TPL, t.file)),
        };
  }),
  {
    id: 'check',
    name: 'Έλεγχος υπηρεσιών (μηνιαίο πλέγμα)',
    file: 'δημιουργείται από την εφαρμογή',
    ok: true,
    custom: false,
  },
];
