// What the app already knows about a unit's file that the user has just picked: its map, or the map of the form before.
//
// Purpose: `mapKnown` answers «the map of this very file is kept» (with its cells), «the map is not finished» or «the
//   file changed: the app has the map of an earlier form of the same file» (PR 2.13, P-091 P-228 P-179 a). `knownSay`
//   gives the words of the message; `noteTo` / `copiesFor` keep the copies made before a map was saved (R3-1).
// Does NOT: read a file, hash it or change a map; the caller gives the hash.
// Owner layer: core/excel-in (pure).
// Why: the old windows after «Το Excel της μονάδας…» said nothing of a map that was kept, so the sergeant believed that
//   all the work was lost.
// Covering test: test/pr213-forms-first.test.ts.
import type { Phase } from '../model/duty';
import { cellMapsOf, type CellMap } from './cellMap';
import { priorMaps } from './cellMapMove';

/** What is known of a picked file. */
export type MapKnown =
  | { kind: 'kept'; cells: number }
  | { kind: 'draft'; cells: number }
  | { kind: 'copy' }
  | { kind: 'changed' };

/**
 * @param settings the settings (`cellMaps`)
 * @param kind the map kind of the form
 * @param name the file name without its extension
 * @param hash sha1 (hex) of the picked file
 * @param phases the services forms of the form (each phase has its own map); `[undefined]` for the ΗΚΑΙ and Εξοδούχοι
 * @returns null when nothing is known: the file is new to the app
 */
export function mapKnown(
  settings: { cellMaps?: unknown } | undefined,
  kind: CellMap['kind'],
  name: string,
  hash: string,
  phases: (Phase | undefined)[],
): MapKnown | null {
  const own = cellMapsOf(settings).filter(
    (m) => m.kind === kind && m.hash === hash && (kind !== 'services' || phases.includes(m.phase)),
  );
  const done = own.filter((m) => m.done);
  if (done.length) return { kind: 'kept', cells: Math.max(...done.map((m) => m.slots.length)) };
  if (own.length) return { kind: 'draft', cells: Math.max(...own.map((m) => m.slots.length)) };
  // a file «Αποθήκευση αντιγράφου ως…» made from the file of a finished map (R3-1)
  if (cellMapsOf(settings).some((m) => m.done && m.kind === kind && !!m.copies?.includes(hash)))
    return { kind: 'copy' };
  return phases.some((phase) => priorMaps(settings, kind, name, hash, phase).length > 0) ? { kind: 'changed' } : null;
}

/** The message after the file was picked; null = nothing to say (a new file: the map screen opens). */
export function knownSay(known: MapKnown | null): string | null {
  if (!known) return null;
  if (known.kind === 'kept') return 'Ο χάρτης κρατήθηκε (' + known.cells + ' κελιά)';
  if (known.kind === 'draft')
    return 'Ο χάρτης αυτού του αρχείου δεν είναι έτοιμος. Πάτα «Χάρτης…» για να τον τελειώσεις.';
  if (known.kind === 'copy')
    return 'Το αρχείο είναι αντίγραφο του εντύπου με χάρτη. Πάτα «Χάρτης…» για να το ελέγξεις.';
  return 'Το αρχείο άλλαξε. Πάτα «Χάρτης…» για να δεις τι άλλαξε και να τον ελέγξεις.';
}

/**
 * Copies made with «Αποθήκευση αντιγράφου ως…» before the map of their source was saved (R3-1): source hash → copy hashes.
 * Kept in the memory of the session; the map takes them when it is saved (`CellMap.copies`).
 */
export type CopyNotes = Map<string, string[]>;

/** Adds one copy to the notes (no repeat, no copy of itself). */
export function noteTo(notes: CopyNotes, source: string, copy: string): void {
  if (source === copy) return;
  const have = notes.get(source) || [];
  if (!have.includes(copy)) notes.set(source, [...have, copy]);
}

/** The copies of a map to store: the ones it has, then the noted ones, no repeat, never its own hash. */
export function copiesFor(notes: CopyNotes, hash: string, have: string[] | undefined): string[] | undefined {
  const all = [...new Set([...(have || []), ...(notes.get(hash) || [])])].filter((h) => h !== hash);
  return all.length ? all : undefined;
}
