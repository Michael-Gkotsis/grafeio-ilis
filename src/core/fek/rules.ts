// The registry of the rules the app takes from a ΦΕΚ: what, from where, and where the user changes it.
//
// Purpose: `FekRule`, `FEK_RULES`, `fekRule`, `fekCite`, `fekTip`, `leaveRuleId` and `NO_FEK` (rules with no public ΦΕΚ).
// Does NOT: apply a rule (core/leaves, core/people) or draw the page (renderer/guideFek.ts, FekLink).
// Owner layer: core/fek (pure: no fs, no Electron, no React).
// Why: the numbers in `takes` are read from the defaults the app really uses, so the page cannot say another number.
// @decision Michael 23/12 (proposal 17): one row for each rule, with the place where it changes.
// Covering test: test/fek-registry.test.ts.
import { commonPerMonth, defaultRule, HON_KEY, kindKey, SHORT_KEY, SICK_KEY, TAP_KEY } from '../leaves/rules';
import { JAIL_FREE, newServe } from '../leaves/service';
import type { LeaveSet } from '../leaves/sets';
import type { LeaveEarn } from '../model/leaveRule';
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
const days = (e: LeaveEarn): number => (e.k === 'none' ? 0 : e.days);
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
const UNIT_GO = { view: 'templates', params: { tab: 'unit' } };
const LEAVE_GO = { view: 'records', params: { stTab: 'leave', leaveTab: 'lists', list: 'leaveKinds' } };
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
    go: UNIT_GO,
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
    go: UNIT_GO,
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
  r.src.map((id, i) => fekSource(id).name + (i ? '' : ' (' + r.art + ')')).join(', ');

/** The tip of a «ΦΕΚ» link: «ΦΕΚ Β΄ 2808/2016, άρθρο 29». */
export const fekTip = (r: FekRule): string =>
  'ΦΕΚ ' + (r.src.length === 1 ? fekSource(r.src[0]).name + ', ' + r.art : fekCite(r));

/** The rule behind the leave kind `key` of a set, or undefined when no ΦΕΚ gives it (own kinds, «Ειδική»). */
export function leaveRuleId(set: LeaveSet, key: string): string | undefined {
  if (set !== 'con') {
    const named = key === KAN || key === SHORT_KEY || (set === 'oba' && key === SICK_KEY);
    return named ? (set === 'pro' ? 'leavePro' : 'leaveOba') : undefined;
  }
  return { [KAN]: 'leaveKan', [HON_KEY]: 'leaveHon', [SICK_KEY]: 'leaveSick', [TAP_KEY]: 'leaveTap' }[key];
}

/** The rule of the whole set, for a heading: conscripts = the Κανονική. */
export const setRuleId = (set: LeaveSet): string => ({ con: 'leaveKan', pro: 'leavePro', oba: 'leaveOba' })[set];
