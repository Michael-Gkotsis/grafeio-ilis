// The registry of the rules the app takes from a ΦΕΚ: what, from where, and where the user changes it.
//
// Purpose: `FekRule`, `FEK_RULES`, `fekRule`, `fekCite`, `fekTip`, `leaveRuleId` and `NO_FEK` (rules with no public ΦΕΚ).
// Does NOT: apply a rule (core/leaves, core/people) or draw the page (renderer/guideFek.ts, FekLink).
// Owner layer: core/fek (pure: no fs, no Electron, no React).
// Why: the numbers in `takes` are read from the defaults the app really uses, so the page cannot say another number.
// @decision Michael 23/12 (proposal 17): one row for each rule, with the place where it changes.
// Covering test: test/fek-registry.test.ts.
import { IVF_MAX_DAYS, NIGHT_FROM, NIGHT_TO, PARENT_NIGHTS, SINGLE_END } from '../cadre/readyMeasures';
import { CADRE_RULE_DEFAULTS } from '../cadre/leaveRules';
import { commonPerMonth, defaultRule, HON_KEY, kindKey, SHORT_KEY, SICK_KEY, TAP_KEY } from '../leaves/rules';
import { RARE_MAX } from '../leaves/groups';
import { TRAVEL_DAYS } from '../leaves/freeDays';
import { JAIL_FREE, newServe } from '../leaves/service';
import type { LeaveSet } from '../leaves/sets';
import type { LeaveEarn } from '../model/leaveRule';
import { AWAY_LAW } from '../statuses/awayLimits';
import { SERVE_CHOICES } from '../model/serve';
import { type FekSourceId, fekSource } from './sources';

/** One rule of the app that comes from a ΦΕΚ. `art` belongs to the first source of `src`. */
export interface FekRule {
  id: string;
  topic: string;
  src: readonly FekSourceId[];
  art: string;
  /** What the app takes, one short sentence. */
  takes: string;
  /** The words of the place where the user changes it. */
  where: string;
  /**
   * The functions the rule is about («Λειτουργίες»), all needed: `p` / `c` = soldiers / cadre, else the id of a function.
   * With one of them closed the page «ΦΕΚ» has no row for it (renderer/guideShown.ts).
   */
  needs: readonly string[];
  /** The route of that place (`nav.go`). */
  go?: { view: string; params?: Record<string, string> };
}

const rule = (key: string, set: LeaveSet = 'con') => defaultRule(key, '', set);
const KAN = kindKey('Κανονική');
const days = (e: LeaveEarn): number => (e.k === 'none' || e.k === 'free' ? 0 : e.days);
const perMonths = (e: LeaveEarn): number => (e.k === 'per' ? e.months : 0);

const FULL = newServe({});
const BORDER = newServe({ border: { from: '2026-01-01' } });
const OTHERS = SERVE_CHOICES.map((c) => c.m)
  .filter((m) => m !== FULL && m !== BORDER)
  .sort((a, b) => a - b);
const listed = (l: readonly number[]) => l.slice(0, -1).join(', ') + ' και ' + l[l.length - 1];

const kan = rule(KAN);
const sick = rule(SICK_KEY).asService;
const UNIT_CARD = 'Ρυθμίσεις › Μονάδα και έντυπα › Παραμεθόριος και θητεία';
const LEAVE_PLACE = 'Άδειες › Λίστες › Κανόνες αδειών';
const BORDER_GO = { view: 'templates', params: { tab: 'unit', card: 'st-border' } };
const CADRE_LEAVE_GO = { view: 'templates', params: { tab: 'unit', card: 'st-cadre-leave-rules' } };
// «lq-n-ka» = the first field of the card (the card is not marked: its markup is pinned by a snapshot)
const CADRE_CFG_GO = { view: 'templates', params: { tab: 'unit', card: 'lq-n-ka' } };
/** Where the numbers of the penalties change. */
const PUN_GO = { view: 'records', params: { stTab: 'pun', punTab: 'lists', list: 'punKinds', card: 'st-pun-levels' } };
const LEAVE_GO = { view: 'records', params: { stTab: 'leave', leaveTab: 'lists', list: 'leaveKinds', card: 'st-leave-rules' } };
const leaveRow = (id: string, topic: string, art: string, takes: string, set = ''): FekRule => ({
  id,
  topic,
  src: ['kya2016'],
  art,
  takes,
  where: LEAVE_PLACE + set,
  needs: ['p', 'records.leave'],
  go: LEAVE_GO,
});

/** «3 μέρες ανά 2 μήνες, το πολύ 20» of one kind. */
const studied = (name: string): string => {
  const r = rule(kindKey(name));
  return `${days(r.earn)} μέρες ανά ${perMonths(r.earn)} μήνες, το πολύ ${r.max}`;
};
/** «ως 4 μέρες κάθε φορά, ως 2 φορές, μέσα στις μέρες της τιμητικής». */
const honoured = (name: string): string => {
  const r = rule(kindKey(name));
  const times = r.times === 1 ? '1 φορά' : r.times + ' φορές';
  return `Ως ${r.each} μέρες κάθε φορά, ως ${times}, μέσα στις ${rule(HON_KEY).max} μέρες της τιμητικής`;
};
const danger = rule(kindKey('Επικίνδυνης εργασίας'));
const parent = rule(kindKey('Γονική'));

/** The ready kinds of the ΚΥΑ that have their own row: the key of the kind → the id of the rule. */
const READY_IDS: Record<string, string> = {
  [kindKey('Αιμοδοσίας')]: 'leaveBlood',
  [kindKey('Ορκωμοσίας')]: 'leaveOath',
  [kindKey('Αγροτική')]: 'leaveFarm',
  [kindKey('Φοιτητική')]: 'leaveStudy',
  [kindKey('Θεομηνίας')]: 'leaveDisaster',
  [kindKey('Προσωπική')]: 'leavePersonal',
  [kindKey('Επικίνδυνης εργασίας')]: 'leaveDanger',
  [kindKey('Γονική')]: 'leaveParent',
};
const NIGHT = `${NIGHT_FROM}–${NIGHT_TO}`;
const measureRow = (key: string, topic: string, takes: string): FekRule => ({
  id: 'measure' + key[0].toUpperCase() + key.slice(1),
  topic,
  src: ['ya6388'],
  art: 'άρθρο 2',
  takes,
  where: 'Στελέχη › Ευεργετικά Μέτρα',
  needs: ['cadre.measures'],
  go: { view: 'cadre', params: { cview: 'measures', mid: 'f:' + key } },
});
/** The rules of the cadre services (proposals 7 and 14). */
const CADRE_RULES: readonly FekRule[] = [
  {
    id: 'apalDue',
    topic: 'Απαλλαγή μετά από 24ωρη',
    src: ['law5195', 'kya3267'],
    art: 'άρθρο 67',
    takes:
      'Την επόμενη εργάσιμη· μετά από υπηρεσίες 2 ή πιο πολλές μέρες στη σειρά, ως ένα μήνα· πριν από αργία, ως την τελευταία εργάσιμη της επόμενης εβδομάδας',
    where: 'Ρυθμίσεις › Μονάδα και έντυπα › Άδειες και απαλλαγές στελεχών',
    needs: ['cadre'],
    go: CADRE_CFG_GO,
  },
  measureRow(
    'single',
    'Μονογονέας',
    `Μόνο πρωινές υπηρεσίες: όχι 24ωρες, όχι όσες τελειώνουν μετά τις ${SINGLE_END}, όχι νυχτερινές (${NIGHT}). Οι ασκήσεις δεν είναι στην εφαρμογή`,
  ),
  measureRow(
    'mother',
    'Μητέρα παιδιού ως 2 ετών',
    `Όχι νυχτερινές (${NIGHT}) ως τη μέρα που το παιδί γίνεται 2. Οι ασκήσεις δεν είναι στην εφαρμογή`,
  ),
  measureRow('custody', 'Αποκλειστική επιμέλεια τέκνου', `Όχι νυχτερινές (${NIGHT}). Οι ασκήσεις δεν είναι στην εφαρμογή`),
  measureRow(
    'spouse',
    'Σύζυγος με αναπηρία ή σε νοσοκομείο',
    `Όχι νυχτερινές (${NIGHT}). Οι ασκήσεις δεν είναι στην εφαρμογή`,
  ),
  measureRow('preg', 'Εγκυμοσύνη', 'Καμία υπηρεσία ως τη μέρα που λες. Οι ασκήσεις δεν είναι στην εφαρμογή'),
  measureRow(
    'ivf',
    'Εξωσωματική',
    `Καμία υπηρεσία, ως ${IVF_MAX_DAYS} μέρες. Οι ασκήσεις δεν είναι στην εφαρμογή`,
  ),
  measureRow('parent', 'Γονέας με παιδί', `Ως ${PARENT_NIGHTS} νυχτερινές τον μήνα`),
  measureRow('couple', 'Ζευγάρι γονέων που υπηρετούν', 'Όχι νυχτερινή υπηρεσία και των δύο την ίδια νύχτα'),
];

/** A rule of the leaves of the στελέχη; `art` '' = the ΚΥΑ with no article. */
const cadreRow = (id: string, topic: string, art: string, takes: string): FekRule => ({
  id,
  topic,
  src: ['kya2016'],
  art,
  takes,
  where: 'Ρυθμίσεις › Μονάδα και έντυπα › Κανόνες αδειών στελεχών',
  needs: ['c', 'records.leave'],
  go: CADRE_LEAVE_GO,
});

const cadreDef = CADRE_RULE_DEFAULTS;
const md = (v: string | null | undefined): string => (v ? v.slice(3) + '/' + v.slice(0, 2) : '');

const CADRE_LEAVE_RULES: readonly FekRule[] = [
  cadreRow(
    'cadreKan',
    'Κανονική στελεχών',
    'άρθρο 2',
    `Τουλάχιστον ${cadreDef.ka.least} μέρες κάθε φορά· οι μέρες από πέρσι φεύγουν πρώτες, ως ${md(cadreDef.ka.carryUntil)}`,
  ),
  cadreRow(
    'cadreAmd',
    'Άδεια μικρής διάρκειας στελεχών',
    'άρθρο 3',
    `Ως ${cadreDef.amd.most} μέρες, όχι αμέσως μετά από Κανονική, ως ${md(cadreDef.amd.until)}`,
  ),
  cadreRow(
    'cadreSmall',
    'Άδειες μετάθεσης, γάμου, τέκνου, θανάτου, αιμοδοσίας',
    'άρθρα 5, 7, 13, 14, 15',
    `Ως ${cadreDef.move.most}, ${cadreDef.marriage.most}, ${cadreDef.birth.most}, ${cadreDef.death.most} μέρες και ${cadreDef.blood.most} εργάσιμες`,
  ),
  cadreRow(
    'cadreStudy',
    'Φοιτητική και σχολική άδεια στελεχών',
    'άρθρα 12, 20',
    `Φοιτητική ${cadreDef.study.year} μέρες τον χρόνο· σχολική ${cadreDef.school.year} τη σχολική χρονιά, ${cadreDef.school.perTwo} ανά δίμηνο`,
  ),
  cadreRow('cadreSick', 'Άδεια ασθένειας τέκνου στελεχών', '', `Ως ${cadreDef.sick.year} μέρες τον χρόνο`),
];

/** Every rule, in the order of the page. */
export const FEK_RULES: readonly FekRule[] = [
  {
    id: 'serve',
    topic: 'Μήνες θητείας',
    src: ['law5265'],
    art: 'άρθρο 246',
    takes: `${FULL} μήνες, ${BORDER} στην παραμεθόριο· επιλογές και ${listed(OTHERS)}`,
    where: UNIT_CARD,
    needs: ['p'],
    go: BORDER_GO,
  },
  {
    id: 'discharge',
    topic: 'Μέρα απόλυσης',
    src: ['law5265'],
    art: 'άρθρα 202, 203',
    takes: 'Κατάταξη και μήνες θητείας, μαζί με τις μέρες που δεν μετρούν',
    where: 'Καρτέλα στρατιώτη › Διοικητικά',
    needs: ['p'],
    go: { view: 'people' },
  },
  {
    id: 'jail',
    topic: 'Φυλάκιση και θητεία',
    src: ['law5265'],
    art: 'άρθρο 203 παρ. 1β',
    takes: `Οι μέρες φυλάκισης πάνω από ${JAIL_FREE} δεν μετρούν ως θητεία`,
    where: UNIT_CARD,
    needs: ['p', 'records.pun'],
    go: BORDER_GO,
  },
  {
    id: 'apsDays',
    topic: 'Μέρες απόσπασης και διάθεσης',
    src: ['law5265'],
    art: 'άρθρο 258',
    takes: `Απόσπαση ως ${AWAY_LAW.aps} μέρες (${AWAY_LAW.apsMore} με απόφαση), διάθεση ως ${AWAY_LAW.dia}`,
    where: UNIT_CARD,
    needs: ['p', 'records.kin'],
    go: BORDER_GO,
  },
  {
    id: 'absence',
    topic: 'Απουσία: το όριο του νόμου',
    src: ['law2287'],
    art: 'άρθρο 33',
    takes: `${AWAY_LAW.abs} μέρες· ${AWAY_LAW.absNew} για νέο στρατιώτη ή αμέσως μετά από άδεια, απόσπαση ή μετακίνηση`,
    where: UNIT_CARD,
    needs: ['p', 'records.med'],
    go: BORDER_GO,
  },
  leaveRow(
    'leaveKan',
    'Κανονική άδεια',
    'άρθρο 29',
    `${days(kan.earn)} μέρες ανά ${perMonths(kan.earn)} μήνες, το πολύ ${kan.max}· μετρά και ο μήνας που περισσεύει`,
  ),
  leaveRow('leaveHon', 'Τιμητική', 'άρθρο 30', `Το πολύ ${rule(HON_KEY).max} μέρες συνολικά`),
  leaveRow(
    'leaveTap',
    'ΤΑΠ',
    'άρθρο 30 παρ. 4',
    `${days(rule(TAP_KEY).earn)} μέρες για κάθε πλήρη μήνα στην παραμεθόριο`,
  ),
  leaveRow(
    'leaveSick',
    'Αναρρωτική',
    'άρθρο 31',
    `${sick?.days} μέρες ανά ${sick?.months} μήνες μετρούν ως θητεία, οι άλλες όχι`,
  ),
  leaveRow('leaveBlood', 'Άδεια αιμοδοσίας', 'άρθρο 30', honoured('Αιμοδοσίας')),
  leaveRow('leaveOath', 'Άδεια ορκωμοσίας', 'άρθρο 30', honoured('Ορκωμοσίας')),
  leaveRow('leaveFarm', 'Αγροτική άδεια', 'άρθρο 32', studied('Αγροτική')),
  leaveRow('leaveStudy', 'Φοιτητική άδεια', 'άρθρο 33', studied('Φοιτητική')),
  leaveRow('leaveDisaster', 'Άδεια θεομηνίας', 'άρθρο 34', studied('Θεομηνίας')),
  leaveRow(
    'leaveRare',
    'Αγροτική, φοιτητική και θεομηνίας μαζί',
    'άρθρα 32 ως 34',
    `Το πολύ ${RARE_MAX} μέρες και οι τρεις μαζί`,
  ),
  leaveRow('leavePersonal', 'Προσωπική άδεια', 'άρθρο 35', `Το πολύ ${rule(kindKey('Προσωπική')).max} μέρες`),
  leaveRow(
    'leaveDanger',
    'Άδεια επικίνδυνης εργασίας',
    'άρθρο 36',
    `${days(danger.earn)} μέρες ανά ${perMonths(danger.earn)} μήνες, το πολύ ${danger.max}`,
  ),
  leaveRow(
    'leaveParent',
    'Γονική άδεια',
    'άρθρο 37',
    `${days(parent.earn)} μέρες για κάθε παιδί, τουλάχιστον ${parent.least} κάθε φορά`,
  ),
  leaveRow(
    'leaveFree',
    'Μέρες άδειας που δεν χρεώνονται',
    'άρθρα 40 παρ. 9, 44 παρ. 3',
    `Αργίες και ΣΚ στην αρχή και στο τέλος της άδειας, και ως ${TRAVEL_DAYS} μέρες ταξιδιού`,
  ),
  leaveRow(
    'leaveOnDuty',
    'Αναρρωτική από τραυματισμό στην υπηρεσία',
    'άρθρο 31 παρ. 4',
    'Όλες οι μέρες μετρούν ως θητεία',
  ),
  leaveRow('leaveCommon', 'Κοινό όριο αδειών', 'άρθρο 40 παρ. 2', `${commonPerMonth({})} μέρες για κάθε μήνα θητείας`),
  leaveRow(
    'leavePro',
    'Άδειες ΕΠΟΠ',
    'άρθρα 2 και 3',
    `Κανονική ${days(rule(KAN, 'pro').earn)} τον χρόνο, μικρής διάρκειας ${days(rule(SHORT_KEY, 'pro').earn)}`,
    ', ΕΠΟΠ',
  ),
  leaveRow(
    'leaveOba',
    'Άδειες ΟΒΑ',
    'άρθρο 42',
    `Κανονική ${days(rule(KAN, 'oba').earn)}, μικρής διάρκειας ${days(rule(SHORT_KEY, 'oba').earn)}, ` +
      `αναρρωτική ${days(rule(SICK_KEY, 'oba').earn)}, για κάθε έτος ανακατάταξης`,
    ', ΟΒΑ',
  ),
  {
    id: 'punLevels',
    topic: 'Ποινές: μέρες ανά διοικητή',
    src: ['pd48'],
    art: 'άρθρα 42 και 43',
    takes: 'Πόσες μέρες περιορισμό, στέρηση εξόδου, κράτηση και φυλάκιση δίνει κάθε διοικητής (ο διμοιρίας και ο ανεξάρτητης υπομονάδας δεν διαβάζονται στο επίσημο αρχείο)',
    where: 'Καταστάσεις › Ποινές › Λίστες',
    needs: ['p', 'records.pun'],
    go: PUN_GO,
  },
  {
    id: 'punOrder',
    topic: 'Ποινές: δεύτερη ποινή',
    src: ['pd48'],
    art: 'άρθρα 25 και 26',
    takes: 'Η βαρύτερη ποινή εκτίεται πρώτα και η άλλη συνεχίζει μετά· οι μέρες στο νοσοκομείο δεν μετρούν',
    where: 'Δήλωση κατάστασης › Ποινή',
    needs: ['p', 'records.pun'],
    go: { view: 'records', params: { stTab: 'pun' } },
  },
  {
    id: 'ranks',
    topic: 'Νέοι βαθμοί 2027',
    src: ['law5265', 'ranksPerm', 'ranksEpop'],
    art: 'άρθρα 32, 57, 306',
    takes: 'Οι νέοι βαθμοί από 1/1/2027 και ποιος παίρνει ποιον',
    where: 'Στελέχη › Νέοι βαθμοί 2027',
    needs: ['c'],
    go: { view: 'cadre', params: { ranks: '1' } },
  },
  {
    id: 'rankSide',
    topic: 'Ομάδα κάθε βαθμού',
    src: ['pd130'],
    art: 'άρθρο 7',
    takes: 'Δεκανέας ως Αρχιλοχίας μετρούν στους οπλίτες, Ανθυπασπιστής στους αξιωματικούς',
    where: 'Ρυθμίσεις › Λίστες › Βαθμοί στελεχών',
    needs: ['c'],
    go: { view: 'templates', params: { tab: 'lists', list: 'cadreRanks' } },
  },
  ...CADRE_RULES,
  ...CADRE_LEAVE_RULES,
];

/** The rules of the app that have no public ΦΕΚ. */
export const NO_FEK: readonly { text: string; needs: readonly string[] }[] = [
  { text: 'Ώρες και ανάπαυση στις υπηρεσίες των κληρωτών', needs: ['guard'] },
  { text: 'ΕΥ, ΕΑ, ΕΟ, ΕΑΡΒ και ΣΤΕΠ', needs: ['p', 'records.med'] },
  { text: 'Ποια υπηρεσία κάνει κάθε Σ.Ι.', needs: ['guard'] },
  { text: 'ΗΚΑΙ και τα άλλα έντυπα', needs: ['hkai'] },
  { text: 'Χρέωση οπλισμού', needs: ['weapons'] },
  { text: 'Ποσοστά εξοδούχων', needs: ['outs'] },
];

/** The rule of an id. */
export const fekRule = (id: string): FekRule | undefined => FEK_RULES.find((r) => r.id === id);

/** «Α΄ 3/2026 (άρθρα 32, 57, 306), Β΄ 5690/2026». */
export const fekCite = (r: FekRule): string =>
  r.src.map((id, i) => fekSource(id).name + (i || !r.art ? '' : ' (' + r.art + ')')).join(', ');

/** The tip of a «ΦΕΚ» link: «ΦΕΚ Β΄ 2808/2016, άρθρο 29». */
export const fekTip = (r: FekRule): string =>
  'ΦΕΚ ' + (r.src.length === 1 ? [fekSource(r.src[0]).name, r.art].filter(Boolean).join(', ') : fekCite(r));

/**
 * The rule behind the leave kind `key` of a set, or undefined when no ΦΕΚ gives it (own kinds, «Ειδική»). `ready` = the
 * kind is the ready one of the ΚΥΑ (a name alone does not say it: the unit may have its own «Γονική»).
 */
export function leaveRuleId(set: LeaveSet, key: string, ready = false): string | undefined {
  if (ready && set === 'con' && READY_IDS[key]) return READY_IDS[key];
  if (set !== 'con') {
    const named = key === KAN || key === SHORT_KEY || (set === 'oba' && key === SICK_KEY);
    return named ? (set === 'pro' ? 'leavePro' : 'leaveOba') : undefined;
  }
  return { [KAN]: 'leaveKan', [HON_KEY]: 'leaveHon', [SICK_KEY]: 'leaveSick', [TAP_KEY]: 'leaveTap' }[key];
}

/** The rule of the whole set, for a heading: conscripts = the Κανονική. */
export const setRuleId = (set: LeaveSet): string => ({ con: 'leaveKan', pro: 'leavePro', oba: 'leaveOba' })[set];
