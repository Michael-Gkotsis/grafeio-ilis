// The finished lines of «Οι δουλειές της μέρας» and the words of the card head.
// Purpose: `todayDone` lists what is already done today (the ΦΡΟΥΡΑ of tomorrow went out, the USB copy is fresh) and
//   `wantsYouText` is the count in the head of the card (UX v2 step 2, plan sections 8 and 10).
// Does NOT: decide what is open (that is `todayTasks` in view.ts), read the store or draw anything.
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit and these lines are new.
// Covering test: test/today-page-view.test.ts.
import type { AppState } from '../../../../shared/domain';
import { dm, dow, type ISODate } from '../../../../shared/dates';
import { usbAge } from '../../../../shared/reminders';
import type { Nav } from '../../../shared/model';
import { stampText, type PaperRec } from '../../../../core/forms/paperState';
import { isShown } from '../../../shared/lib/shown';
import type { JobKind } from '../../../shared/lib/todayWidgets';

/** A line that is done: the title, one sentence, and a quiet link to see it again. */
export interface TodayDone {
  key: string;
  /** As `TodayTask.kind`: a kind that is off shows no done line either. */
  kind: JobKind;
  title: string;
  sub: string;
  btn: string;
  fn: () => void;
}

/** What {@link todayDone} reads. */
export interface TodayDoneInput {
  state: AppState;
  today: ISODate;
  tomorrow: ISODate;
  /** The day of the last USB copy («ΕΕΕΕ-ΜΜ-ΗΗ»), or nothing when there never was one. */
  lastUsb?: string;
  /** True when the USB copy is due (then it is an open task, not a done line). */
  usbIsDue: boolean;
  nav: Nav;
  usb: () => void;
  /** The made duty paper of `tomorrow` that is not old (`donePaper`); nothing = no «Έγινε» line. */
  paper?: PaperRec;
}

/**
 * The lines that are done today: the paper of the ΦΡΟΥΡΑ of tomorrow went out (its made file, `donePaper`), and a USB copy that is
 * not due yet.
 * @param a - state, days, the last USB copy and the two actions
 */
export function todayDone(a: TodayDoneInput): TodayDone[] {
  const { state, tomorrow, lastUsb, usbIsDue, nav, usb, today, paper } = a;
  const out: TodayDone[] = [];
  if (paper && isShown(state.settings, 'guard'))
    out.push({
      key: 'frouraDone',
      kind: 'seats',
      title: 'Υπηρεσίες αύριο, ' + dow(tomorrow) + ' ' + dm(tomorrow),
      sub:
        'Το χαρτί ' +
        (paper.printedAt
          ? 'τυπώθηκε στις ' + stampText(paper.printedDay, paper.printedAt, today)
          : 'βγήκε στις ' + stampText(paper.madeDay, paper.at, today)) +
        (paper.by ? ' · ' + paper.by : ''),
      btn: 'Δες ξανά',
      fn: () => nav.go('guard', { guardDate: tomorrow }),
    });
  if (lastUsb && !usbIsDue) {
    const n = usbAge(lastUsb, today);
    out.push({
      key: 'usbDone',
      kind: 'usb',
      title: 'Αντίγραφο ασφαλείας σε USB',
      sub: 'Έγινε ' + (n === 0 ? 'σήμερα' : n === 1 ? 'χθες' : 'πριν ' + n + ' μέρες'),
      btn: 'Κάνε τώρα',
      fn: usb,
    });
  }
  return out;
}

/** The quiet word of the USB row in the menu: «πριν 3 μέρες», «σήμερα», or «δεν έχει παρθεί ποτέ». */
export function usbWhen(lastUsb: string | null | undefined, today: ISODate): string {
  const n = lastUsb ? usbAge(lastUsb, today) : null;
  return n == null ? 'δεν έχει παρθεί ποτέ' : n === 0 ? 'σήμερα' : n === 1 ? 'χθες' : 'πριν ' + n + ' μέρες';
}

/** «Έγιναν 4 ▾» (one: «Έγινε 1 ▾»): the line that folds the done jobs. */
export const doneTitle = (n: number): string => (n === 1 ? 'Έγινε 1 ▾' : 'Έγιναν ' + n + ' ▾');

/** «3 θέλουν εσένα», «1 θέλει εσένα» or «όλα εντάξει»; `done` adds «, 2 έγιναν». */
export function wantsYouText(open: number, done: number): string {
  const head = open === 0 ? 'όλα εντάξει' : open + (open === 1 ? ' θέλει εσένα' : ' θέλουν εσένα');
  return head + (done ? ', ' + done + (done === 1 ? ' έγινε' : ' έγιναν') : '');
}
