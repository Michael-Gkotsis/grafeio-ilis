// Pure rules of the step «Στο χαρτί» of «Νέα υπηρεσία» (PC.4a, mockup C7): the order of the services on the paper, the look,
//   the papers and what the save and the map need from the answers.
// Purpose: `shownOf`, `canMove`, `atOf` (the order in the app's own ΦΡΟΥΡΑ), `unitPaper` (the unit's own Excel of the set: file and
//   done map), `lookChoices` / `defaultLook` («Όπως η υπηρεσία…»), `pendingOf` (what the map receives), the words of the step.
// Does NOT: render anything, hold state (usePlace.ts) or save (the dialog runs `addBlock` and then opens the map).
// Owner layer: renderer/features/duty-blocks. Imports core and shared only.
// Why: the app's ΦΡΟΥΡΑ follows the order of the blocks, so «Σειρά» is the field `at` of `addBlock` (one command, one undo); the
//   unit's Excel is NOT written here: the map opens with the rows copied (Michael, Q17 = «wait»).
// Covering test: test/pc4-place.test.ts.
import { cellMapsOf, type CellMap } from '../../../../core/excel-in/cellMap';
import { mapServices, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { placeRows } from '../../../../core/excel-in/cellMapPlace';
import { svcFileOf } from '../../../../core/forms/svcSource';
import { phaseBase } from '../../../../core/model/settingsAccess';
import type { AppState } from '../../../../core/model/state';
import { blocksOf, type BlockDef, type Phase } from '../../../../shared/domain';
import type { FormKind } from '../../../../shared/sources';
import type { PendingCopy } from '../../../shared/model';

/** The answers of the step. */
export interface PlaceAnswer {
  /** Where the new service stands among the services shown: 0…shown.length (the end = where it goes without an answer). */
  pos: number;
  /** `SvcOpt.value` of «Όπως η υπηρεσία…», `''` = the first choice of the app, `'simple'` = «Απλή». */
  look: string;
  /** The unit's own Excel is ticked. */
  excel: boolean;
}

/** The first answers: at the end, the look of the service above, the unit's Excel ticked when there is one. */
export const PLACE_START: PlaceAnswer = { pos: Number.MAX_SAFE_INTEGER, look: '', excel: true };

/** The services of the set that show on the paper list (a deleted one is not in it). */
export const shownOf = (state: AppState, phase: Phase): BlockDef[] =>
  blocksOf(state.settings, phase).filter((b) => !b.gone);

/** The place of the new service among `shown`, kept inside 0…`shown.length`. */
export const posOf = (a: PlaceAnswer, shown: BlockDef[]): number => Math.max(0, Math.min(shown.length, a.pos));

/** Can the new service move one place (`-1` up, `1` down)? Λ/Υ-Δ/Υ is fixed: nothing passes it (as `moveOf` of the cards). */
export function canMove(shown: BlockDef[], pos: number, dir: -1 | 1): boolean {
  const next = shown[dir < 0 ? pos - 1 : pos];
  return !!next && next.kind !== 'ly';
}

/**
 * The `at` of the `addBlock` command: the index in the full list of the set. Missing at the END, so a service nobody moved
 * saves exactly as before.
 */
export function atOf(state: AppState, phase: Phase, pos: number): number | undefined {
  const shown = shownOf(state, phase);
  if (pos >= shown.length) return undefined;
  const at = blocksOf(state.settings, phase).findIndex((b) => b.id === shown[pos].id);
  return at < 0 ? undefined : at;
}

/** The unit's own services Excel of the set, with the map the user finished. */
export interface UnitPaper {
  form: Extract<FormKind, 'froura' | 'frouraSpen'>;
  /** Path of the file as saved in the settings. */
  file: string;
  map: CellMap;
  svcs: SvcOpt[];
}

/** The form of the unit's Excel a set is written on: ΣΒΕΝ-like sets use `froura`, ΣΠΕΝ-like `frouraSpen`. */
export const formOfPhase = (state: AppState, phase: Phase): UnitPaper['form'] =>
  phaseBase(state.settings, phase) === 'spen' ? 'frouraSpen' : 'froura';

/**
 * The unit's own Excel for the set, or null: no file, an old .xls (it has no map) or no FINISHED map for this set.
 * Only then the step offers the file: «Μόνο ένα έντυπο με ετοιμο χάρτη παίρνει γραμμές με ασφάλεια».
 */
export function unitPaper(state: AppState, phase: Phase): UnitPaper | null {
  const form = formOfPhase(state, phase);
  // PC.5a: the file the set comes out from (the general file, or the file of its form as before)
  const file = svcFileOf(state.settings, phase).file;
  if (!file || /\.xls$/i.test(file)) return null;
  const map = cellMapsOf(state.settings).find((m) => m.kind === 'services' && m.done && m.phase === phase);
  return map ? { form, file, map, svcs: mapServices(state, phase) } : null;
}

/** The services whose rows the map knows: the choices of «Όπως η υπηρεσία…» (each as `SvcOpt.value` and its label). */
export const lookChoices = (paper: UnitPaper | null): SvcOpt[] =>
  paper ? paper.svcs.filter((svc) => !!placeRows(paper.map.slots, paper.svcs, svc.value)) : [];

/** `SvcOpt.value` of a block. */
export const svcValueOf = (b: BlockDef | undefined): string => (b ? 'blk:' + b.id : '');

/**
 * The service whose rows are copied: the answer, else the service above the new one, else the one below it. `''` = none (the
 * app's own look only).
 */
export function lookOf(a: PlaceAnswer, shown: BlockDef[], pos: number, choices: SvcOpt[]): string {
  if (a.look === 'simple') return '';
  const has = (value: string) => choices.some((svc) => svc.value === value);
  if (a.look && has(a.look)) return a.look;
  const near = [...shown.slice(0, pos).reverse(), ...shown.slice(pos)].map(svcValueOf).find(has);
  return near || '';
}

/** What the map receives (`useMapOpen`), or null when the unit's Excel is not ticked or has nothing to copy. */
export function pendingOf(
  state: AppState,
  phase: Phase,
  name: string,
  a: PlaceAnswer,
  paper: UnitPaper | null,
): PendingCopy | null {
  if (!paper || !a.excel) return null;
  const shown = shownOf(state, phase);
  const pos = posOf(a, shown);
  const like = lookOf(a, shown, pos, lookChoices(paper));
  if (!like) return null;
  const under = svcValueOf(shown[pos - 1]);
  return { phase, name: name.trim(), like, ...(under ? { under } : {}) };
}

/** The rows the copy makes and the row they start below (the last row of `under`, else of `like`), or null without rows. */
export function excelRows(
  paper: UnitPaper | null,
  like: string,
  under: string,
): { rows: number; under: number } | null {
  const src = paper && like ? placeRows(paper.map.slots, paper.svcs, like) : null;
  if (!paper || !src) return null;
  const after = under && under !== like ? placeRows(paper.map.slots, paper.svcs, under) : null;
  return { rows: src.n, under: (after || src).to };
}

/** The file name without its folder. */
export const fileName = (file: string): string => file.split(/[\\/]/).pop() || file;

/** The question of the step. */
export const placeQuestion = (name: string): string =>
  'Πού μπαίνει η «' + (name.trim() || 'νέα υπηρεσία') + '» στο χαρτί;';

/** The line under the Excel row. */
export const EXCEL_AFTER = 'Μετά την αποθήκευση ανοίγει ο χάρτης για να δεις τις προτάσεις.';

/** What «Παράλειψη» tells. */
export const SKIP_NOTE =
  'Παράλειψη: η υπηρεσία μπαίνει στο χαρτί όπως σήμερα, και στο Excel της μονάδας μόνο με τον «Χάρτη…».';

/**
 * «N γραμμές» of the app's own form, and where they go: the services of the template keep their own boxes, an own service gets a
 * table under them, in the order of the own services (core/duty/froura.ts `frouraTables`). So the order list moves it on the
 * paper only among the own services; among the others it changes the order of the screens.
 */
export const seatsText = (n: number): string =>
  (n === 1 ? '1 γραμμή' : n + ' γραμμές') +
  ' σε δικό της πίνακα κάτω από τους πίνακες του εντύπου, με τη σειρά των δικών σου υπηρεσιών';

/** «N νέες γραμμές κάτω από τη R». */
export const newRowsText = (rows: number, under: number): string =>
  (rows === 1 ? '1 νέα γραμμή' : rows + ' νέες γραμμές') + ' κάτω από τη ' + under;
