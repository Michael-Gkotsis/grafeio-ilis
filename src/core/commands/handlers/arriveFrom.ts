// Handler: a soldier of another office comes into the strength of this office (L3.7, «Μετάθεση / Απόσπαση» between two offices).
//
// Purpose: `handleArriveFrom` (the command `arriveFrom`): finds the man by his ΑΣΜ (`asmKey`) and brings him back when he is out of the
//   strength, leaves him as he is when he is in (a seconded man who now comes for good stops being seconded), or makes a NEW soldier; `inOn` = the day, so the ΗΚΑΙ «1. ΕΓΓΡΑΦΕΣ» of that day names him.
// Does NOT: run in a menu (only as the inner command of an order of the office above), bring room, post, role, weapon, caps, notes,
//   seats or statuses (they belong to the office he left), or write the «2. ΔΙΑΓΡΑΦΕΣ» of the other office (`leaveStrength` does).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why (plan L3.7, Michael 8/12 Option A): the unit moves the man with TWO orders; the receiving office applies its own with its next
//   answer, in ONE command = ONE undo. A secondment has no new status kind: he is marked «Αποσπασμένος» (`attached`), the note says until when, and a
//   secondment with an end gets a planned «out» move the day after it (`SECOND_END`).
// Covering test: test/levels-office-move.test.ts.
import { addDays, dm } from '../../lib/dates';
import { upper } from '../../lib/text';
import { OUT_NOTE, shortName, type Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { asmKey } from '../../org/clashes';
import { planCarry, threeOf } from '../../people/ownTake';
import { makePerson, rememberChoices } from '../personShape';
import type { CommandOf, Ctx, Result } from '../types';
import { withOwnNew } from './ownValsPut';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The note of a secondment: «Απόσπαση από 1ος Λόχος ως 20/12». */
export const secondNote = (from: string, to?: string): string => 'Απόσπαση από ' + from + (to ? ' ως ' + dm(to) : '');

/** The reason of the planned «out» move at the end of a secondment (the ΗΚΑΙ «2. ΔΙΑΓΡΑΦΕΣ» of the next day names it). */
export const SECOND_END = 'ΛΗΞΗ ΑΠΟΣΠΑΣΗΣ';

/**
 * A secondment with an end: a planned `out` move on the day after `to`, at 00:00, so `applyDueMoves` takes him out of THIS
 * strength by itself and the office he came from has him back (its APS ends on `to`). No end = no move.
 */
function endMoves(p: Person, c: CommandOf<'arriveFrom'>, ctx: Ctx): Person {
  const to = c.seconded?.to;
  if (!to) return p;
  const move = {
    id: ctx.newId(),
    dir: 'out' as const,
    why: SECOND_END,
    where: upper(c.fromName),
    on: addDays(to, 1),
    at: '00:00',
  };
  return { ...p, moves: [...(p.moves || []), move] };
}

/** The start of the note of a secondment the app writes. */
const SECOND_NOTE = 'Απόσπαση από ';

/**
 * What an earlier secondment left on him goes: the waiting «ΛΗΞΗ ΑΠΟΣΠΑΣΗΣ» move, the mark «Αποσπασμένος» and the note
 * the app wrote. A new secondment puts its own after this.
 */
function noSecondment(p: Person): Person {
  const moves = p.moves?.filter((m) => m.done || m.why !== SECOND_END);
  return {
    ...p,
    ...(moves ? { moves } : {}),
    ...(p.attached ? { attached: false } : {}),
    ...(p.notes.startsWith(SECOND_NOTE) ? { notes: '' } : {}),
  };
}

/** A man who was out of the strength, back in on `on`: the leaving marks go, the note «Εκτός δύναμης…» the app wrote goes. */
function backIn(p: Person, c: CommandOf<'arriveFrom'>): Person {
  const { outOn: _o, outAt: _a, outWhy: _w, outTo: _t, ...rest } = noSecondment(p);
  return {
    ...rest,
    active: true,
    inOn: c.on,
    came: upper(c.fromName),
    ...(c.seconded ? { attached: true, notes: secondNote(c.fromName, c.seconded.to) } : {}),
    ...(!c.seconded && p.notes.startsWith(OUT_NOTE) ? { notes: '' } : {}),
  };
}

/** The values of own fields that came with him, on his (new or old) record; the text says which did not. */
function withValues(state: AppState, pid: number, c: CommandOf<'arriveFrom'>, text: string): Result {
  const plan = planCarry(state.ownFields, c.own ?? []);
  const names = (list: string[]) => threeOf(list.map((n) => `«${n}»`));
  const notes = [
    plan.missing.length ? 'Δεν υπάρχουν εδώ: ' + names(plan.missing) : '',
    plan.bad.length ? 'Δεν ταιριάζει η τιμή: ' + names(plan.bad) : '',
  ].filter(Boolean);
  return {
    state: plan.go.length ? withOwnNew(state, 'p:' + pid, { vals: plan.vals, add: plan.add }) : state,
    text: [text, ...notes].join(' · '),
    files: [],
  };
}

/**
 * Handler of the command `arriveFrom`. Throws a Greek message for a bad day, no office name or no names. A man with the same ΑΣΜ already
 * in the strength is NOT changed: the text says so (the dry run of an order refuses it, because nothing changes).
 * @see test/levels-office-move.test.ts
 */
export function handleArriveFrom(s: AppState, c: CommandOf<'arriveFrom'>, ctx: Ctx): Result {
  if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
  if (c.on > addDays(ctx.today, 366)) throw new Error('Η ημερομηνία δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά');
  if (!c.fromName.trim()) throw new Error('Λείπει το γραφείο που τον στέλνει');
  if (c.seconded?.to && (!ISO.test(c.seconded.to) || c.seconded.to < c.on))
    throw new Error('Λάθος ημερομηνία λήξης της απόσπασης');
  const key = asmKey(c.person.asm);
  const twin = key ? s.people.find((p) => asmKey(p.asm) === key) : undefined;
  // he is here on a secondment and now comes for good: the secondment ends, the day he came stays
  if (twin?.active && twin.attached && !c.seconded) {
    const stays = { ...noSecondment(twin), came: upper(c.fromName) };
    const people = s.people.map((p) => (p.id === twin.id ? stays : p));
    const text = shortName(stays) + ': η απόσπαση από ' + c.fromName + ' έγινε μετάθεση (' + dm(c.on) + ')';
    return withValues({ ...s, people }, stays.id, c, text);
  }
  if (twin?.active)
    return {
      state: s,
      text: shortName(twin) + ' είναι ήδη σε δύναμη (ΑΣΜ ' + twin.asm + '): δεν άλλαξε τίποτα',
      files: [],
    };
  const how = c.seconded ? 'σε απόσπαση από ' : 'από ';
  if (twin) {
    const back = endMoves(backIn(twin, c), c, ctx);
    const people = s.people.map((p) => (p.id === twin.id ? back : p));
    const text = shortName(back) + ': ξανά σε δύναμη ' + how + c.fromName + ' από ' + dm(c.on);
    return withValues({ ...s, people }, back.id, c, text);
  }
  const made = makePerson(
    s,
    {
      post: null,
      role: null,
      room: null,
      attached: !!c.seconded,
      notes: c.seconded ? secondNote(c.fromName, c.seconded.to) : '',
      rank: '',
      spec: '',
      father: '',
      asm: '',
      phone: '',
      si: '',
      essos: '',
      ...c.person,
      inOn: c.on,
      came: c.fromName,
    },
    ctx.today,
    ctx.idBlock,
  );
  const p = endMoves(made, c, ctx);
  const next = { ...s, people: [...s.people, p], settings: rememberChoices(s.settings, p) };
  return withValues(next, p.id, c, 'Νέος στρατιώτης: ' + shortName(p) + ' ' + how + c.fromName + ' από ' + dm(c.on));
}
