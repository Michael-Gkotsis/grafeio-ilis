// The actions of the Ctrl+K palette: every screen, tab, «+ New…», setting and guide topic that can be searched by name.
// Purpose: `paletteActions(ctx)` returns the list `{ t: title, k: search keywords, fn: run }` in display order.
// Does NOT: filter by the query, draw the list (CommandPalette.tsx) or add people and notes to the results.
// Owner layer: renderer/app. Why: the list is 60 entries of data; it hid the 40 lines of the palette's own logic.
// Covering test: test/ux-names.test.ts (titles and keywords), test/notes.test.ts (note actions in the palette).
// Frozen (CLAUDE.md rule 3): all Ctrl+K commands. Titles, keywords and targets below are copied unchanged from
//   screens/other.ts; `ΗΚΑΙ` is read through HK() at call time because a company calls it ΗΚΑΛ.
import type { AppState } from '../../shared/domain';
import type { ISODate } from '../../shared/dates';
import { addDays } from '../../shared/dates';
import { norm } from '../../shared/text';
import { HK } from '../../shared/unit';
import { GUIDE_TITLES } from '../guideTopic';
import { screenShown, tabShown } from '../shared/lib/functions';
import { settingShown } from '../shared/lib/sectionRules';
import { newerActions } from './paletteMore';
import type { Nav } from './nav';
import type { RouteParams, ScreenId } from './screenId';

/** One command in the palette. */
export interface PaletteAction {
  /** Title shown in the list. */
  t: string;
  /** Upper-case keywords matched without accents (so «δν» finds «Εξοδούχοι σήμερα»). */
  k: string;
  /** Runs the command (the palette closes first). */
  fn: () => void;
  /** The screen and tab it opens: hidden ones leave the list (Ρυθμίσεις › Λειτουργίες, main #421). */
  view?: ScreenId;
  tab?: string;
  /** It changes data or makes a file: left out in a read-only office (Office levels 1.7). */
  write?: true;
}

/** What the actions need from the shell. */
export interface PaletteContext {
  nav: Nav;
  state: AppState;
  /** ISODate, app time. */
  today: ISODate;
  /** ISODate, `today + 1`. */
  tomorrow: ISODate;
  /** The «Αντίγραφο σε USB» command of common.ts (useUsbCopy). */
  usb: () => void;
  /** A child office or «Όλη η Μονάδα» is shown: the `write` commands leave the list. */
  readOnly?: boolean;
}

const act = (t: string, k: string, fn: () => void): PaletteAction => ({ t, k, fn });
const writes = (a: PaletteAction): PaletteAction => ({ ...a, write: true });

/** The words of «Κανόνες υπηρεσιών»; «ΠΩΣ ΔΙΑΛΕΓΕΙ Η ΕΦΑΡΜΟΓΗ» is the new name of the tab «Σειρά δικαιοσύνης» (UX step 0, 4/12). */
const RULES_WORDS = 'ΚΑΝΟΝΕΣ ΥΠΗΡΕΣΙΩΝ ΑΝΑΠΑΥΣΗ ΟΡΙΑ ΣΕΙΡΑ ΔΙΚΑΙΟΣΥΝΗΣ ΠΩΣ ΔΙΑΛΕΓΕΙ Η ΕΦΑΡΜΟΓΗ ΑΥΣΤΗΡΑ ΑΟΠΛΟΙ';

/** Old names of renamed guide topics (UX step 0, 4/12): a search for the old words still finds the topic. */
const GUIDE_OLD_NAMES: Record<string, string> = {
  tplmap: 'ΑΝΤΙΣΤΟΙΧΙΣΗ ΠΡΟΤΥΠΟΥ ΑΛΛΗΣ ΜΟΝΑΔΑΣ',
  'set-files': 'ΕΙΣΑΓΩΓΗ ΔΥΝΑΜΟΛΟΓΙΟΥ',
};

/** The route param that holds the tab of each screen with tabs that can hide (shared/lib/shown.ts). */
const TAB_PARAM: Partial<Record<ScreenId, string>> = {
  people: 'ptab',
  cadre: 'cview',
  guard: 'gopen',
  records: 'stTab',
  weapons: 'wtab',
  templates: 'tab',
};

/** A command that opens a screen; it remembers the screen and tab, so a hidden one can leave the list. */
const toScreen =
  (nav: Nav) =>
  (t: string, k: string, view: ScreenId, params?: RouteParams): PaletteAction => {
    const key = TAB_PARAM[view];
    const tab = key ? params?.[key] : undefined;
    return { ...act(t, k, () => nav.go(view, params)), view, tab: typeof tab === 'string' ? tab : undefined };
  };

/** A command stays when its screen, its tab and (for Settings) its section are shown. */
const shownAction = (st: PaletteContext['state']['settings'], a: PaletteAction): boolean =>
  !a.view ||
  (screenShown(st, a.view) &&
    (!a.tab || tabShown(st, a.view, a.tab)) &&
    (a.view !== 'templates' || !a.tab || settingShown(st, a.tab)));

/** Everyday work: today's lists, declarations, notes, the guide. */
function workActions({ nav, today, tomorrow }: PaletteContext): PaletteAction[] {
  const to = toScreen(nav);
  return [
    to('Εξοδούχοι σήμερα', 'ΕΞΟΔΟΥΧΟΙ ΕΞΟΔΟΣ ΔΝ ΔΙΑΝΥΚΤΕΡΕΥΣΗ ΠΑΡΑΜΕΝΟΝΤΕΣ', 'outs', { outDate: today }),
    to('Υπηρεσίες αύριο', 'ΥΠΗΡΕΣΙΕΣ ΦΡΟΥΡΑ ΘΑΛΑΜΟΦΥΛΑΚΕΣ ΜΑΓΕΙΡΕΙΑ ΛΥ', 'guard', { guardDate: tomorrow }),
    to(HK() + ' σήμερα', HK() + ' ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΚΑΤΑΣΤΑΣΗ', 'hkai', { hkaiDate: today }),
    writes(
      act('Δήλωσε ιατρικό (ΕΑ, ΕΑΡΒ, ΕΥ, ΕΟ, ΝΟΣ)', 'ΙΑΤΡΙΚΑ ΕΑ ΕΑΡΒ ΑΡΒΥΛΩΝ ΕΥ ΕΟ ΝΟΣ', () =>
        nav.declare({ cat: 'med', from: today, to: addDays(today, 2) }),
      ),
    ),
    writes(
      act('Νέα ποινή (αίτηση στην ' + HK() + ')', 'ΠΟΙΝΗ ΤΙΜΩΡΗΜΕΝΟΣ ΚΡΑΤΗΣΗ ΠΕΡΙΟΡΙΣΜΟΣ', () =>
        nav.declare({ cat: 'pun', from: today, to: addDays(today, 4) }),
      ),
    ),
    // The old ΗΚΑΙ words stay in the keywords, so a search for «ΗΚΑΙ ποινές» still finds them.
    to('Καταστάσεις › Ιατρικά', 'ΚΑΤΑΣΤΑΣΕΙΣ ΙΑΤΡΙΚΑ ΕΥ ΕΑ ΕΟ ΣΤΕΠ ΛΗΞΗ', 'records', { stTab: 'med', recTab: 'med' }),
    to('Καταστάσεις › Ποινές', 'ΚΑΤΑΣΤΑΣΕΙΣ ' + HK() + ' ΠΟΙΝΕΣ ΤΙΜΩΡΗΜΕΝΟΙ ΣΤΕΡΗΣΗ ΚΡΑΤΗΣΗ', 'records', {
      stTab: 'pun',
    }),
    to('Καταστάσεις › Άδειες', 'ΚΑΤΑΣΤΑΣΕΙΣ ' + HK() + ' ΑΔΕΙΕΣ ΤΙΜΗΤΙΚΗ ΑΝΑΡΡΩΤΙΚΗ ΕΠΙΣΤΡΟΦΗ', 'records', {
      stTab: 'leave',
    }),
    to('Καταστάσεις › Αιτήσεις', 'ΚΑΤΑΣΤΑΣΕΙΣ ' + HK() + ' ΑΙΤΗΣΕΙΣ ΑΙΤΗΣΗ ΑΔΕΙΑΣ ΕΓΚΡΙΣΗ', 'records', {
      stTab: 'req',
    }),
    to('Ημερήσια Διαταγή', 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΗΔ WORD ΑΥΔΜ ΙΛΧΟΣ ' + HK(), 'hd'),
    writes(act('Δώσε άδεια', 'ΑΔΕΙΑ', () => nav.declare({ cat: 'abs' }))),
    to('Δύναμη σήμερα', 'ΔΥΝΑΜΗ ΚΑΤΑΣΤΑΣΗ', 'strength', { strengthDate: today }),
    to('Φέρε Δυναμολόγιο από Excel…', 'ΕΙΣΑΓΩΓΗ ΕΙΣΑΓΩΓΗ ΔΥΝΑΜΟΛΟΓΙΟΥ ΔΥΝΑΜΟΛΟΓΙΟ ΕΣΣΟ EXCEL ΦΕΡΕ', 'templates', {
      tab: 'import',
    }),
    // PR 2.28 (P-004, P-163 a): the cadre import and «Νέος μήνας» are found by their own words
    to('Φέρε τα στελέχη από Excel…', 'ΣΤΕΛΕΧΗ ΣΤΕΛΕΧΩΝ ΕΙΣΑΓΩΓΗ ΦΕΡΕ ΑΠΟ EXCEL ΑΞΙΩΜΑΤΙΚΟΙ', 'templates', {
      tab: 'files',
      srcGo: 'cadres',
    }),
    to('Νέος μήνας στον έλεγχο υπηρεσιών (νέο φύλλο)', 'ΝΕΟΣ ΜΗΝΑΣ ΝΕΟ ΦΥΛΛΟ ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ EXCEL', 'templates', {
      tab: 'files',
      srcGo: 'month',
    }),
    to('Αρχεία Excel (από πού διαβάζει, πού γράφει)', 'ΑΡΧΕΙΑ EXCEL ΦΥΛΛΟ ΣΤΗΛΕΣ ΑΝΤΙΣΤΟΙΧΙΣΗ ΠΗΓΕΣ', 'templates', {
      tab: 'files',
    }),
    // PR 3.2 (P-185 a, P-267 c): the words a new clerk uses for the «Χάρτης…» of a unit form and for «Γύρισε»
    to(
      'Χάρτης… του εντύπου της μονάδας (Αρχεία Excel › Έντυπα)',
      'ΧΑΡΤΗΣ ΧΑΡΤΗ ΕΝΤΥΠΟ ΕΝΤΥΠΑ ΤΗΣ ΜΟΝΑΔΑΣ ΚΕΛΙΑ ΠΟΥ ΓΡΑΦΕΙ ΦΡΟΥΡΑ ΕΞΟΔΟΥΧΟΙ ' + HK(),
      'templates',
      { tab: 'files' },
    ),
    to(
      'Ποιοι γυρίζουν και πότε (Γύρισε)',
      'ΓΥΡΙΣΕ ΓΥΡΙΣΑΝ ΓΥΡΙΖΟΥΝ ΕΠΙΣΤΡΟΦΗ ΕΠΙΣΤΡΕΦΕΙ ΤΕΛΟΣ ΑΔΕΙΑΣ ΑΝΑΡΡΩΤΙΚΗ ΝΩΡΙΤΕΡΑ',
      'home',
    ),
    to(
      'Καταστάσεις › Κινήσεις (μετάθεση, απόσπαση)',
      'ΚΑΤΑΣΤΑΣΕΙΣ ΚΙΝΗΣΕΙΣ ΜΕΤΑΘΕΣΗ ΑΠΟΣΠΑΣΗ ΜΕΤΑΚΙΝΗΣΗ ΕΚΤΟΣ ΔΥΝΑΜΗΣ',
      'records',
      { stTab: 'kin' },
    ),
    to('Ιστορικό ενεργειών', 'ΙΣΤΟΡΙΚΟ ΑΝΑΙΡΕΣΗ', 'history'),
    writes(
      act('Νέα σημείωση (Ctrl+Shift+N)', 'ΝΕΑ ΣΗΜΕΙΩΣΗ ΣΗΜΕΙΩΣΕΙΣ ΧΑΡΤΑΚΙ ΥΠΕΝΘΥΜΙΣΗ ΘΥΜΗΣΟΥ', () => nav.note({})),
    ),
    to('Λήξεις (τι λήγει τις επόμενες μέρες)', 'ΛΗΞΕΙΣ ΛΗΞΗ ΛΗΓΕΙ ΤΕΛΟΣ ΑΔΕΙΕΣ ΙΑΤΡΙΚΑ ΠΟΙΝΕΣ ΑΠΟΣΠΑΣΗ ΜΕΡΕΣ ΕΙΔΟΠΟΙΗΣΗΣ ΥΠΕΝΘΥΜΙΣΗ', 'ends'),
    to('Σημειώσεις', 'ΣΗΜΕΙΩΣΕΙΣ ΧΑΡΤΑΚΙΑ ΥΠΕΝΘΥΜΙΣΕΙΣ', 'notes'),
    to('Σημειώσεις › Υπενθυμίσεις', 'ΣΗΜΕΙΩΣΕΙΣ ΥΠΕΝΘΥΜΙΣΕΙΣ ΥΠΕΝΘΥΜΙΣΗ ΣΗΜΕΡΑ', 'notes', { nfilter: 'rem' }),
    to(
      'Οδηγός χρήσης (πώς δουλεύει, τι επηρεάζει τι)',
      'ΟΔΗΓΟΣ ΟΔΗΓΙΕΣ ΒΟΗΘΕΙΑ ΣΧΕΤΙΚΑ ΕΚΔΟΣΗ HELP ABOUT ΠΩΣ',
      'guide',
    ),
  ];
}

/** Forms, backups and the first Settings entries. */
function outputActions({ nav, state, usb }: PaletteContext): PaletteAction[] {
  const to = toScreen(nav);
  return [
    to(
      'Έντυπα (τα χαρτιά της μέρας και τα έντυπά μου)',
      'ΕΝΤΥΠΑ ΕΝΤΥΠΟ ΔΙΚΑ ΣΟΥ EXCEL ΠΡΟΤΥΠΑ ΤΑ EXCEL ΠΟΥ ΕΦΕΡΑ ΠΡΟΤΥΠΟ ΚΑΤΑΣΤΑΣΗ ΟΝΟΜΑΣΤΙΚΗ ΠΑΡΟΥΣΙΟΛΟΓΙΟ ΤΥΧΑΙΑ ΑΓΓΑΡΕΙΑ EXCEL',
      'reports',
    ),
    to(
      'Αναλύσεις (έτοιμοι πίνακες με αριθμούς, ποιοι είναι πίσω από τον αριθμό)',
      'ΑΝΑΛΥΣΕΙΣ ΑΝΑΛΥΣΗ ΓΡΑΦΗΜΑ ΣΤΑΤΙΣΤΙΚΑ ΜΕΤΡΑ ΑΡΙΘΜΟΙ ΣΥΓΚΡΙΣΗ ΠΙΤΑ ΣΤΗΛΕΣ ΓΡΑΜΜΕΣ',
      'analyses',
    ),
    ...(state.settings.reports || []).map((r) =>
      writes(act('Βγάλε: ' + r.name, 'ΕΝΤΥΠΟ ΕΝΤΥΠΑ ΒΓΑΛΕ ' + norm(r.name), () => nav.go('reports', { repRun: r.id }))),
    ),
    to('Λειτουργίες', 'ΛΕΙΤΟΥΡΓΙΕΣ ΟΘΟΝΕΣ ΚΑΡΤΕΛΕΣ ΚΛΕΙΣΕ ΚΡΥΨΕ ΚΡΥΦΕΣ ΜΕΝΟΥ ΑΠΟΚΡΥΨΗ ΕΜΦΑΝΙΣΗ ΑΝΟΙΞΕ ΟΛΕΣ', 'templates', {
      tab: 'screens',
    }),
    writes(act('Αντίγραφο σε USB', 'ΑΝΤΙΓΡΑΦΟ USB BACKUP ΑΣΦΑΛΕΙΑ ΣΤΙΚΑΚΙ ΣΤΙΚ ΦΛΑΣΑΚΙ', () => usb())),
    to('Νέα ΕΣΣΟ / Επαναφορά ΕΣΣΟ', 'ΝΕΑ ΕΣΣΟ ΣΕΙΡΑ ΑΡΧΕΙΟ ΕΠΑΝΑΦΟΡΑ RESTORE', 'templates', { tab: 'esso' }),
    to('Επαναφορά από αντίγραφο', 'ΕΠΑΝΑΦΟΡΑ ΑΝΤΙΓΡΑΦΟ BACKUP', 'templates', { tab: 'backup' }),
    to('Διάγνωση (μνήμη, ταχύτητα)', 'ΔΙΑΓΝΩΣΗ ΜΝΗΜΗ ΤΑΧΥΤΗΤΑ GPU', 'diag'),
    to('Ρυθμίσεις', 'ΡΥΘΜΙΣΕΙΣ ΜΟΝΑΔΑ ΚΕΦΑΛΙΔΑ ΣΤΕΛΕΧΗ', 'templates', { tab: 'unit' }),
    to('Θάλαμοι και ουλαμοί', 'ΘΑΛΑΜΟΙ ΟΥΛΑΜΟΙ ΟΥΛΑΜΟΣ ΕΞΟΔΟΣ ΣΑΒΒΑΤΟ ΚΥΡΙΑΚΗ', 'templates', { tab: 'rooms' }),
    to('Τίτλος και λογότυπο', 'ΤΙΤΛΟΣ ΛΟΓΟΤΥΠΟ LOGO ΕΜΦΑΝΙΣΗ ΒΑΘΜΟΣ', 'templates', { tab: 'brand' }),
    to('Ρυθμίσεις › Υπηρεσίες και αργίες', 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΕΣ ΑΡΓΙΕΣ ΒΑΡΔΙΕΣ ΣΙ Σ.Ι. ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ', 'guard', {
      gopen: 'setup',
    }),
    to('Ρυθμίσεις › Λίστες', 'ΛΙΣΤΕΣ ΒΑΘΜΟΙ ΕΙΔΙΚΟΤΗΤΕΣ ΘΡΗΣΚΕΙΕΣ', 'templates', { tab: 'lists' }),
    // PA.1: the lists of the statuses are the last tab of each page of «Καταστάσεις»
    to('Καταστάσεις › Ιατρικά › Λίστες', 'ΛΙΣΤΕΣ ΙΑΤΡΙΚΑ ΕΙΔΗ ΙΑΤΡΙΚΩΝ', 'records', { stTab: 'med', recTab: 'lists' }),
    to('Καταστάσεις › Ποινές › Λίστες', 'ΛΙΣΤΕΣ ΠΟΙΝΕΣ ΕΙΔΗ ΠΟΙΝΗΣ', 'records', { stTab: 'pun', punTab: 'lists' }),
    to('Καταστάσεις › Άδειες › Λίστες', 'ΛΙΣΤΕΣ ΑΔΕΙΕΣ ΕΙΔΗ ΑΔΕΙΑΣ ΚΑΤΑΣΤΑΣΕΙΣ ΣΤΕΛΕΧΩΝ', 'records', {
      stTab: 'leave',
      leaveTab: 'lists',
    }),
    to('Καταστάσεις › Κινήσεις › Λίστες', 'ΛΙΣΤΕΣ ΚΙΝΗΣΕΙΣ ΛΟΓΟΙ ΚΙΝΗΣΗΣ', 'records', { stTab: 'kin', movePhase: 'lists' }),
    to('Ρυθμίσεις › Εμφάνιση', 'ΕΜΦΑΝΙΣΗ ΘΕΜΑ ΣΚΟΤΕΙΝΟ ΠΥΚΝΟΤΗΤΑ', 'templates', { tab: 'look' }),
  ];
}

/**
 * Every screen, tab, «+ New…» button and Settings section.
 * @decision UX M8, 22/10: all of them are searchable (before, typing «εκτ» found nothing).
 */
function screenActions({ nav, tomorrow }: PaletteContext): PaletteAction[] {
  const to = toScreen(nav);
  return [
    to('Σήμερα', 'ΣΗΜΕΡΑ ΑΡΧΙΚΗ ΑΠΟΝΤΕΣ ΛΗΓΟΥΝ ΓΥΡΙΖΟΥΝ', 'home'),
    to('Στρατιώτες', 'ΔΥΝΑΜΟΛΟΓΙΟ ΣΤΡΑΤΙΩΤΕΣ ΠΡΟΣΩΠΙΚΟ ΛΙΣΤΑ', 'people'),
    writes(to('Νέος στρατιώτης', 'ΝΕΟΣ ΣΤΡΑΤΙΩΤΗΣ ΠΡΟΣΘΗΚΗ ΚΑΤΑΤΑΞΗ', 'people', { quickAdd: 'one' })),
    writes(
      to(
        'Γρήγορη εισαγωγή στρατιωτών (πολλοί μαζί)',
        'ΓΡΗΓΟΡΗ ΕΙΣΑΓΩΓΗ ΠΟΛΛΟΙ ΣΤΡΑΤΙΩΤΕΣ ΕΠΙΚΟΛΛΗΣΗ ΝΕΑ ΕΣΣΟ',
        'people',
        {
          quickAdd: 'many',
        },
      ),
    ),
    to('Εκτός δύναμης (Στρατιώτες)', 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ ΔΙΑΓΡΑΦΕΣ ΑΠΟΛΥΣΗ ΜΕΤΑΘΕΣΗ ΜΕΤΑΚΙΝΗΣΗ ΑΠΟΣΠΑΣΗ ΦΕΥΓΕΙ ΚΙΝΗΣΕΙΣ', 'people', {
      filter: 'inactive',
    }),
    to('Στελέχη', 'ΣΤΕΛΕΧΗ ΥΠΑΞΙΩΜΑΤΙΚΟΙ ΑΞΙΩΜΑΤΙΚΟΙ ΕΠΟΠ ΟΒΑ ΔΥΝΑΜΙΚΟ', 'cadre'),
    to('Υπηρεσίες › Έλεγχος υπηρεσιών', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΕΙΡΑ ΔΙΚΑΙΟΣΥΝΗΣ ΜΗΝΙΑΙΟ ΠΛΕΓΜΑ', 'guard', {
      gopen: 'check',
    }),
    to(
      'Υπηρεσίες › Υπηρεσίες με το χέρι',
      'ΥΠΗΡΕΣΙΕΣ ΜΕ ΤΟ ΧΕΡΙ ΜΗΝΑ ΑΡΙΘΜΟΣ ΣΥΝΟΛΟ ΓΡΑΨΕ ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ',
      'guard',
      { gopen: 'hand' },
    ),
    to('Υπηρεσίες › Εξαιρέσεις', 'ΕΞΑΙΡΕΣΕΙΣ ΕΞΑΙΡΕΣΗ ΥΠΗΡΕΣΙΑ ΕΦΑΠΑΞ ΜΗΝ ΜΠΕΙ ΣΚ ΑΠΟ ΕΩΣ ΑΙΤΙΟΛΟΓΙΑ', 'guard', {
      gopen: 'skips',
    }),
    to('Υπηρεσίες › Ποιος κάνει τι', 'ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ ΠΙΝΑΚΑΣ ΥΠΗΡΕΣΙΕΣ ΑΝΑ ΑΤΟΜΟ', 'guard', { gopen: 'who' }),
    to('Κανόνες υπηρεσιών', RULES_WORDS, 'guard', {
      gopen: 'rules',
    }),
    to('Εξοδούχοι αύριο', 'ΕΞΟΔΟΥΧΟΙ ΑΥΡΙΟ ΕΞΟΔΟΣ', 'outs', { outDate: tomorrow }),
    to('Ιατρικά που έληξαν', 'ΙΑΤΡΙΚΑ ΕΛΗΞΑΝ ΛΗΞΗ', 'records', { stTab: 'med', recTab: 'expired' }),
    to(HK() + ' (η αναφορά)', HK() + ' ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΕΚΤΥΠΩΣΗ ΜΠΡΟΣΤΙΝΟ ΠΙΣΩ', 'hkai'),
    writes(
      to(
        'Οδηγός ' + HK(),
        'ΟΔΗΓΟΣ ΗΚΑΙ ΗΚΑΛ ΡΥΘΜΙΣΕΙΣ ΧΑΡΤΙ ΓΡΑΜΜΕΣ ΣΤΗΛΕΣ ΚΕΦΑΛΙΔΑ ΥΠΟΓΡΑΦΕΣ ΠΙΣΩ ΣΕΛΙΔΑ ΔΟΚΙΜΗ',
        'hkai',
        { hkwiz: '1' },
      ),
    ),
    to('Οχήματα', 'ΟΧΗΜΑΤΑ ΟΧΗΜΑ ΠΙΝΑΚΙΔΑ ΚΑΥΣΙΜΑ ΓΕΜΙΣΜΑ ΧΙΛΙΟΜΕΤΡΑ ΣΥΝΤΗΡΗΣΗ ΑΚΙΝΗΣΙΑ ΟΔΗΓΟΣ', 'vehicles'),
    to('Οπλισμός', 'ΟΠΛΙΣΜΟΣ ΟΠΛΑ ΟΠΛΟ ΟΠΛΟΣΤΑΣΙΟ ΤΥΦΕΚΙΟ', 'weapons'),
    to('Οπλισμός › Κινήσεις', 'ΚΙΝΗΣΕΙΣ ΟΠΛΩΝ ΕΝΤΟΣ ΕΚΤΟΣ ΧΡΕΩΣΗ', 'weapons', { wtab: 'moves' }),
    to('Έξοδος όπλων…', 'ΕΞΟΔΟΣ ΟΠΛΩΝ ΟΠΛΙΣΜΟΣ ΕΚΤΟΣ ΒΓΑΛΕ ΟΠΛΑ ΣΑΡΩΣΗ ΘΕΣΗ ΑΡΙΘΜΟΣ ΟΠΛΟΥ', 'weapons', {
      wtab: 'weapons',
      wfocus: 'scan',
    }),
    to('Είσοδος όλων…', 'ΕΙΣΟΔΟΣ ΟΠΛΩΝ ΟΛΩΝ ΟΠΛΙΣΜΟΣ ΕΝΤΟΣ ΕΠΙΣΤΡΟΦΗ ΟΠΛΑ ΚΙΝΗΣΕΙΣ ΕΚΤΟΣ ΤΩΡΑ', 'weapons', {
      wtab: 'moves',
      wmoves: 'open',
      wmreason: undefined,
      wfocus: 'in',
    }),
    to(
      'Εκτύπωση (ΦΡΟΥΡΑ, ' + HK() + ', Εξοδούχοι, Έντυπα)',
      'ΕΚΤΥΠΩΣΗ ΕΚΤΥΠΩΣΕ ΤΥΠΩΣΕ ΧΑΡΤΙ ΕΚΤΥΠΩΤΗΣ PDF PRINT ΣΕΛΙΔΕΣ',
      'reports',
    ),
    // 'ready' = the tab «Τα έντυπά μου»; with no value the screen opens on its first tab, «Τα χαρτιά της μέρας»
    to('Τα έντυπά μου', 'ΤΑ ΕΝΤΥΠΑ ΜΟΥ ΔΙΚΑ ΜΟΥ ΑΠΟΘΗΚΕΥΜΕΝΑ', 'reports', { repTab: 'ready' }),
  ];
}

/** The Settings tabs, the legend and one entry per guide topic. */
function settingsActions({ nav }: PaletteContext): PaletteAction[] {
  const to = toScreen(nav);
  return [
    to('Ρυθμίσεις › Μονάδα και έντυπα', 'ΜΟΝΑΔΑ ΚΕΦΑΛΙΔΑ ΙΛΗ ΛΟΧΟΣ ΔΙΟΙΚΗΤΗΣ ΣΕΙΡΕΣ ' + HK(), 'templates', {
      tab: 'unit',
    }),
    to('Ρυθμίσεις › Υπογραφές', 'ΥΠΟΓΡΑΦΕΣ ΥΠΟΓΡΑΦΗ ΥΠΟΓΡΑΦΕΣ ΣΤΟ ΧΑΡΤΙ ΘΕΩΡΗΘΗΚΕ ΔΙΟΙΚΗΤΗΣ', 'templates', {
      tab: 'sigs',
    }),
    to('Ρυθμίσεις › Υπηρεσίες', 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ ΒΑΡΔΙΕΣ ΩΡΕΣ ΕΝΕΡΓΗ ΝΕΑ ΥΠΗΡΕΣΙΑ', 'guard', {
      gopen: 'blocks',
    }),
    to(
      'Ρυθμίσεις › Ποιος μπαίνει πού: Σ.Ι.',
      'ΣΙ Σ.Ι. ΠΟΙΟΣ ΜΠΑΙΝΕΙ ΠΟΥ ΣΥΝΤΗΡΗΣΗ ΙΚΑΝΟΤΗΤΑ Ι1 Ι2 Ι3 Ι4',
      'guard',
      { gopen: 'sistat' },
    ),
    to(
      'Ρυθμίσεις › Ποιος μπαίνει πού: ιατρικά και ποινές',
      'ΚΑΤΑΣΤΑΣΕΙΣ ΚΑΙ ΥΠΗΡΕΣΙΕΣ ΠΟΙΟΣ ΜΠΑΙΝΕΙ ΠΟΥ ΙΑΤΡΙΚΑ ΠΟΙΝΕΣ ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ ΕΞΑΙΡΕΣΕΙΣ',
      'guard',
      { gopen: 'sistat' },
    ),
    to('Ρυθμίσεις › Αργίες', 'ΑΡΓΙΕΣ ΑΡΓΙΑ ΓΙΟΡΤΕΣ ΠΑΣΧΑ', 'guard', { gopen: 'hol' }),
    to(
      'Ρυθμίσεις › Πρότυπα εφαρμογής',
      'ΠΡΟΤΥΠΑ ΕΦΑΡΜΟΓΗΣ TEMPLATES ΤΟ EXCEL ΤΗΣ ΜΟΝΑΔΑΣ ΦΑΚΕΛΟΣ ' + HK() + ' ΦΡΟΥΡΑ',
      'templates',
      {
        tab: 'templates',
      },
    ),
    to('Ρυθμίσεις › Γράμματα Excel', 'ΓΡΑΜΜΑΤΑ EXCEL ΓΡΑΜΜΑΤΟΣΕΙΡΑ ΜΕΓΕΘΟΣ ARIAL ΕΝΤΟΝΑ', 'templates', {
      tab: 'excel',
    }),
    to('Ρυθμίσεις › Αντίγραφα ασφαλείας', 'ΑΝΤΙΓΡΑΦΑ ΑΣΦΑΛΕΙΑΣ BACKUP', 'templates', { tab: 'backup' }),
    to('Υπόμνημα κωδικών', 'ΥΠΟΜΝΗΜΑ ΚΩΔΙΚΟΙ ΣΥΝΤΟΜΟΓΡΑΦΙΕΣ ΤΙ ΣΗΜΑΙΝΕΙ', 'guide', { topic: 'legend' }),
    ...GUIDE_TITLES.map(([id, t]) => {
      const h = t.replace(/ΗΚΑΙ/g, HK());
      return act('Οδηγός: ' + h, 'ΟΔΗΓΟΣ ' + norm(h) + (GUIDE_OLD_NAMES[id] ? ' ' + GUIDE_OLD_NAMES[id] : ''), () =>
        nav.go('guide', { topic: id }),
      );
    }),
  ];
}

/** Weapons register, cadre duties and the newer Settings tabs (ported from main #368). */
function moreActions({ nav }: PaletteContext): PaletteAction[] {
  const to = toScreen(nav);
  return [
    to('Οπλισμός › Μητρώο οπλισμού και υλικού', 'ΜΗΤΡΩΟ ΜΗΤΡΩΟΥ ΟΠΛΙΣΜΟΥ ΥΛΙΚΟΥ ΥΛΙΚΟ ΣΥΝΤΗΡΗΣΗ ΧΡΕΩΣΗ ΟΠΛΑ', 'weapons', { wtab: 'mitroo' }),
    to('Οπλισμός › Υλικό', 'ΥΛΙΚΟ ΔΙΟΠΤΡΕΣ ΑΣΥΡΜΑΤΟΙ ΙΜΑΤΙΣΜΟΣ ΧΡΕΩΣΗ ΠΟΣΟΤΗΤΑ ΣΕΙΡΙΑΚΟΣ', 'weapons', { wtab: 'yliko' }),
    to('Στελέχη › Υπηρεσίες στελεχών (πρόγραμμα μήνα)', 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ΠΡΟΓΡΑΜΜΑ ΜΗΝΑ ΑΥΔΜ ΠΥΛΗ ΦΥΛΑΚΙΟ ΟΜΑΔΕΣ ΟΡΙΑ', 'cadre', {
      cview: 'duty',
    }),
    to('Στελέχη › Πρόγραμμα αδειών', 'ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ ΑΔΕΙΕΣ ΑΠΑΛΛΑΓΕΣ ΜΗΝΑΣ', 'cadre', { cview: 'plan' }),
    to('Ρυθμίσεις › Άδειες και απαλλαγές στελεχών', 'ΑΔΕΙΕΣ ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ ΥΠΟΛΟΙΠΟ ΚΑΝΟΝΙΚΗ ΑΜΔ ΚΑΡΤΕΛΑ', 'templates', {
      tab: 'unit',
    }),
    to('Ρυθμίσεις › Υπηρεσίες στελεχών', 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ΟΜΑΔΕΣ ΑΥΔΜ ΟΡΙΑ ΑΝΑΠΑΥΣΗ ΠΡΟΓΡΑΜΜΑ', 'cadre', {
      cview: 'duty',
      cpart: 'groups',
    }),
    to('Ρυθμίσεις › Μητρώο οπλισμού και υλικού', 'ΜΗΤΡΩΟ ΚΑΤΗΓΟΡΙΕΣ ΤΥΠΟΙ ΟΠΛΙΣΜΟΥ ΥΛΙΚΟΥ ΟΧΗΜΑΤΩΝ ΟΧΗΜΑΤΑ ΟΧΗΜΑ ΚΑΥΣΙΜΑ ΘΕΣΕΙΣ ΛΕΞΕΙΣ', 'templates', {
      tab: 'assets',
    }),
    to('Ρυθμίσεις › Επικεφαλίδες εγγράφων', 'ΕΠΙΚΕΦΑΛΙΔΕΣ ΕΓΓΡΑΦΩΝ ΕΠΙΚΕΦΑΛΙΔΑ ΛΟΓΟΤΥΠΟ ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΕΝΤΥΠΑ', 'templates', {
      tab: 'heads',
    }),
    to('Ρυθμίσεις › Ονόματα αρχείων', 'ΟΝΟΜΑΤΑ ΑΡΧΕΙΩΝ ΟΝΟΜΑ ΑΡΧΕΙΟΥ ΗΜΕΡΟΜΗΝΙΑ ΜΟΡΦΗ ΣΥΜΒΑΣΗ', 'templates', { tab: 'names' }),
    // PC.6a: the own columns are the tab «Στήλες» of the page «ΗΚΑΙ › Στήσιμο»
    to('Ρυθμίσεις › Δικές μου στήλες ' + HK(), 'ΔΙΚΕΣ ΜΟΥ ΣΤΗΛΕΣ ΣΤΗΛΗ ' + HK() + ' ΚΩΛΥΟΜΕΝΟΙ ΑΠΟΝΤΕΣ ΝΕΑ ΣΤΗΛΗ', 'hkai', {
      hkset: 'cols',
    }),
    to(
      HK() + ' › Στήσιμο',
      'ΣΤΗΣΙΜΟ ' + HK() + ' ΚΑΤΑΣΤΑΣΕΙΣ ΣΤΗΛΕΣ ΓΡΑΜΜΕΣ ΚΕΦΑΛΙΔΑ ΠΙΣΩ ΣΕΛΙΔΑ ΡΥΘΜΙΣΕΙΣ ΠΟΙΑ ΚΑΤΑΣΤΑΣΗ ΜΕΤΡΑ ΠΟΥ',
      'hkai',
      { hkset: 'st' },
    ),
    to(
      'Αρχεία Excel › Πού γράφει η εφαρμογή σε αυτό το Excel',
      'ΑΝΤΙΣΤΟΙΧΙΣΗ ΠΟΥ ΓΡΑΦΕΙ ΠΡΟΤΥΠΟΥ ΑΛΛΗΣ ΜΟΝΑΔΑΣ ΣΤΗΛΕΣ ΕΝΤΥΠΟ ' + HK() + ' ΠΡΟΣΑΡΜΟΓΗ',
      'templates',
      { tab: 'files' },
    ),
    to(
      'Ρυθμίσεις › Κινήσεις δύναμης (ΕΣΣΟ και κινήσεις)',
      'ΚΙΝΗΣΕΙΣ ΔΥΝΑΜΗΣ ΑΠΟΛΥΣΗ ΕΣΣΟ ΜΕΤΑΘΕΣΗ ΠΡΟΓΡΑΜΜΑΤΙΣΜΕΝΕΣ ΑΚΥΡΩΣΗ',
      'templates',
      { tab: 'esso' },
    ),
  ];
}

/**
 * All palette commands, in the order they are listed.
 * @param ctx - navigation, state, dates and the USB copy
 */
export function paletteActions(ctx: PaletteContext): PaletteAction[] {
  // Commands that open a hidden screen or tab are left out (main #421).
  return [
    ...workActions(ctx),
    ...outputActions(ctx),
    ...screenActions(ctx),
    ...settingsActions(ctx),
    ...moreActions(ctx),
    ...newerActions(toScreen(ctx.nav), writes),
  ].filter((a) => shownAction(ctx.state.settings, a) && !(ctx.readOnly && a.write));
}
