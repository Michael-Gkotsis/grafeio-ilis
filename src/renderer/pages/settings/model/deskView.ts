// The words and rules of the desks of one office (Ρυθμίσεις › Μονάδα και έντυπα › Επίπεδο γραφείου; L3.1b).
//
// Purpose: the rows of the table «Γραφεία αυτής της Μονάδας (3)», the folded line of an office with ONE desk, the words of a PC that is
//   not the main desk (read only), the area ticks of the dialogs «Πρόσκληση γραφείου…» and «Άλλαξε», and the file name of a made invitation.
// Does NOT: call the api or draw anything (ui/sections/Desk*.tsx do), or decide who may change the desks (main refuses; `isMainDesk` hides the buttons).
// Owner layer: renderer/pages/settings. Why: every word and state is testable without a render. «Ήρθε τελευταίο» is «—» until L3.3.
// Covering test: test/levels-desks-screens.test.ts.
import {
  AREA_IDS,
  DESK_AREAS,
  MAIN_DESK,
  desksOf,
  hasDesks,
  isMainDesk,
  ownedBy,
  ownerOf,
  selfDesk,
  type DeskArea,
  type OrgFile,
  type OrgLevel,
} from '../../../../core/org';

/** The line of an office with one desk (every office today). */
export const DESK_FOLDED = 'Ένας υπολογιστής κάνει όλη τη δουλειά.';
/** The help line under the table. */
export const DESK_HELP =
  'Κάθε κομμάτι των στοιχείων το αλλάζει ένα γραφείο. Τα άλλα το βλέπουν και στέλνουν «Πρόταση αλλαγής».';
/** What the main desk has, in place of area ticks. */
export const MAIN_HAS = 'Έχει ό,τι δεν έχουν τα άλλα γραφεία.';
/** The note of the invitation dialog: the file holds all the data. */
export const INVITE_NOTE =
  'Η πρόσκληση έχει όλα τα στοιχεία του γραφείου. Δώσ’ τη μόνο στον υπολογιστή του νέου γραφείου.';
/** The question before a desk is taken away. */
export const REMOVE_ASK =
  'Τα κομμάτια του γυρίζουν στο κύριο γραφείο. Ο υπολογιστής του δεν θα μπορεί να στέλνει αλλαγές.';
/** Shown while a desk with no areas is edited or invited. */
export const NO_AREAS = '—';

/** One row of the table. */
export interface DeskRow {
  id: string;
  name: string;
  /** This is the main desk. */
  main: boolean;
  /** This is the desk of this PC. */
  self: boolean;
  /** The areas it owns, as words joined by « · ». */
  areas: string;
  /** «Ήρθε τελευταίο»: «—» until the desks exchange (L3.3). */
  last: string;
}

/** The areas as words joined by « · ». */
export const areasText = (areas: readonly DeskArea[]): string =>
  areas.length ? areas.map((a) => DESK_AREAS[a]).join(' · ') : NO_AREAS;

/** One row for each desk, the main desk first. */
export const deskRows = (org: OrgFile): DeskRow[] =>
  desksOf(org).map((d) => ({
    id: d.id,
    name: d.name,
    main: d.id === MAIN_DESK,
    self: d.id === selfDesk(org),
    areas: areasText(ownedBy(org, d.id)),
    last: '—',
  }));

/** «αυτής της Μονάδας» / «αυτού του Λόχου» / «αυτής της Ταξιαρχίας». */
export const levelOf = (level: OrgLevel): string =>
  level === 'brigade' ? 'αυτής της Ταξιαρχίας' : level === 'unit' ? 'αυτής της Μονάδας' : 'αυτού του Λόχου';

/** «Γραφεία αυτής της Μονάδας (3)». */
export const deskTitle = (org: OrgFile): string => `Γραφεία ${levelOf(org.self.level)} (${desksOf(org).length})`;

/** True when the block shows the table: more than one desk, or a PC that is not the main desk. */
export const showsTable = (org: OrgFile): boolean => hasDesks(org) || !isMainDesk(org);

/** The name of the main desk. */
export const mainName = (org: OrgFile): string => desksOf(org)[0].name;

/** «Τα γραφεία τα αλλάζει το Κύριο γραφείο.» (a PC that is not the main desk). */
export const desksReadOnly = (org: OrgFile): string => `Τα γραφεία τα αλλάζει το ${mainName(org)}.`;

/** «Το επίπεδο και το όνομα τα αλλάζει …» (level tiles and name field of a PC that is not the main desk). */
export const levelReadOnly = (org: OrgFile): string => `Το επίπεδο και το όνομα τα αλλάζει το ${mainName(org)}.`;

/** The area ids a dialog shows, in screen order. */
export const AREAS: readonly DeskArea[] = AREA_IDS;

/** «τώρα: Κύριο γραφείο» beside an area; `self` = the desk of the dialog (nothing is said about its own areas). */
export const ownerNote = (org: OrgFile, area: DeskArea, self?: string): string => {
  const id = ownerOf(org, area);
  if (id === self) return '';
  return 'τώρα: ' + (desksOf(org).find((d) => d.id === id)?.name ?? id);
};

/** The ticked areas after one press on `area`. */
export const toggleArea = (areas: readonly DeskArea[], area: DeskArea): DeskArea[] =>
  AREA_IDS.filter((a) => (a === area ? !areas.includes(a) : areas.includes(a)));

/** The last part of a path (the file name), for «Η πρόσκληση γράφτηκε: …». */
export const fileBase = (file: string): string => file.split(/[\\/]/).pop() || file;

/** The toast of a made invitation. */
export const inviteDone = (file: string): string => 'Η πρόσκληση γράφτηκε: ' + fileBase(file);
