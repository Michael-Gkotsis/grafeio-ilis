// The rows, cells and words of Στελέχη › Υπηρεσίες στελεχών › «Σ.Ι. και καταστάσεις» (PA.6a, Michael 15/12, mockup B15). Pure.
//
// Purpose: `cadreSiView` makes the two tables (Σ.Ι. × service, status × service) with the answer of every cell and the number
//   of members of each Σ.Ι.; `rowSentence` / `wordLines` write the «Με λόγια» view; `siViewOf` reads the route param `csiv`;
//   `COUNT_LINE`-style words (`withSiLine`, `memberCount`, `NOTE_*`) are the texts the screen shows.
// Does NOT: read the store, run a command or draw (useCadreSi.ts and ui/CadreSi*.tsx do). The rules of a cell are in
//   core/cadre/cadreWhoRules.ts (the same as the eligibility).
// Owner layer: renderer/pages/cadre (model). Why: every text is pure and has a test.
// @decision Michael 15/12 (question 11): the Σ.Ι. of a member is optional; an empty field means no limits.
// Covering test: test/pa6-cadre-si-view.test.ts.
import { cadreSiRows, cadreStRows, siDoes, stDoes, type WhoRow } from '../../../../core/cadre/cadreWhoRules';
import { dutyCfgOf } from '../../../../core/cadre/dutyCfg';
import type { CadreService } from '../../../../core/model/cadreRecord';
import type { AppState } from '../../../../core/model/state';

/** One row of a table: its words, how many members have it (Σ.Ι. only) and the answer of each service (same order as `services`). */
export interface SiRowView extends WhoRow {
  members: number;
  does: boolean[];
}

/** Both tables. `siStored` / `stStored` = something differs from the default (the button «Όπως τα έφερε η εφαρμογή» is open). */
export interface SiView {
  services: CadreService[];
  si: SiRowView[];
  st: SiRowView[];
  /** Active members with a Σ.Ι. */
  withSi: number;
  siStored: boolean;
  stStored: boolean;
}

/** The two views of the part (route param `csiv`; missing or wrong = the table). */
export type SiMode = 'grid' | 'words';

/** The view for a route value. */
export const siViewOf = (v: unknown): SiMode => (v === 'words' ? 'words' : 'grid');

/** «1 στέλεχος» / «N στελέχη». */
export const memberCount = (n: number): string => (n === 1 ? '1 στέλεχος' : n + ' στελέχη');

/** The line under the title of the Σ.Ι. table. */
export const withSiLine = (n: number): string =>
  n === 0
    ? 'Κανένα στέλεχος δεν έχει Σ.Ι. Γράψε το στην καρτέλα του στελέχους.'
    : n === 1
      ? '1 στέλεχος έχει Σ.Ι.'
      : n + ' στελέχη έχουν Σ.Ι.';

/** Titles, notes and the empty-state line. */
export const SI_TITLE = 'Σ.Ι.: σε ποιες υπηρεσίες μπαίνει';
export const ST_TITLE = 'Καταστάσεις: σε ποιες υπηρεσίες μπαίνουν';
export const NOTE_STATES = 'Οι καταστάσεις έρχονται από τα Ιατρικά, Ποινές, Άδειες και Κινήσεις › Λίστες (Στελέχη).';
export const NOTE_FIELD =
  'Η καρτέλα στελέχους έχει πεδίο «Σ.Ι.» (προαιρετικό). Κενό = κανένας περιορισμός, όπως σήμερα.';
export const NO_SERVICES = 'Δεν υπάρχουν υπηρεσίες στελεχών. Φτιάξε τες στο «Ομάδες και υπηρεσίες».';

/** The tip of a cell: what a press does. */
export const cellTip = (does: boolean, canWrite: boolean): string | undefined =>
  canWrite ? (does ? 'Πάτα για να μη μπαίνει' : 'Πάτα για να μπαίνει') : undefined;

/**
 * The tables for the state. Σ.Ι. rows = the table of the soldiers; status rows = the kinds that are not a ΗΚΑΙ absence.
 * @param s - the state
 */
export function cadreSiView(s: AppState): SiView {
  const services = dutyCfgOf(s.settings).groups.flatMap((g) => g.services);
  const lists = s.settings.lists;
  const count = new Map<string, number>();
  for (const c of s.cadreList || [])
    if (c.active && c.si?.trim()) count.set(c.si.trim(), (count.get(c.si.trim()) || 0) + 1);
  const si = cadreSiRows(lists).map(
    (r): SiRowView => ({ ...r, members: count.get(r.key) || 0, does: services.map((v) => siDoes(s, r.key, v.id)) }),
  );
  const st = cadreStRows(lists).map(
    (r): SiRowView => ({ ...r, members: 0, does: services.map((v) => stDoes(s, r.key, r.col, v.id)) }),
  );
  return {
    services,
    si,
    st,
    withSi: [...count.values()].reduce((a, n) => a + n, 0),
    siStored: !!s.settings.cadreWho?.si,
    stStored: !!s.settings.cadreWho?.st,
  };
}

/**
 * One sentence for the answers of a row, the shortest true form: «Κάνει όλες τις υπηρεσίες.», «Καμία υπηρεσία.», «Μόνο: Δ/Υ.»
 * or «Δεν κάνει: ΑΥ, ΕΠΟΠΤΗΣ. Κάνει τις άλλες 3.». Empty when there is no service.
 */
export function rowSentence(does: boolean[], services: CadreService[]): string {
  const yes = services.filter((_, i) => does[i]);
  const no = services.filter((_, i) => !does[i]);
  if (!services.length) return '';
  if (!no.length) return 'Κάνει όλες τις υπηρεσίες.';
  if (!yes.length) return 'Καμία υπηρεσία.';
  if (yes.length <= no.length) return 'Μόνο: ' + yes.map((v) => v.short).join(', ') + '.';
  return (
    'Δεν κάνει: ' +
    no.map((v) => v.short).join(', ') +
    '. ' +
    (yes.length === 1 ? 'Κάνει την άλλη.' : 'Κάνει τις άλλες ' + yes.length + '.')
  );
}

/** One line of «Με λόγια»: the rows (joined: «Ι1, Ι2») and their sentence. */
export interface WordLine {
  labels: string;
  text: string;
}

/** The lines of a table: rows with the same sentence are one line, in the order of the first of them. */
export function wordLines(rows: SiRowView[], services: CadreService[]): WordLine[] {
  const by = new Map<string, string[]>();
  for (const r of rows) {
    const text = rowSentence(r.does, services);
    by.set(text, [...(by.get(text) || []), r.label]);
  }
  return [...by.entries()].map(([text, labels]) => ({ labels: labels.join(', '), text }));
}
