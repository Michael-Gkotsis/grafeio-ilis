// More Ctrl+K commands: the pages, windows and wizards added after the first palette (measures, own fields, offices,
// duty wizard, new ΗΚΑΙ, training centre, first set-up, analyses).
// Purpose: `newerActions(to, writes)` returns the commands in display order; each opens its page with the route
//   parameter the page already reads (`cview`, `ownf`, `svcwiz`, `hknew`, `ranks`) or the Settings section that holds its card.
// Does NOT: change or remove any command of paletteActions.ts (CLAUDE.md rule 3, frozen), filter hidden screens or
//   the read-only office (paletteActions() does that through `view`, `tab` and `write`).
// Owner layer: renderer/app. Why: paletteActions.ts is near the 400-line limit; `to` and `writes` come in as arguments so
//   this file has no import cycle with it.
// Covering test: test/palette-newer.test.ts.
import { HK } from '../../shared/unit';
import type { RouteParams, ScreenId } from './screenId';

const TODAY_WORDS = 'ΣΗΜΕΡΑ WIDGET ΚΑΡΤΕΣ ΚΟΥΜΠΙΑ ΝΟΥΜΕΡΑ ΠΛΑΚΙΔΙΑ ΚΡΥΨΕ ΣΕΙΡΑ ΜΕΓΕΘΟΣ';

type To<A> = (t: string, k: string, view: ScreenId, params?: RouteParams) => A;

/**
 * @param to - opens a screen (the `toScreen` of paletteActions.ts)
 * @param writes - marks a command that changes data, so a read-only office does not list it
 * @returns the new commands
 */
export function newerActions<A>(to: To<A>, writes: (a: A) => A): A[] {
  return [...pageActions(to, writes), ...checkActions(to), ...settingsActions(to, writes)];
}

/** Pages and wizards opened by a route parameter. */
function pageActions<A>(to: To<A>, writes: (a: A) => A): A[] {
  return [
    to('Θάλαμοι', 'ΘΑΛΑΜΟΙ ΘΑΛΑΜΟΣ ΚΑΤΟΨΗ ΚΡΕΒΑΤΙΑ ΚΟΥΚΕΤΕΣ ΦΟΡΙΑΜΟΙ', 'rooms'),
    writes(to('Σχεδίασε θάλαμο…', 'ΣΧΕΔΙΑΣΕ ΘΑΛΑΜΟ ΣΧΕΔΙΑΣΗ ΚΑΤΟΨΗ ΚΡΕΒΑΤΙΑ ΚΟΥΚΕΤΕΣ ΦΟΡΙΑΜΟΙ ΔΙΑΤΑΞΗ', 'rooms')),
    to('Κάτοψη οπλαποθήκης', 'ΚΑΤΟΨΗ ΟΠΛΑΠΟΘΗΚΗ ΟΠΛΑΠΟΘΗΚΗΣ ΟΠΛΟΒΑΣΤΟΣ ΟΠΛΟΒΑΣΤΟΙ ΟΠΛΙΣΜΟΣ ΣΧΕΔΙΟ', 'weapons', {
      wtab: 'weapons',
      wview: 'plan',
    }),
    to('Στελέχη › Ευεργετικά Μέτρα', 'ΕΥΕΡΓΕΤΙΚΑ ΜΕΤΡΑ ΜΕΤΡΟ ΣΤΕΛΕΧΗ ΔΕΝ ΚΑΝΕΙ ΥΠΗΡΕΣΙΕΣ ΑΠΑΛΛΑΓΗ 24ΩΡΗ', 'cadre', {
      cview: 'measures',
    }),
    writes(
      to(
        'Νέοι βαθμοί 2027…',
        'ΝΕΟΙ ΒΑΘΜΟΙ 2027 ΒΑΘΜΟΣ ΤΑΞΗΣ ΑΝΘΥΠΑΣΠΙΣΤΗΣ ΑΡΧΙΛΟΧΙΑΣ ΕΠΙΛΟΧΙΑΣ ΛΟΧΙΑΣ ΔΕΚΑΝΕΑΣ ΕΠΟΠ ΜΟΝΙΜΟΙ ΣΤΕΛΕΧΗ ΦΕΚ',
        'cadre',
        { ranks: '1' },
      ),
    ),
    writes(
      to('Δικά μου πεδία…', 'ΔΙΚΑ ΜΟΥ ΠΕΔΙΑ ΠΕΔΙΟ ΝΕΟ ΠΕΔΙΟ ΣΤΗΛΗ ΣΤΗΛΕΣ ΦΙΛΤΡΟ ΕΝΤΥΠΑ ΣΤΡΑΤΙΩΤΕΣ ΣΤΕΛΕΧΗ ΚΑΡΤΕΛΑ', 'people', {
        ownf: '1',
      }),
    ),
    to('Υπηρεσίες › Στρατόπεδο', 'ΣΤΡΑΤΟΠΕΔΟ ΣΧΕΔΙΟ ΚΑΤΟΨΗ ΣΚΟΠΙΕΣ ΣΚΟΠΟΣ ΠΥΛΗ ΠΕΡΙΦΡΑΞΗ ΚΩΔΙΚΟΣ', 'guard', {
      gopen: 'camp',
    }),
    writes(to('Επιθυμίες για υπηρεσία…', 'ΕΠΙΘΥΜΙΕΣ ΕΠΙΘΥΜΙΑ ΘΕΛΕΙ ΔΕΝ ΘΕΛΕΙ ΥΠΗΡΕΣΙΑ', 'guard', { gwin: 'wishes' })),
    writes(to('Όχι μαζί…', 'ΟΧΙ ΜΑΖΙ ΔΥΟ ΖΕΥΓΑΡΙ ΙΔΙΑ ΥΠΗΡΕΣΙΑ ΙΔΙΑ ΜΕΡΑ', 'guard', { gwin: 'apart' })),
    writes(
      to(
        'Οδηγός υπηρεσιών…',
        'ΟΔΗΓΟΣ ΥΠΗΡΕΣΙΩΝ ΝΕΑ ΥΠΗΡΕΣΙΑ ΣΕΤ ΥΠΗΡΕΣΙΩΝ ΕΝΟΠΛΕΣ ΑΟΠΛΕΣ ΧΑΛΑΡΑ ΑΥΣΤΗΡΑ ΘΕΣΕΙΣ',
        'guard',
        { svcwiz: '1' },
      ),
    ),
    writes(
      to(
        'Νέα ' + HK() + ' από το μηδέν…',
        'ΝΕΑ ΗΚΑΙ ΗΚΑΛ ΗΚΑΠ ΑΠΟ ΤΟ ΜΗΔΕΝ ΔΙΚΗ ΜΟΥ ΣΤΗΛΕΣ ΓΡΑΜΜΕΣ ΣΥΝΟΛΑ ΧΑΡΤΙ ΕΝΤΥΠΟ ' + HK(),
        'hkai',
        { hknew: '1' },
      ),
    ),
    to(
      'Αναλύσεις › Διάλεξε πίνακα…',
      'ΑΝΑΛΥΣΕΙΣ ΝΕΑ ΕΡΩΤΗΣΗ ΠΟΣΟΙ ΠΟΣΕΣ ΦΟΡΕΣ ΠΟΙΟΙ ΔΕΙΚΤΕΣ ΔΙΚΟ ΜΟΥ ΠΕΔΙΟ ΠΙΝΑΚΑΣ ΑΤΟΜΩΝ ΓΡΑΦΗΜΑ ΕΙΚΟΝΑ ΤΗΣ ΙΛΗΣ ΔΙΑΛΕΞΕ ΠΡΟΒΟΛΗ',
      'analyses',
      { tvs: '1' },
    ),
  ];
}

/** The duty check of a period, soldiers and cadre. */
function checkActions<A>(to: To<A>): A[] {
  const words = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΥΝΟΛΑ ΠΕΡΙΟΔΟΥ ΔΙΑΣΤΗΜΑ ΑΝΑ ΜΕΡΑ ΕΒΔΟΜΑΔΑ ΜΗΝΑ EXCEL ΕΚΤΥΠΩΣΗ';
  return [
    to('Υπηρεσίες › Έλεγχος › Σύνολα περιόδου', words + ' ΣΤΡΑΤΙΩΤΕΣ', 'guard', { gopen: 'totals' }),
    to('Στελέχη › Έλεγχος υπηρεσιών', words + ' ΣΤΕΛΕΧΗ', 'cadre', { cview: 'duty', cpart: 'check' }),
  ];
}

/** Settings cards that have no route parameter of their own: they open the section that holds them. */
function settingsActions<A>(to: To<A>, writes: (a: A) => A): A[] {
  return [
    to('Τι δείχνει το Σήμερα', TODAY_WORDS, 'templates', { tab: 'today' }),
    to(
      'Ρυθμίσεις › Επίπεδο γραφείου',
      'ΕΠΙΠΕΔΟ ΓΡΑΦΕΙΟΥ ΓΡΑΦΕΙΟ ΛΟΧΟΣ ΜΟΝΑΔΑ ΤΑΞΙΑΡΧΙΑ ΜΕΡΑΡΧΙΑ ΔΙΜΟΙΡΙΑ ΦΥΛΑΚΙΟ ΑΝΤΑΛΛΑΓΗ ΠΑΚΕΤΑ',
      'templates',
      { tab: 'unit' },
    ),
    writes(
      to(
        'Πρόσκληση γραφείου…',
        'ΠΡΟΣΚΛΗΣΗ ΓΡΑΦΕΙΟΥ ΠΡΟΣΚΛΗΣΗ ΝΕΟ ΓΡΑΦΕΙΟ ΥΠΟΛΟΓΙΣΤΗΣ ΔΕΥΤΕΡΟ ΓΡΑΦΕΙΟ ΟΜΑΔΑ',
        'templates',
        { tab: 'unit' },
      ),
    ),
    writes(
      to(
        'Γραφείο χωρίς εφαρμογή…',
        'ΓΡΑΦΕΙΟ ΧΩΡΙΣ ΕΦΑΡΜΟΓΗ EXCEL ΝΟΥΜΕΡΑ ΛΙΣΤΑ ΣΤΡΑΤΙΩΤΩΝ ΦΟΡΜΑ ΣΤΕΙΛΕ ΩΣ EXCEL',
        'templates',
        { tab: 'unit' },
      ),
    ),
    writes(
      to(
        'Λειτουργεί και ως Κέντρο',
        'ΚΕΝΤΡΟ ΦΙΛΟΞΕΝΙΑ ΕΣΣΟ ΟΡΓΑΝΙΚΗ ΟΛΟΙ ΜΟΙΡΑΖΕΤΑΙ ΜΕ ΤΗΝ ΕΣΣΟ ΦΕΡΕ ΚΙ ΑΛΛΟΥΣ ΧΩΡΙΣΤΗ',
        'templates',
        { tab: 'unit', card: 'st-centre' },
      ),
    ),
    writes(
      to(
        'Κανόνες αδειών στελεχών',
        'ΚΑΝΟΝΕΣ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ ΚΑΝΟΝΙΚΗ ΜΙΚΡΗΣ ΔΙΑΡΚΕΙΑΣ ΑΜΔ ΜΕΤΑΘΕΣΗΣ ΓΑΜΟΥ ΑΙΜΟΔΟΣΙΑΣ ΦΟΙΤΗΤΙΚΗ',
        'templates',
        { tab: 'unit', card: 'st-cadre-leave-rules' },
      ),
    ),
    writes(
      to(
        'Κανόνες αδειών στρατιωτών',
        'ΚΑΝΟΝΕΣ ΑΔΕΙΩΝ ΣΤΡΑΤΙΩΤΩΝ ΑΔΕΙΑ ΜΕΡΕΣ ΚΟΙΝΟ ΟΡΙΟ ΚΑΝΟΝΙΚΗ ΑΝΑΡΡΩΤΙΚΗ ΤΙΜΗΤΙΚΗ ΤΑΠ ΕΠΟΠ ΟΒΑ',
        'records',
        { stTab: 'leave', leaveTab: 'lists', list: 'leaveKinds', card: 'st-leave-rules' },
      ),
    ),
    writes(
      to(
        'Παραμεθόριος (ΤΑΠ)',
        'ΠΑΡΑΜΕΘΟΡΙΟΣ ΤΑΠ ΤΙΜΗΤΙΚΗ ΑΔΕΙΑ ΠΑΡΑΜΕΘΟΡΙΟΥ ΘΗΤΕΙΑ 8 ΜΗΝΕΣ ΜΟΝΑΔΑ',
        'templates',
        { tab: 'unit', card: 'st-border' },
      ),
    ),
    writes(
      to(
        'Τέλος ΕΣΣΟ…',
        'ΤΕΛΟΣ ΕΣΣΟ ΤΕΛΟΣ ΣΕΙΡΑΣ ΦΙΛΟΞΕΝΟΥΜΕΝΗ ΣΕΙΡΑ ΜΕΝΟΥΝ ΣΤΗΝ ΟΡΓΑΝΙΚΗ ΑΠΟΛΥΣΗ ΚΕΝΤΡΟ',
        'templates',
        { tab: 'unit' },
      ),
    ),
    to(
      'Ρυθμίσεις › Αρχή (Οδηγός πρώτου ανοίγματος)',
      'ΑΡΧΗ ΠΡΩΤΟ ΑΝΟΙΓΜΑ ΟΔΗΓΟΣ ΡΥΘΜΙΣΗΣ ΝΕΑ ΜΟΝΑΔΑ ΠΥΡΟΒΟΛΑΡΧΙΑ ΛΟΧΟΣ ΙΛΗ',
      'templates',
      { tab: 'home' },
    ),
    to(
      'Ρυθμίσεις › Μέγεθος γραμμάτων και παραθύρου',
      'ΜΕΓΕΘΟΣ ΓΡΑΜΜΑΤΑ ΖΟΥΜ ΜΕΓΑΛΑ ΓΡΑΜΜΑΤΑ ΚΕΦΑΛΑΙΑ ΓΡΑΦΕ ΜΟΝΟ ΚΕΦΑΛΑΙΑ ΠΛΑΪΝΑ ΠΑΡΑΘΥΡΑ ΒΟΗΘΕΙΑ ΠΕΔΙΑ',
      'templates',
      { tab: 'look' },
    ),
  ];
}
