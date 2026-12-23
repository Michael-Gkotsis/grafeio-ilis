// The words and checks of the window «Εκτός δύναμης…» (PR 2.1): pure, no React.
//
// Purpose: `LEAVE_WHYS`, `leaveReason`, `leaveMiss`, `impactRows` (the lines shown before the save), `leaveTitle` and
//   `leaveToast` (the message after it).
// Does NOT: run the command (ui/LeaveDialog.tsx) or count the seats (core/people/leaveGroup.ts `leaveImpact`).
// Owner layer: renderer/features/leave-strength.
// Why: the texts and the gate of the save are logic that a test must see without a screen.
// Covering test: test/pr21-leave-view.test.ts.
import { dm, type ISODate } from '../../../../core/lib/dates';
import { hhmm, type LeaveImpact } from '../../../../core/people/leaveGroup';

/** The four reasons of the window: the stored word (capitals, as the ΗΚΑΙ writes it) and the button text. */
export const LEAVE_WHYS: [string, string][] = [
  ['ΜΕΤΑΘΕΣΗ', 'Μετάθεση'],
  ['ΑΠΟΣΠΑΣΗ', 'Απόσπαση'],
  ['ΑΠΟΛΥΣΗ', 'Απόλυση'],
  ['ΑΛΛΟ', 'Άλλο'],
];

/** What the user typed in the window. */
export interface LeaveDraft {
  on: ISODate;
  at: string;
  why: string;
  other: string;
  where: string;
  unassign: boolean;
}

/** The reason as the command gets it: the free text for «Άλλο», else the stored word. */
export const leaveReason = (d: Pick<LeaveDraft, 'why' | 'other'>): string =>
  d.why === 'ΑΛΛΟ' ? d.other.replace(/\s+/g, ' ').trim() : d.why;

/** Why «Βγάλε τους» is closed, or ''. */
export function leaveMiss(d: LeaveDraft, n: number): string {
  if (!n) return 'Διάλεξε τουλάχιστον έναν στρατιώτη';
  if (!d.on) return 'Λείπει: Ημερομηνία';
  if (!hhmm(d.at)) return 'Λείπει: Ώρα (π.χ. 12:00)';
  if (!leaveReason(d)) return 'Λείπει: Λόγος';
  return '';
}

/** The title: «Εκτός δύναμης: 24 στρατιώτες». */
export const leaveTitle = (n: number): string => 'Εκτός δύναμης: ' + n + (n === 1 ? ' στρατιώτης' : ' στρατιώτες');

/** A line of the list before the save. `warn` = the user must look at it. */
export interface ImpactRow {
  key: 'seats' | 'exits' | 'held' | 'forms';
  label: string;
  value: string;
  warn?: boolean;
}

const SEATS_NAMED = 3;

/** The functions whose lines the window may show; a closed one loses its line. */
export interface ImpactOpen {
  guard: boolean;
  outs: boolean;
  weapons: boolean;
}

const ALL_OPEN: ImpactOpen = { guard: true, outs: true, weapons: true };

/**
 * The lines of the list before the save: the seats that empty (and how many today, named), the exits that go and the
 * weapons held. A line with nothing to say is left out.
 * @param due true when the day has come: only then the weapons can be handed in
 * @param forms the unit's forms whose map writes one of the men by name (PR 2.15, `formsNaming`)
 * @param open the functions that are open; all of them by default
 * @see test/pr21-leave-view.test.ts
 */
export function impactRows(
  i: LeaveImpact,
  d: Pick<LeaveDraft, 'on' | 'at'>,
  today: ISODate,
  due: boolean,
  forms: string[] = [],
  open: ImpactOpen = ALL_OPEN,
): ImpactRow[] {
  const rows: ImpactRow[] = [];
  if (i.seats.length) {
    const t = i.seatsToday;
    const named =
      t
        .slice(0, SEATS_NAMED)
        .map((x) => x.label)
        .join(', ') + (t.length > SEATS_NAMED ? ' …' : '');
    rows.push({
      key: 'seats',
      label: 'Θέσεις που αδειάζουν από ' + dm(d.on > today ? d.on : today) + (hhmm(d.at) ? ' ' + hhmm(d.at) : ''),
      value: i.seats.length + (t.length ? ' (σήμερα ' + t.length + ': ' + named + ')' : ''),
      warn: t.length > 0,
    });
  }
  const exits = i.exits.drop.length + i.exits.trim.length;
  if (exits) rows.push({ key: 'exits', label: 'Έξοδοι που φεύγουν', value: String(exits) });
  if (i.heldCount)
    rows.push({
      key: 'held',
      label: 'Χρεωμένα όπλα και υλικά',
      value: i.heldCount + (due ? '' : ' · μένουν χρεωμένα ως τις ' + dm(d.on)),
      warn: true,
    });
  if (forms.length)
    rows.push({ key: 'forms', label: 'Έντυπα της μονάδας με το όνομά τους', value: forms.join(', '), warn: true });
  const closed = { seats: !open.guard, exits: !open.outs, held: !open.weapons, forms: false };
  return rows.filter((r) => !closed[r.key]);
}

/** The message after the save (the toast has «Δες τις» and «Αναίρεση» next to it). */
export function leaveToast(n: number, on: ISODate, today: ISODate, seats: number): string {
  return (
    n +
    (n === 1 ? ' στρατιώτης' : ' στρατιώτες') +
    (on <= today ? ' βγήκαν εκτός δύναμης' : ' βγαίνουν εκτός δύναμης στις ' + dm(on)) +
    (seats ? ' · αδειάσανε ' + seats + (seats === 1 ? ' θέση' : ' θέσεις') : '')
  );
}
