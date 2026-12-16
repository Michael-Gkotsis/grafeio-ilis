// The line «Αξιωματικοί:» of the back page of the ΗΚΑΙ, with the format the user chose (PC.6c).
//
// Purpose: `personFmt` (a person written by a format of `HK_PERSON_PARTS`) and `hkOffLine` (the text of the duty officers:
//   what was written on the ΗΚΑΙ screen, else the officers of the day by `Settings.hkai.offFmt`, else exactly `hkOffText`).
// Does NOT: write anything, read the cadre duties (the officers are the ones of `dutyOfficerList`) or make capitals (the
//   writers do, like for `hkOffText`).
// Owner layer: core/cadre (pure).
// Why: the app's form, the unit's forms (old detection and map cells) and the picture on the screen must write the SAME
//   line, so all of them call `hkOffLine`. With no `offFmt` it is `hkOffText`, byte for byte.
// Covering test: test/pc6c-parts-core.test.ts.
import type { ISODate } from '../lib/dates';
import { HK_PERSON_PARTS, type HkPersonPart } from '../model/hkaiSettings';
import type { AppState } from '../model/state';
import { fillFmt } from '../reports/combo';
import { cadrePart } from '../excel-in/cellMapSources';
import { dutyOfficerList, hkOffText } from './cadre';

/**
 * A person written with a format: {1} rank, {2} Ο/Σ, {3} last name, {4} first name, {5} phone. An empty part leaves no empty
 * brackets or double separators (`fillFmt`).
 * @param get what each part writes of the person
 */
export const personFmt = (fmt: string, get: (part: HkPersonPart) => string): string =>
  fillFmt(
    fmt,
    HK_PERSON_PARTS.map((part) => get(part).trim()),
  );

/**
 * The text under «Αξιωματικοί:» on day `d`. The hand text of the day wins. Else, with `offFmt.fmt`, each duty officer
 * written by the format and joined with «, »; with `offFmt.dash` and nobody on duty, «—». Missing `offFmt` = `hkOffText`.
 * @returns '' when there is nothing to write
 */
export function hkOffLine(
  s: Pick<AppState, 'cadreList' | 'cadreAbs' | 'settings' | 'hkaiManual' | 'cadreDuties'>,
  d: ISODate,
): string {
  const set = s.settings.hkai?.offFmt;
  if (!set || s.hkaiManual?.[d]?.text?.off?.trim()) return hkOffText(s, d);
  const list = dutyOfficerList(s, d);
  if (!list.length) return set.dash ? '—' : '';
  if (!set.fmt?.trim()) return hkOffText(s, d);
  const fmt = set.fmt;
  return list
    .map((c) => personFmt(fmt, (part) => cadrePart(c, part)))
    .filter(Boolean)
    .join(', ');
}
