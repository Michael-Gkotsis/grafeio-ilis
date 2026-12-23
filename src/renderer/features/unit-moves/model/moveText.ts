// The texts of the moves of strength (unit mode): reasons, one line per move, and what a move will do.
// Purpose: `WHY_LBL` (the labels of the base reasons), `moveTxt` (one line of the history), `moveInfo` and `stayInfo`
//   (the note under the form), `moveToast`.
// Does NOT: apply a move (core/commands/handlers/unitMoves.ts) or show anything.
// Owner layer: renderer/features/unit-moves. Why: the dialog and the history show the same lines.
// Covering test: test/unit-moves.test.ts.
import { addDays, dm, dmy, type ISODate } from '../../../../shared/dates';
import type { Move } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import {
  LEAVE_AWAY_NO_COL,
  LEAVE_NO_COL,
  MOVE_OUT,
  moveChoice,
  moveCode,
  moveEffect,
  type UserLists,
} from '../../../../shared/ranks';
import { joinWords } from '../../../shared/lib/joinWords';

/** The button labels of the reasons (with accents). */
export const WHY_LBL: Record<string, string> = {
  ΜΕΤΑΘΕΣΗ: 'Μετάθεση',
  ΑΠΟΣΠΑΣΗ: 'Απόσπαση',
  ΔΙΑΘΕΣΗ: 'Διάθεση',
  ΑΠΟΛΥΣΗ: 'Απόλυση',
  ΑΛΛΟ: 'Άλλο…',
};
const label = (m: Move) => [m.why, m.where].filter(Boolean).join(' · ');
/** One line of the history: date, reason and place, the return day, and «προγραμματισμένη» while it waits. */
export const moveTxt = (m: Move) =>
  dmy(m.on) +
  (m.dir === 'out' ? ' ' + label(m) + (m.back ? ' (επιστρέφει ' + dmy(m.back) + ')' : '') : ' ξανά σε δύναμη') +
  (m.done ? '' : ' · προγραμματισμένη');

/** The functions the notes may speak about; a closed one loses its words. */
export interface MoveOpen {
  hkai: boolean;
  guard: boolean;
  outs: boolean;
}

const ALL_OPEN: MoveOpen = { hkai: true, guard: true, outs: true };

/** The note of a move that takes effect now. */
function nowInfo(dir: 'out' | 'in', on: ISODate, open: MoveOpen): string {
  if (dir === 'in')
    return (
      'Ξαναμπαίνει σε δύναμη' + (open.hkai ? ' και γράφεται στις 1. ΕΓΓΡΑΦΕΣ της ' + HK() + ' της ' + dm(on) : '') + '.'
    );
  const does = [
    'Βγαίνει εκτός δύναμης από τώρα',
    open.guard && 'φεύγει από τις υπηρεσίες από σήμερα',
    open.hkai && 'γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ της ' + HK() + ' της ' + dm(on),
  ];
  return joinWords(does, 'και') + '.';
}

/** The note of a move on a later day. */
function laterInfo(dir: 'out' | 'in', on: ISODate, back: string, open: MoveOpen): string {
  if (dir === 'in')
    return (
      'Στις ' + dm(on) + ' ξαναμπαίνει σε δύναμη μόνος του' + (open.hkai ? ' και γράφεται στις 1. ΕΓΓΡΑΦΕΣ' : '') + '.'
    );
  const does = [
    'βγαίνει εκτός δύναμης μόνος του',
    open.guard && 'φεύγει από τις υπηρεσίες από εκείνη τη μέρα',
    open.hkai && 'γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ της ' + HK(),
  ];
  return (
    'Ως τις ' +
    dm(addDays(on, -1)) +
    ' μένει σε δύναμη όπως τώρα. Στις ' +
    dm(on) +
    ' ' +
    joinWords(does, 'και') +
    '.' +
    (back ? ' Στις ' + dm(back) + ' ξαναμπαίνει.' : '')
  );
}

/**
 * What the move will do, for the note under the form. `on`, `back`, `today`: ISODate (`back` may be '').
 * `open`: the functions that are open; all of them by default.
 */
export function moveInfo(
  dir: 'out' | 'in',
  on: ISODate,
  back: string,
  today: ISODate,
  aps = false,
  open: MoveOpen = ALL_OPEN,
): string {
  if (aps)
    return (
      'Μένει σε δύναμη ως απών' +
      (open.hkai ? ', στη στήλη «Αποσπασμένοι σε άλλη μονάδα» της ' + HK() : '') +
      ', από ' +
      dm(on) +
      (back ? ' ως ' + dm(addDays(back, -1)) : ' χωρίς λήξη (τη σταματάς από την καρτέλα)') +
      (open.hkai ? '. Δεν γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ.' : '.')
    );
  return on <= today ? nowInfo(dir, on, open) : laterInfo(dir, on, back, open);
}

/** `moveEffect` (core) with the words of the open functions only. */
function openEffect(reason: string, lists: UserLists | undefined, open: MoveOpen): string {
  const full = moveEffect(reason, lists, HK());
  if (open.hkai && open.guard && open.outs) return full;
  const [head] = full.split(' · ');
  const choice = moveChoice(reason, lists);
  const code = open.guard ? moveCode(reason, lists) : '';
  if (choice === MOVE_OUT) return (open.hkai ? head : 'Εκτός δύναμης') + (code ? ' · κωδικός ' + code : '');
  const short = 'Μένει σε δύναμη, ' + (choice === LEAVE_NO_COL ? 'παρών' : 'ως απών');
  const without = joinWords([open.guard && 'υπηρεσίες', open.outs && 'έξοδο'], 'και');
  return (open.hkai ? head : short) + (without ? ' · χωρίς ' + without : '') + (code ? ' · κωδικός ' + code : '');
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
  /** the functions that are open; all of them by default */
  open?: MoveOpen;
}
/** The note under the form: a reason that stays, the return from one, or the plain move (`moveInfo`). */
export function moveNote(a: MoveNoteIn): string {
  if (a.stays) {
    const lists = a.fresh ? { moveWhys: { add: [{ name: a.reason, col: LEAVE_AWAY_NO_COL }] } } : a.lists;
    return stayInfo(a.on, a.back, openEffect(a.reason, lists, a.open ?? ALL_OPEN));
  }
  if (a.dir === 'in' && a.stay) return stayBackInfo(a.stay.why);
  return moveInfo(a.dir, a.on, a.back, a.today, a.aps, a.open);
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
