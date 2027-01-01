// The words of the notice «Αυτό το αλλάζει άλλο γραφείο» on the screens of an area this PC does not own (L3.2, pure).
//
// Purpose: `deskAreaOf` (the desk area of a screen, and of a section of Ρυθμίσεις), `deskNote` (the sentence, or null when
//   nothing is to be said).
// Does NOT: draw anything (`app/DeskNote.tsx`), disable a button (the refusal of the command is the safety; disabling is a
//   later screen PR) or read the org file (the caller passes it).
// Owner layer: renderer/shared/model. Why: every screen reads the same words, so the table is one place.
// Shown only when the office has more than one desk and this desk does not own the area, so an office with one desk sees
//   nothing new.
// Covering test: test/levels-desk-map.test.ts.
import { deskNoun, hasDesks, ownerName, ownsArea, type DeskArea, type OrgFile } from '../../../core/org';

/** The desk area each screen shows. A screen that is not here (Σήμερα, Δύναμη, Οδηγός…) is read by every desk. */
const SCREEN_AREA: Record<string, DeskArea> = {
  people: 'people',
  cadre: 'people',
  records: 'status',
  outs: 'status',
  guard: 'duty',
  hkai: 'hkai',
  hd: 'hkai',
  weapons: 'assets',
  vehicles: 'assets',
  reports: 'forms',
};

/** The area of each section of Ρυθμίσεις (`tab` of the route); a section that is not here is of this PC only. */
const SECTION_AREA: Record<string, DeskArea> = {
  unit: 'forms',
  heads: 'forms',
  brand: 'forms',
  sigs: 'forms',
  hkrows: 'hkai',
  rooms: 'people',
  duty: 'duty',
  cadreDuty: 'duty',
  assets: 'assets',
  lists: 'people',
  import: 'people',
  files: 'forms',
  names: 'forms',
  excel: 'forms',
  esso: 'people',
  templates: 'forms',
};

/** The area of a screen (`tab` = the section of Ρυθμίσεις), or null. */
export function deskAreaOf(view: string, tab?: string): DeskArea | null {
  if (view === 'templates') return tab ? (SECTION_AREA[tab] ?? null) : null;
  return SCREEN_AREA[view] ?? null;
}

/** «Τα στοιχεία των στρατιωτών τα αλλάζει …»: the subject and the pronoun of each area (the Greek needs both). */
const SAYING: Record<DeskArea, string> = {
  people: 'Τα στοιχεία των στρατιωτών τα',
  status: 'Τις καταστάσεις τις',
  duty: 'Τις υπηρεσίες τις',
  hkai: 'Την ΗΚΑΙ και την Ημερήσια Διαταγή τις',
  security: 'Τα στοιχεία ασφαλείας τα',
  assets: 'Τον οπλισμό και τα οχήματα τα',
  forms: 'Τα έντυπα και τις ρυθμίσεις τα',
};

/** The notice of a screen, or null (an office with one desk, an area this desk owns, a screen with no area). */
export function deskNote(org: OrgFile | null, view: string, tab?: string): string | null {
  if (!org || !hasDesks(org)) return null;
  const area = deskAreaOf(view, tab);
  if (!area || ownsArea(org, area)) return null;
  return SAYING[area] + ' αλλάζει το ' + deskNoun(ownerName(org, area)) + '.';
}
