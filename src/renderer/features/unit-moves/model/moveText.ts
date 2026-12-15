// The texts of the moves of strength (unit mode): reasons, one line per move, and what a move will do.
// Purpose: `WHY_LBL` (the labels of the base reasons), `moveTxt` (one line of the history), `moveInfo` and `stayInfo`
//   (the note under the form), `moveToast`.
// Does NOT: apply a move (core/commands/handlers/unitMoves.ts) or show anything.
// Owner layer: renderer/features/unit-moves. Why: the dialog and the history show the same lines.
// Covering test: test/unit-moves.test.ts.
import { addDays, dm, dmy, type ISODate } from '../../../../shared/dates';
import type { Move } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { LEAVE_AWAY_NO_COL, moveEffect, type UserLists } from '../../../../shared/ranks';

/** The button labels of the reasons (with accents). */
export const WHY_LBL: Record<string, string> = {
  ΜΕΤΑΘΕΣΗ: 'Μετάθεση',
  ΑΠΟΣΠΑΣΗ: 'Απόσπαση',
  ΑΠΟΛΥΣΗ: 'Απόλυση',
  ΑΛΛΟ: 'Άλλο…',
};
const label = (m: Move) => [m.why, m.where].filter(Boolean).join(' · ');
/** One line of the history: date, reason and place, the return day, and «προγραμματισμένη» while it waits. */
export const moveTxt = (m: Move) =>
  dmy(m.on) +
  (m.dir === 'out' ? ' ' + label(m) + (m.back ? ' (επιστρέφει ' + dmy(m.back) + ')' : '') : ' ξανά σε δύναμη') +
  (m.done ? '' : ' · προγραμματισμένη');

/** What the move will do, for the note under the form. `on`, `back`, `today`: ISODate (`back` may be ''). */
export function moveInfo(dir: 'out' | 'in', on: ISODate, back: string, today: ISODate, aps = false): string {
  if (aps)
    return (
      'Μένει σε δύναμη ως απών, στη στήλη «Αποσπασμένοι σε άλλη μονάδα» της ' +
      HK() +
      ', από ' +
      dm(on) +
      (back ? ' ως ' + dm(addDays(back, -1)) : ' χωρίς λήξη (τη σταματάς από την καρτέλα)') +
      '. Δεν γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ.'
    );
  if (on <= today)
    return dir === 'out'
      ? 'Βγαίνει εκτός δύναμης από τώρα, φεύγει από τις υπηρεσίες από ' +
          'σήμερα' +
          ' και γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ της ' +
          HK() +
          ' της ' +
          dm(on) +
          '.'
      : 'Ξαναμπαίνει σε δύναμη και γράφεται στις 1. ΕΓΓΡΑΦΕΣ της ' + HK() + ' της ' + dm(on) + '.';
  return (
    (dir === 'out'
      ? 'Ως τις ' +
        dm(addDays(on, -1)) +
        ' μένει σε δύναμη όπως τώρα. Στις ' +
        dm(on) +
        ' βγαίνει εκτός δύναμης μόνος του, φεύγει από τις υπηρεσίες από εκείνη τη μέρα και γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ της ' +
        HK() +
        '.'
      : 'Στις ' + dm(on) + ' ξαναμπαίνει σε δύναμη μόνος του και γράφεται στις 1. ΕΓΓΡΑΦΕΣ.') +
    (back && dir === 'out' ? ' Στις ' + dm(back) + ' ξαναμπαίνει.' : '')
  );
}

/**
 * The note of a move whose reason keeps the soldier in the strength (main #428): from when, up to when, and what the
 * reason does (`effect`, core `moveEffect`). `back` may be ''.
 * @decision Michael 1/12
 */
export const stayInfo = (on: ISODate, back: string, effect: string) =>
  'Μένει σε δύναμη από ' +
  dm(on) +
  (back ? ' ως ' + dm(addDays(back, -1)) : ' χωρίς λήξη (τη σταματάς με «Ξαναμπαίνει στη δύναμη»)') +
  '. ' +
  effect +
  '.';
/** The note of the return from such a move: its status ends the day before. */
export const stayBackInfo = (why: string) =>
  'Η κατάσταση «' + why + '» τελειώνει την προηγούμενη μέρα και ο στρατιώτης γυρνά κανονικά.';

/** What the dialog knows when it writes the note under the form. */
export interface MoveNoteIn {
  dir: 'out' | 'in';
  on: ISODate;
  back: string;
  today: ISODate;
  aps: boolean;
  /** the reason keeps him in the strength (main #428) */
  stays: boolean;
  reason: string;
  /** the reason is written now under «Άλλο…» and is not in the list yet: it counts like a new reason («Απών, πουθενά») */
  fresh: boolean;
  lists: UserLists | undefined;
  /** the open move that kept him in the strength, when there is one */
  stay?: Move;
}
/** The note under the form: a reason that stays, the return from one, or the plain move (`moveInfo`). */
export function moveNote(a: MoveNoteIn): string {
  if (a.stays) {
    const lists = a.fresh ? { moveWhys: { add: [{ name: a.reason, col: LEAVE_AWAY_NO_COL }] } } : a.lists;
    return stayInfo(a.on, a.back, moveEffect(a.reason, lists, HK()));
  }
  if (a.dir === 'in' && a.stay) return stayBackInfo(a.stay.why);
  return moveInfo(a.dir, a.on, a.back, a.today, a.aps);
}

/**
 * The toast after a saved move, after the short name (`aps`: a secondment, the person stays in the strength; `stays`:
 * the reason of a move that keeps him in the strength, main #428).
 */
export const moveToast = (dir: 'out' | 'in', on: ISODate, today: ISODate, aps = false, stays = '') =>
  dir === 'out' && stays
    ? on <= today
      ? ': μένει σε δύναμη, ' + stays
      : ': ' + stays + ' από ' + dm(on)
    : dir === 'out'
      ? aps
        ? on <= today
          ? ': σε απόσπαση'
          : ': φεύγει σε απόσπαση στις ' + dm(on)
        : on <= today
          ? ': εκτός δύναμης'
          : ': φεύγει στις ' + dm(on)
      : on <= today
        ? ': ξανά σε δύναμη'
        : ': ξαναμπαίνει στις ' + dm(on);
