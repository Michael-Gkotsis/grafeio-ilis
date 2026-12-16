// Pure rules of the row «Γενικό πρότυπο υπηρεσιών της μονάδας» (PC.5a, mockup C10): the sets, where each comes out from,
//   the map line of each set and the settings the choices write.
// Purpose: `generalSets`, `fromChoices`, `mapLineOf`, `withFrom`, `generalPatch`, `GEN_WORDS`.
// Does NOT: render, call `window.api` or read a file (the map line reads only the saved maps of the settings).
// Owner layer: renderer/pages/settings. Why: the card needs words and one `setSettings` patch; both are testable alone.
// Covering test: test/pc5-general.test.ts, test/pc5-general-screen.test.ts.
import { cellMapsOf } from '../../../../core/excel-in/cellMap';
import { svcFormOf, svcSourceOf, readSvcFrom, type SvcFrom } from '../../../../core/forms/svcSource';
import { phaseList, phaseName } from '../../../../core/model/settingsAccess';
import type { Settings } from '../../../../core/model/settings';
import type { FormKind } from '../../../../shared/sources';

/** The words of the row. */
export const GEN_WORDS = {
  title: 'Γενικό πρότυπο υπηρεσιών της μονάδας',
  sub: 'για όλα τα σετ υπηρεσιών',
  none: 'Δεν έχεις βάλει γενικό πρότυπο. Κάθε σετ βγαίνει από το δικό του αρχείο ή από το έντυπο της εφαρμογής.',
  from: 'Από πού βγαίνει',
} as const;

/** One set of services in the row. */
export interface GenSet {
  id: string;
  name: string;
  form: Extract<FormKind, 'froura' | 'frouraSpen'>;
  /** Where it comes out from now (the choice, or the rule when it has none). */
  from: SvcFrom;
  /** The file of its own form, for the label «Δικό του αρχείο: …». */
  ownFile?: string;
}

/** The sets of services, each with the form it rides on and where it comes out from. */
export const generalSets = (st: Settings): GenSet[] =>
  phaseList(st).map((p) => {
    const form = svcFormOf(st, p.id);
    const ownFile = st.forms?.[form]?.file;
    return { id: p.id, name: phaseName(st, p.id), form, from: svcSourceOf(st, p.id), ...(ownFile ? { ownFile } : {}) };
  });

/**
 * The choices of «Από πού βγαίνει»: the general file only when there is one, its own file only when its form has one (the file
 * itself is chosen in the row of the form below, «Το Excel της μονάδας…»).
 */
export function fromChoices(hasGeneral: boolean, own: string | undefined, baseName: (f: string) => string) {
  return [
    ...(hasGeneral ? [{ value: 'gen' as const, label: 'Το γενικό πρότυπο' }] : []),
    ...(own ? [{ value: 'own' as const, label: 'Δικό του αρχείο: ' + baseName(own) }] : []),
    { value: 'app' as const, label: 'Το έντυπο της εφαρμογής' },
  ];
}

/** The value the select shows: «own» with no file of its own IS the app's form (svcSource.ts), so it shows that. */
export const shownFrom = (set: GenSet): SvcFrom => (set.from === 'own' && !set.ownFile ? 'app' : set.from);

/**
 * The map state of a set on the general file, from the saved maps (found by the file name and the set).
 * @param name the file name of the general file without its extension (`mapName`)
 */
export function mapLineOf(st: Settings, setName: string, setId: string, name: string): string {
  const m = cellMapsOf(st).find((x) => x.kind === 'services' && x.phase === setId && x.name === name);
  if (!m) return setName + ' δεν έχει χάρτη';
  return setName + (m.done ? ' πλήρης (' : ' δεν είναι έτοιμος (') + m.slots.length + ' κελιά)';
}

/** The `svcFrom` after the choice of one set (the others stay). */
export const withFrom = (st: Settings, setId: string, from: SvcFrom): Record<string, SvcFrom> => ({
  ...readSvcFrom(st.svcFrom),
  [setId]: from,
});

/** The patch of `setSettings` for a new general file, or for taking it away (`file` empty). */
export const generalPatch = (file: string, sheet?: string): Partial<Settings> =>
  file ? { svcGeneral: { file, ...(sheet ? { sheet } : {}) } } : { svcGeneral: undefined };
