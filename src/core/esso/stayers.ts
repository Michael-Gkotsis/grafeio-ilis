// «Νέα ΕΣΣΟ…», step «Ποιοι μένουν;»: what the men who stay keep (PR 2.2, P-245).
//
// Purpose: `stayData` (the part of the old state that belongs to the men who stay: record, states, seats, caps, notes,
//   duties of the month, exits, weapons held).
// Does NOT: archive anything (src/main), choose the men (the wizard), or keep the cadre (`freshState` does that).
// Owner layer: core/esso (pure: no fs, no Electron, no React); imported by `esso.ts`, so it imports nothing of core/commands.
// Why: 61 of 181 men stay in a centre; before this they came back as new men with no weapons, duties or notes (P-245).
// Covering test: test/pr22-esso-stay.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { normNote } from '../notes/notes';

const only = <T>(rec: Record<number, T> | undefined, stay: ReadonlySet<number>): Record<number, T> =>
  Object.fromEntries(Object.entries(rec || {}).filter(([k]) => stay.has(+k))) as Record<number, T>;

/** Per day, the entries of a record keyed by person that stay; days left empty go. */
function perDay<T>(
  rec: Record<ISODate, Record<number, T>> | undefined,
  stay: ReadonlySet<number>,
): Record<ISODate, Record<number, T>> {
  const out: Record<ISODate, Record<number, T>> = {};
  for (const [d, m] of Object.entries(rec || {})) {
    const kept = only(m, stay);
    if (Object.keys(kept).length) out[d] = kept;
  }
  return out;
}

/** Guards: the seats of the cadre (negative pid) and of the men who stay, on every day; days left empty go. */
function stayGuards(all: AppState['guards'] | undefined, stay: ReadonlySet<number>): AppState['guards'] {
  const guards: AppState['guards'] = {};
  for (const [d, day] of Object.entries(all || {})) {
    const kept = Object.fromEntries(Object.entries(day).filter(([, pid]) => pid < 0 || stay.has(pid)));
    if (Object.keys(kept).length) guards[d] = kept;
  }
  return guards;
}

/** Notes: general and cadre notes as before; a note of soldiers stays with the soldiers who stay (none left = it goes). */
function stayNotes(notes: AppState['notes'] | undefined, stay: ReadonlySet<number>): AppState['notes'] {
  return (notes || []).flatMap((raw) => {
    const { pids, ...n } = normNote(raw);
    if (!pids) return [n];
    const kept = pids.filter((p) => stay.has(p));
    if (kept.length) return [{ ...n, pids: kept }];
    return n.cids ? [n] : [];
  });
}

/**
 * The data of the men who stay, to put on top of the fresh state. Only people that are in `s.people` count; whoever
 * is in `stay` and not in the roster is ignored. Past days keep the seats of the men who stay (month papers and the
 * fair order count the whole month); the seats of the men who go are not kept.
 * @param stay the ids of the men who stay (soldiers)
 */
export function stayData(s: AppState, stay: ReadonlySet<number>): Partial<AppState> {
  const ids = new Set(s.people.filter((p) => stay.has(p.id)).map((p) => p.id));
  const has = (pid: number) => ids.has(pid);
  const mine = (w: string) => w.startsWith('c:') || has(+w);
  return {
    people: s.people.filter((p) => ids.has(p.id)),
    statuses: s.statuses.filter((x) => has(x.pid)),
    guards: stayGuards(s.guards, ids),
    caps: only(s.caps, ids),
    baseline: only(s.baseline, ids),
    dutyHand: Object.fromEntries(
      Object.entries(s.dutyHand || {})
        .map(([m, r]) => [m, only(r, ids)] as const)
        .filter(([, r]) => Object.keys(r).length),
    ),
    requests: s.requests.filter((r) => has(r.pid)),
    notes: stayNotes(s.notes, ids),
    dutyLog: Object.fromEntries(
      Object.entries(s.dutyLog || {})
        .map(([d, l]) => [d, l.filter((x) => has(x.pid))] as const)
        .filter(([, l]) => l.length),
    ),
    weaponLog: (s.weaponLog || []).filter((w) => has(w.pid)),
    dutyOnce: Object.fromEntries(
      Object.entries(s.dutyOnce || {})
        .map(([d, l]): [string, string[]] => [d, l.filter(mine)])
        .filter(([, l]) => l.length),
    ),
    outStay: Object.fromEntries(
      Object.entries(s.outStay || {})
        .map(([d, l]): [string, number[]] => [d, l.filter(has)])
        .filter(([, l]) => l.length),
    ),
    outNotes: perDay(s.outNotes, ids),
    imer: perDay(s.imer, ids),
    backFix: (s.backFix || []).filter((b) => has(b.pid)),
    // only when the unit has them: a missing key stays missing
    ...(s.wishes ? { wishes: s.wishes.filter((w) => has(w.pid)) } : {}),
    ...(s.apart ? { apart: s.apart.filter((a) => has(a.a) && has(a.b)) } : {}),
    dayPlan: s.dayPlan || {},
    nightTraining: s.nightTraining || {},
  };
}
