// What the declaration dialog works out from its state on every render.
// Purpose: `deriveDeclare`: the chosen type and kind, the medical picks, the times, the command(s) to plan and run, the
//   penalty checks, the shown status list. Pure: same state in, same values out.
// Does NOT: use hooks, change state, plan the change (the dialog memoises `planStatusChanges`) or draw anything.
// Owner layer: renderer/features/declare-status. Why: moved verbatim from DeclareStatusDialog's body.
// Covering test: test/status-fix.test.ts, test/screens-dialogs-forms.test.ts.
import type { StatusCmd, StatusPlan } from '../../../../core/duty/planChange';
import { inPunTable, punWarnings, soldierGroup } from '../../../../core/statuses/punLevels';
import { punPlace, punWeight, type PunOrder, type PunPlace } from '../../../../core/statuses/punServe';
import { isReprimand } from '../../../../core/people/reprimand';
import type { ISODate } from '../../../../shared/dates';
import { addDays, daysBetween, dm } from '../../../../shared/dates';
import { TYPES, type TypeKey } from '../../../../shared/domain';
import { hasTimes, normTime } from '../../../../shared/hours';
import { medNote } from '../../../../shared/ranks';
import { deprivationEnd, isDeprivation, overMax } from '../../../../shared/punish';
import { canOpen } from '../../../../shared/rules';
import { normGreek } from '../../../../shared/text';
import { daysRange } from '../../../entities/status';
import type { Gate } from '../../../entities/leave-limit';
import { statusCmdOf, statusCmdsOf } from './draft';
import { freeField, type FreeField } from './freeDays';
import { declareGate, gateStop } from './leaveGate';
import { punAsk, type PunAsk } from './punAsk';
import { CAT_NAME, type StatusPick } from './statusPicks';
import type { DeclareState } from './state';

/** One man whose penalty does not run over the written days; `why` = the sorts of days that do not count. */
export interface DepEnd {
  pid: number;
  from: ISODate;
  to: ISODate;
  why: PunPlace['why'];
}

/** The values worked out from the state. */
export interface DeclareDerived {
  t: (typeof TYPES)[TypeKey];
  hasKind: boolean;
  isPun: boolean;
  isKol: boolean;
  med: DeclareState['meds'][number] | undefined;
  medPicks: StatusPick[];
  /** A chosen medical kind is «note only» (Michael, 4/11). */
  noteInfo: boolean;
  timed: boolean;
  open: boolean;
  tOut: string | null;
  tBack: string | null;
  /** The early departure is on (leave or honorary leave, not «χωρίς λήξη»), and its normalised time. */
  preOn: boolean;
  tPre: string | null;
  full: StatusCmd;
  cmds: StatusCmd[];
  /** Penalty longer than its kind's maximum days, else 0. */
  max: number;
  dep: boolean;
  /** PR 2.5: when the open hospital would close, «28/01 15:00» (or the day before without an hour); '' = not offered. */
  closeOn: string;
  /** The overlapping days of the leave-overlap question, e.g. «03/12–07/12» or «από 03/12»; '' = no question. */
  ovRange: string;
  /** A penalty: where its days differ from the ones written, per man (duty, hospital, a heavier penalty). */
  depEnds: DepEnd[];
  /** «Επίπληξη»: only a record, one day. */
  reprimand: boolean;
  /** «Έχει ήδη ποινή», or null. */
  punQ: PunAsk | null;
  /** Soft lines of the penalty (kind of the category, days of the commander). */
  punLines: string[];
  curKey: string;
  cur: StatusPick | undefined;
  /** The picks that match the group filter and the search text. */
  shown: StatusPick[];
  /** «Μέρες που δεν χρεώνονται» of step 3; null when the leave has no such field. */
  freeDays: FreeField | null;
  /** G1 part 3: the check of the leave on step 3 (limits and rights); null for anything else. */
  gate: Gate | null;
  /** Why «Συνέχεια» is closed: every man is blocked by a limit. Null when it may go on. */
  stop: string | null;
}

/** Works the derived values out. */
export function deriveDeclare(s: DeclareState): DeclareDerived {
  const { cmd, picks, medSel, meds, unlock, ack, q, catF } = s;
  const lists = s.store.state.settings.lists;
  const t = TYPES[cmd.type];
  const hasKind = cmd.type === 'PUN' || cmd.type === 'LEAVE';
  const isPun = cmd.type === 'PUN';
  const isKol = cmd.type === 'KOL';
  const med = !hasKind ? meds.find((m) => m.like === cmd.type && m.name === cmd.kind) : undefined;
  const medPicks = t.cat === 'med' ? picks.filter((x) => medSel.includes(x.key)) : [];
  const noteInfo =
    medPicks.some((x) => x.type && medNote({ type: x.type, kind: x.kind }, lists)) || (!!med && !!med.note);
  // times: leaves, hospital and ΣΤΕΠ (hours.ts), optional
  const timed = hasTimes(cmd.type);
  // no end: medical, ΣΤΕΠ and hospital only (canOpen); no «until» and no return time
  const open = cmd.open && canOpen(cmd.type);
  const tOut = timed ? normTime(cmd.fromTime) : '';
  const tBack = timed && !open ? normTime(cmd.toTime) : '';
  const preOn = cmd.pre && !open && (cmd.type === 'LEAVE' || cmd.type === 'HON');
  const tPre = preOn ? normTime(cmd.preTime) : '';
  const asked = ack && s.ovAsk.length > 0;
  const top = asked && s.topNew && !s.closeIt;
  const closeIds = asked && s.closeIt ? s.ovAsk.map((o) => o.status.id) : [];
  const dropOuts = ack && s.dropOuts && typeof s.err === 'object' && !!s.err && s.err.outs.length > 0;
  const gate = declareGate(s);
  const freeDays = freeField(s);
  const free = freeDays?.free || 0;
  const { reprimand, punQ, punOrder } = punOrderOf(s, isPun);
  const parts = { hasKind, med, open, tOut, tBack, unlock, ack, isAbs: t.cat === 'abs', preOn, tPre, top, closeIds, dropOuts, free, reprimand, punOrder };
  const full = statusCmdOf(cmd, parts);
  const cmds = statusCmdsOf(full, medPicks);
  const { max, punLines, dep, depEnds } = punChecks(s, isPun && !reprimand, punOrder);
  const curKey = hasKind
    ? cmd.type + ':' + cmd.kind
    : med
      ? 'm:' + med.name
      : cmd.type === 'APS' && cmd.kind
        ? 'APS:' + cmd.kind
        : cmd.type;
  const cur = picks.find((x) => x.key === curKey);
  const shown = picks.filter(
    (x) =>
      (!catF || x.cat === catF || (catF === 'med' && x.cat === 'other')) &&
      (!q.trim() || normGreek(x.short + ' ' + x.long + ' ' + CAT_NAME[x.cat]).includes(normGreek(q))),
  );
  return {
    t,
    hasKind,
    isPun,
    isKol,
    med,
    medPicks,
    noteInfo,
    timed,
    open,
    tOut,
    tBack,
    preOn,
    tPre,
    full,
    cmds,
    ovRange: overlapDays(s.ovAsk, full, open),
    closeOn: closeOffered(s.ovAsk, full.from) ? (full.fromTime ? dm(full.from) + ' ' + full.fromTime : dm(addDays(full.from, -1))) : '',
    max,
    dep,
    depEnds,
    reprimand,
    punQ,
    punLines,
    curKey,
    cur,
    shown,
    freeDays,
    gate,
    stop: gateStop(gate),
  };
}

/** «Επίπληξη» or not, and the question and answer about a penalty he already has (not in a correction). */
function punOrderOf(s: DeclareState, isPun: boolean) {
  const { cmd } = s;
  const reprimand = isPun && isReprimand({ type: 'PUN', kind: cmd.kind }, s.store.state.settings.lists);
  const ordered = isPun && !s.fix && !reprimand && punWeight({ type: 'PUN', kind: cmd.kind }) > 0;
  const punQ = ordered ? punAsk(s.base, cmd, s.pm) : null;
  const punOrder: PunOrder | undefined = ordered ? (punQ?.value ?? 'fek') : undefined;
  return { reprimand, punQ, punOrder };
}

/** The warnings of a penalty that has days (`days` = false for «Επίπληξη» or another status) and its real days. */
function punChecks(s: DeclareState, days: boolean, order: PunOrder | undefined) {
  const { cmd } = s;
  const { lists, punLevels } = s.store.state.settings;
  const n = daysBetween(cmd.from, cmd.to);
  // with a level of command chosen, its line takes the place of the old «πάνω από N ημέρες»
  const max = days && !(cmd.byLvl && inPunTable(cmd.kind)) ? overMax(cmd.kind, n, lists) : 0;
  const groups = cmd.pids.flatMap((pid) => (s.pm.has(pid) ? [soldierGroup(s.pm.get(pid)!, lists)] : []));
  const punLines = days ? punWarnings(punLevels, { kind: cmd.kind, days: n, level: cmd.byLvl }, groups) : [];
  // deprivation of outs: when it ends for each one, since days with a duty or night training do not count
  const dep = cmd.type === 'PUN' && isDeprivation({ type: 'PUN', kind: cmd.kind });
  return { max, punLines, dep, depEnds: endsOfPun(s, order, dep) };
}

/** Where the real days of the penalty differ from the written ones. */
function endsOfPun(s: DeclareState, order: PunOrder | undefined, dep: boolean): DepEnd[] {
  const { cmd, base } = s;
  if (cmd.to < cmd.from) return [];
  return cmd.pids.flatMap((pid): DepEnd[] => {
    if (order) {
      const at = punPlace(base, cmd, pid, order);
      return at.from === cmd.from && at.to === cmd.to ? [] : [{ pid, from: at.from, to: at.to, why: at.why }];
    }
    if (!dep) return [];
    const to = deprivationEnd(base, pid, cmd.from, daysBetween(cmd.from, cmd.to));
    return to === cmd.to ? [] : [{ pid, from: cmd.from, to, why: ['duty'] }];
  });
}

/**
 * PR 2.5 (P-257): the first choice «Κλείσε το νοσοκομείο…» is offered when every overlap is an OPEN hospital that started
 * before the new absence (then closing it leaves no overlap at all).
 */
export const closeOffered = (asks: StatusPlan['overlaps'], from: string) =>
  asks.length > 0 && asks.every((o) => o.status.type === 'NOS' && !!o.status.open && o.status.from < from);

const OPEN_END = '9999-12-31';

/**
 * The days on which the new status overlaps the asked ones: from the first to the last of them (ISODates, shown as
 * «03/12–07/12»; «από 03/12» when both have no end). '' when nothing is asked.
 * @see test/proanaxorisi-overlap.test.ts
 */
export function overlapDays(ovAsk: StatusPlan['overlaps'], full: StatusCmd, open: boolean): string {
  if (!ovAsk.length) return '';
  const myTo = open ? OPEN_END : full.to;
  const f = ovAsk.map((o) => (o.status.from > full.from ? o.status.from : full.from)).sort()[0];
  const t = ovAsk
    .map((o) => {
      const e = o.status.open ? OPEN_END : o.status.to;
      return e < myTo ? e : myTo;
    })
    .sort()
    .reverse()[0];
  return t === OPEN_END ? 'από ' + dm(f) : daysRange(f, t);
}
