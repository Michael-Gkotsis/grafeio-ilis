// Pure rules of the service-block dialogs («Νέα υπηρεσία», «Επεξεργασία», «Νέο σετ υπηρεσιών»).
// Purpose: the starting form, number labels, validation message, shape preview facts, the saved command and the phase
//   naming, as plain functions that a test can call without React.
// Does NOT: read the store, render, or run commands (the hook `useBlockForm` and the dialogs do).
// Owner layer: renderer/features/duty-blocks. Why: moved verbatim from renderer/blockForm.ts and screens/guard.ts
//   (Phase 6, Ρυθμίσεις S3); the logic is the same, only split out of the markup.
// Covering test: test/duty-blocks-view.test.ts, test/ux-names.test.ts, test/screens-dialogs-forms.test.ts.
import { dm, dow, type ISODate } from '../../../../shared/dates';
import { capsOrd } from '../../../../core/lib/text';
import { FULL_DAY } from '../../../../core/model/shifts';
import { readNeed } from '../../../../core/duty/needRule';
import type { OwnCond } from '../../../../core/model/reportTypes';
import { normTime } from '../../../../shared/hours';
import { svcColOk, svcDefault, type UserLists } from '../../../../shared/ranks';
import {
  MAX_NUMS,
  blockGroups,
  blockShape,
  type BasePhase,
  type BlockDef,
  type Phase,
  type Settings,
  type ShiftDef,
} from '../../../../shared/domain';
import type { Command } from '../../../../shared/commands';
import { shiftForm, shiftOf, shiftWhy, type HoursMode, type ShiftForm } from '../../../common';

/** Greek letters that name the people of one number («Θ1α», «Θ1β»…): `GR.slice(0, per)`. */
export const GR = [...'αβγδεζηθικ'];

/**
 * Boxes of the ΦΡΟΥΡΑ template per kind of service; beyond them the table grows downward (exports.ts `extendFroura`).
 * The key is `BlockDef.kind`. Used only for the hint under «Νούμερα».
 */
export const TPL_BOXES: Record<string, number> = { th: 4, op: 4, mg: 5, sk: 2, tae: 1 };

/** The form of one service block, as the dialogs edit it. */
export interface BlockF {
  name: string;
  nums: number;
  per: number;
  armed: boolean;
  /**
   * «Αυστηρά» for the unarmed seats: «Αυστηρά άοπλη» of an unarmed duty (Michael 3/12, main #527: the unarmed go first),
   * or `unarmedStrict` of an armed duty that has unarmed seats (PD.1). Not for «Μόνο στελέχη».
   */
  only: boolean;
  /** «Χαλαρά» for the armed seats (PD.1, `BlockDef.armLoose`): an unarmed man goes in when no armed man is free. */
  loose: boolean;
  /** «Ζητά από τα δικά μου πεδία» (`BlockDef.need`): the conditions, and «Χαλαρά». */
  need: OwnCond[];
  needLoose: boolean;
  /** «Μοιράζεται με την ΕΣΣΟ» (PD.2a, `BlockDef.essoShare`): shown only while a guest ΕΣΣΟ counts. */
  essoShare: boolean;
  weapon: 'own' | 'post';
  /** The ΗΚΑΙ column of the duty (`BlockDef.hkCol`); `''` = the default of the kind. */
  hkCol: string;
  /** «Ποιοι την κάνουν» (Michael 24/11): soldiers, or only the cadre of the group `cadreGroup`, counting as the service `cadreAs` ('' = the first of the group). */
  who: 'soldiers' | 'cadre';
  cadreGroup: string;
  cadreAs: string;
  active: boolean;
  mode: HoursMode;
  sh: ShiftForm;
  hrs: string[];
  codes: Record<string, string>;
  /** «Κωδικός» of a NEW service (P-016): `''` = the proposal from the name. Not used when a service is edited. */
  code: string;
  /** The post keys that are unarmed seats of an armed duty (main #431, `PostDef.unarmed`). */
  unarmed: string[];
  /** «Μπαίνουν αυτόματα και όσοι έχουν πόστο»: a question of Λ/Υ and Δ/Υ only (`BlockDef.withPost`). */
  withPost: boolean;
  /** «Πότε ισχύει» (Michael 1/12, main #433): always, or from/to (yyyy-mm-dd, '' = open). */
  when: 'always' | 'dates';
  from: string;
  to: string;
  /** «Ίδια άτομα για Χ μέρες» (Michael 1/12, main #435): on, the days of a period (2–31) and its first day. */
  stay: boolean;
  stayDays: number;
  stayFrom: string;
  /** «Αλλαγή στις» (Michael 3/12, main #526): HH:MM, '' = the hours of each post. */
  stayAt: string;
}

const real = (h?: string) => (h && h !== 'ημέρα' ? h : '');

/** Is the form on «the whole duty day» of Λ/Υ and Δ/Υ (`FULL_DAY`)? */
export const isFullDay = (f: BlockF): boolean =>
  f.mode === 'fixed' && Array.from({ length: f.nums }, (_, i) => f.hrs[i] ?? f.hrs[0]).every((h) => h === FULL_DAY);

/** A count typed in «Νούμερα» or «Άτομα»: a whole number from 1 to `max` (empty or text gives 1). */
export const clampCount = (v: number, max: number) => Math.max(1, Math.min(max, Math.floor(v) || 1));

/** Is `b` one of the built-in «σκοπιά» services (numbers start at 3η)? A custom block never is. */
export const isSk = (b?: BlockDef) => !!b && b.kind === 'sk' && !b.custom;

/** Does any post of `b` rotate (θαλαμοφύλακες…)? Those blocks only take shifts, never fixed hours. */
export const isRotating = (b?: BlockDef) => !!b && b.posts.some((p) => p.rot != null);

/**
 * The form a dialog opens with: blank for a new service, the saved values for an existing one.
 * @param today the first day of «Ίδια άτομα» when the service has none yet
 */
export function initialForm(b: BlockDef | undefined, lists?: UserLists, today = ''): BlockF {
  if (!b) {
    return {
      name: '',
      nums: 1,
      per: 1,
      armed: false,
      only: false,
      loose: false,
      essoShare: false,
      withPost: false,
      need: [],
      needLoose: false,
      weapon: 'own',
      hkCol: '',
      who: 'soldiers',
      cadreGroup: '',
      cadreAs: '',
      active: true,
      mode: 'day',
      sh: shiftForm(),
      hrs: [''],
      codes: {},
      code: '',
      unarmed: [],
      when: 'always',
      from: '',
      to: '',
      stay: false,
      stayDays: 7,
      stayFrom: today,
      stayAt: '',
    };
  }
  const shape = blockShape(b);
  const hrs = blockGroups(b.posts).map((g) => (g[0].rot == null ? real(g[0].hrs) : ''));
  const mode: HoursMode = isRotating(b) || b.shift ? 'shift' : hrs.some(Boolean) ? 'fixed' : 'day';
  return {
    name: b.name,
    nums: shape.nums,
    per: shape.per,
    armed: b.armed,
    only: b.who !== 'cadre' && (b.armed ? !!b.unarmedStrict && b.posts.some((p) => p.unarmed) : b.only === 'unarmed'),
    loose: b.armed && b.who !== 'cadre' && !!b.armLoose,
    essoShare: b.who !== 'cadre' && !!b.essoShare,
    withPost: !!b.withPost,
    need: readNeed(b.need)?.list ?? [],
    needLoose: !!b.need?.loose,
    weapon: b.armWeapon === 'post' ? 'post' : 'own',
    hkCol: svcColOk(b.hkCol, lists) && svcColOk(b.hkCol, lists) !== svcDefault(b.kind) ? (b.hkCol as string) : '',
    who: b.who === 'cadre' ? 'cadre' : 'soldiers',
    cadreGroup: b.cadreGroup || '',
    cadreAs: b.cadreAs || '',
    active: !b.hidden,
    mode,
    sh: shiftForm(b),
    hrs,
    codes: Object.fromEntries(b.posts.map((x) => [x.k, x.code || ''])),
    code: '',
    unarmed: b.posts.filter((x) => x.unarmed).map((x) => x.k),
    when: b.from || b.to ? 'dates' : 'always',
    from: b.from || '',
    to: b.to || '',
    stay: !!b.stay,
    stayDays: b.stay?.days || 7,
    stayFrom: b.stay?.from || today,
    stayAt: b.stay?.at || '',
  };
}

/** The placeholder block that `reshapeBlock` grows a new service from. */
export const SEED_BLOCK: BlockDef = {
  id: 'new',
  kind: 'other',
  name: '',
  armed: false,
  custom: true,
  posts: [{ k: 'new_1', label: '', short: '', hrs: 'ημέρα' }],
};

/**
 * The numbers of the shape preview: «1ος, 2ος…», or «3η, 4η…» for the built-in σκοπιά (numbered from its first post).
 * `labels` adds the people of each number: «1ος (α + β)».
 */
export function numberLabels(b: BlockDef | undefined, nums: number, per: number): { nums: string[]; labels: string[] } {
  const sk = isSk(b);
  const first = sk ? +(/\d+/.exec(b!.posts[0]?.short || '')?.[0] || 3) : 1;
  const names = Array.from({ length: nums }, (_, i) => (sk ? first + i + 'η' : i + 1 + 'ος'));
  const labels = names.map((x) => x + (per > 1 ? ' (' + GR.slice(0, per).join(' + ') + ')' : ''));
  return { nums: names, labels };
}

/** Why «Αποθήκευση» is off ('' = it is on): no name, no group, bad «Πότε ισχύει», a code error, or bad shifts. */
export function blockWhy(f: BlockF, codeErrs: string[]): string {
  if (!f.name.trim()) return 'Λείπει: Όνομα';
  if (f.who === 'cadre' && !f.cadreGroup) return 'Λείπει: Ομάδα στελεχών';
  if (f.when === 'dates' && !f.from && !f.to) return 'Λείπει: Από ή Έως (ή διάλεξε «Πάντα»)';
  if (f.when === 'dates' && f.from && f.to && f.from > f.to) return 'Το «Από» είναι μετά το «Έως»';
  if (f.stay && !f.stayFrom) return 'Λείπει: Από (ίδια άτομα)';
  if (f.stay && normTime(f.stayAt) == null) return 'Η ώρα «Αλλαγή στις» δεν διαβάζεται';
  return codeErrs[0] || (f.mode === 'shift' ? shiftWhy(f.sh) : '');
}

/** Facts for the shape line under the three fields: total posts, template boxes and which hints show. */
export function shapeInfo(b: BlockDef | undefined, f: BlockF) {
  const total = f.nums * f.per;
  const boxes = b && !b.custom ? TPL_BOXES[b.kind] : undefined;
  return {
    total,
    boxes,
    /** Name of the Excel table, in capitals. */
    tableName: b ? capsOrd(b.name) : '',
    /** Posts leave the shape: they keep their history but stop showing in «Θέσεις». */
    dropsPosts: !!b && total < b.posts.filter((p) => !p.hidden).length,
    /** More numbers than the template has boxes for. */
    overBoxes: boxes != null && f.nums > boxes,
    /** Fewer numbers than boxes: the last boxes stay empty. */
    underBoxes: !!b && !b.custom && f.nums < (boxes || 0),
  };
}

/** The shifts saved with the block: `null` when the mode is not «shift», or a rotating block left at its defaults. */
export function shiftOut(f: BlockF, rotating: boolean): ShiftDef | null {
  if (f.mode !== 'shift') return null;
  const untouched = rotating && !f.sh.own && f.sh.every === 120 && !normTime(f.sh.from) && !normTime(f.sh.to);
  return untouched ? null : shiftOf(f.sh);
}

/** Hours per number for «editBlock»: none for «day», one per number for «fixed» (empty ones copy the first). */
export function hoursPerNumber(f: BlockF): string[] | undefined {
  if (f.mode === 'day') return Array.from({ length: MAX_NUMS }, () => '');
  if (f.mode === 'fixed') return Array.from({ length: f.nums }, (_, i) => f.hrs[i] ?? f.hrs[0] ?? '');
  return undefined;
}

/** «Ποιοι την κάνουν» in a command: the group and (when picked) the service it counts as. */
const cadreCmd = (f: BlockF) =>
  f.who === 'cadre'
    ? { who: 'cadre' as const, cadreGroup: f.cadreGroup, ...(f.cadreAs ? { cadreAs: f.cadreAs } : {}) }
    : { who: 'soldiers' as const };

/** «Ίδια άτομα» of an edit: the days (2–31), the first day and, when typed, «Αλλαγή στις». */
const stayCmd = (f: BlockF) => {
  const at = normTime(f.stayAt);
  return { days: Math.max(2, clampCount(f.stayDays, 31)), from: f.stayFrom, ...(at ? { at } : {}) };
};

/** «Αυστηρά άοπλη» in a command: only for an unarmed duty of soldiers, else null (off). */
const onlyCmd = (f: BlockF) => (f.only && !f.armed && f.who !== 'cadre' ? ('unarmed' as const) : null);

/** PD.1: «Χαλαρά» armed seats / «Αυστηρά» unarmed seats in a command: true = on, null = off (a soldiers' armed duty only). */
const shareCmd = (f: BlockF) => (f.essoShare && f.who !== 'cadre' ? (true as const) : null);
const looseCmd = (f: BlockF) => (f.armed && f.loose && f.who !== 'cadre' ? (true as const) : null);
const strictSeatsCmd = (f: BlockF) =>
  f.armed && f.only && f.unarmed.length && f.who !== 'cadre' ? (true as const) : null;

/** The command a save runs: «editBlock» for an existing block, «addBlock» for a new one. */
export function blockCommand(
  b: BlockDef | undefined,
  phase: Phase,
  f: BlockF,
  rotating: boolean,
  newCodes?: string[],
  seatKeys: readonly string[] = [],
): Command {
  if (!b) {
    return {
      t: 'addBlock',
      phase,
      name: f.name,
      kind: 'other',
      armed: f.armed,
      n: f.nums,
      per: f.per,
      hrs: f.mode === 'fixed' ? f.hrs[0] || '' : '',
      off: !f.active,
      shift: f.mode === 'shift' ? shiftOf(f.sh) : null,
      armWeapon: f.weapon,
      ...(onlyCmd(f) ? { only: 'unarmed' as const } : {}),
      ...(looseCmd(f) ? { armLoose: true as const } : {}),
      ...(shareCmd(f) ? { essoShare: true as const } : {}),
      ...(strictSeatsCmd(f) ? { unarmedStrict: true as const } : {}),
      ...(f.armed && f.who !== 'cadre' && f.unarmed.length
        ? { unarmedAt: seatKeys.flatMap((k, i) => (f.unarmed.includes(k) ? [i] : [])) }
        : {}),
      ...(f.hkCol ? { hkCol: f.hkCol } : {}),
      ...(newCodes?.length ? { codes: newCodes } : {}),
      ...(f.who === 'cadre' ? cadreCmd(f) : {}),
      ...(f.need.length ? { need: needCmd(f) } : {}),
    };
  }
  const hrsNum = hoursPerNumber(f);
  return {
    t: 'editBlock',
    phase,
    id: b.id,
    name: f.name,
    nums: f.nums,
    per: f.per,
    hrs: {},
    ...(hrsNum ? { hrsNum } : {}),
    codes: f.codes,
    unarmed: f.unarmed,
    shift: shiftOut(f, rotating),
    armed: f.armed,
    only: onlyCmd(f),
    armLoose: looseCmd(f),
    essoShare: shareCmd(f),
    ...(b.kind === 'ly' ? { withPost: f.withPost && f.who !== 'cadre' ? (true as const) : null } : {}),
    unarmedStrict: strictSeatsCmd(f),
    armWeapon: f.weapon,
    hkCol: f.hkCol,
    hidden: !f.active,
    ...cadreCmd(f),
    // only when there is or was a condition, so the command of every other service stays as it was
    ...(f.need.length ? { need: needCmd(f) } : b.need ? { need: null } : {}),
    from: f.when === 'dates' && f.from ? f.from : null,
    to: f.when === 'dates' && f.to ? f.to : null,
    stay: f.stay && f.stayFrom ? stayCmd(f) : null,
  };
}

const needCmd = (f: BlockF) => ({ list: f.need, ...(f.needLoose ? { loose: true as const } : {}) });

/** «από Πέμ 14/01»: the first day of a new service inside a sentence. */
export const fromWords = (day: ISODate): string => 'από ' + dow(day) + ' ' + dm(day);

/** The toast after «Προσθήκη» of a service: inactive, in the current ΦΡΟΥΡΑ, or in another one. */
export function addedToastText(f: BlockF, inCurrentPhase: boolean, phaseLabel: string, from?: ISODate | ''): string {
  const tail = !f.active
    ? '. Είναι ανενεργή: την ενεργοποιείς στις Υπηρεσίες › Ρύθμιση.'
    : inCurrentPhase
      ? '. Τη βλέπεις στις θέσεις και στο έντυπο.'
      : '. Τη βλέπεις όταν ισχύει η ΦΡΟΥΡΑ ' + phaseLabel + '.';
  return 'Προστέθηκε: ' + f.name + (from ? ', ' + fromWords(from) : '') + tail;
}

/** Value of the last option of the phase list: «+ Νέο σετ υπηρεσιών…». */
export const NEW_PHASE = '__new';

/** Tip of the ΦΡΟΥΡΑ built-ins, shown on the phase select. */
export const PHASE_TIP: Record<string, string> = {
  sven: '2 πίνακες θαλαμοφυλάκων και μαγειρεία',
  spen: 'Θαλαμοφύλακες, οπλοφύλακες, σκοποί, ΤΑΕ, μαγειρεία',
};

/** Tip of the phase select: a custom form says which template it uses, a built-in has its own text. */
export const phaseTip = (cur: { id: Phase; custom: boolean; base: BasePhase }, baseName: Record<BasePhase, string>) =>
  cur.custom ? 'Δικό σου σετ υπηρεσιών, βγαίνει στο Excel με το έντυπο της ' + baseName[cur.base] : PHASE_TIP[cur.id];

/** Why «Προσθήκη» / «Αποθήκευση» of a phase is off ('' = on): the name is empty. */
export const phaseWhy = (name: string) => (!name.trim() ? 'Λείπει: Όνομα' : '');

/** The id of the phase a save added: the one that was not there before (`undefined` for a rename). */
export function addedPhaseId(before: Set<Phase>, settings: Settings): Phase | undefined {
  return (settings.phases || []).find((x) => !before.has(x.id))?.id;
}

/** The unarmed seats after a click on the chip of post `k`: in when it was out, out when it was in. */
export const toggleUnarmed = (list: string[], k: string): string[] =>
  list.includes(k) ? list.filter((x) => x !== k) : [...list, k];

/** The form «Φτιάξε άλλη μία σαν αυτή…» starts from: the saved one without its name and code (the code gets a new proposal). */
export const likeOf = (f: BlockF): BlockF => ({ ...f, name: '', code: '', codes: {} });
