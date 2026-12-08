// The copy the app keeps of the unit's form, used when the unit's file is not on this PC (P-224).
//
// Purpose: `keptForMissing` finds the kept copy `map-<sha1>.xlsx` of a form whose file is missing and `keptWarning` says
//   so in the warnings of the export; `outDirFor` picks the folder a paper is written to when the wanted folder cannot
//   be made.
// Does NOT: fill a form (build.ts does), read `Settings` by itself or write the unit's file.
// Owner layer: main (architecture), `features/exports`. Imports only `cellMapCarry` and node `fs`/`path`.
// Why: a stick copy brought the data and the kept copies to a new PC, but not the unit's files nor its drives: the
//   export stopped with «δεν βρέθηκε το αρχείο» although the app held the exact form.
// Covering test: test/forms-missing-file.test.ts.
import fs from 'fs';
import path from 'path';
import type { Phase } from '../../../core/model/duty';
import type { AppState } from '../../../core/model/state';
import type { CellMap } from '../../../core/excel-in/cellMap';
import { priorKept } from '../../cellMapCarry';

/** The name of a map: the file name of the form without its extension. */
export const mapNameOf = (file: string): string => path.basename(file).replace(/\.xls[xm]?$/i, '');

/**
 * The kept copy of the form whose file `file` is missing.
 * @param dir the folder «Πρότυπα εντύπων»
 * @param kind the map kind of the form (`services`, `hkai` or `outs`)
 * @param phase the services form (each phase has its own map)
 * @returns the bytes of the latest finished map's file with the same file name, or null when the app has none (an old
 *   .xls has no map, so none)
 */
export async function keptForMissing(
  dir: string,
  s: AppState,
  kind: CellMap['kind'],
  file: string,
  phase?: Phase,
): Promise<Buffer | null> {
  if (/\.xls$/i.test(file)) return null;
  // hash '': no file is «the same», so every done map of this name is a candidate, the latest first
  return (await priorKept(dir, s, { kind, name: mapNameOf(file), hash: '', phase }))?.copy ?? null;
}

/** The warning of an export that used the kept copy. */
export const keptWarning = (file: string): string =>
  'Βγήκε με το αντίγραφο του εντύπου που κράτησε η εφαρμογή (δεν βρέθηκε το ' + path.basename(file) + ').';

/**
 * The folder a paper is written to: `wanted` when it exists or can be made, else `fallback`.
 * @returns the folder, and a warning when the fallback was used («Ο φάκελος … δεν υπάρχει σε αυτόν τον υπολογιστή»)
 */
export function outDirFor(wanted: string, fallback: string, shown = wanted): { dir: string; warn?: string } {
  try {
    fs.mkdirSync(wanted, { recursive: true });
    return { dir: wanted };
  } catch {
    return {
      dir: fallback,
      warn: 'Ο φάκελος ' + shown + ' δεν υπάρχει σε αυτόν τον υπολογιστή. Γράφτηκε στο ' + fallback + '.',
    };
  }
}

/**
 * Is a folder usable, or can the app make it? True when it is a folder, or its nearest existing parent is one (the drive
 * is there). False when the drive or a parent is missing, or a file is in the way.
 */
export function dirUsable(dir: string): boolean {
  for (let d = dir; ; d = path.dirname(d)) {
    try {
      return fs.statSync(d).isDirectory();
    } catch {
      if (path.dirname(d) === d) return false;
    }
  }
}
