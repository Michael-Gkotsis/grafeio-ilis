// «ΗΚΑΙ» settings: switchable sections, vehicles, and the hand-written back-page numbers.
//
// Purpose: HK_SECTIONS and the on/off logic (`hkToggle`), `HkaiSettings`, `HkVehicle`, `HkaiManual`.
// Does NOT: read Settings (settingsAccess.ts hkOn) or draw the «ΗΚΑΙ» (src/main/exports.ts, core/hkai).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: a closed section is not shown in the app and not written into the form; the lists of on/off stay in settings.
// @decision Michael 17/10: sections of the «ΗΚΑΙ» can be switched off. @decision Michael 22/10: the leaves in
//   «3. ΑΔΕΙΕΣ» are off by default (not written, but the option stays).
// Covering tests: test/hkai.test.ts, test/hkai-auto.test.ts.

/**
 * Sections of the «ΗΚΑΙ» that can be switched: [key, name, description]. Closed = not shown in the app and not written
 * in the form.
 */
export const HK_SECTIONS: [HkSection, string, string][] = [
  ['veh', 'Κατάσταση οχημάτων', 'Είδος, προβλέπονται, σε κίνηση, προς επισκευή'],
  ['acc', 'Ατυχήματα', 'Ζημιές σε οχήματα και σε άνδρες (αλλιώς μένει το Ø του εντύπου)'],
  ['grd', 'Χορηγούμενες φρουρές', 'Νυκτοφρουρές και 24ωρες από τις υπηρεσίες της μέρας'],
  ['prov', 'Προβλέπονται από τη σύνθεση', 'Ένας αριθμός ανά βαθμό, ίδιος κάθε μέρα'],
  [
    'lv',
    'Άδειες στο «3. Άδειες»: προεπιλογή για νέες μέρες',
    'Άδειες που δηλώνεις απευθείας (στρατιωτών και στελεχών), τη μέρα που ξεκινούν. Κάθε μέρα αλλάζει χωριστά από τον διακόπτη πάνω από την προεπισκόπηση· όσες μέρες έχουν βγει στο Excel κρατούν ό,τι είχαν. Οι αιτήσεις που εγκρίθηκαν μένουν μόνο στο «5. Αιτήσεις».',
  ],
];
export type HkSection = 'veh' | 'acc' | 'grd' | 'prov' | 'lv';
/**
 * Off unless switched on (hkai.on): the leaves in 3. ΑΔΕΙΕΣ (Michael, 22/10: not to be written, but the option stays).
 */
export const HK_DEFAULT_OFF: HkSection[] = ['lv'];
/** One line of the vehicle table: type, provided, in motion, in repair, damaged. */
export interface HkVehicle {
  type: string;
  prov?: number;
  kin?: number;
  maint?: number;
  dmg?: number;
}
/**
 * Settings.hkai. off/on: sections switched off/on by the user. head: the «ΗΚΑΙ» header (2 lines, top left, e.g. ΚΕΤΘ /
 * 2Η ΕΠΧΙΑ); empty = what the form has.
 */
export interface HkaiSettings {
  off?: HkSection[];
  on?: HkSection[];
  veh?: HkVehicle;
  vehReg?: boolean; // «Από το μητρώο οχημάτων» (default off): empty cells of the vehicle table are filled from the register; what is typed wins
  prov?: Record<string, number>;
  head?: string[];
  /** PC.6b, additive: another heading on the paper for a column of the form (key of `HK_HEAD_KEYS` → text, up to 40 letters); missing = the heading of the form. An older version ignores it. */
  heads?: Partial<Record<string, string>>;
  /** PC.6c, additive: the line format of «Αξιωματικοί:» (the duty officers); missing = the text of `hkOffText` as before. An older version ignores it. */
  offFmt?: HkOffFmt;
  /** PC.6c, additive: own parts of the back page, written after «6. ΛΟΙΠΑ» in the order of the list; missing = none. An older version ignores it. */
  parts?: HkPart[];
}
/** The line of each duty officer: `fmt` fills `HK_PERSON_PARTS` ({1} rank … {5} phone); `dash` = write «—» when nobody has the duty (or on a service). */
export interface HkOffFmt {
  fmt?: string;
  dash?: boolean;
  /** Additive: ids of cadre services (`dutyCfgOf(settings).groups[].services[]`); with ids, ONE line for each service «ΑΥΔΜ: person». Missing or empty = the officers with column `yp`. */
  svc?: string[];
}
/** Where an own part of the back page takes its lines from. */
export type HkPartSrc =
  | { k: 'state'; col: string } // the people of an ΗΚΑΙ column on the day
  | { k: 'svc'; ids: string[] } // the people on the seats of these duties on the day
  | { k: 'text'; text: string }; // a text with value words
/** One own part of the back page (PC.6c): `on: false` = switched off; `fmt` = the person format (people sources only). */
export interface HkPart {
  id: string;
  title: string;
  on?: false;
  src: HkPartSrc;
  fmt?: string;
}
/** The parts a person format can use, in the order of its numbers {1}…{5}. */
export const HK_PERSON_PARTS = ['rank', 'spec', 'last', 'first', 'phone'] as const;
export type HkPersonPart = (typeof HK_PERSON_PARTS)[number];
/** The format of a person when none was chosen: «ΒΑΘΜΟΣ (Ο/Σ) ΕΠΙΘΕΤΟ ΟΝΟΜΑ». */
export const HK_PERSON_FMT = '{1} ({2}) {3} {4}';
/** The most own parts and the longest title / format. */
export const HK_PARTS_MAX = 12;
export const HK_PART_TITLE_MAX = 60;
export const HK_FMT_MAX = 80;
/**
 * Switches one section on or off, in the list that belongs to it (off for sections open by default, on for the others).
 */
export function hkToggle(h: HkaiSettings, k: HkSection, on: boolean): HkaiSettings {
  const key = HK_DEFAULT_OFF.includes(k) ? 'on' : 'off';
  const add = key === 'on' ? on : !on;
  const ls = (h[key] || []).filter((x) => x !== k);
  if (add) ls.push(k);
  return { ...h, [key]: ls };
}
/**
 * What the «ΗΚΑΙ» does not get from the app: numbers per rank and column, and the texts of the back page.
 * lv: 3. ΑΔΕΙΕΣ yes/no for the day (missing = the default of the Sections); set by the day's switch or when the Excel
 * is made.
 */
export interface HkaiManual {
  cells: Record<string, Record<string, number>>;
  text: Record<string, string>;
  lv?: boolean;
}
