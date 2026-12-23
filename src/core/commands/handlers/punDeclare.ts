// The declaration and the correction of a penalty: the level of command, the reprimand and the order of two penalties.
//
// Purpose: `handleDeclareAny` (the command `declare`) and `handleReplaceAny` (`replaceStatus`): they run the handlers of
//   declare.ts and add what a penalty needs (`byLvl`, `fit`, the real days of each man).
// Does NOT: count the served days (core/statuses/punServe.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: declare.ts stays as it is for every other status; a command without `punOrder` is exactly as before.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-serve.test.ts, test/pun-window.test.ts.
import type { StatusCmd } from '../../duty/planChange';
import { daysBetween } from '../../lib/dates';
import { PUN_KINDS, type Status } from '../../model/status';
import type { AppState } from '../../model/state';
import { itemKey } from '../../people/ranks';
import { isReprimand } from '../../people/reprimand';
import { punLbl } from '../../statuses/punish';
import {
  fitServed,
  marked,
  punPlace,
  punWeight,
  serveFits,
  type PunOrder,
  type PunPlace,
} from '../../statuses/punServe';
import { range } from '../statusText';
import type { CommandOf, Ctx, Result, SeatMap } from '../types';
import { who } from '../who';
import { handleDeclare, handleReplaceStatus } from './declare';

/** Puts `patch` on the penalties that `after` has and `before` did not. */
function patchNew(before: AppState, after: AppState, patch: (x: Status) => Status): AppState {
  const had = new Set(before.statuses.map((x) => x.id));
  return { ...after, statuses: after.statuses.map((x) => (x.type === 'PUN' && !had.has(x.id) ? patch(x) : x)) };
}

const lvl = (x: Status, id: string | undefined): Status => (id ? { ...x, byLvl: id } : x);

// a double click must not write the penalty twice, also when the second one would now start after the first
function checkTwice(s: AppState, cmd: StatusCmd): void {
  const days = daysBetween(cmd.from, cmd.to);
  const twin = s.statuses.find(
    (x) =>
      x.type === 'PUN' &&
      cmd.pids.includes(x.pid) &&
      itemKey(x.kind || '') === itemKey(cmd.kind || PUN_KINDS[0]) &&
      x.from === cmd.from &&
      (x.days ? x.days === days : x.to === cmd.to) &&
      (x.reason || '') === (cmd.reason?.trim() || ''),
  );
  if (twin) throw new Error(who(s, [twin.pid]) + ' έχει ήδη την ίδια ποινή');
}

/** One man at a time with his own real days; men with the same days share one line of the history. */
function declarePun(s: AppState, cmd: StatusCmd, order: PunOrder, ctx: Ctx, pm: SeatMap): Result {
  checkTwice(s, cmd);
  const { punOrder: _, byLvl, ...plain } = cmd;
  const groups = new Map<string, { at: PunPlace; pids: number[] }>();
  let next = s;
  const files: string[] = [];
  for (const pid of cmd.pids) {
    const at = punPlace(s, cmd, pid, order);
    const r = handleDeclare(next, { t: 'declare', cmd: { ...plain, pids: [pid], from: at.from, to: at.to } }, ctx, pm);
    const ids = new Set(at.mark.map((x) => x.id));
    const added = patchNew(next, r.state, (x) => lvl(at.fit ? { ...x, fit: true, days: at.days } : x, byLvl));
    next = { ...added, statuses: added.statuses.map((x) => (ids.has(x.id) ? marked(x) : x)) };
    files.push(...r.files);
    const key = at.from + at.to;
    groups.set(key, { at, pids: [...(groups.get(key)?.pids ?? []), pid] });
  }
  const when = [...groups.values()].map((g) => range(g.at.from, g.at.to) + ': ' + who(s, g.pids)).join(' · ');
  return {
    state: { ...next, statuses: fitServed(next, next.statuses) },
    text: 'Ποινή (' + punLbl(cmd.kind || PUN_KINDS[0]) + ') ' + when,
    files: [...new Set(files)],
  };
}

/** Handler of the command `declare`. */
export function handleDeclareAny(s: AppState, c: CommandOf<'declare'>, ctx: Ctx, pm: SeatMap): Result {
  const { cmd } = c;
  if (cmd.type !== 'PUN') return handleDeclare(s, c, ctx, pm);
  // a reprimand has no days: the one day it was given
  if (isReprimand(cmd, s.settings.lists))
    return finish(s, handleDeclare(s, { ...c, cmd: { ...cmd, to: cmd.from, open: false } }, ctx, pm), cmd.byLvl);
  if (cmd.punOrder && cmd.pids.length && cmd.to >= cmd.from && punWeight(cmd))
    return declarePun(s, cmd, cmd.punOrder, ctx, pm);
  return finish(s, handleDeclare(s, c, ctx, pm), cmd.byLvl);
}

const finish = (s: AppState, r: Result, byLvl: string | undefined): Result =>
  byLvl ? { ...r, state: patchNew(s, r.state, (x) => lvl(x, byLvl)) } : r;

/**
 * A corrected `fit` penalty stays one: with the same days and kind it keeps what it had, else its days are those of the
 * new «από»–«έως» that can be served, so the end the user wrote stays.
 */
function keepFit(state: AppState, x: Status, old: Status): Status {
  if (!punWeight(x)) return x;
  if (x.from === old.from && x.to === old.to && x.kind === old.kind) {
    const { days: _, ...rest } = x;
    return { ...rest, fit: true, ...(old.days ? { days: old.days } : {}) };
  }
  const full = { ...x, fit: true as const, days: daysBetween(x.from, x.to) };
  const trial = { ...state, statuses: state.statuses.map((y) => (y.id === x.id ? full : y)) };
  const n = serveFits(trial, x.pid)
    .get(x.id)!
    .served.filter((d) => d <= x.to).length;
  return { ...full, days: n || full.days };
}

/** Handler of the command `replaceStatus`. */
export function handleReplaceAny(s: AppState, c: CommandOf<'replaceStatus'>, ctx: Ctx): Result {
  const old = s.statuses.find((x) => x.id === c.id);
  const r = handleReplaceStatus(s, c, ctx);
  if (!old?.fit) return r;
  return { ...r, state: patchNew(s, r.state, (x) => (x.pid === old.pid ? keepFit(r.state, x, old) : x)) };
}
