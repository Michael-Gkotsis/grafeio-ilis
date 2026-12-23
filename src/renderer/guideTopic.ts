// Οδηγός χρήσης: ποιο θέμα ταιριάζει στην οθόνη που βλέπεις (F1, κουμπί «?» στην πάνω μπάρα).
// Χωριστά από τον οδηγό, για να μη φορτώνεται το κείμενό του στο άνοιγμα της εφαρμογής.
import type { Settings } from '../core/model/settings';
import { guideView } from './guideShown';

/** The guide topic of each screen id (test/guide-coverage.test.ts checks every id of the router has one). */
export const VIEW_TOPIC: Record<string, string> = { home: 'today', people: 'people', cadre: 'cadre', guard: 'guard', outs: 'outs', records: 'medical', strength: 'strength', hkai: 'hkai', hd: 'hd', weapons: 'weapons', vehicles: 'vehicles', reports: 'reports', notes: 'notes', history: 'history', exchange: 'set-level', analyses: 'analyses', ends: 'ends', guide: 'basics', diag: 'problems' };
/** The guide topic of each Settings section (checked by the same test). */
export const TAB_TOPIC: Record<string, string> = { unit: 'set-unit', settings: 'set-unit', heads: 'set-heads', rooms: 'set-rooms', duty: 'set-duty', cadreDuty: 'set-cadre-duty', assets: 'set-assets', lists: 'set-lists', import: 'set-files', files: 'set-files', templates: 'set-forms', excel: 'set-forms', look: 'set-look', brand: 'set-look', sigs: 'set-unit', hkrows: 'set-unit', clock: 'set-clock', home: 'set-unit', esso: 'set-esso', backup: 'set-backup', update: 'set-update', names: 'set-files', screens: 'set-look' };
// route parameters as the router keeps them
type Params = Record<string, any>;

/** The topic of the screen; a topic of a closed function gives «Βασικά». */
export function topicFor(view: string, params: Params, st?: Pick<Settings, 'hide'>): string {
  const id = screenTopic(view, params);
  return st && !guideView(st).topic(id) ? 'basics' : id;
}

function screenTopic(view: string, params: Params): string {
  if (view === 'templates') return TAB_TOPIC[params.tab] || 'set-unit';
  // a window or page opened by a route parameter has its own topic (Shift+F1 while it is open)
  if (view === 'guard' && params.svcwiz) return 'svc-wizard';
  if (view === 'hkai' && (params.hkset || params.hknew || params.hkwiz)) return 'hk-setup';
  if (view === 'cadre' && params.cview === 'measures') return 'measures';
  if ((view === 'people' || view === 'cadre') && params.ownf) return 'own-fields';
  if (view === 'records' && params.stTab === 'kin') return 'moves';
  return VIEW_TOPIC[view] || 'about';
}

// Οι τίτλοι των θεμάτων για την αναζήτηση Ctrl+K («Οδηγός: …»), χωρίς να φορτώνεται το κείμενο. Το test ελέγχει ότι
// ταιριάζουν με τον Οδηγό (guideText.ts)· όταν μπαίνει νέο θέμα εκεί, μπαίνει και εδώ.
export const GUIDE_TITLES: [string, string][] = [
  ['legend', 'Υπόμνημα κωδικών'], ['about', 'Σχετικά με την εφαρμογή'], ['first', 'Πρώτη φορά: από πού ξεκινάω'], ['daily', 'Μια συνηθισμένη μέρα'],
  ['basics', 'Βασικά: μενού, αναζήτηση, αναίρεση'], ['today', 'Σήμερα'], ['people', 'Στρατιώτες'], ['declare', 'Δήλωση κατάστασης (Ctrl+N)'], ['cadre', 'Στελέχη'],
  ['guard', 'Υπηρεσίες (Θέσεις, Έλεγχος, Ποιος κάνει τι, Εξαιρέσεις)'], ['rules', 'Κανόνες υπηρεσιών και σειρά δικαιοσύνης'], ['outs', 'Εξοδούχοι'], ['medical', 'Καταστάσεις (Ιατρικά, Ποινές, Άδειες, Αιτήσεις)'],
  ['strength', 'Δύναμη'], ['hkai', 'ΗΚΑΙ (και οι Ποινές, Άδειες, Αιτήσεις των Καταστάσεων)'], ['hd', 'Ημερήσια Διαταγή'], ['weapons', 'Οπλισμός'], ['vehicles', 'Οχήματα'], ['reports', 'Έντυπα (τα χαρτιά της μέρας και τα έντυπά μου)'], ['notes', 'Σημειώσεις'],
  ['print', 'Εκτύπωση και έλεγχος πριν βγει έντυπο'], ['history', 'Ιστορικό και αναίρεση'], ['set-unit', 'Μονάδα και έντυπα'], ['set-heads', 'Επικεφαλίδες εγγράφων'], ['set-rooms', 'Θάλαμοι και ουλαμοί'],
  ['set-duty', 'Υπηρεσίες και αργίες'], ['set-cadre-duty', 'Υπηρεσίες στελεχών (Ρυθμίσεις)'], ['set-assets', 'Μητρώο οπλισμού και υλικού (Ρυθμίσεις)'], ['set-lists', 'Λίστες'], ['set-files', 'Φέρε Δυναμολόγιο από Excel, Αρχεία Excel και φάκελοι'],
  ['set-forms', 'Πρότυπα εφαρμογής και Γράμματα Excel'], ['set-look', 'Εμφάνιση, τίτλος και λογότυπο'], ['set-clock', 'Ώρα και ζώνη ώρας'], ['set-esso', 'ΕΣΣΟ: νέα σειρά και επαναφορά'],
  ['set-mode', 'Λειτουργία μονάδας'], ['set-level', 'Επίπεδο γραφείου και Ανταλλαγή'], ['set-backup', 'Αντίγραφα ασφαλείας'], ['set-update', 'Ενημερώσεις'], ['effects', 'Τι επηρεάζει τι'], ['excel', 'Πώς δουλεύει με τα Excel'], ['analyses', 'Αναλύσεις (δικοί σου πίνακες με αριθμούς)'], ['ends', 'Λήξεις (τι λήγει τις επόμενες μέρες)'], ['measures', 'Ευεργετικά Μέτρα (Στελέχη)'], ['hk-setup', 'ΗΚΑΙ › Στήσιμο, Οδηγός ΗΚΑΙ και Νέα ΗΚΑΙ από το μηδέν'], ['svc-wizard', 'Οδηγός υπηρεσιών και θέσεις ένοπλες / άοπλες'], ['own-fields', 'Δικά μου πεδία (Στρατιώτες και Στελέχη)'], ['set-centre', 'Λειτουργεί και ως Κέντρο (Οργανική / ΕΣΣΟ / Όλοι, Τέλος ΕΣΣΟ…)'], ['set-noapp', 'Γραφείο χωρίς εφαρμογή και «Στείλε ως Excel»'], ['set-size', 'Μέγεθος παραθύρου και γραμμάτων, κεφαλαία, βοήθεια πεδίων'], ['first-open', 'Πρώτο άνοιγμα (οδηγός ρύθμισης)'], ['adik', 'Άγνοια, Λιποταξία, Αδικαιολόγητη απουσία'], ['tplmap', 'Πού γράφει η εφαρμογή σε αυτό το Excel'], ['moves', 'Κινήσεις δύναμης'], ['problems', 'Κάτι δεν πάει καλά'], ['fek', 'ΦΕΚ']
];
