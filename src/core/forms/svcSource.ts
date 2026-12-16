// Where a set of services («Σετ υπηρεσιών») comes out from: the general file of the unit, its own file or the app's form.
//
// Purpose: `svcSourceOf` resolves the choice of a set (PC.5a, mockup C10), `svcFileOf` gives the file and sheet the export
//   fills, `svcFormOf` the form kind (`froura` / `frouraSpen`) of a set, `readSvcFrom` reads the stored choices.
// Does NOT: read a file, check a map or save anything; `main/features/exports` and the settings card call it.
// Owner layer: core/forms (pure).
// Why: until PC.5a a set rode on the file of its base form (ΣΒΕΝ-like → `forms.froura`, ΣΠΕΝ-like → `forms.frouraSpen`);
//   the unit now may give ONE services Excel for every set. With no `svcGeneral` and no `svcFrom` the answer is exactly the
//   old one for every set, so a unit that sets nothing sees no change.
// Covering test: test/pc5-general.test.ts.
import type { Phase } from '../model/duty';
import type { FormBinding } from '../model/bindings';
import type { Settings } from '../model/settings';
import { phaseBase, phaseList, phaseName } from '../model/settingsAccess';

/** Where a set comes out from: the general file, the file of its own form, or the form of the app. */
export type SvcFrom = 'gen' | 'own' | 'app';

/** The services form kind of a set: ΣΒΕΝ-like sets use `froura`, ΣΠΕΝ-like `frouraSpen`. */
export const svcFormOf = (st: Settings, phase: Phase): 'froura' | 'frouraSpen' =>
  phaseBase(st, phase) === 'spen' ? 'frouraSpen' : 'froura';

/** The stored choices cleaned: only the three known words, never throws. */
export function readSvcFrom(raw: unknown): Record<string, SvcFrom> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(([, v]) => v === 'gen' || v === 'own' || v === 'app'),
  ) as Record<string, SvcFrom>;
}

/** The general file of the unit, or undefined. */
export const generalOf = (st: Settings): Pick<FormBinding, 'file' | 'sheet'> | undefined =>
  st.svcGeneral?.file ? st.svcGeneral : undefined;

/**
 * Where the set `phase` comes out from.
 * @decision Michael 15/12 (Q18): an explicit choice wins; with none the file of its own form when it has one, else the
 *   general file when there is one, else the app's form. A choice of 'gen' with no general file is not a choice.
 * @returns 'own' for a set with no choice, no general file and no file of its form too (it is the app's form then, as before)
 */
export function svcSourceOf(st: Settings, phase: Phase): SvcFrom {
  const chosen = readSvcFrom(st.svcFrom)[phase];
  const hasGen = !!generalOf(st);
  if (chosen === 'gen' && hasGen) return 'gen';
  if (chosen === 'own' || chosen === 'app') return chosen;
  if (st.forms?.[svcFormOf(st, phase)]?.file) return 'own';
  return hasGen ? 'gen' : 'own';
}

/**
 * The file and sheet the set is filled from.
 * @returns `from` and, for 'gen' and 'own', the file (empty when 'own' has no file = the app's form, as today); 'app' has none
 */
export function svcFileOf(st: Settings, phase: Phase): { from: SvcFrom; file?: string; sheet?: string } {
  const from = svcSourceOf(st, phase);
  if (from === 'app') return { from };
  const b: Pick<FormBinding, 'file' | 'sheet'> | undefined =
    from === 'gen' ? generalOf(st) : st.forms?.[svcFormOf(st, phase)];
  return { from, ...(b?.file ? { file: b.file } : {}), ...(b?.sheet ? { sheet: b.sheet } : {}) };
}

/**
 * The choices of a new set made as a copy of `from`: it follows its base, so an explicit choice of the base is copied.
 * @returns the whole new `svcFrom`, or undefined when nothing is stored for `from` (the copy follows the same rule)
 */
export function svcFromForCopy(st: Settings, from: Phase, to: Phase): Record<string, SvcFrom> | undefined {
  const all = readSvcFrom(st.svcFrom);
  return all[from] ? { ...all, [to]: all[from] } : undefined;
}

/**
 * Every set that comes out from the general file, of BOTH services forms (PC.5b): the sets the map screen of the general
 * file offers. Empty when the unit has no general file.
 * @returns the sets in the order of `phaseList`, with their screen names
 */
export function genSets(st: Settings): { id: Phase; name: string }[] {
  if (!generalOf(st)) return [];
  return phaseList(st)
    .filter((x) => svcSourceOf(st, x.id) === 'gen')
    .map((x) => ({ id: x.id, name: phaseName(st, x.id) }));
}
