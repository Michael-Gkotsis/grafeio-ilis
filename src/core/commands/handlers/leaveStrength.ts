// Handler: «Εκτός δύναμης…» of many soldiers at once, with date, hour, reason and new unit (PR 2.1).
//
// Purpose: `handleLeaveCadre` (the command `leaveCadre`, Q8: a cadre member leaves with a date and a reason) and
//   `handleLeaveStrength` (the command `leaveStrength`): each man gets an `out` move (like `dischargeEsso`), the seats he
//   holds are emptied from his day and hour, his exits go, and his weapons are handed in when the day has come and the user said so.
// Does NOT: judge the reason (all four reasons leave the strength), change a past day, or hand in a weapon of a man who has not left yet.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: 120 men left with 600 presses and no date, hour or reason (sim P-236, P-175, P-170, P-260). One command = ONE undo for the group.
//   A later date: the men stay in the strength until the day (`applyDueMoves` every day), but their seats and exits from then on go now,
//   so the sergeant can plan the replacement.
// Covering test: test/pr21-leave-group.test.ts.
import type { Cadre } from '../../model/cadreRecord';
import { heldOf, heldWarn } from '../../assets/assets';
import { addDays, dm, type ISODate } from '../../lib/dates';
import { upper } from '../../lib/text';
import { hhmm, leaveExits, leaveSeatsFrom } from '../../people/leaveGroup';
import { shortName } from '../../model/person';
import { heldBy, itemsTxt, registry } from '../../assets/assets';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';
import { setGuard } from '../guards';
import { clearedText } from './leaveAhead';
import { run } from '../run';
import { handleSaveCadre } from './cadre';
import { withOwnNew } from './ownValsPut';
import { applyDueMoves } from './unitMoves';
import { endGuest } from './essoEnd';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const oneLine = (v?: string) => (v || '').replace(/\s+/g, ' ').trim();

/**
 * Handler of the command `leaveStrength`. Throws a Greek message for a bad date or hour, no reason, nobody ticked, or a man who is
 * already out.
 * @see test/pr21-leave-group.test.ts
 */
export function handleLeaveStrength(s: AppState, c: CommandOf<'leaveStrength'>, ctx: Ctx): Result {
  const r = leaveMany(s, c, ctx);
  // PD.2d «Τέλος ΕΣΣΟ»: the same result also closes the guest entry of the series (one undo)
  return c.esso ? endGuest(r, c.esso, c.on, [...new Set(c.pids)]) : r;
}

function leaveMany(s: AppState, c: CommandOf<'leaveStrength'>, ctx: Ctx): Result {
  const ids = [...new Set(c.pids)];
  if (!ids.length) throw new Error('Διάλεξε τουλάχιστον έναν στρατιώτη');
  if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
  if (c.on > addDays(ctx.today, 366)) throw new Error('Η ημερομηνία δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά');
  const at = hhmm(c.at);
  if (!at) throw new Error('Λάθος ώρα');
  const why = upper(oneLine(c.why));
  if (!why) throw new Error('Διάλεξε τον λόγο');
  const where = upper(oneLine(c.where));
  const idSet = new Set(ids);
  const people = s.people.map((p) => {
    if (!idSet.has(p.id)) return p;
    if (!p.active) throw new Error(shortName(p) + ' είναι ήδη εκτός δύναμης');
    return {
      ...p,
      moves: [
        ...(p.moves || []),
        { id: ctx.newId(), dir: 'out' as const, why, ...(where ? { where } : {}), on: c.on, at },
      ],
    };
  });
  if (people.filter((p) => idSet.has(p.id)).length !== ids.length) throw new Error('Δεν βρέθηκε το άτομο');
  // their wishes and pairs end when the move applies (applyDueMoves), so a cancelled departure leaves them as they were
  let st: AppState = { ...s, people };
  const seats = leaveSeatsFrom(st, idSet, c.on, at, ctx.today);
  st = seats.reduce((w, x) => setGuard(w, x.date, x.k, null), st);
  const exits = leaveExits(st, idSet, c.on, ctx.today);
  const from: ISODate = c.on > ctx.today ? c.on : ctx.today;
  if (exits.drop.length || exits.trim.length)
    st = {
      ...st,
      statuses: st.statuses
        .filter((x) => !exits.drop.includes(x.id))
        .map((x) => (exits.trim.includes(x.id) ? { ...x, to: addDays(from, -1), open: false } : x)),
    };
  const due = c.on <= ctx.today;
  if (due) st = applyDueMoves(st, ctx.today, ids).state;
  // weapons are handed in only for men who have left already: a man who leaves next week keeps his weapon until then
  const items = due && c.unassign ? heldOf(st, ids).flatMap((x) => x.rows) : [];
  if (items.length)
    st = run(
      st,
      {
        t: 'assetBulk',
        items: items.map((r) => (r.stored ? { id: r.key } : { id: r.key, base: r.a })),
        op: { k: 'holder', holder: null },
        date: ctx.today,
      },
      ctx,
    ).state;
  const held = heldWarn(st, ids);
  const names = ids.length === 1 ? shortName(people.find((p) => p.id === ids[0])!) : ids.length + ' στρατιώτες';
  const text =
    'Εκτός δύναμης: ' +
    names +
    ' ' +
    (due ? 'από ' : 'στις ') +
    dm(c.on) +
    ' ' +
    at +
    ' (' +
    [why, where].filter(Boolean).join(': ') +
    ')' +
    clearedText(seats, exits.drop.length + exits.trim.length) +
    (items.length
      ? ' · ξεχρεώθηκαν ' + items.length
      : held
        ? ' · ' + held.replace(/^ΠΡΟΣΟΧΗ: μένουν χρεωμένα σε άτομο εκτός δύναμης: /, 'ΠΡΟΣΟΧΗ: χρεωμένα ')
        : '');
  return { state: st, text, files: seats.length ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [] };
}

/**
 * Handler of the command `leaveCadre`: the member goes inactive from `on` (a later day: the record keeps `outOn` and
 * `applyMoves` does the rest), his seats from then on empty, held items are named in the text (never handed in by themselves).
 * @see test/pr21-leave-cadre.test.ts
 */
export function handleLeaveCadre(s: AppState, c: CommandOf<'leaveCadre'>, ctx: Ctx): Result {
  const m = s.cadreList.find((x) => x.id === c.cid);
  if (!m) throw new Error('Δεν βρέθηκε το στέλεχος');
  if (!m.active) throw new Error('Το στέλεχος είναι ήδη εκτός δύναμης');
  if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
  const why = upper(oneLine(c.why));
  if (!why) throw new Error('Διάλεξε τον λόγο');
  const where = upper(oneLine(c.where));
  const due = c.on <= ctx.today;
  const q = { ...m, active: !due, outOn: c.on, outWhy: why, ...(where ? { outTo: where } : {}) };
  let st: AppState = { ...s, cadreList: s.cadreList.map((x) => (x === m ? q : x)) };
  const from = c.on > ctx.today ? c.on : ctx.today;
  const seats =
    m.pid == null
      ? []
      : Object.keys(st.guards)
          .filter((d) => d >= from)
          .flatMap((d) =>
            Object.entries(st.guards[d] || {})
              .filter(([, id]) => id === m.pid)
              .map(([k]) => ({ d, k })),
          );
  st = seats.reduce((w, x) => setGuard(w, x.d, x.k, null), st);
  const held = heldBy(registry(st), { k: 'cadre', cid: m.id });
  const text =
    'Εκτός δύναμης: ' +
    [m.rank, m.last, m.first].filter(Boolean).join(' ') +
    ' ' +
    (due ? 'από ' : 'στις ') +
    dm(c.on) +
    ' (' +
    [why, where].filter(Boolean).join(': ') +
    ')' +
    (seats.length ? ' · βγήκε από ' + seats.length + (seats.length === 1 ? ' υπηρεσία' : ' υπηρεσίες') : '') +
    (held.length ? ' · ΠΡΟΣΟΧΗ: χρεωμένα ' + itemsTxt(held) + '. Δεν παραδίδονται μόνα τους' : '');
  return { state: st, text, files: seats.length ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [] };
}

/**
 * `saveCadre` keeps the «Εκτός δύναμης…» fields of the member: they change only through `leaveCadre`. Back in the strength
 * (active and no planned day ahead) they go. The own values of a NEW member are written in the same result.
 */
export function handleSaveCadreKeepOut(s: AppState, c: CommandOf<'saveCadre'>, ctx: Ctx): Result {
  const r = handleSaveCadre(s, c, ctx);
  const old = c.cadre.id ? s.cadreList.find((x) => x.id === c.cadre.id) : undefined;
  if (!old && c.own) {
    const made = r.state.cadreList.find((x) => !s.cadreList.some((y) => y.id === x.id));
    if (made) return { ...r, state: withOwnNew(r.state, 'c:' + made.id, c.own) };
  }
  if (!old?.outOn) return r;
  // back in the strength after he had left: the closed absence stays (same day = a correction, nothing to keep)
  const from = old.outOn;
  const back = (x: Cadre): Cadre =>
    x.id === old.id && x.active && from < ctx.today
      ? { ...x, outs: [...(x.outs ?? []), { from, to: ctx.today, why: old.outWhy, where: old.outTo }] }
      : x;
  // unticked today while a departure is still planned: he is out from today, not from the planned day
  const outOn = old.active && old.outOn > ctx.today && c.cadre.active === false ? ctx.today : old.outOn;
  return {
    ...r,
    state: {
      ...r.state,
      cadreList: r.state.cadreList.map((x) =>
        x.id === old.id && (!x.active || from > ctx.today)
          ? {
              ...x,
              outOn,
              ...(old.outWhy ? { outWhy: old.outWhy } : {}),
              ...(old.outTo ? { outTo: old.outTo } : {}),
            }
          : back(x),
      ),
    },
  };
}
