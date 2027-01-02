// The cadre member («στέλεχος») record, his absences and the absence kinds that feed the «ΗΚΑΙ» columns.
//
// Purpose: `Cadre`, `CadreAbs` and the table CADRE_ABS of absence kinds.
// Does NOT: decide who is on duty (core/duty) or read the cadre Excel (core/excel-in).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: cadre absences are the columns of the «ΗΚΑΙ» form, so their codes and names are a frozen contract with saved
// data.
// Covering tests: test/cadre-duty.test.ts, test/cadre-tab.test.ts, test/hkai.test.ts.
import type { ISODate } from '../lib/dates';
import type { BlockNeed } from './duty';
import type { MemberMeasure } from './measures';
import type { RankNext, RankWas } from './person';

/** The values of «Φύλο» of a cadre member. */
export type CadreSex = 'Α' | 'Θ';
/**
 * A cadre member (tab «Στελέχη»): names, post and the «ΗΚΑΙ» statuses; it also feeds the «ΗΚΑΙ».
 * origin: origin (ΕΠΟΠ, ΟΒΑ, ΣΜΥ, ΣΣΕ…) · spec: Ο/Σ · am: registry number · pos: the order set by the user (hierarchy;
 * without pos on anyone, the order of the «ΗΚΑΙ»).
 * monthMax: ΕΠΟΠ/ΟΒΑ who do duties (Michael, 21/10): at most this many a month. pid: his number in the duty seats
 * (negative, so it never clashes with a soldier); given once and kept for the history (rules.ts cadreSeat).
 * Every active member can be put by hand in any seat (Michael, 26/10): he gets his pid the first time he enters the
 * seats (commands.ts assign), not only those with monthMax. weapon/wtype/rack/wpos: the member's weapon, as on Person
 * (armed seats).
 */
export interface Cadre {
  id: string;
  rank: string;
  origin?: string;
  hk: string;
  last: string;
  first: string;
  spec?: string;
  am?: string;
  phone?: string;
  role?: string;
  active: boolean;
  /** Sleeps in the unit (κατόψεις of the θάλαμοι); set by `setLivesIn`, never in an Excel. Additive. */
  livesIn?: true;
  pos?: number;
  monthMax?: number;
  pid?: number;
  weapon?: string;
  wtype?: string;
  rack?: string;
  wpos?: string;
  eid?: string;
  iban?: string;
  amka?: string;
  afm?: string;
  religion?: string;
  /**
   * PR 2.35, additive: «Φύλο» of the member, 'Α' (άνδρας) or 'Θ' (γυναίκα). Missing = unknown (never guessed). An older
   * version ignores it. Soldiers have no such field.
   */
  sex?: CadreSex;
  /**
   * PA.6a, additive: the Σ.Ι. of the member as a row label of the soldiers' Σ.Ι. table («Ι1», «Ι3 ΧΩΡΙΣ ΟΠΛΟ»). Missing or
   * '' = no Σ.Ι. = no limits (as before). Read by `core/cadre/cadreWhoRules.ts`; never written in an Excel. An older version
   * ignores it.
   */
  si?: string;
  // «Εκτός δύναμης…» of PR 2.1 (all optional; an older version ignores them): the day he leaves, the reason and the new unit.
  // `outOn` after today with `active` true = planned: `applyMoves` makes him inactive on that day.
  outOn?: ISODate;
  outWhy?: string;
  outTo?: string;
  /** Earlier departures of a member who came back: out from `from` up to `to` (not included). Additive. */
  outs?: CadreOutPast[];
  /** A rank decided for later (ranks of 2027); applied by `applyRanks`. Additive: an older version ignores it. */
  rankNext?: RankNext;
  /** Kept when a planned rank is applied, for the papers of earlier days. Additive. */
  rankWas?: RankWas;
  /**
   * The office name of the member, set only by `mergeCadre` (core/org/merge.ts) for «Όλη η Μονάδα»; never stored:
   * `handleSaveCadre` builds the saved record from an explicit field list, so this key never reaches `cadreList`.
   * @decision Michael 10/12: the office is set at merge time only; no save, import, dialog, kv or schema change.
   * @see test/levels-17-cadre-office.test.ts
   */
  sub?: string;
}
/** One closed absence from the strength of a cadre member. */
export interface CadreOutPast {
  from: ISODate;
  /** The day he is back in the strength. */
  to: ISODate;
  why?: string;
  where?: string;
}
/** An absence of a cadre member (kind: a code of CADRE_ABS), from–to both days included. */
export interface CadreAbs {
  id: string;
  cid: string;
  kind: string;
  from: ISODate;
  to: ISODate;
  note?: string;
  /** The penalty behind a status of the column «ΤΙΜΩΡΗΜΕΝΟΙ»; an older version ignores it. */
  pun?: CadrePun;
  /** Days of the leave that are not charged (non-working days at its ends, travel). Optional; an older version ignores it. */
  free?: number;
}
/** A penalty of a cadre member; the days are the `from`–`to` of its status. Every field is optional. */
export interface CadrePun {
  kind?: string;
  by?: string;
  /** Level of command (statuses/punLevels.ts), only for the warning. */
  lvl?: string;
  reason?: string;
  on?: ISODate;
}
/**
 * «Δεν θέλει υπηρεσία» (Michael, 17/11, a sergeant's proposal): days when the cadre member asks not to be put on
 * duty. It is NOT a status (CadreAbs): it shows only in the leave plan and on his sheet, and the cadre duty plan reads it.
 */
export interface CadreNoDuty {
  id: string;
  cid: string;
  from: ISODate;
  to: ISODate;
  note?: string;
}
/**
 * One kind of yearly leave (Κανονική 30, ΑΜΔ 10, Γονική…). kinds: codes of cadre statuses (or names of the user's own)
 * that use it · all: false = only members who were given days (e.g. Γονική).
 */
export interface LeaveQuota {
  id: string;
  name: string;
  perYear: number;
  kinds: string[];
  all: boolean;
}
/** Leave and exemptions of the cadre (Settings › Μονάδα και έντυπα). Everything is optional: the defaults of core/cadre/balance.ts. */
export interface CadreLeaveCfg {
  quotas: LeaveQuota[];
  count: 'calendar' | 'working';
  apalPerDuty: number;
  apalHolExtra: number;
  apalExpire: 'never' | 'year';
  /** false = no «Πάρ’ την ως» day and no «Λήξεις» row for an απαλλαγή; missing = on (core/cadre/apalDue.ts). */
  apalDue?: false;
}
/** extra: extra days of the year · carry: balance from last year · start: opening balance of the exemptions (quota 'apal'). */
export interface CadreGrant {
  id: string;
  cid: string;
  year: number;
  quota: string;
  days: number;
  kind: 'extra' | 'carry' | 'start';
  note?: string;
}
/**
 * Duties of the cadre (Michael, 17/11, a sergeant's proposal): an own month schedule next to the by-hand duties on the
 * soldiers' posts (both count together). Groups and services are data the user writes (e.g. ΑΥΔΜ, Πύλη), not code.
 * short: the code in the cell · perDay: people per day · h24: 24 hours (a rest follows) · hkCol: column of the «ΗΚΑΙ»
 * ('' = none) · days: weekdays (0 = Sunday), empty = every day.
 */
export interface CadreService {
  id: string;
  name: string;
  short: string;
  perDay: number;
  h24: boolean;
  hkCol: string;
  offOnly?: boolean;
  days?: number[];
  /**
   * PR 2.18 (P-030), additive: the own monthly limit of this service for one member («Λ/Υ ως 6 τον μήνα»). It counts only the
   * member's duties of THIS service; without it the group limit (officers / NCOs) judges the service as before. An older
   * version ignores the field.
   */
  limit?: number;
  /** «Ζητά από τα δικά μου πεδία», additive: the values of own fields a member needs (core/duty/needRule.ts). */
  need?: BlockNeed;
}
/** A group of services of the cadre (e.g. officers on duty). */
export interface CadreDutyGroup {
  id: string;
  name: string;
  services: CadreService[];
}
/** The settings of the duties of the cadre: groups, limits per month, rest days, carry and holiday fairness. */
export interface CadreDutyCfg {
  groups: CadreDutyGroup[];
  limits: { off: { base: number; extra: number }; nco: { base: number; extra: number } };
  rest: number;
  carry: boolean;
  fairHol: boolean;
}
/**
 * Per member: none = light duties, no duty · only = light duties, only these · no24 = no 24-hour duties (e.g. a mother) ·
 * until = up to which day (empty = no end) · noDow = weekdays the member does not want (0 = Sunday).
 */
export interface CadreDutyPerson {
  /** His FIRST group (an older version reads only this one). */
  group?: string;
  /**
   * PR 2.35, additive: the other groups of a member who is in many groups (`group` stays the first). Use `groupsOf` /
   * `inGroup` in core/cadre/dutyCfg.ts, never read this field alone.
   */
  more?: string[];
  limit?: number;
  none?: { until?: ISODate };
  only?: { services: string[]; until?: ISODate };
  no24?: { until?: ISODate; why?: string };
  noDow?: number[];
  /** PA.4, additive: the own measures of the unit this member has (`Settings.measures`). An older version ignores them. */
  measures?: MemberMeasure[];
  /** PA.5, additive: ids of the services this member never does («Ποιος κάνει τι», no measure and no end). An older version ignores it. */
  skip?: string[];
}
/**
 * One duty of the schedule: member `cid` does service `svc` on `date`. `auto`: put by the auto-fill. `via`: the key of the
 * «Μόνο στελέχη» post tied to this service: one side writes and deletes the other (core/cadre/seatLink.ts `syncLinked`).
 */
export interface CadreDuty {
  id: string;
  date: ISODate;
  svc: string;
  cid: string;
  auto?: boolean;
  why?: string;
  via?: string;
}
/**
 * Cadre statuses = the columns of the «ΗΚΑΙ» (Michael, 17/10: «οι καταστάσεις τους να αφορούν τις καταστάσεις της
 * ΗΚΑΙ»):
 * [code, name, «ΗΚΑΙ» column]. The prevented first, then the absent, as in the form; «Άλλο» stays in the list only.
 * The old codes (ka, an, eid, nos, fp, ekp, allh, other) keep the same name, for data already written.
 */
export const CADRE_ABS: [string, string, string][] = [
  ['yp', 'Υπηρεσία εντός στρατοπέδου', 'yp'],
  ['ey', 'Ελεύθερος υπηρεσίας', 'ey'],
  ['tim', 'Τιμωρημένος', 'tim'],
  ['os', 'Ο/Σ', 'os'],
  ['mag', 'Μαγειρεία', 'mag'],
  ['sid', 'Σιδηρουργείο', 'sid'],
  ['kin', 'Σε κίνηση', 'kin'],
  ['ka', 'Κανονική άδεια', 'ka'],
  ['amd', 'Άδεια μικρής διάρκειας', 'ka'],
  ['an', 'Αναρρωτική άδεια', 'an'],
  ['eid', 'Ειδική άδεια', 'eid'],
  ['nos', 'Νοσοκομείο', 'nos'],
  ['prat', 'Πρατήριο', 'prat'],
  ['adik', 'Αγνοούμενος / αδικαιολογήτως', 'adik'],
  ['fp', 'Φύλλο πορείας', 'fp'],
  ['fyl', 'Φυλάκιο', 'fyl'],
  ['apal', 'Απαλλαγή', 'apal'],
  ['ekp', 'Εκπαίδευση', 'ekp'],
  ['allh', 'Απόσπαση σε άλλη μονάδα', 'allh'],
  ['other', 'Άλλο (μόνο στη λίστα)', ''],
];

/**
 * PA.6a, additive: «Σ.Ι. και καταστάσεις» of the cadre (`Settings.cadreWho`). `si[Σ.Ι. label][service id]` and
 * `st[status kind][service id]` keep ONLY the cells that differ from the default (Σ.Ι.: true; status: true only for the ΗΚΑΙ
 * column 'yp'). Missing = the rules as before. An older version ignores it.
 * @see src/core/cadre/cadreWhoRules.ts
 */
export interface CadreWho {
  si?: Record<string, Record<string, boolean>>;
  st?: Record<string, Record<string, boolean>>;
}
