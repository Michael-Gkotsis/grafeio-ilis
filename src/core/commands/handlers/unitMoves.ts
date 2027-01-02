// Handlers of unit mode: strength moves, the discharge of an ΕΣΣΟ and the rename of a «Λόχος / Ίλη».
//
// Purpose: The handlers of `addMove`, `cancelMove`, `dischargeEsso`, `applyMoves` and `renameSub`, and
//   `applyDueMoves` (the moves whose day has come).
// Does NOT: edit a person's card (people.ts) or set the ΗΚΑΙ moves by hand (people.ts `setPersonMove`).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: @decision Michael 13/11: a unit has a constant flow of soldiers; a move can be planned for a future day and is
//   applied when its day comes (`applyMoves` runs every day, without a history line and without undo).
// Covering tests: test/unit-moves.test.ts, test/unit-mode.test.ts, test/kinisi-logoi-kodikoi.test.ts.
import { withoutMen } from '../../duty/wishes';
import { heldWarn } from '../../assets/assets';
import { addDays, dm, type ISODate } from '../../lib/dates';
import { upper } from '../../lib/text';
import { OUT_NOTE, shortName, type Move, type Person } from '../../model/person';
import { isUnit } from '../../model/mode';
import type { AppState } from '../../model/state';
import { essoPersonTxt, parseEsso } from '../../esso/esso';
import { itemKey, listRows } from '../../people/ranks';
import { moveStays } from '../../people/kinds';
import { openStay } from '../../people/unitMode';
import { seatStartMin } from '../../people/leaveGroup';
import type { CommandOf, Ctx, Result, SeatMap } from '../types';
import { setGuard } from '../guards';
import { run } from '../run';
import { stayBack, stayOut } from './moveStay';
import { clearAhead, clearedText } from './leaveAhead';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const oneLine = (v?: string) => (v || '').replace(/\s+/g, ' ').trim();
/** «ΜΕΤΑΘΕΣΗ: 501 ΤΠ» in capitals: the reason and where to, as written into the note and the «ΗΚΑΙ». */
const moveWhy = (why?: string, where?: string) => upper([oneLine(why), oneLine(where)].filter(Boolean).join(': '));
/** Whoever leaves the strength and still has things charged in the register: a warning in the text; nothing is handed in by itself. */
const heldNote = (s: AppState, pid: number) => {
  const w = heldWarn(s, [pid]);
  return w ? ' · ' + w.replace(/^ΠΡΟΣΟΧΗ: μένουν χρεωμένα σε άτομο εκτός δύναμης: /, 'ΠΡΟΣΟΧΗ: χρεωμένα ') : '';
};
/** The reason of «Κίνηση δύναμης» that declares the status APS instead of taking the person out of the strength. */
const APS_WHY = 'ΑΠΟΣΠΑΣΗ';
const dutiesTxt = (n: number) => ' (βγήκε από ' + n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ')';
const dutyFiles = (gone: number) => (gone ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : []);

/**
 * The move applies to the person: out of the strength (date of the ΔΙΑΓΡΑΦΗ, note «Εκτός δύναμης: <reason>» as from
 * the card) or back in the strength.
 */
function applyMove(p: Person, m: Move): Person {
  const q: Person = { ...p, moves: (p.moves || []).map((x) => (x.id === m.id ? { ...x, done: true } : x)) };
  if (m.dir === 'out') {
    q.active = false;
    q.outOn = m.on;
    q.notes = OUT_NOTE + (moveWhy(m.why, m.where) ? ': ' + moveWhy(m.why, m.where) : '');
    // PR 2.1: the hour, reason and new unit of «Εκτός δύναμης…»; an older move has no `at` and leaves these fields alone
    if (m.at) {
      q.outAt = m.at;
      q.outWhy = upper(m.why);
      if (m.where) q.outTo = upper(m.where);
      else delete q.outTo;
    }
  } else {
    q.active = true;
    q.inOn = m.on;
    delete q.outOn;
    delete q.outAt;
    delete q.outWhy;
    delete q.outTo;
    const nt = (p.notes || '').trim();
    q.notes = nt.startsWith(OUT_NOTE) ? nt.slice(OUT_NOTE.length).replace(/^[:\s]+/, '') : p.notes;
  }
  return q;
}

/**
 * The moves whose day has come apply in date order (`pids`: only these people). Whoever leaves goes off the duties
 * from the day of the move (or from today, if the move is older) on, up to the day before the return when the move has one.
 */
export function applyDueMoves(
  s: AppState,
  today: ISODate,
  pids?: number[],
): { state: AppState; texts: string[]; gone: number } {
  let next = s;
  const texts: string[] = [];
  let gone = 0;
  for (const p0 of s.people) {
    if (pids && !pids.includes(p0.id)) continue;
    const due = (p0.moves || []).filter((m) => !m.done && m.on <= today).sort((a, b) => a.on.localeCompare(b.on));
    if (!due.length) continue;
    let p = p0;
    for (const m of due) {
      p = applyMove(p, m);
      if (m.dir === 'out') {
        // With a return date (Michael, 4/12): only the days he is away; his duties from the return day on stay.
        const from = m.on > today ? m.on : today;
        const last = m.back ? addDays(m.back, -1) : '9999-12-31';
        // PR 2.1: on the day he leaves, a seat that starts before his hour stays
        const atMin = m.at ? +m.at.slice(0, 2) * 60 + +m.at.slice(3) : 0;
        const keepSeat = (d: ISODate, k: string) => {
          if (!m.at || d !== m.on) return false;
          const start = seatStartMin(next, k);
          return start != null && start < atMin;
        };
        const seats = Object.keys(next.guards)
          .filter((d) => d >= from && d <= last)
          .flatMap((d) =>
            Object.entries(next.guards[d] || {})
              .filter(([k, pid]) => pid === p.id && !keepSeat(d, k))
              .map(([k]) => ({ d, k })),
          );
        next = seats.reduce((st, x) => setGuard(st, x.d, x.k, null), next);
        gone += seats.length;
        // wishes and pairs of a man of «Εκτός δύναμης…» (a move with an hour) end the day before he goes
        if (m.at && !m.back) next = withoutMen(next, new Set([p.id]), m.on);
      }
      texts.push(
        shortName(p) +
          ': ' +
          (m.dir === 'out'
            ? 'εκτός δύναμης (' + (moveWhy(m.why, m.where) || 'χωρίς λόγο') + ') από ' + dm(m.on) + heldNote(next, p.id)
            : 'ξανά σε δύναμη από ' + dm(m.on)),
      );
    }
    const done = p;
    next = { ...next, people: next.people.map((x) => (x.id === done.id ? done : x)) };
  }
  return { state: next, texts, gone };
}

/** The check of a new move; throws the Greek message. */
function checkMove(p: Person, c: CommandOf<'addMove'>, today: ISODate, stays: boolean): void {
  if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
  if (c.back && (!ISO.test(c.back) || c.back <= c.on))
    throw new Error('Η επιστροφή πρέπει να είναι μετά την ημέρα που φεύγει');
  if (c.on > addDays(today, 366)) throw new Error('Η ημερομηνία δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά');
  if (c.dir === 'out' && !(c.why || '').trim()) throw new Error('Διάλεξε τον λόγο');
  const pend = (p.moves || []).filter((x) => !x.done);
  if (c.dir === 'out' && !p.active && !pend.some((x) => x.dir === 'in'))
    throw new Error(shortName(p) + ' είναι ήδη εκτός δύναμης');
  // a return from a reason that keeps him in the strength is allowed (main #428)
  if (c.dir === 'in' && p.active && !pend.some((x) => x.dir === 'out') && !stays)
    throw new Error(shortName(p) + ' είναι ήδη σε δύναμη');
}

/** Handler of the command `addMove`: plans a move; one whose day has come applies at once. */
export function handleAddMove(s: AppState, c: CommandOf<'addMove'>, ctx: Ctx, pm: SeatMap): Result {
  if (!isUnit(s.settings)) throw new Error('Οι κινήσεις δύναμης υπάρχουν μόνο στη Λειτουργία μονάδας');
  const p = pm.get(c.pid);
  if (!p) throw new Error('Δεν βρέθηκε το άτομο');
  const stay = c.dir === 'in' && p.active ? openStay(s, p) : undefined;
  checkMove(p, c, ctx.today, !!stay);
  // the return from a reason that keeps him in the strength closes its status (Michael 1/12, main #428)
  if (stay && !(p.moves || []).some((x) => !x.done && x.dir === 'out')) return stayBack(s, p, stay, c.on, ctx);
  const id = ctx.newId();
  const why = upper(oneLine(c.why));
  const where = upper(oneLine(c.where));
  // Secondment (Michael 18/11): stays in the strength as absent (status APS, ΗΚΑΙ column «Αποσπασμένοι σε άλλη μονάδα»), from
  // the day of the move to the day before the return (no return: no end). Old secondment moves stay as they were.
  if (c.dir === 'out' && why === APS_WHY) {
    const note = where ? { note: where } : {};
    const r = run(
      s,
      {
        t: 'declare',
        cmd: { type: 'APS', pids: [p.id], from: c.on, to: c.back ? addDays(c.back, -1) : c.on, open: !c.back, ...note, more: c.more },
      },
      ctx,
    );
    return {
      ...r,
      text:
        'Απόσπαση: ' +
        shortName(p) +
        (c.on > ctx.today ? ' φεύγει σε απόσπαση στις ' + dm(c.on) : ' σε απόσπαση από ' + dm(c.on)) +
        (where ? ' (' + where + ')' : '') +
        (c.back ? ', επιστρέφει ' + dm(c.back) : ', χωρίς λήξη') +
        ' · μένει σε δύναμη, απών',
    };
  }
  // a new move reason that keeps him in the strength (Ρυθμίσεις › Λίστες › Λόγοι κίνησης): like the secondment
  if (c.dir === 'out' && moveStays(why, s.settings.lists)) return stayOut(s, p, c, ctx, { id, why, where });
  const mv: Move =
    c.dir === 'out'
      ? { id, dir: 'out', why, ...(where ? { where } : {}), on: c.on, ...(c.back ? { back: c.back } : {}) }
      : { id, dir: 'in', why: why || 'ΕΠΙΣΤΡΟΦΗ', ...(where ? { where } : {}), on: c.on };
  const moves = [...(p.moves || []), mv];
  if (c.dir === 'out' && c.back) moves.push({ id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: c.back, of: id });
  const state = { ...s, people: s.people.map((x) => (x === p ? { ...p, moves } : x)) };
  // a departure on a later day clears his seats and exits at once, like «Εκτός δύναμης…»
  const ahead =
    c.dir === 'out' && c.on > ctx.today
      ? clearAhead(state, [{ pid: p.id, on: c.on, at: '', back: c.back }], ctx.today)
      : { state, seats: [], exits: 0 };
  const r = applyDueMoves(ahead.state, ctx.today, [p.id]);
  const back = c.back ? ', επιστρέφει ' + dm(c.back) : '';
  const sched =
    (c.dir === 'out' ? shortName(p) + ' φεύγει' : shortName(p) + ' ξαναμπαίνει σε δύναμη') +
    ' στις ' +
    dm(c.on) +
    (c.dir === 'out' ? ' (' + moveWhy(why, where) + ')' : '') +
    back +
    heldNote(state, p.id) +
    clearedText(ahead.seats, ahead.exits);
  const text = r.texts.length
    ? 'Κίνηση δύναμης: ' + r.texts.join('; ') + (r.gone ? dutiesTxt(r.gone) : '') + back
    : 'Κίνηση δύναμης: ' + sched;
  return { state: r.state, text, files: dutyFiles(r.gone + ahead.seats.length) };
}

/** Handler of the command `cancelMove`: a planned move (and its return) goes; a done one cannot. */
export function handleCancelMove(s: AppState, c: CommandOf<'cancelMove'>, _ctx: Ctx, pm: SeatMap): Result {
  const p = pm.get(c.pid);
  const m = p?.moves?.find((x) => x.id === c.id);
  if (!p || !m) throw new Error('Δεν βρέθηκε η κίνηση');
  if (m.done) throw new Error('Η κίνηση έχει ήδη γίνει');
  const moves = p.moves!.filter((x) => x.id !== c.id && x.of !== c.id);
  const q: Person = { ...p, moves };
  if (!moves.length) delete q.moves;
  return {
    state: { ...s, people: s.people.map((x) => (x === p ? q : x)) },
    text:
      'Ακυρώθηκε η κίνηση δύναμης: ' +
      shortName(p) +
      (m.dir === 'out' ? ' φεύγει' : ' ξαναμπαίνει') +
      ' στις ' +
      dm(m.on),
    files: [],
  };
}

/** Handler of the command `dischargeEsso`: the chosen soldiers of an ΕΣΣΟ leave together, reason ΑΠΟΛΥΣΗ. */
export function handleDischargeEsso(s: AppState, c: CommandOf<'dischargeEsso'>, ctx: Ctx, pm: SeatMap): Result {
  if (!isUnit(s.settings)) throw new Error('Η απόλυση ΕΣΣΟ υπάρχει μόνο στη Λειτουργία μονάδας');
  if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
  const e = parseEsso(c.esso);
  const ids = [...new Set(c.pids)];
  if (!ids.length) throw new Error('Διάλεξε τουλάχιστον έναν στρατιώτη');
  const own = c.days || {};
  if (Object.values(own).some((d) => !ISO.test(d))) throw new Error('Λάθος ημερομηνία');
  const dayOf = (id: number): ISODate => own[id] || c.on; // G2 part 5: a man may have his own day
  const people = s.people.map((p) => {
    if (!ids.includes(p.id)) return p;
    if (!p.active) throw new Error(shortName(p) + ' είναι ήδη εκτός δύναμης');
    return { ...p, moves: [...(p.moves || []), { id: ctx.newId(), dir: 'out' as const, why: 'ΑΠΟΛΥΣΗ', on: dayOf(p.id) }] };
  });
  const ownDays = [...new Set(ids.map(dayOf))].sort();
  if (ids.some((id) => !pm.has(id))) throw new Error('Δεν βρέθηκε το άτομο');
  const later = ids.filter((id) => dayOf(id) > ctx.today).map((id) => ({ pid: id, on: dayOf(id), at: '' }));
  const ahead = clearAhead({ ...s, people }, later, ctx.today);
  const r = applyDueMoves(ahead.state, ctx.today, ids);
  const held = heldWarn(s, ids); // the register items of those who leave (also when the discharge is in the future)
  return {
    state: r.state,
    text:
      'Απόλυση ΕΣΣΟ ' +
      (e ? essoPersonTxt(e) : c.esso) +
      ': ' +
      ids.length +
      (ids.length === 1 ? ' στρατιώτης' : ' στρατιώτες') +
      ' ' +
      (ownDays.length > 1
        ? 'εκτός δύναμης, ο καθένας τη δική του μέρα (' + ownDays.map(dm).join(', ') + ')'
        : (ownDays[0] <= ctx.today ? 'εκτός δύναμης από ' : 'εκτός δύναμης στις ') + dm(ownDays[0])) +
      (held ? ' · ' + held : '') +
      clearedText(ahead.seats, ahead.exits),
    files: dutyFiles(r.gone + ahead.seats.length),
  };
}

/** Handler of the command `applyMoves` (every day, by the app): no history line, no undo. */
export function handleApplyMoves(s: AppState, _c: CommandOf<'applyMoves'>, ctx: Ctx): Result {
  // PR 2.1: also outside unit mode (only «Εκτός δύναμης…» can plan a move there)
  const r = applyDueMoves(s, ctx.today);
  // PR 2.1: a cadre member whose planned «Εκτός δύναμης…» day has come
  const dueCadre = r.state.cadreList.filter((x) => x.active && x.outOn && x.outOn <= ctx.today);
  if (dueCadre.length) {
    const ids = new Set(dueCadre.map((x) => x.id));
    r.state = { ...r.state, cadreList: r.state.cadreList.map((x) => (ids.has(x.id) ? { ...x, active: false } : x)) };
    r.texts.push(...dueCadre.map((x) => x.last + ' ' + x.first + ': εκτός δύναμης από ' + dm(x.outOn as ISODate)));
  }
  return {
    state: r.state,
    text: r.texts.length ? 'Κινήσεις δύναμης που έφτασε η ημέρα τους: ' + r.texts.join('; ') : '',
    files: dutyFiles(r.gone),
    source: 'auto',
    undoable: false,
  };
}

/** Handler of the command `renameSub`: renames a «Λόχος / Ίλη» in the list and in every soldier who has it. */
export function handleRenameSub(s: AppState, c: CommandOf<'renameSub'>): Result {
  const to = oneLine(c.to);
  const k = itemKey(c.from);
  if (!to) throw new Error('Γράψε το νέο όνομα');
  if (/[,"]/.test(to))
    throw new Error('Χωρίς κόμμα ή εισαγωγικά: το Excel τα χρησιμοποιεί για να χωρίζει τις τιμές της λίστας.');
  if (itemKey(to) !== k && listRows(s.settings.lists, 'subUnits').some((r) => itemKey(r.name) === itemKey(to)))
    throw new Error('Υπάρχει ήδη «' + to + '» στη λίστα');
  const u = s.settings.lists?.subUnits || {};
  const subUnits = {
    ...u,
    add: (u.add || []).map((x) => (itemKey(x.name) === k ? { ...x, name: to } : x)),
    ...(u.hide ? { hide: u.hide.map((x) => (itemKey(x) === k ? to : x)) } : {}),
  };
  const lists = { ...(s.settings.lists || {}), subUnits };
  const renamed = s.people.filter((p) => p.sub && itemKey(p.sub) === k).length;
  const people = s.people.map((p) => (p.sub && itemKey(p.sub) === k ? { ...p, sub: to } : p));
  return {
    state: { ...s, people, settings: { ...s.settings, lists } },
    text:
      'Λόχοι / Ίλες: «' +
      c.from +
      '» → «' +
      to +
      '»' +
      (renamed ? ' (άλλαξε σε ' + renamed + (renamed === 1 ? ' άτομο)' : ' άτομα)') : ''),
    files: [],
  };
}
