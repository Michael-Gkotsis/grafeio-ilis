// Handler: «Εντολή» of the office above to an office below (L3.5a): send, take back, and take (run) the orders.
//
// Purpose: `handleOrder` runs `sendOrder`, `cancelOrder`, `seenOrders` (`state.ordersOut`, kv «ordersOut», on the office above) and
//   `takeOrders` (on the office below: runs each new order, writes `state.ordersIn`, kv «ordersIn»).
// Does NOT: dry-run the order (it is the copy of ANOTHER office, so main does it in the worker and gives `text`), check desks (main's
//   desk guard keeps every part of a `takeOrders`: the higher office wins), send files or import the analytics engine.
//   A refusal is a thrown Greek error.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: one command = one undo. `takeOrders` stamps the moves of each inner command (`inOn` of a new soldier) between its own
//   before and after, because the outer `apply` only knows the command `takeOrders`. A failing order leaves the state as it was
//   before that order and is written as «δεν έγινε» with its reason, so the office above sees it as done.
// Covering test: test/levels-orders.test.ts.
import { nowHM } from '../../lib/dates';
import type { AppState } from '../../model/state';
import { TOO_BIG, tooBig } from '../../org/proposals';
import { NO_NEW_ORDER, pruneDone, pruneOrders, type Order, type OrderDone } from '../../org/orders';
import { run } from '../run';
import { stampMoves } from '../stamp';
import type { Command, CommandOf, Ctx, Result } from '../types';

/** Commands that carry or answer orders and proposals: an order never holds one. */
const NESTED = [
  'sendOrder',
  'cancelOrder',
  'takeOrders',
  'takeSharedAnalyses',
  'takeSharedViews',
  'takeExt',
  'seenOrders',
  'propose',
  'answerProposal',
  'seenProposal',
  'cancelProposal',
];
const stamp = (ctx: Ctx): string => ctx.today + 'T' + nowHM();
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The Greek reason a command may not be an order, or null. */
function refusal(cmd: { t: string }): string | null {
  if (NESTED.includes(cmd.t)) return 'Μια εντολή δεν μπαίνει μέσα σε άλλη εντολή ή πρόταση.';
  return tooBig(cmd) ? TOO_BIG : null;
}

function send(s: AppState, c: CommandOf<'sendOrder'>, ctx: Ctx): Result {
  const text = (c.text || '').trim();
  if (!text) throw new Error('Η εντολή δεν έχει κείμενο.');
  if (!c.to) throw new Error('Διάλεξε γραφείο');
  const bad = refusal(c.cmd);
  if (bad) throw new Error(bad);
  const why = (c.why || '').trim();
  const move = (c.move || '').trim();
  const o: Order = {
    id: 'o' + ctx.newId(),
    at: stamp(ctx),
    to: c.to,
    toName: c.toName,
    cmd: c.cmd,
    text,
    ...(why && { why }),
    ...(move && { move }),
  };
  return {
    state: { ...s, ordersOut: pruneOrders([...(s.ordersOut || []), o], c.done) },
    text: `Εντολή για «${c.toName}»: ${text}`,
    files: [],
  };
}

function cancel(s: AppState, c: CommandOf<'cancelOrder'>): Result {
  const list = s.ordersOut || [];
  const o = list.find((x) => x.id === c.id);
  if (!o) throw new Error('Δεν βρέθηκε η εντολή');
  return {
    state: {
      ...s,
      ordersOut: pruneOrders(
        list.filter((x) => x !== o),
        c.done,
      ),
    },
    text: `Πήρες πίσω την εντολή για «${o.toName}»`,
    files: [],
  };
}

/** Runs ONE order on `s`; a refusal or a throw leaves `s` as it was and gives the reason. */
function runOne(
  s: AppState,
  o: Order,
  ctx: Ctx,
): { state: AppState; ok: boolean; text: string; why?: string; files: string[] } {
  const bad = refusal(o.cmd);
  if (bad) return { state: s, ok: false, text: o.text, why: bad, files: [] };
  try {
    const r = run(s, o.cmd as unknown as Command, ctx);
    return {
      state: stampMoves(s, r.state, o.cmd as unknown as Command, ctx.today),
      ok: true,
      text: r.text || o.text,
      files: r.files,
    };
  } catch (e) {
    return { state: s, ok: false, text: o.text, why: msg(e), files: [] };
  }
}

function take(s: AppState, c: CommandOf<'takeOrders'>, ctx: Ctx): Result {
  const have = new Set((s.ordersIn || []).map((d) => d.id));
  const fresh = c.orders
    .filter((o) => !have.has(o.id))
    .map((o, i) => ({ o, i }))
    .sort((a, b) => a.o.at.localeCompare(b.o.at) || a.i - b.i)
    .map(({ o }) => o);
  const ids = new Set<string>();
  const todo = fresh.filter((o) => !ids.has(o.id) && !!ids.add(o.id)); // the same id twice in one answer runs once
  if (!todo.length) throw new Error(NO_NEW_ORDER);
  let cur = s;
  const lines: OrderDone[] = [];
  const files: string[] = [];
  for (const o of todo) {
    const r = runOne(cur, o, ctx);
    cur = r.state;
    files.push(...r.files);
    lines.push({
      id: o.id,
      from: c.from,
      fromName: c.fromName,
      at: stamp(ctx),
      text: r.text,
      ok: r.ok,
      ...(r.why && { why: r.why }),
    });
  }
  const failed = lines.filter((l) => !l.ok).length;
  const ok = lines.length - failed;
  const n = ok === 1 ? '1 αλλαγή' : ok + ' αλλαγές';
  const no = failed === 1 ? '1 δεν έγινε' : failed + ' δεν έγιναν';
  return {
    state: { ...cur, ordersIn: pruneDone([...(cur.ordersIn || []), ...lines]) },
    text: `Από ${c.fromName}: ${n}${failed ? ', ' + no : ''}`,
    files: [...new Set(files)],
  };
}

/** L3.5b: closes lines of the card «Από …»; only lines that exist and are open change; the history text is empty. */
function seen(s: AppState, c: CommandOf<'seenOrders'>): Result {
  const ids = new Set(c.ids);
  const list = s.ordersIn || [];
  if (!list.some((d) => ids.has(d.id) && !d.seen)) throw new Error('Δεν βρέθηκε η εντολή');
  return {
    state: { ...s, ordersIn: list.map((d) => (ids.has(d.id) ? { ...d, seen: true as const } : d)) },
    text: '',
    files: [],
  };
}

/** Handler of the order commands. */
export function handleOrder(
  s: AppState,
  c: CommandOf<'sendOrder' | 'cancelOrder' | 'takeOrders' | 'seenOrders'>,
  ctx: Ctx,
): Result {
  if (c.t === 'sendOrder') return send(s, c, ctx);
  if (c.t === 'cancelOrder') return cancel(s, c);
  if (c.t === 'seenOrders') return seen(s, c);
  return take(s, c, ctx);
}
