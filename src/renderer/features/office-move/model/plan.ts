// The two orders of one move between two offices below (L3.7). Pure, except `sendMove` (it calls the function it is given).
//
// Purpose: `MovePlan` (what the user chose), `moveCommands` (the command for the office the man leaves and the one for the office he
//   comes to), `moveProblem` (the checks of the form), `sendMove` (the two `orgOrder` calls, the order of them and what is said when
//   the second one fails), `newMoveId`.
// Does NOT: ask main to run anything but `orgOrder`, or change the copy shown: each office applies its own order with its next answer.
// Owner layer: renderer/features/office-move. Why (Michael 8/12 Option A): the unit never writes in a copy; it sends two orders.
//   The office the man comes to goes FIRST: if it refuses (his ΑΣΜ is in its strength already), nothing was sent. If the office he
//   leaves refuses after that, the first order waits and the user takes it back in «Ανταλλαγή» («Πάρε πίσω»).
// Covering test: test/levels-office-move-ui.test.ts.
import { addDays, type ISODate } from '../../../../core/lib/dates';
import { cardOf } from '../../../../core/people/officeCard';
import type { OwnField } from '../../../../core/model/ownField';
import type { Person } from '../../../../core/model/person';
import { carriedValues } from '../../../../core/people/ownTake';
import type { Command } from '../../../../shared/commands';

/** «Μετάθεση» = he leaves A for good; «Απόσπαση» = he serves at B for a time and stays in the strength of A. */
export type MoveKind = 'transfer' | 'second';

/** The reason the office he leaves writes on a transfer (his card, the «ΔΙΑΓΡΑΦΕΣ» line of the ΗΚΑΙ). */
export const TRANSFER_WHY = 'ΜΕΤΑΘΕΣΗ';
/** The hour a transfer order puts on the move: the start of the day, so the seats of that day go too. */
export const MOVE_AT = '00:00';

/** One office: id for `orgOrder`, name for the words. */
export interface MoveOffice {
  id: string;
  name: string;
}

/** What the user chose. `until` is the last day of a secondment (empty = no end). */
export interface MovePlan {
  kind: MoveKind;
  from: MoveOffice;
  to: MoveOffice;
  on: ISODate;
  until?: ISODate;
  why?: string;
  /** The own fields of the office he leaves: his values go with him. */
  fields?: readonly OwnField[];
}

/** The id the two orders share: «Μεταξύ γραφείων» shows one line for them. */
export const newMoveId = (): string => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** The Greek reason the form cannot be sent yet, or ''. */
export function moveProblem(plan: Pick<MovePlan, 'kind' | 'on' | 'until'> & { to?: string }, today: ISODate): string {
  if (!plan.to) return 'Διάλεξε το γραφείο που πάει.';
  if (!plan.on) return 'Διάλεξε την ημέρα.';
  if (plan.on > addDays(today, 366)) return 'Η ημερομηνία δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά.';
  if (plan.kind === 'second' && plan.until && plan.until < plan.on)
    return 'Το «Έως» είναι πριν από την ημέρα που φεύγει.';
  return '';
}

/** The two commands: `leave` for the office the man leaves, `arrive` for the office he comes to. */
export function moveCommands(p: Person, plan: MovePlan): { leave: Command; arrive: Command } {
  const second = plan.kind === 'second';
  const leave: Command = second
    ? {
        t: 'declare',
        cmd: {
          type: 'APS',
          pids: [p.id],
          from: plan.on,
          to: plan.until || plan.on,
          open: !plan.until,
          note: plan.to.name,
        },
      }
    : { t: 'leaveStrength', pids: [p.id], on: plan.on, at: MOVE_AT, why: TRANSFER_WHY, where: plan.to.name };
  const { own } = carriedValues(plan.fields, p.id);
  const arrive: Command = {
    t: 'arriveFrom',
    person: cardOf(p),
    on: plan.on,
    fromName: plan.from.name,
    ...(own.length ? { own } : {}),
    ...(second ? { seconded: { from: plan.from.name, ...(plan.until ? { to: plan.until } : {}) } } : {}),
  };
  return { leave, arrive };
}

/** What `window.api.orgOrder` is. */
export type SendOrder = (
  id: string,
  cmd: Command,
  why?: string,
  move?: string,
) => Promise<{ ok: true; text: string } | { ok: false; error: string }>;

/** The result of `sendMove`: both texts, or the error and whether the first order is already waiting. */
export type SendResult = { ok: true; texts: string[] } | { ok: false; error: string; waiting?: string };

/** The line the user reads when the second order was refused: the first one waits and must be taken back. */
export const waitingError = (toName: string, fromName: string, error: string): string =>
  'Η εντολή για «' +
  toName +
  '» στάλθηκε, αλλά το γραφείο «' +
  fromName +
  '» την αρνήθηκε: ' +
  error +
  ' Πάρε πίσω την εντολή για «' +
  toName +
  '» στην «Ανταλλαγή».';

/** Sends the order of the office he comes to, then the order of the office he leaves. The same `move` id is on both. */
export async function sendMove(p: Person, plan: MovePlan, send: SendOrder, move = newMoveId()): Promise<SendResult> {
  const { leave, arrive } = moveCommands(p, plan);
  const why = plan.why?.trim() || undefined;
  const first = await send(plan.to.id, arrive, why, move);
  if (!first.ok)
    return { ok: false, error: 'Το γραφείο «' + plan.to.name + '» δεν μπορεί να τον πάρει: ' + first.error };
  const second = await send(plan.from.id, leave, why, move);
  if (!second.ok)
    return { ok: false, error: waitingError(plan.to.name, plan.from.name, second.error), waiting: plan.to.id };
  return { ok: true, texts: [first.text, second.text] };
}
