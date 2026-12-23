// The form data of the declaration and the command it becomes.
// Purpose: `DeclareInitial` (what the dialog may open with), `DeclareDraft` (the fields while you type),
//   `initialDraft`, and `statusCmdOf` / `statusCmdsOf` (the `StatusCmd` that is planned and run).
// Does NOT: validate (`checkWhen` does), plan the change, or run the command.
// Owner layer: renderer/features/declare-status. Why: pure functions out of the dialog, so the field rules sit in one place.
// Covering test: test/status-fix.test.ts, test/screens-dialogs-forms.test.ts.
import type { StatusCmd } from '../../../../core/duty/planChange';
import { KOL_NO_COL, type TypeKey } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import type { ListItem } from '../../../../core/model/lists';
import type { PunOrder } from '../../../../core/statuses/punServe';
import type { StatusPick } from './statusPicks';
import { preOfDraft } from '../../../entities/status';

/**
 * What the dialog can open with (`nav.declare(...)`): the status to correct (`replace`), a group of statuses to start
 * from (`cat`), people, a type, and the fields of an existing record.
 */
export interface DeclareInitial {
  /** Id of the medical record or penalty to correct: the old one goes when the new one is saved. */
  replace?: string;
  /** Opens at the status list limited to this group (`med`, `pun`...). */
  cat?: string;
  pids?: number[];
  type?: TypeKey;
  kind?: string;
  from?: ISODate;
  to?: ISODate;
  note?: string;
  by?: string;
  reason?: string;
  /** The level of command of a saved penalty (correction). */
  byLvl?: string;
  on?: ISODate;
  fromTime?: string;
  toTime?: string;
  open?: boolean;
  minus?: boolean;
  hkCol?: string;
  noOut?: boolean;
  dest?: string;
  /** «Παράταση…» (PR 2.5, P-137): the same window as the correction, with the end date ready to change and its own words. */
  extend?: boolean;
  /** A leave with an early departure: the official first day (`from`/`fromTime` are the early departure). */
  leaveFrom?: ISODate;
  /** The saved days that are not charged, and the «στην υπηρεσία» mark of an Αναρρωτική (correction, extension). */
  free?: number;
  onDuty?: boolean;
  /** APS: the saved mark of the decision for 15 more days. */
  more?: boolean;
}

/** The fields of the declaration while they are typed (all present; empty string = not filled). */
export interface DeclareDraft {
  pids: number[];
  type: TypeKey;
  from: ISODate;
  to: ISODate;
  note: string;
  kind: string;
  by: string;
  reason: string;
  /** «Διοικητής» of a penalty (core/statuses/punLevels.ts id), '' = not written. */
  byLvl: string;
  /** The answer to «Έχει ήδη ποινή», '' = the default of the question. */
  punOrder: '' | PunOrder;
  on: ISODate;
  fromTime: string;
  toTime: string;
  open: boolean;
  minus: boolean;
  hkCol: string;
  noOut: boolean;
  dest: string;
  /** Early departure (Michael 28/11): the tick, its day (ISODate or '') and its time; `from` is then the official day. */
  pre: boolean;
  preDate: string;
  preTime: string;
  /** «Μέρες που δεν χρεώνονται» as typed; null = not typed: a new leave follows the holidays at its ends. */
  free: string | null;
  onDuty: boolean;
  /** APS: «Υπάρχει απόφαση για 15 μέρες ακόμα». */
  more: boolean;
}

/**
 * The draft the dialog starts with. A leave with an early departure opens with «Από» = the official day and the early
 * departure in its own fields.
 * @param today - ISODate, local app time
 * @param leaveKinds - the leave kinds of the lists (the first one is the default kind of a leave)
 * @param punKinds - the penalty kinds of the lists (the first one is the default kind of a penalty)
 */
export const initialDraft = (
  initial: DeclareInitial,
  today: ISODate,
  leaveKinds: string[],
  punKinds: string[],
): DeclareDraft => {
  const pre = preOfDraft(initial);
  return {
    pids: initial.pids || [],
    type: initial.type || 'EY',
    from: pre.from || today,
    to: initial.to || initial.from || today,
    note: initial.note || '',
    kind: initial.kind || (initial.type === 'LEAVE' ? leaveKinds[0] : initial.type === 'PUN' ? punKinds[0] : ''),
    by: initial.by || '',
    reason: initial.reason || '',
    byLvl: initial.byLvl || '',
    punOrder: '',
    on: initial.on || today,
    fromTime: pre.fromTime,
    toTime: initial.toTime || '',
    open: !!initial.open,
    minus: initial.minus ?? true,
    hkCol: initial.hkCol || KOL_NO_COL,
    noOut: initial.noOut ?? true,
    dest: initial.dest || '',
    pre: pre.pre,
    preDate: pre.preDate,
    preTime: pre.preTime,
    // a correction shows what was saved (empty when none): no number is proposed for it
    free: initial.replace ? (initial.free ? String(initial.free) : '') : null,
    onDuty: !!initial.onDuty,
    more: !!initial.more,
  };
};

/** Everything `statusCmdOf` needs besides the draft. */
export interface CmdParts {
  hasKind: boolean;
  /** The user's own medical kind that is chosen, if any. */
  med: ListItem | undefined;
  /** «Χωρίς λήξη» (only where `canOpen` allows it). */
  open: boolean;
  /** Normalised out time, `''` when the type has no times. */
  tOut: string | null;
  tBack: string | null;
  unlock: boolean;
  ack: boolean;
  /** The category of the type is `abs` (a leave: has a direction). */
  isAbs: boolean;
  /** The early departure is on (a leave or honorary leave, not «χωρίς λήξη»). */
  preOn: boolean;
  /** Normalised early-departure time (`''` = none). */
  tPre: string | null;
  /** Leave overlap: the new leave shows in the grids where it overlaps another (Michael 28/11). */
  top: boolean;
  /** PR 2.5: the open hospitals to close at the start (P-257) and «Βγάλε τις εξόδους…» (P-237); `[]` / false = nothing. */
  closeIds: string[];
  dropOuts: boolean;
  /** Days of the leave that are not charged; 0 = none. */
  free: number;
  /** «Επίπληξη»: one day, no «Έως». */
  reprimand?: boolean;
  /** What to do with a penalty he already has; only for a new στέρηση, κράτηση or φυλάκιση. */
  punOrder?: PunOrder;
}

/** The command of the draft: only the fields that belong to the type, the rest `undefined`. */
export function statusCmdOf(draft: DeclareDraft, x: CmdParts): StatusCmd {
  const { pre: _pre, preDate: _preDate, preTime: _preTime, free: _free, punOrder: _order, byLvl, onDuty, more, ...cmd } = draft;
  const isPun = cmd.type === 'PUN';
  const isKol = cmd.type === 'KOL';
  // early departure (Michael 28/11): from = the day he leaves, fromTime = its time, leaveFrom = the official day
  const early =
    x.preOn && draft.preDate && draft.preDate < cmd.from ? { from: draft.preDate, leaveFrom: cmd.from } : {};
  return {
    ...cmd,
    open: x.open || undefined,
    ...(x.reprimand ? { to: cmd.from } : {}),
    byLvl: (isPun && byLvl) || undefined,
    punOrder: x.punOrder,
    kind: x.hasKind ? cmd.kind : x.med ? x.med.name : cmd.type === 'APS' && cmd.kind ? cmd.kind : undefined,
    note: cmd.note || undefined,
    by: isPun ? cmd.by : undefined,
    reason: isPun ? cmd.reason : undefined,
    on: isPun ? cmd.on : undefined,
    fromTime: (x.preOn ? x.tPre : x.tOut) || undefined,
    toTime: x.tBack || undefined,
    ...early,
    unlockPast: x.unlock || undefined,
    force: x.ack || undefined,
    top: x.top || undefined,
    closeIds: x.closeIds.length ? x.closeIds : undefined,
    dropOuts: x.dropOuts || undefined,
    minus: (isKol && cmd.minus) || undefined,
    hkCol: isKol && cmd.minus ? cmd.hkCol : undefined,
    noOut: (isKol && cmd.noOut) || undefined,
    dest: x.isAbs && cmd.dest.trim() ? cmd.dest : undefined,
    free: x.free || undefined,
    onDuty: (cmd.type === 'SICK' && onDuty) || undefined,
    more: (cmd.type === 'APS' && more) || undefined,
  };
}

/**
 * One command per chosen medical kind when there are several (each is written on its own line in the Excel), else just
 * the one command.
 * @decision Michael 18/10: several medicals together for the same reason.
 */
export const statusCmdsOf = (full: StatusCmd, medPicks: StatusPick[]): StatusCmd[] =>
  medPicks.length > 1
    ? medPicks.map((x) => ({ ...full, type: x.type, kind: x.key.startsWith('m:') ? x.kind : undefined }))
    : [full];

/**
 * What a time field of the declaration keeps while the user types: digits and the separators `normTime` reads
 * («14», «1400», «14.00», «14:00»). A hospital name typed there by mistake never gets in (P-255 a).
 */
export const timeOnly = (raw: string): string => raw.replace(/[^\d:.,\s]/g, '');
