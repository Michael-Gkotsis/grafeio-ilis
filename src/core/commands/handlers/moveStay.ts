// A «Κίνηση δύναμης» whose reason keeps the soldier in the strength (Ρυθμίσεις › Λίστες › Λόγοι κίνησης, «Μετρά ως»).
//
// Purpose: `stayOut` (the move: a status APS with kind = the reason, like the secondment, a done move in the history,
//   and the soldier leaves his duties while away) and `stayBack` (the return closes the «to» of that status, or
//   removes the move when it had not started yet). `handleAddMove` (unitMoves.ts) calls them.
// Does NOT: decide whether a reason stays (core/people/kinds.ts `moveStays`) or find the open move (core/people/unitMode.ts
//   `openStay`); does not touch old moves or reasons «Εκτός δύναμης».
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: @decision Michael 1/12 (main #428): a new move reason can keep the soldier in the strength (absent or present,
//   in a ΗΚΑΙ column or in none), without duties and out while away.
// Covering test: test/kinisi-logoi-kodikoi.test.ts.
import { addDays, dm } from '../../lib/dates';
import { upper } from '../../lib/text';
import { shortName, type Move, type Person } from '../../model/person';
import type { AppState } from '../../model/state';
import type { Status } from '../../model/status';
import { moveEffect } from '../../people/kinds';
import { HK } from '../../model/unit';
import type { CommandOf, Ctx, Result } from '../types';
import { setGuard } from '../guards';
import { run } from '../run';

const FILES = ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'];
/** «ΣΧΟΛΕΙΟ: ΣΣΕ»: the reason and where to, as in the text of the move. */
const whyTxt = (why: string, where: string) => upper([why, where].filter(Boolean).join(': '));

/**
 * The return from a move that kept him in the strength: the status ends the day before. A return on or before the
 * first day: as if the move never happened (the move and its status go).
 */
export function stayBack(s: AppState, p: Person, stay: { m: Move; st: Status }, on: string, ctx: Ctx): Result {
  const { m, st } = stay;
  if (on <= st.from) {
    const people = s.people.map((x) =>
      x === p ? { ...p, moves: (p.moves || []).filter((y) => y.id !== m.id && y.of !== m.id) } : x,
    );
    const statuses = s.statuses.filter((x) => x.id !== st.id);
    return {
      state: { ...s, people, statuses },
      text: 'Κίνηση δύναμης: ' + shortName(p) + ' δεν φεύγει πια (' + m.why + ')',
      files: FILES,
    };
  }
  const statuses = s.statuses.map((x) => {
    if (x.id !== st.id) return x;
    const y: Status = { ...x, to: addDays(on, -1) };
    delete y.open;
    return y;
  });
  const moves: Move[] = [
    ...(p.moves || []).map((y) => (y.id === m.id ? { ...y, back: on } : y)),
    { id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on, of: m.id, done: true },
  ];
  return {
    state: { ...s, statuses, people: s.people.map((x) => (x === p ? { ...p, moves } : x)) },
    text:
      'Κίνηση δύναμης: ' + shortName(p) + ' ξαναγυρνά ' + dm(on) + ' (' + m.why + ' ως ' + dm(addDays(on, -1)) + ')',
    files: FILES,
  };
}

/**
 * The move out with a reason that stays: a status APS (kind = the reason, note = where), a done move with `st`, its
 * return as a done move `in`, and the soldier leaves the duties he had from the day of the move (or from today) up to
 * the return, like whoever leaves the strength. `mv`: the id of the move (made before, as for every move) and the
 * reason and place in capitals.
 */
export function stayOut(
  s: AppState,
  p: Person,
  c: CommandOf<'addMove'>,
  ctx: Ctx,
  mv: { id: string; why: string; where: string },
): Result {
  const { id, why, where } = mv;
  const to = c.back ? addDays(c.back, -1) : c.on;
  const note = where ? { note: where } : {};
  const r = run(
    s,
    { t: 'declare', cmd: { type: 'APS', kind: why, pids: [p.id], from: c.on, to, open: !c.back, ...note, more: c.more } },
    ctx,
  );
  const old = new Set(s.statuses.map((x) => x.id));
  const made = r.state.statuses.find((x) => !old.has(x.id) && x.pid === p.id && x.type === 'APS' && x.kind === why);
  const out: Move = {
    id,
    dir: 'out',
    why,
    ...(where ? { where } : {}),
    on: c.on,
    ...(c.back ? { back: c.back } : {}),
    done: true,
    ...(made ? { st: made.id } : {}),
  };
  const moves: Move[] = [...(p.moves || []), out];
  if (c.back) moves.push({ id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: c.back, of: id, done: true });
  // while away he does no duty, like whoever leaves the strength
  const first = c.on > ctx.today ? c.on : ctx.today;
  const last = c.back ? addDays(c.back, -1) : '9999-12-31';
  const seats = Object.keys(r.state.guards)
    .filter((d) => d >= first && d <= last)
    .flatMap((d) => Object.entries(r.state.guards[d] || {}).flatMap(([k, pid]) => (pid === p.id ? [[d, k]] : [])));
  const freed = seats.reduce((st, [d, k]) => setGuard(st, d, k, null), r.state);
  const gone = seats.length;
  const files = gone ? [...new Set([...r.files, ...FILES])] : r.files;
  return {
    ...r,
    files,
    state: { ...freed, people: freed.people.map((x) => (x.id === p.id ? { ...x, moves } : x)) },
    text:
      'Κίνηση δύναμης: ' +
      shortName(p) +
      (c.on > ctx.today ? ' φεύγει στις ' + dm(c.on) : ' από ' + dm(c.on)) +
      ' (' +
      whyTxt(why, where) +
      ')' +
      (c.back ? ', επιστρέφει ' + dm(c.back) : ', χωρίς λήξη') +
      ' · ' +
      moveEffect(why, s.settings.lists, HK()) +
      (gone ? ' (βγήκε από ' + gone + (gone === 1 ? ' υπηρεσία)' : ' υπηρεσίες)') : ''),
  };
}
