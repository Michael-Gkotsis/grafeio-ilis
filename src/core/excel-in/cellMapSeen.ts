// The unit and the signers a map was saved with, and the warning when they change (P-213).
//
// Purpose: `seenOf` takes the unit lines, the unit name and the two signers of the settings (`CellMap.seen`, written when
//   the map is saved); `seenChanges` says what is different now; `seenWarnings` is the ONE warning of an export; `seenOld`
//   finds the cells of the form that still hold an old value and gives the proposal (the same text with the word of
//   `MAP_WORDS` in its place: {unit1}…{unit3}, {unitName}, {commander}, {sergeant}).
// Does NOT: read a file, change a map, or write the settings.
// Owner layer: core/excel-in (pure).
// Why: after «Ίλη → Λόχος» and a new commander the unit's own forms kept the old unit and the old signer and nothing said
//   it (P-213, Michael 7/12). The map knows what the unit was when it was saved, so it can tell.
// Covering test: test/pr2-map-seen.test.ts.
import type { Settings } from '../model/settings';
import { upperKey } from '../lib/text';
import type { CellMap, MapSeen } from './cellMapTypes';

/** The words of the map for the unit and the signers, with the part of `MapSeen` each one reads. */
export const SEEN_WORDS = [
  { word: '{unit1}', label: 'Γραμμή μονάδας 1', name: 'γραμμή μονάδας 1' },
  { word: '{unit2}', label: 'Γραμμή μονάδας 2', name: 'γραμμή μονάδας 2' },
  { word: '{unit3}', label: 'Γραμμή μονάδας 3', name: 'γραμμή μονάδας 3' },
  { word: '{unitName}', label: 'Όνομα μονάδας', name: 'όνομα μονάδας' },
  { word: '{commander}', label: 'Διοικητής', name: 'διοικητής' },
  { word: '{sergeant}', label: 'Λοχίας', name: 'λοχίας' },
] as const;

/** The start of the warning of the export; the export result offers «Άνοιξε τον χάρτη…» when it finds it. */
export const SEEN_MARK = 'Η μονάδα ή οι υπογραφές άλλαξαν μετά τον χάρτη του ';

/** The unit texts of the settings now. */
export const seenOf = (settings: Pick<Settings, 'unit' | 'unitName' | 'signers'>): MapSeen => ({
  unit: [...(settings.unit || [])].slice(0, 3),
  unitName: settings.unitName || '',
  commander: settings.signers?.commander || '',
  sergeant: settings.signers?.sergeant || '',
});

/** One text of the unit as it was and the word that writes it now. */
export interface SeenValue {
  /** The word of `MAP_WORDS` that gives the value of today. */
  word: string;
  /** The words of the change: «διοικητής». */
  name: string;
  /** The text of the unit when the map was saved; '' = there was none (it cannot be found in a cell). */
  was: string;
  /** The text of today. */
  now: string;
}

/** Every unit text of `seen` with the text of today, in the order of `SEEN_WORDS`. */
export function seenValues(seen: MapSeen, settings: Pick<Settings, 'unit' | 'unitName' | 'signers'>): SeenValue[] {
  const now = seenOf(settings);
  const pairs: [string, string][] = [
    [seen.unit[0] || '', now.unit[0] || ''],
    [seen.unit[1] || '', now.unit[1] || ''],
    [seen.unit[2] || '', now.unit[2] || ''],
    [seen.unitName, now.unitName],
    [seen.commander, now.commander],
    [seen.sergeant, now.sergeant],
  ];
  return SEEN_WORDS.map((w, i) => ({ word: w.word, name: w.name, was: pairs[i][0].trim(), now: pairs[i][1].trim() }));
}

/** What changed since the map was saved: the values whose text is not the same now (capitals and accents ignored). */
export const seenChanges = (seen: MapSeen, settings: Pick<Settings, 'unit' | 'unitName' | 'signers'>): SeenValue[] =>
  seenValues(seen, settings).filter((v) => upperKey(v.was) !== upperKey(v.now));

/**
 * The warning of an export for a map saved with `seen` when the unit or a signer is not the same now.
 * @returns [] when the map has no `seen` (older maps) or nothing changed
 */
export function seenWarnings(map: CellMap, settings: Pick<Settings, 'unit' | 'unitName' | 'signers'>): string[] {
  const changed = map.seen ? seenChanges(map.seen, settings) : [];
  if (!changed.length) return [];
  return [SEEN_MARK + map.name + ': ' + changed.map((v) => v.name).join(', ') + '. Άνοιξε τον χάρτη.'];
}

/** True when a warning of an export is the one of `seenWarnings`. */
export const seenWarned = (warnings: string[]): boolean => warnings.some((w) => w.startsWith(SEEN_MARK));

/**
 * The text of a cell with the OLD value of a unit text in it (a part of the cell, whole words, capitals and accents
 * ignored) replaced by the word of the map, or null when no old value is in it.
 * @param changed the values that changed (`seenChanges`); a value with no old text is never looked for
 */
export function seenProposal(text: string, changed: SeenValue[]): string | null {
  // the longest old text first: «4η ΙΛΗ» must win over «ΙΛΗ»
  const found = [...changed]
    .filter((v) => v.was.length >= 2)
    .sort((a, b) => b.was.length - a.was.length)
    .filter((v) => replaceKey(text, v.was, v.word) !== text.normalize('NFC'));
  if (!found.length) return null;
  return found.reduce((done, v) => replaceKey(done, v.was, v.word), text);
}

const LETTER = /[\p{L}\p{N}]/u;

/**
 * `text` with every whole-word place that reads like `old` (accents and case ignored) changed to `word`. `text` is
 * taken as NFC, so a position in the text is the same position in its `upperKey`.
 */
function replaceKey(text: string, old: string, word: string, from = 0): string {
  const flat = text.normalize('NFC');
  const keyed = upperKey(flat);
  const key = upperKey(old.normalize('NFC'));
  if (keyed.length !== flat.length) return text;
  const at = keyed.indexOf(key, from);
  if (at < 0) return flat;
  const end = at + key.length;
  const whole = !LETTER.test(flat[at - 1] || ' ') && !LETTER.test(flat[end] || ' ');
  if (!whole) return replaceKey(flat, old, word, at + 1);
  return replaceKey(flat.slice(0, at) + word + flat.slice(end), old, word, at + word.length);
}
