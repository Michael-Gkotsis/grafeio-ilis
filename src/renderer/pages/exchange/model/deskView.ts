// The words and rows of the block «Γραφεία του γραφείου» of «Ανταλλαγή» (L3.3c, pure).
//
// Purpose: `deskRowsOf` (the rows a desk sees: the main desk sees all, another desk the main desk and itself), `stampText`,
//   `waitText`, `areasLine`, `folderReason` (why «Ανταλλαγή τώρα» is off), `fullNote`, `deskTakeLines` (the lines of a round as `TakeLine`),
//   `deskNeedsFull` (the notice of a desk that must open a full database), `DESK_SENTENCE`, `NEED_FULL_TEXT`.
// Does NOT: call the api, draw anything or read the clock; the caller gives the org file and the answer of `orgDeskState`.
// Owner layer: renderer/pages/exchange. Why: the rules are testable without a render.
// Covering test: test/levels-desk-screens.test.ts.
import { DESK_AREAS, MAIN_DESK, differWords, isMainDesk, type OrgFile } from '../../../../core/org';
import type { DeskStateRow, TakeLine } from '../../../../shared/ipc/org';

/** The sentence on a desk that is not the main one. */
export const DESK_SENTENCE =
  'Ανταλλάσσεις τις αλλαγές σου με το κύριο γραφείο. Τα πακέτα προς τα πάνω τα στέλνει μόνο το κύριο γραφείο.';

/** The sentence on the main desk of an office with no office above or below. */
export const MAIN_SENTENCE = 'Τα άλλα γραφεία του γραφείου ανταλλάσσουν τις αλλαγές τους μόνο με αυτόν τον υπολογιστή.';

/** The notice of a desk that must take a full database from the main desk. */
export const NEED_FULL_TEXT = 'Το κύριο γραφείο έγραψε πλήρη βάση για αυτόν τον υπολογιστή.';

/** Where a full database was written in this visit. */
export type FullPlace = 'folder' | 'usb';

/** One row of the block. */
export interface DeskRowView {
  id: string;
  name: string;
  /** The words «αυτός ο υπολογιστής» for the desk of this PC, else ''. */
  mark: string;
  areas: string;
  came: string;
  went: string;
  waits: string;
  /** «ίδια δεδομένα ✓ HH:MM», «διαφέρουν: …», or '' = not compared. */
  data: string;
  differs: boolean;
  needFull: boolean;
  /** The desk has an older app (its last file had no mark). */
  old?: true;
  /** The line under a row that needs a full database, on the main desk, once a round wrote it ('' = none). */
  note: string;
}

/** 'YYYY-MM-DDTHH:MM…' as «dd/mm HH:MM»; nothing = «Ποτέ». */
export function stampText(at: string | undefined): string {
  if (!at || at.length < 16) return 'Ποτέ';
  return at.slice(8, 10) + '/' + at.slice(5, 7) + ' ' + at.slice(11, 16);
}

/** «—» for 0, else «Περιμένουν N αλλαγές» («Περιμένει 1 αλλαγή»). */
export const waitText = (n: number): string =>
  n <= 0 ? '—' : n === 1 ? 'Περιμένει 1 αλλαγή' : 'Περιμένουν ' + n + ' αλλαγές';

/** The areas of a desk in Greek, in screen order; the main desk with no list owns what the others do not. */
export const areasLine = (areas: DeskStateRow['areas'], main: boolean): string =>
  areas.length ? areas.map((a) => DESK_AREAS[a]).join(', ') : main ? 'Όλα τα υπόλοιπα' : 'Τίποτα';

/** What the data check says of a desk. */
export function dataText(d: Pick<DeskStateRow, 'same' | 'differ' | 'stuck'>): string {
  if (d.differ) return differWords(d.differ) + (d.stuck ? ' (και μετά την πλήρη βάση)' : '');
  return d.same ? 'ίδια δεδομένα ✓ ' + d.same.slice(11, 16) : '';
}

/** The line under a row that needs a full database. */
export const fullNote = (place: FullPlace): string =>
  'Γράφτηκε πλήρης βάση ' + (place === 'folder' ? 'στον κοινό φάκελο' : 'στο USB');

/** The rows to draw. A desk that is not the main one sees only the main desk and itself. */
export function deskRowsOf(org: OrgFile, desks: DeskStateRow[], full: FullPlace | null): DeskRowView[] {
  const main = isMainDesk(org);
  return desks
    .filter((d) => main || d.self || d.id === MAIN_DESK)
    .map((d) => ({
      id: d.id,
      name: d.name,
      mark: d.self ? 'αυτός ο υπολογιστής' : '',
      areas: areasLine(d.areas, d.id === MAIN_DESK),
      // this PC has no times with itself
      came: d.self ? '' : stampText(d.lastIn),
      went: d.self ? '' : stampText(d.lastOut),
      waits: waitText(d.waiting),
      data: d.self ? '' : dataText(d),
      differs: !d.self && !!d.differ,
      needFull: d.needFull,
      ...(d.old && !d.self && { old: true as const }),
      note: main && d.needFull && full ? fullNote(full) : '',
    }));
}

/** The reason «Ανταλλαγή τώρα» is off, or null. */
export const folderReason = (org: OrgFile): string | null => (org.folder ? null : 'Δεν έχεις κοινό φάκελο');

/**
 * True when this desk is not the main one and the main desk wrote it a full database.
 * A desk reads only the file of the main desk, so main's `needFull` is on the MAIN row (found by the built app, L3.10).
 */
export const deskNeedsFull = (org: OrgFile, desks: DeskStateRow[]): boolean =>
  !isMainDesk(org) && desks.some((d) => d.needFull);

/** The lines of a round as the `TakeLine` the lines box draws (a line from main is a plain sentence: tone info). */
export const deskTakeLines = (lines: string[]): TakeLine[] =>
  (lines.length ? lines : ['Δεν ήρθε τίποτα']).map((text) => ({ file: '', status: 'old' as const, text }));
