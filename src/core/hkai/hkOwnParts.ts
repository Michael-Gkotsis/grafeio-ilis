// The own parts of the back page of the ΗΚΑΙ (PC.6c): one line for each part that is on.
//
// Purpose: `hkOwnLines` = the lines «ΤΙΤΛΟΣ: α · β · γ» of the day, in the order of `Settings.hkai.parts`; `hkPartPeople` = the
//   people of one part (their texts), also for the picture on the screen; `partSrcWords` = the source of a part in words.
// Does NOT: write anything. A part with nobody (or an empty text) writes NO line. A part with `on: false` writes none.
// Owner layer: core/hkai (pure).
// Why: the app's form (after the free text of «6. ΛΟΙΠΑ»), the unit's forms (old detection and map cells, `misc`) and the
//   picture on the screen must write the same lines, so all of them call `hkOwnLines`. The lines are in capitals through `upper`.
// @decision Michael 15/12 (C14): the back page is a list of parts; the user adds a part from any list.
// Covering test: test/pc6c-parts-core.test.ts.
import { svcIds } from '../model/splitLy';
import { personFmt } from '../cadre/hkOff';
import { cadrePart, personPart } from '../excel-in/cellMapSources';
import { hkaiClassify } from '../duty/hkaiCount';
import { postsOn } from '../duty/posts';
import { seatMap } from '../duty/indexes';
import { fillWords } from '../forms/textWords';
import { upper } from '../lib/text';
import type { ISODate } from '../lib/dates';
import { HK_PERSON_FMT, type HkPart } from '../model/hkaiSettings';
import type { AppState } from '../model/state';

/** The separator between the people of a part on its line. */
export const PART_SEP = ' · ';

/** The people of a part on day `d`, each as the text of its format (empty texts left out). */
export function hkPartPeople(s: AppState, d: ISODate, part: HkPart): string[] {
  const fmt = part.fmt?.trim() || HK_PERSON_FMT;
  const src = part.src;
  if (src.k === 'text') {
    const text = fillWords(src.text, d, s).trim();
    return text ? [text] : [];
  }
  if (src.k === 'state')
    return hkaiClassify(s, d)
      .who.filter((w) => w.col === src.col)
      .map((w) => personFmt(fmt, (k) => (w.kind === 'cadre' ? cadrePart(w.c!, k) : personPart(w.p!, k))))
      .filter(Boolean);
  const blocks = new Set(src.ids.flatMap(svcIds));
  const seen = new Set<number>();
  const byId = seatMap(s);
  const guards = s.guards[d] || {};
  return postsOn(s.settings, d)
    .filter((post) => blocks.has(post.block) && guards[post.k] != null)
    .flatMap((post) => {
      const pid = guards[post.k];
      const person = byId.get(pid);
      if (!person || seen.has(pid)) return [];
      seen.add(pid);
      return [personFmt(fmt, (k) => personPart(person, k))];
    })
    .filter(Boolean);
}

/** The line of one part: «ΤΙΤΛΟΣ: α · β», or just the text when the title is empty; '' when nobody is in it. */
export function hkOwnLine(s: AppState, d: ISODate, part: HkPart): string {
  const who = hkPartPeople(s, d, part).join(PART_SEP);
  if (!who) return '';
  const title = part.title.trim();
  return upper(title ? title + ': ' + who : who);
}

/**
 * The lines of the own parts that are on, in the order of the list, for day `d`.
 * @returns [] when no part is stored (every output is then as before)
 */
export function hkOwnLines(s: AppState, d: ISODate): string[] {
  const parts = s.settings.hkai?.parts;
  if (!parts?.length) return [];
  return parts.filter((part) => part.on !== false).flatMap((part) => hkOwnLine(s, d, part) || []);
}

/** The source of a part in words, for the list: «Άτομα της στήλης …», «Υπηρεσίες: …», «Κείμενο». */
export function partSrcWords(part: HkPart, colName: (key: string) => string, svcName: (id: string) => string): string {
  const src = part.src;
  if (src.k === 'text') return 'Κείμενο με τιμές';
  if (src.k === 'state') return 'Άτομα της στήλης «' + colName(src.col) + '»';
  return src.ids.length ? 'Λίστα υπηρεσίας: ' + src.ids.flatMap(svcIds).map(svcName).join(', ') : 'Λίστα υπηρεσίας (καμία διαλεγμένη)';
}
