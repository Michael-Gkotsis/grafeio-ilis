// The table «Συντομεύσεις» of the guide topic «Βασικά»: one row for each of the 19 keys of the app.
// Purpose: `SHORTCUT_ROWS` (the keys and what they do) and `shortcutTable()` (the table in the markup of guide.ts).
// Does NOT: handle a key (app/shortcuts.ts and the screens do) or hold the guide text (guideText.ts, which is at its
//   size limit and only calls `shortcutTable()`).
// Owner layer: renderer. Why: PR 3.2 (P-267 b): the table had 11 rows; the keys N, 1-9, ↑ ↓, PageUp PageDown and
//   Ctrl+B were missing. A test (test/pr32-keys.test.ts) checks every row against the real handlers.
// Frozen (CLAUDE.md rule 3): the 19 shortcuts are never removed or renamed; this table only says them.
import type { Shortcut } from './app/shortcuts';

/** One row of the table. */
export interface ShortcutRow {
  /** The keys as the guide shows them (a link `[[id|text]]` is allowed in `says`). */
  keys: string;
  /** What the key does, in Greek. */
  says: string;
  /** The function the key belongs to: its line leaves with it (guideShown.ts). */
  mark?: string;
  /** The id `matchShortcut` answers for a global key; missing for a key that belongs to one screen. */
  global?: Shortcut['id'];
}

/** The 19 keys: 14 global (the mouse «Πίσω» button is the 14th), then 5 of single screens and dialogs. */
export const SHORTCUT_ROWS: ShortcutRow[] = [
  {
    keys: 'Ctrl+K',
    global: 'palette',
    says: 'Βρες άνθρωπο, οθόνη, ενέργεια, ενότητα των Ρυθμίσεων ή δουλειά της Βοήθειας από οπουδήποτε (π.χ. «ποινη», «εκτος δυναμης», «γραμματα», ένα επώνυμο)',
  },
  { keys: 'Ctrl+F', global: 'find', says: 'Αναζήτηση στη λίστα της οθόνης' },
  { keys: 'Ctrl+N', mark: 'records', global: 'declare', says: 'Δήλωσε κατάσταση (ιατρικό, άδεια, έξοδος, ποινή)' },
  { keys: 'Ctrl+Shift+N', mark: 'notes', global: 'newNote', says: 'Νέα [[notes|σημείωση]] από οποιαδήποτε οθόνη' },
  { keys: 'Ctrl+Z', global: 'undo', says: 'Αναίρεση της τελευταίας ενέργειας' },
  { keys: 'Ctrl+B', global: 'toggleRail', says: 'Το μενού αριστερά γίνεται στενό (μόνο εικονίδια) και ξανά πλήρες' },
  { keys: 'Ctrl+E', mark: 'reports', global: 'reports', says: 'Έντυπα' },
  { keys: 'Ctrl+Shift+D', global: 'diag', says: 'Διάγνωση (μνήμη και ταχύτητα)' },
  { keys: 'Alt+1 … Alt+9', global: 'view', says: 'Οι οθόνες του μενού με τη σειρά τους' },
  { keys: 'Alt+0', global: 'view', says: 'Η δέκατη οθόνη του μενού: οι Ρυθμίσεις' },
  { keys: 'Alt+←', global: 'back', says: 'Πίσω στην προηγούμενη οθόνη' },
  { keys: 'Κουμπί «Πίσω» του ποντικιού', says: 'Το ίδιο με το Alt+←' },
  {
    keys: 'F1',
    global: 'help',
    says: 'Η Βοήθεια, στις δουλειές της οθόνης που βλέπεις (και το κουμπί «Βοήθεια» πάνω δεξιά)',
  },
  { keys: 'Shift+F1', global: 'legend', says: '[[legend|Υπόμνημα κωδικών]] (ΕΥ, ΕΑ, ΣΤΕΠ…)' },
  { keys: '↑ ↓', mark: 'people,cadre', says: 'Στην καρτέλα στρατιώτη ή στελέχους: ο προηγούμενος ή ο επόμενος της λίστας' },
  { keys: 'PageUp PageDown', mark: 'people,cadre', says: 'Στην καρτέλα στρατιώτη ή στελέχους: το ίδιο με τα βελάκια' },
  { keys: 'Ν', mark: 'guard', says: 'Στις Υπηρεσίες › Θέσεις: πάει στην επόμενη κενή θέση' },
  { keys: '1 … 9', mark: 'weapons', says: 'Στις κινήσεις οπλισμού: διαλέγει τον λόγο κίνησης με τον αριθμό του' },
  {
    keys: 'Esc',
    says: 'Κλείνει το παράθυρο που είναι πάνω πάνω (αν έχεις γράψει κάτι που δεν αποθηκεύτηκε, ρωτά πρώτα)',
  },
];

/** @returns the table in the markup of guide.ts: the heading line, then one line for each key */
export const shortcutTable = (): string =>
  ['| Πλήκτρα | Τι κάνει', ...SHORTCUT_ROWS.map((r) => (r.mark ? '@' + r.mark + ' ' : '') + '| `' + r.keys + '` | ' + r.says)].join('\n');
