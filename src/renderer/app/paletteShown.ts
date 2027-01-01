// Which Ctrl+K commands, people and keys belong to an open function («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `shownCommand` (keeps a command of an open function and takes closed parts out of its title), `keyWorks` (a
//   global key of a closed function does nothing) and `searchHint` (what the palette says it can find).
// Does NOT: decide the rule of a function (shared/lib/functions.ts) or change the list of commands and keys; a closed
//   function only leaves the list.
// Owner layer: renderer/app. Why: a command says its screen itself; the ones that need more are in ONE table here
//   (@decision Michael 23/12, «κλειστές λειτουργίες»: no command, no person, no message of a closed function).
// Covering test: test/closed-palette.test.ts.
import type { Settings } from '../../core/model/settings';
import { HK } from '../../shared/unit';
import { fnShown, screenShown, sideShown, tabShown } from '../shared/lib/functions';
import { settingShown } from '../shared/lib/sectionRules';
import { isOpen } from '../shared/lib/shown';
import type { ScreenId } from './screenId';
import type { Shortcut } from './shortcuts';

type Hide = Pick<Settings, 'hide'>;

const soldiers = (st: Hide) => sideShown(st, 'p');

/** A command that needs more than its own screen and tab, by its title (with «ΗΚΑΙ» as the plain word). */
const NEEDS: Record<string, (st: Hide) => boolean> = {
  'Δήλωσε ιατρικό (ΕΑ, ΕΑΡΒ, ΕΥ, ΕΟ, ΝΟΣ)': (st) => fnShown(st, 'records.med'),
  'Νέα ποινή (αίτηση στην ΗΚΑΙ)': (st) => fnShown(st, 'records.pun'),
  'Δώσε άδεια': (st) => fnShown(st, 'records.leave'),
  'Νέα σημείωση (Ctrl+Shift+N)': (st) => fnShown(st, 'notes'),
  'Ποιοι γυρίζουν και πότε (Γύρισε)': (st) => fnShown(st, 'records.leave') || fnShown(st, 'outs'),
  'Χάρτης… του εντύπου της μονάδας (Αρχεία Excel › Έντυπα)': (st) =>
    fnShown(st, 'guard') || fnShown(st, 'outs') || fnShown(st, 'hkai'),
  'Φέρε τα στελέχη από Excel…': (st) => fnShown(st, 'cadre'),
  'Νέος μήνας στον έλεγχο υπηρεσιών (νέο φύλλο)': (st) => fnShown(st, 'guard'),
  'Ρυθμίσεις › Άδειες και απαλλαγές στελεχών': (st) => fnShown(st, 'cadre'),
  // the plans are of soldiers' rooms until the cadre get rooms too
  'Θάλαμοι': soldiers,
  'Σχεδίασε θάλαμο…': soldiers,
  'Λειτουργεί και ως Κέντρο': soldiers,
  'Τέλος ΕΣΣΟ…': soldiers,
  'Ρυθμίσεις › Κινήσεις δύναμης (ΕΣΣΟ και κινήσεις)': (st) => fnShown(st, 'records.kin', 'p'),
  'Κανόνες αδειών στελεχών': (st) => fnShown(st, 'records.leave', 'c'),
  'Κανόνες αδειών στρατιωτών': (st) => fnShown(st, 'records.leave', 'p'),
  'Παραμεθόριος (ΤΑΠ)': (st) => soldiers(st) && fnShown(st, 'records.leave'),
};

/** A title that names several functions names the open ones only; with all open it is the title as written. */
const TITLES: Record<string, (st: Hide) => string> = {
  'Ρυθμίσεις › Μητρώο οπλισμού και υλικού': (st) =>
    fnShown(st, 'weapons') ? 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού' : 'Ρυθμίσεις › Μητρώο οχημάτων',
  'Νέα ποινή (αίτηση στην ΗΚΑΙ)': (st) => (fnShown(st, 'hkai') ? 'Νέα ποινή (αίτηση στην ' + HK() + ')' : 'Νέα ποινή'),
  'Εκτύπωση (ΦΡΟΥΡΑ, ΗΚΑΙ, Εξοδούχοι, Έντυπα)': (st) => {
    const names = [
      fnShown(st, 'guard') && 'ΦΡΟΥΡΑ',
      fnShown(st, 'hkai') && HK(),
      fnShown(st, 'outs') && 'Εξοδούχοι',
      'Έντυπα',
    ];
    return 'Εκτύπωση (' + names.filter(Boolean).join(', ') + ')';
  },
  'Ρυθμίσεις › Ποιος μπαίνει πού: ιατρικά και ποινές': (st) => {
    const names = [fnShown(st, 'records.med') && 'ιατρικά', fnShown(st, 'records.pun') && 'ποινές'].filter(Boolean);
    return 'Ρυθμίσεις › Ποιος μπαίνει πού: ' + (names.join(' και ') || 'καταστάσεις');
  },
};

/** What the rule reads of a command (a `PaletteAction`; written out so this file does not import the list). */
interface Command {
  t: string;
  view?: ScreenId;
  tab?: string;
}

/** The command opens a shown screen and, for «Ρυθμίσεις», a shown section. */
const placeOpen = (st: Hide, a: Command): boolean =>
  !a.view ||
  (screenShown(st, a.view) &&
    (!a.tab || tabShown(st, a.view, a.tab)) &&
    (a.view !== 'templates' || !a.tab || settingShown(st, a.tab)));

/** The command as the list shows it, or null when its function is closed. */
export function shownCommand<A extends Command>(st: Hide, a: A): A | null {
  const key = a.t.split(HK()).join('ΗΚΑΙ');
  // «Βγάλε: <a form>» has no screen of its own; which single forms are listed is `formShown` in paletteActions.ts
  const closedForms = key.startsWith('Βγάλε: ') && !screenShown(st, 'reports');
  if (!placeOpen(st, a) || closedForms || NEEDS[key]?.(st) === false) return null;
  const t = TITLES[key]?.(st) ?? a.t;
  return t === a.t ? a : { ...a, t };
}

/**
 * A global key of a closed function does nothing. The keys that open a screen need no rule here: the router stays on the
 * screen when the one asked for is closed.
 */
export function keyWorks(st: Hide, id: Shortcut['id']): boolean {
  if (id === 'declare') return screenShown(st, 'records') && (isOpen(st, 'people') || isOpen(st, 'cadre'));
  if (id === 'newNote') return screenShown(st, 'notes');
  return true;
}

/** The text in the empty search box: it names only what the palette can find. */
export function searchHint(st: Hide): string {
  const who = fnShown(st, 'people') || fnShown(st, 'cadre');
  const words = [fnShown(st, 'outs') && '«δν»', fnShown(st, 'records.pun') && '«ποινη»'].filter(Boolean);
  const what = (who ? 'επώνυμο ή ' : '') + 'τι θέλεις να κάνεις';
  return 'Γράψε ' + what + (words.length ? ' (π.χ. ' + words.join(', ') + ')' : '');
}
