// What the app knows about a unit's file the user has just picked: its map, an unfinished map, or the map of the form before.
//
// Purpose: `knownMapOf` hashes the picked .xlsx and asks `mapKnown` (core/excel-in/cellMapKnown.ts); `formPick` puts the
//   answer in `FormInfo.map` so the card says «Ο χάρτης κρατήθηκε (48 κελιά)» (PR 2.13, P-091 P-228).
// Does NOT: bind the file, write a setting or open a window; an old .xls or an unreadable file knows nothing.
// Owner layer: main (architecture), `features/forms`. Imports `cellMapIpc` for the phases and the kind of a form.
// Why: the answer needs the sha1 of the file bytes (a map is tied to them), and only main reads the file.
// Covering test: test/pr213-forms-first.test.ts (the pure part).
import type { FormKind } from '../../../shared/sources';
import { mapKnown, type MapKnown } from '../../../core/excel-in/cellMapKnown';
import { store } from '../../app/state';
import { tplHash } from '../../shared/forms/cellFill';
import { xlsxBuffer } from '../../tplAdapt';
import { mapName } from '../exports';
import { kindOf, mapPhases } from './cellMapIpc';

/** True for a form that has a «Χάρτης…» (not the monthly check). */
const MAPPED = new Set<FormKind>(['froura', 'frouraSpen', 'hkai', 'outs']);

/** @returns what is known of the file, or undefined for another form, an old .xls or a file that cannot be read */
export async function knownMapOf(f: FormKind, file: string): Promise<MapKnown | undefined> {
  if (!MAPPED.has(f) || /\.xls$/i.test(file)) return undefined;
  try {
    const hash = tplHash(await xlsxBuffer(file));
    const kind = kindOf(f);
    const phases = kind === 'services' ? mapPhases(f).map((p) => p.id) : [undefined];
    return mapKnown(store.state.settings, kind, mapName(file), hash, phases) || undefined;
  } catch {
    return undefined;
  }
}
