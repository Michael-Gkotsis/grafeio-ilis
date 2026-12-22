// Old texts that name another unit's people or another day's weekday (PR 2.15; P-212, P-183, P-268).
//
// Purpose: the small checks `oldCells` (cellMapOld.ts) adds: `otherName` (a rank, the specialty in parentheses and a full name
//   that is NOT a person of the app: the officer of the unit the form came from), `penaltyLine` (a penalty or leave word with
//   a number: «ΚΡΑΤΗΣΗ 3 ΗΜΕΡΕΣ»), `weekdays` (the weekday names a text holds), `weekdayText` (the same text with the
//   weekday as `{weekday}`) and `besideList` (a text to the right of a list cell, in the row of the list).
// Does NOT: look at a whole sheet or a map, decide the proposal (cellMapOldProp.ts) or read a file.
// Owner layer: core/excel-in (pure). Imports only the shared names of cellMapOldIndex.ts, so there is no import cycle.
// Why: the old check knew only people of the app. A form that was copied from another unit kept that unit's officer, the
//   penalties of its men and the weekday of the day it was written, and a text beside a list cell stood next to the wrong
//   man (sim P-183, P-268: «401 ΓΣΝΑ»).
// Covering test: test/pr215-old-texts.test.ts.
import { DOW_FULL } from '../lib/dates';
import { upperKey } from '../lib/text';
import { dropRankClass } from '../people/rankNames';
import { CADRE_RANKS, SOLDIER_RANKS } from '../people/ranks';
import { oldKey, type OldIndex } from './cellMapOldIndex';
import type { MapSlot } from './cellMapTypes';
import { refRC } from './cellMapShift';

/** Words of a label of a form that follow a rank («ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ»): never part of a name. */
const LABEL_WORDS = new Set([
  'ΥΠΗΡΕΣΙΑΣ',
  'ΥΠΗΡΕΣΙΑ',
  'ΥΠΗΡΕΣΙΕΣ',
  'ΛΟΧΟΥ',
  'ΛΟΧΟΣ',
  'ΙΛΗΣ',
  'ΜΟΝΑΔΑΣ',
  'ΗΜΕΡΑΣ',
  'ΤΗΣ',
  'ΤΟΥ',
  'ΤΩΝ',
  'ΣΤΕΛΕΧΟΥΣ',
  'ΘΑΛΑΜΟΥ',
  'ΔΙΟΙΚΗΤΗΣ',
  'ΥΠΟΓΡΑΦΗ',
]);

/** A name word: letters (accents already dropped), at least 3 of them. */
const NAME_WORD = /^[Α-ΩA-Z][Α-ΩA-Z.'-]{2,}$/;
/** Rank, (specialty), and 2 to 4 name words: the way the app writes a person («ΣΤΡ (ΤΘ) ΜΟΥΡΤΟΣ ΦΙΛΙΠΠΟΣ»). */
const WITH_SPEC = /^([Α-ΩA-Z][Α-ΩA-Z.]{1,12})\s*\(\s*[Α-ΩA-Z.-]{1,8}\s*\)\s+(\S+(?:\s+\S+){1,3})$/;
const RANKS = new Set([...SOLDIER_RANKS, ...CADRE_RANKS].map(oldKey));

/**
 * True when `text` names a person with a rank in front: «ΑΝΘΛΓΟΣ (ΠΖ) ΜΠΑΛΤΑΣ ΚΩΝΣΤΑΝΤΙΝΟΣ» (the specialty in parentheses),
 * or a known rank and 2 or 3 name words («ΛΧΙΑΣ ΡΑΛΛΗΣ ΝΙΚΟΣ»). Call it after the people of the app were looked for: a
 * person of the app is a `name`, not another unit's.
 */
export function otherName(text: string): boolean {
  const key = dropRankClass(upperKey(text).trim());
  const spec = WITH_SPEC.exec(key);
  if (spec) return spec[2].split(/\s+/).every((w) => NAME_WORD.test(w) && !LABEL_WORDS.has(w));
  const words = key.split(/\s+/);
  const names = words.slice(1);
  return (
    RANKS.has(words[0]) &&
    names.length >= 2 &&
    names.length <= 3 &&
    names.every((w) => NAME_WORD.test(w) && !LABEL_WORDS.has(w))
  );
}

/** True when `text` holds a penalty or leave word (whole words) and a number: «ΚΡΑΤΗΣΗ 3 ΗΜΕΡΕΣ» of another unit's man. */
export function penaltyLine(text: string, index: Pick<OldIndex, 'words'>): boolean {
  // the number of a numbered label («3. ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ», «(2) ΚΡΑΤΗΣΗ») is part of the form, not a count of days
  const body = text.replace(/^\s*\(?\d{1,2}\s*[.)]\s*/, '');
  if (!/\d/.test(body)) return false;
  const padded = ' ' + oldKey(body) + ' ';
  return [...index.words].some((word) => padded.includes(' ' + word + ' '));
}

const DAYS = new Map(DOW_FULL.map((day) => [oldKey(day), day]));

/**
 * The weekday names a text holds (whole words, case and accents ignored), in `oldKey` form. A weekday followed by a word of
 * letters is not one: «ΤΡΙΤΗ», «ΤΕΤΑΡΤΗ», «ΠΕΜΠΤΗ» are also ordinals («ΤΡΙΤΗ ΒΑΡΔΙΑ», «ΠΕΜΠΤΗ ΣΚΟΠΙΑ»).
 */
export const weekdays = (text: string): string[] => {
  const words = oldKey(text).split(' ');
  return words.filter((word, i) => DAYS.has(word) && !/^\p{L}/u.test(words[i + 1] || ''));
};

/** `text` with every weekday name changed to `{weekday}`; the rest of the text stays as it is. */
export const weekdayText = (text: string): string =>
  text.replace(/\p{L}+/gu, (word) => (DAYS.has(oldKey(word)) ? '{weekday}' : word));

/**
 * True when the cell at (`r`, `c`) is beside a list cell: the row has a list cell to its left and no map cell to its right
 * (a map cell to the right means the text is the label of that cell). A list cell only: a seat has no row of people.
 * @param row the map cells of the row
 */
export function besideList(row: MapSlot[], c: number): boolean {
  const cols = row.map((slot) => ({ slot, col: refRC(slot.ref).c }));
  return cols.some((x) => x.slot.t === 'list' && x.col < c) && !cols.some((x) => x.col > c);
}
