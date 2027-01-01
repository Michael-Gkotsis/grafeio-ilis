// The settings record (kv «settings») and its defaults.
//
// Purpose: `Settings` (unit, duty forms, holidays, signatures, layouts, bindings, outputs, look), `BrandSettings`,
//   `SavedView`, the out-format choice and `DEFAULT_SETTINGS`.
// Does NOT: read or change settings (settingsAccess.ts, migrate.ts, codes.ts do) or define the types that belong to the
//   reports, signatures, layouts, sources and «ΗΚΑΙ» modules (it imports them).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the shape is a frozen data contract (users upgrade in place); this file is the one place that lists every field.
//   `UnitKind` is defined here, not in unit.ts, so unit.ts and brand.ts can import Settings without a type cycle.
// Covering tests: test/own-phases.test.ts, test/units.test.ts, test/screens-settings-guide.test.ts.
import type { CadreLeaveRules } from './cadreLeaveRule';
import type { AwayLimits } from './awayLimits';
import type { TodayView } from './tableView';
import type { TodayPage } from './todayPage';
import type { ISODate } from '../lib/dates';
import type { FormBinding, FormKind, ListKind, SourceBinding } from './bindings';
import type { Esso, GuestEsso, ImerSettings, Layout, LayoutForm, Sig, SigForm } from './documents';
import type { EndDays } from './endDays';
import type { Measure } from './measures';
import type { UserLists } from './lists';
import type { AdikGroup, TypeKey } from './status';
import type { LeaveRule } from './leaveRule';
import type { PunLevelChanges } from './punLevels';
import type { ServeMonths } from './serve';
import type { Report, RepTpl } from './reportTypes';
import { DEFAULT_BLOCKS, DEFAULT_BLOCKS_SPEN } from './defaultBlocks';
import type { BasePhase, BlockDef, Phase, PhaseDef } from './duty';
import type { HkaiSettings } from './hkaiSettings';
import type { RoomSettings } from './rooms';
import type { XlLook } from './xlLook';
import type { FileNames } from './fileNames';
import type { DocHead, HeadUse } from './docHead';
import type { CadreDutyCfg, CadreLeaveCfg, CadreWho } from './cadreRecord';
import type { AssetCfg } from './assets';
import type { TplProfile } from './tplStore';
import type { StoredCellMap } from './cellMapStore';

/**
 * Ίλη/Επιλαρχία (ΗΚΑΙ), Λόχος/Τάγμα (ΗΚΑΛ) or Πυροβολαρχία/Μοίρα (ΗΚΑΠ, PB.2b); see unit.ts for the readers.
 * 'pyr' is additive: an older app version reads it through its `unitKindOf`, which maps every unknown value to 'ili', so
 * nothing breaks (the user sees ΗΚΑΙ until he updates).
 */
export type UnitKind = 'ili' | 'lochos' | 'pyr';
/** Format of the outs Excel: current (cur) or the whole strength (all). */
export type OutsFmt = 'cur' | 'all';
/** The two choices with their screen names. */
export const OUTS_FMT: [OutsFmt, string][] = [
  ['cur', 'Τωρινή'],
  ['all', 'Όλη η δύναμη'],
];
/**
 * The old form «Σε 4 πίνακες» ('tab4', Michael 30/10) was replaced by «Όλη η δύναμη»: stored settings with 'tab4' read
 * as 'all'.
 */
export const isOutsAll = (st: { outsFmt?: OutsFmt | 'tab4' }) => st.outsFmt === 'all' || st.outsFmt === 'tab4';
/** All settings. Each field says what it is and where it is read; optional ones are written when first set. */
export interface Settings {
  assets?: Partial<AssetCfg>; // register of weapons, material and vehicles: categories, place words, warning days; missing = defaults of core/assets/assets.ts
  cadreDuty?: Partial<CadreDutyCfg>; // duties of the cadre: groups, services, limits (Settings › Υπηρεσίες στελεχών); missing = defaults of core/cadre/duty.ts
  cadreWho?: CadreWho; // PA.6a: «Σ.Ι. και καταστάσεις» of the cadre: only the cells that differ from the default; missing = as before (core/cadre/cadreWhoRules.ts)
  /** The rules of the leaves of the στελέχη the unit changed (core/cadre/leaveRules.ts). */
  cadreLeaveRules?: CadreLeaveRules;
  cadreLeave?: Partial<CadreLeaveCfg>; // cadre leave and exemptions (Settings › Μονάδα και έντυπα); missing = defaults of core/cadre/balance.ts
  checkCols?: { onlyUsed?: boolean; forms?: 'active' | 'all' }; // «Έλεγχος υπηρεσιών»: «Μόνο όσες έχουν υπηρεσίες τον μήνα» and «Έντυπο» for the duty columns (list, grid, Excel); missing = as before (core/duty/checkCols.ts)
  fileNames?: FileNames; // file names: name, separator and date format (fileNames.ts)
  unit: [string, string, string]; // header of 3 lines
  unitName: string; // e.g. 4ης ΙΛΗΣ
  unitSaved?: true; // the user saved the card «Μονάδα και έντυπα» once; «Ρυθμίσεις › Αρχή» shows ✓ only then (PR 2.28); missing = not yet
  setupDone?: string; // yyyy-mm-dd the first-start wizard «Πρώτο άνοιγμα» was finished (PB.1a); missing = never; an older version ignores it
  unitKind?: UnitKind; // Ίλη/Επιλαρχία («ΗΚΑΙ», default) or Λόχος/Τάγμα («ΗΚΑΛ»), unit.ts
  place: string; // Αυλώνας (place of the signatures)
  tz?: string; // app time zone: empty = Europe/Athens, 'system' = Windows, otherwise an IANA name (dates.ts)
  clockFix?: number; // clock correction in minutes (−720..720), 0 = none
  blocks: BlockDef[]; // ΣΒΕΝ
  blocksSpen: BlockDef[]; // ΣΠΕΝ
  // ΣΒΕΝ/ΣΠΕΝ hidden from the lists (Michael 1/12): they stay as the base of the own forms; missing = none
  phasesOff?: BasePhase[];
  phases?: PhaseDef[]; // the user's own duty forms (at first a copy of ΣΒΕΝ or ΣΠΕΝ)
  phase: Phase; // which duty form is in force now
  // holidays the user added (the official ones come by themselves every year, rules.ts)
  holidays: Record<ISODate, string>;
  holidaysOff?: ISODate[]; // official holidays the user removed
  // own holidays that repeat every year (P-029): the dates of `holidays` as 'MM-DD'; an older version reads them as one-day holidays
  holidaysYearly?: string[];
  cadre: Record<string, number>; // cadre per rank for the «ΗΚΑΙ»
  signers: { sergeant: string; commander: string };
  // the user's own Word template for the «Ημερήσια Διαταγή» (file in the templates folder)
  hdTpl?: { file: string; name: string };
  imer?: ImerSettings; // prevented calendar: title, sheets, codes and «Μετρά ως» (shared/imer.ts)
  sigs?: Partial<Record<SigForm, Sig[]>>; // signatures per form, left to right (empty = as the form), sigs.ts
  layout?: Partial<Record<LayoutForm, Layout>>; // where the user moved signatures, header, date on the paper, layout.ts
  outputDir: string; // folder for the Excel files (empty = default)
  fixed: Partial<Record<string, number>>; // a permanent person per post (post key: 'ly', 'dy', 'Θ1α'…): goes in by himself every day, out of turn (Michael 24/11: every service)
  fixedNoWk?: Partial<Record<string, true>>; // PR 2.19 (Q9): posts whose permanent person does NOT come on a weekend or a holiday («Και ΣΚ / αργίες» off); missing = on = as before (core/duty/fixedWeekend.ts)
  rev: number; // settings revision, for changes of defaults (migrate.ts)
  views?: SavedView[]; // saved lists in «Προσωπικό» (e.g. «Θαλαμάρχες»)
  sources?: Partial<Record<ListKind, SourceBinding>>; // which Excel/sheet/table each kind reads from and writes to
  forms?: Partial<Record<FormKind, FormBinding>>; // which template and which folder for each form
  // PC.5a (Michael 15/12, C10): the unit's ONE services Excel for all the sets (file and sheet only; additive, an older version ignores it)
  svcGeneral?: Pick<FormBinding, 'file' | 'sheet'>;
  // PC.5a: where a set of services comes out from, by set id: 'gen' = the general file, 'own' = the file of its form, 'app' = the app's form; missing = core/forms/svcSource.ts
  svcFrom?: Record<string, 'gen' | 'own' | 'app'>;
  // where new Excel files of each kind are made (empty = the general folder)
  newDirs?: Partial<Record<ListKind, string>>;
  // duty check: unknown code (codeKey) → post, «kind:<kind>» without a post, or «ignore»
  dutyCodeAliases?: Record<string, string>;
  // Codes of the file of ANOTHER unit (profile kind 'duties'): made only for the calculation (core/excel-in/dutyUnit.ts), never stored.
  // unitCodes: codeKey → post | «kind:<kind>» | «abs» (a status) | «ignore»; it is read first and what is not here is unknown.
  // unitOut: post or «kind:<kind>» → the code written in the unit's file
  unitCodes?: Record<string, string>;
  unitOut?: Record<string, string>;
  // the first day the version with approval for all requests opened: older unanswered requests got old
  // (markOldRequests)
  reqFrom?: ISODate;
  // hidden screens and tabs («weapons», «guard.who»; Ρυθμίσεις › Λειτουργίες, renderer/shared/lib/shown.ts):
  // what is missing shows, unknown ids are ignored; view only, main never reads it. A list saved by main #421 has
  // main's ids (no leading «@2»)
  hide?: string[];
  baselineReviewed?: boolean; // the check of the «προηγούμενες υπηρεσίες» after the upgrade (post codes) is done
  lists?: UserLists; // what the user added or hid in the lists (ranks, Ο/Σ); the base ones are in ranks.ts
  hkaiOwn?: string; // PC.6d3: id of the Έντυπο (a «ΗΚΑΙ» table) that comes out INSTEAD of the app's ΗΚΑΙ; missing = the app's ΗΚΑΙ
  hkai?: HkaiSettings; // «ΗΚΑΙ»: sections the unit does not use, vehicles, «Προβλέπονται»
  rooms?: RoomSettings; // how many rooms, how many per platoon and which belong to each platoon (empty = 8 and 4)
  // PB.4b: optional bed limit of a room (key = room number as text; missing = no limit); set in «Νέα ΕΣΣΟ…» › Θάλαμοι, nothing else reads it yet; an older version ignores it
  roomBeds?: Record<string, number>;
  brand?: BrandSettings; // title and logo of the app (empty = «Γραφείο Λοχία»)
  reportTpls?: RepTpl[]; // «Έντυπα»: the user's templates (files in the folder «Πρότυπα εντύπων»), shared/reports.ts
  reports?: Report[]; // «Έντυπα»: the ready forms (template, columns, who goes in, where it goes out)
  // «Λειτουργία»: training centre (one ΕΣΣΟ at a time, default) or unit (constant flow, many ΕΣΣΟ); missing = centre
  // (core/model/mode.ts)
  unitSpen?: true; // the switch to unit mode put the duty form on ΣΠΕΝ (not the user); back in centre mode it returns to ΣΒΕΝ
  mode?: 'centre' | 'unit';
  // the current ΕΣΣΟ (Settings › ΕΣΣΟ, «Νέα ΕΣΣΟ»); without it, the most common one of the people (esso.ts)
  essos?: Esso;
  /** PD.2a: «Λειτουργεί και ως Κέντρο» (unit mode only; missing = off = as before; an older version ignores it). @see core/esso/guests.ts */
  centreToo?: true;
  /** PD.2a: the guest ΕΣΣΟ series that come in while `centreToo` is on, at most 2; read by `readGuests`. */
  guests?: GuestEsso[];
  /** PD.2c2: «Χωριστή ΗΚΑΛ για την ΕΣΣΟ»: the app's ΗΚΑΙ/ΗΚΑΛ has a second paper for the guest ΕΣΣΟ (missing = off = PD.2c1; an older version ignores it). @see core/hkai/hkApart.ts */
  essoApart?: true;
  /** G1 (additive; an older version ignores it): the rule of each leave key (`t:HON`, `t:SICK`, `k:<kind>`); only keys that differ from the default. @see core/leaves/rules.ts */
  leaveRules?: Record<string, LeaveRule>;
  /** G1: the common limit of leave days for each month of service (missing = 3); `rare` = the days of Αγροτική, Φοιτητική and Θεομηνίας together (missing = 20, `null` = no limit). */
  leaveCommon?: { perMonth: number; rare?: number | null };
  /** The leave rules of the ΕΠΟΠ (`pro`) and the ΟΒΑ (`oba`) in «Στρατιώτες», as `leaveRules`; an older version ignores it. @see core/leaves/sets.ts */
  leaveSets?: Partial<Record<'pro' | 'oba', Record<string, LeaveRule>>>;
  /** Days each level of command gives of a penalty, only what differs from ΠΔ 48/2022 (statuses/punLevels.ts). */
  punLevels?: PunLevelChanges;
  /** G1: the unit is in a border area since this day (ΤΑΠ counts, new men serve 9 months: ν. 5265/2026, άρθρο 246). */
  border?: { from: ISODate };
  /** G1: «Υπενθύμιση ΤΑΠ» (missing = on; `false` = no ΤΑΠ rows in «Λήξεις» and «Σήμερα»; an older version ignores it). @see core/ends/tapEnds.ts */
  tapRemind?: false;
  /** G2: status types whose days do not count as service (missing = λιποταξία, αδικαιολόγητη απουσία, άγνοια). */
  notService?: TypeKey[];
  /** Days of φυλάκιση that still count as service (missing = 20, ν. 5265/2026 άρθρο 203; `null` = every day counts; an older version ignores it). */
  jailFree?: number | null;
  /** Limits of the law for αποσπάσεις, διαθέσεις and absences, only those changed (core/statuses/awayLimits.ts). */
  awayLimits?: AwayLimits;
  /** Months of service a NEW man starts with (missing = 9 in a border unit, else 12). @see core/leaves/service.ts `newServe` */
  newServe?: ServeMonths;
  /** Unit mode: the month (1–12) each ΕΣΣΟ series enlists, only those changed; missing = ESSO_MONTH (unitMode.ts). */
  essoMonth?: Partial<Record<'Α' | 'Β' | 'Γ' | 'Δ', number>>;
  // when the duty cycle starts (HH:MM, empty = 14:00): the duty day runs from then to the same hour next day
  dutyStart?: string;
  // «Αυτόματοι εξοδούχοι» (unit mode, core/outs/autoOut.ts): from this day everyone who can go out and has no duty is an exit
  // holder, with nothing saved; missing = off
  autoOut?: { from: ISODate };
  // «Γράφε μόνο κεφαλαία» (PE.4, Michael 15/12): the text fields of the data forms turn to capitals as the user types; saved with the data;
  // missing = off = as before; an older version ignores it (renderer/shared/model/useCapsInput.ts)
  capsOnly?: boolean;
  // «Λήξεις» (PE.1, Michael 15/12): how many days before an end it shows, per kind and item; missing = the defaults (core/ends/endDays.ts)
  endDays?: EndDays;
  // «Ευεργετικά Μέτρα» (PA.4, Michael 15/12): the own measures of the cadre; missing = none (core/cadre/measureRead.ts); an older version ignores it
  measures?: Measure[];
  /**
   * «Νέοι βαθμοί 2027» (ranks of 2027, PR 2): who was answered («c:<id>» / «p:<id>») and «never ask again». Additive: an
   * older version ignores it. @see core/people/rankNext.ts `openRankPeople`
   */
  rankAsk?: { done?: string[]; off?: true };
  // outs Excel: 'cur' = current (default), 'all' = whole strength (old 'tab4' reads as 'all', isOutsAll); the last
  // choice stays and the automatic rewrite follows it
  outsFmt?: OutsFmt | 'tab4';
  // outs «Όλη η δύναμη», page 2 (ΔΥΝΑΜΗ): 'same' = same signatures as page 1 (default), 'none' = none, 'own' = its own
  // list (outsSigs2)
  outsSig2?: 'same' | 'none' | 'own';
  // outs «Όλη η δύναμη»: the group Β of the ΔΥΝΑΜΗ each status AGN, LIP, ADK, APS goes to; missing = B5 (APS: B6)
  outsAdik?: Partial<Record<string, AdikGroup>>;
  outsSigs2?: Sig[]; // the signatures of page 2 when outsSig2 = 'own' (empty = as the signatures of the outs)
  // true: header top left and date top right (old layout); empty = date left, header right (layout.ts swapHeadDate);
  // the «ΗΚΑΙ» never changes (header left)
  hdLeft?: boolean;
  // document headers the sergeant designed (without «Όπως σήμερα»), core/forms/docHead.ts
  heads?: DocHead[];
  // per document: the headers it may use and its default; missing = only «Όπως σήμερα»
  headUse?: Partial<Record<SigForm, HeadUse>>;
  // fonts and alignment of everything the app makes in Excel (empty = Arial 12, centred), xlLook.ts
  tplProfiles?: TplProfile[]; // template engine: what the app learned about the unit's own template files (core/excel-in/tplProfile.ts); missing = []
  // the views shown on «Σήμερα» (per PC; core/tableview/todayViews.ts `readTodayViews`); missing = none
  todayViews?: TodayView[];
  // the layout of «Σήμερα» (per PC; core/today/readPage.ts `readTodayPage`); missing = the page as always
  todayPage?: TodayPage;
  cellMaps?: StoredCellMap[]; // template maps: what goes into each cell of a form of another unit (core/excel-in/cellMap.ts); missing = []
  xl?: Partial<XlLook>;
}
/**
 * Title and logo (Michael, 17/10): by the rank of whoever uses the app, or the user's own.
 * rank: rank from the table of brand.ts · title: own title (empty = the rank's)
 * logo: empty = the rank's, one of the designs (brand.ts) or an uploaded image (data:image/png…)
 */
export interface BrandSettings {
  rank?: string;
  title?: string;
  logo?: string;
}
/** A saved list: platoon, room, status filter and search text. */
export interface SavedView {
  id: string;
  name: string;
  unit: string;
  room: number | null;
  filter: string;
  q: string;
}
/** Settings of a new installation (rev = the current revision, see migrate.ts). */
export const DEFAULT_SETTINGS: Settings = {
  unit: ['ΚΕΝ ΑΥΛΩΝΑ (ΚΕΤΘ)', '2η ΕΠΧΙΑ Ν/Σ', '4η ΙΛΗ'],
  unitName: '4ης ΙΛΗΣ',
  place: 'Αυλώνας',
  blocks: DEFAULT_BLOCKS,
  blocksSpen: DEFAULT_BLOCKS_SPEN,
  phase: 'sven',
  holidays: {},
  cadre: { Επίλαρχοι: 0, Ίλαρχοι: 0, 'Ανθυπίλαρχοι-Ανθλγοι': 0, Ανθυπασπιστές: 0, ΔΕΑ: 0, Αρχιλοχίες: 0, Επιλοχίες: 0 },
  signers: { sergeant: '', commander: '' },
  outputDir: '',
  fixed: {},
  rev: 8,
};
