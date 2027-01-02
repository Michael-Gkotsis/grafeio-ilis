// The routes of the settings that live inside other screens.
// Purpose: `ROUTES` = where each shortcut of the settings search opens.
// Does NOT: search anything (settingsIndex.ts, which re-exports `ROUTES`) or navigate.
// Owner layer: renderer/pages/settings. Why: split from settingsIndex.ts (file size limit).
// Covering test: test/settings-index.test.ts.
/** A setting that lives inside another screen: the route to open it and how the path names it. */
export interface ScreenWhere {
  view: string;
  params?: Record<string, string>;
  /** Name of the screen as the menu shows it, e.g. «Υπηρεσίες». */
  screen: string;
  /** The button or dialog inside it, e.g. «Κανόνες». */
  part: string;
}

/**
 * Routes of the settings that stay inside other screens (shortcuts). Copied from app/paletteActions.ts (Ctrl+K) where
 * a command exists there; test/settings-index.test.ts reads that file and checks that the two stay equal.
 */
export const ROUTES = {
  roomPlans: { view: 'rooms', screen: 'Θάλαμοι', part: 'Κάτοψη' },
  weaponPlans: { view: 'weapons', screen: 'Οπλισμός', part: 'Κάτοψη' },
  // PA.6b: the setup of the duties is the tab «Ρύθμιση» (and «Σ.Ι. και καταστάσεις») of Υπηρεσίες; `gopen` opens the part
  rules: { view: 'guard', params: { gopen: 'rules' }, screen: 'Υπηρεσίες', part: 'Ρύθμιση › Κανόνες υπηρεσιών' },
  order: {
    view: 'guard',
    params: { gopen: 'order' },
    screen: 'Υπηρεσίες',
    part: 'Ρύθμιση › Κανόνες υπηρεσιών › Πώς διαλέγει η εφαρμογή',
  },
  hours: { view: 'guard', params: { gopen: 'hours' }, screen: 'Υπηρεσίες', part: 'Ρύθμιση › Ώρες' },
  blocks: {
    view: 'guard',
    params: { gopen: 'blocks' },
    screen: 'Υπηρεσίες',
    part: 'Ρύθμιση › Οι υπηρεσίες της μονάδας',
  },
  holidays: { view: 'guard', params: { gopen: 'hol' }, screen: 'Υπηρεσίες', part: 'Ρύθμιση › Αργίες' },
  sistat: { view: 'guard', params: { gopen: 'sistat' }, screen: 'Υπηρεσίες', part: 'Σ.Ι. και καταστάσεις' },
  fixed: { view: 'guard', screen: 'Υπηρεσίες', part: 'Μόνιμοι Λ/Υ' },
  wishes: { view: 'guard', params: { gwin: 'wishes' }, screen: 'Υπηρεσίες', part: 'Επιθυμίες' },
  apart: { view: 'guard', params: { gwin: 'apart' }, screen: 'Υπηρεσίες', part: 'Όχι μαζί' },
  // PC.6a: the setup of the ΗΚΑΙ is the page «ΗΚΑΙ › Στήσιμο»; `hkset` is its tab
  hkai: { view: 'hkai', params: { hkset: 'back' }, screen: 'ΗΚΑΙ', part: 'Στήσιμο › Πίσω σελίδα › Ενότητες' },
  hkstates: { view: 'hkai', params: { hkset: 'st' }, screen: 'ΗΚΑΙ', part: 'Στήσιμο › Καταστάσεις' },
  hkcols: { view: 'hkai', params: { hkset: 'cols' }, screen: 'ΗΚΑΙ', part: 'Στήσιμο › Στήλες' },
  hkrows: { view: 'hkai', params: { hkset: 'rows' }, screen: 'ΗΚΑΙ', part: 'Στήσιμο › Γραμμές' },
  hkwiz: { view: 'hkai', params: { hkwiz: '1' }, screen: 'ΗΚΑΙ', part: 'Οδηγός ΗΚΑΙ' },
  outs: { view: 'outs', screen: 'Εξοδούχοι', part: 'Μορφή' },
  codes: { view: 'people', params: { ptab: 'imer' }, screen: 'Δυναμολόγιο', part: 'Ημερολόγιο › Κωδικοί' },
  layout: { view: 'guard', screen: 'Υπηρεσίες', part: 'Θέσεις στο χαρτί…' },
  hd: { view: 'hd', screen: 'Ημερήσια Διαταγή', part: 'Πρότυπο Word' },
  reports: { view: 'reports', screen: 'Έντυπα', part: 'Πρότυπα και έτοιμα' },
  views: { view: 'people', screen: 'Δυναμολόγιο', part: 'Αποθηκευμένες λίστες' },
  cadreDuty: {
    view: 'cadre',
    params: { cview: 'duty', cpart: 'groups' },
    screen: 'Στελέχη',
    part: 'Υπηρεσίες στελεχών › Ομάδες και Όρια',
  },
  diag: { view: 'diag', screen: 'Διάγνωση', part: 'Μνήμη και ταχύτητα' },
  // PA.1: the five lists of the statuses are the tab «Λίστες» of each page of «Καταστάσεις» (Ιατρικά opens first)
  statusLists: {
    view: 'records',
    params: { stTab: 'med', recTab: 'lists' },
    screen: 'Καταστάσεις',
    part: 'Ιατρικά › Λίστες',
  },
  // G1 part 2: the table «Κανόνες αδειών στρατιωτών» is under the list «Είδη άδειας» of Καταστάσεις › Άδειες › Λίστες
  leaveRules: {
    view: 'records',
    params: { stTab: 'leave', leaveTab: 'lists', list: 'leaveKinds', card: 'st-leave-rules' },
    screen: 'Καταστάσεις',
    part: 'Άδειες › Λίστες › Κανόνες αδειών στρατιωτών',
  },
  // L3.8: the window «Δικά μου πεδία» opens on Στρατιώτες with the route param `ownf`
  ownFields: { view: 'people', params: { ownf: '1' }, screen: 'Στρατιώτες', part: 'Δικά μου πεδία' },
} satisfies Record<string, ScreenWhere>;
