// The toasts of the seat actions that are long enough to deserve their own function: «Ανταλλαγή» and the auto-fill.
// Purpose: `swapText` (text of the swap toast) and `autofillDay` (the plain «Συμπλήρωσε αυτόματα» action).
// Does NOT: hold state or hooks (model/useGuardActions.ts calls these) or change a command: `{ t: 'autofill', date, rooms? }`.
// Owner layer: renderer/pages/guard. Why: split from useGuardActions to keep it under 80 lines (Phase 6); same texts.
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { dm } from '../../../../shared/dates';
import { postTxt, type AppState, type Person, type Settings } from '../../../../shared/domain';
import { freshLine, freshSeats } from '../../../../core/duty/noDutyYet';
import { postsOf, postsOn } from '../../../../shared/rules';
import { dropWeaponWarns, fillToast, labelMap } from '../../../entities/fill-warn';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { rkShort } from '../../../entities/person';
import { openNewAvgRule } from './ruleLink';
import type { GuardBase } from './useGuardBase';

/**
 * The toast text of a swap of two seats.
 * @param settings the settings (the seats come from them)
 * @param pm the soldiers by id
 * @param a seat key of the first seat
 * @param c seat key of the second seat
 * @param pa id of the soldier who was in `a`
 * @param pb id of the soldier who was in `c`
 */
export const swapText = (
  settings: Settings,
  date: ISODate,
  pm: Map<number, Person>,
  a: string,
  c: string,
  pa: number,
  pb: number,
): string =>
  'Ανταλλαγή: ' +
  rkShort(pm.get(pb)!) +
  ' σε ' +
  postTxt(postsOn(settings, date).find((q) => q.k === a)!) +
  ', ' +
  rkShort(pm.get(pa)!) +
  ' σε ' +
  postTxt(postsOn(settings, date).find((q) => q.k === c)!);

/** What an auto-fill toast needs to show the «Χωρίς άλλη επιλογή» lines: the state before and the text of the command. */
export interface FillWarnCtx {
  state: AppState;
  /** The text of the last command (the store keeps it, see `StoreValue.lastText`). */
  lastText?: () => string;
  /** Opens the dialog «Κανόνες» (the link of the line «N από M θέσεις πήγαν σε άτομα χωρίς υπηρεσία ακόμα»). */
  setRules?: (open: boolean) => void;
}

/**
 * The toast fields of an auto-fill that may have «Χωρίς άλλη επιλογή» lines: yellow with the lines, else `{ text }`.
 * @param plain the text of the plain green toast
 * @param before the state before the command
 * @param after the state the command returned
 * @param dates the days that were filled (the count of new seats is read from them)
 * @param cmdText the text of the command
 */
export function fillWarnToast(
  plain: string,
  before: AppState,
  after: AppState,
  dates: ISODate[],
  cmdText: string,
  setRules?: (open: boolean) => void,
) {
  const seats = (s: AppState, d: ISODate) => Object.values(s.guards[d] || {}).filter(Boolean).length;
  const filled = dates.reduce((a, d) => a + seats(after, d) - seats(before, d), 0);
  // P-261: how many seats went to men with no duty yet, and the way to the rule that starts them from the average
  const fresh = freshLine(freshSeats(before, after, dates));
  const text = plain + (fresh ? ' ' + fresh + '.' : '');
  const link = fresh && setRules ? [{ label: 'Κανόνες', fn: () => openNewAvgRule(setRules) }] : [];
  const said = dutyShows(before.settings).weapons ? cmdText : dropWeaponWarns(cmdText);
  return { ...fillToast(text, said, filled, labelMap(postsOf(before.settings))), link };
}

/**
 * «Συμπλήρωσε αυτόματα»: fills the day (only from the rooms picked in «Θάλαμοι…», then forgets them) and says how many
 * seats stayed empty.
 * @param asked gets the new state (or null) at once, for the «Μετρά για 1» question (main #414)
 * @param warn the state before and the text of the command, for the «Χωρίς άλλη επιλογή» lines (main #561)
 * @returns the async action for the button
 */
export const autofillDay =
  (
    run: GuardBase['run'],
    toast: GuardBase['toast'],
    undoMark: GuardBase['undoMark'],
    date: ISODate,
    fr: GuardBase['fr'],
    asked: (ns: Awaited<ReturnType<GuardBase['run']>>) => void,
    warn: FillWarnCtx,
  ) =>
  async () => {
    const ns = await run({ t: 'autofill', date, ...fr.arg }, false);
    const cmdText = warn.lastText?.() || '';
    asked(ns); // «Μετρά για 1»: who got a 2nd duty on the day
    // biome-ignore lint/complexity/useOptionalChain: kept as it was: the same expression, not rewritten
    const left = ns ? postsOn(ns.settings, date).filter((x) => !(ns.guards[date] || {})[x.k]).length : 0;
    if (ns) {
      fr.reset();
      const plain = left
        ? 'Συμπληρώθηκαν όσες θέσεις γινόταν' +
          fr.from +
          '. ' +
          left +
          (left === 1 ? ' έμεινε κενή' : ' έμειναν κενές') +
          ' γιατί κανείς' +
          (fr.onlyRooms.length ? ' από αυτούς τους θαλάμους' : '') +
          ' δεν επιτρέπεται εκεί με τους κανόνες.'
        : 'Συμπληρώθηκαν οι κενές θέσεις' + fr.from + ' με τη σειρά δικαιοσύνης, τηρώντας όλους τους κανόνες';
      const t = fillWarnToast(plain, warn.state, ns, [date], cmdText, warn.setRules);
      toast({ ...t, actions: [undoMark(), ...t.link] });
    }
  };

/**
 * «Συμπλήρωση ΠΣΚ»: fills the empty seats of Friday–Sunday one day after the other and says so; with «Χωρίς άλλη
 * επιλογή» lines the toast is yellow and shows them.
 * @param G the fields of the screen it reads (`run`, `once`, `fr`, `toast`, `undoMark`, `state`, `lastText`)
 * @param psk the three days
 * @param empty the days of `psk` that have an empty seat
 */
export async function fillWeekend(
  G: Pick<GuardBase, 'run' | 'once' | 'fr' | 'toast' | 'undoMark' | 'state' | 'lastText' | 'setRules'>,
  psk: ISODate[],
  empty: ISODate[],
) {
  const { run, once, fr, toast, undoMark, state, lastText, setRules } = G;
  const ns = await run({ t: 'autofillRange', dates: empty, ...fr.arg }, false);
  const cmdText = lastText?.() || '';
  once.ask(state, ns, psk);
  if (!ns) return;
  fr.reset();
  const plain =
    'Συμπληρώθηκε το ΠΣΚ ' +
    dm(psk[0]) +
    '–' +
    dm(psk[2]) +
    fr.from +
    ', μία μέρα μετά την άλλη, με τους κανόνες και ανάμεσά τους.';
  const t = fillWarnToast(plain, state, ns, psk, cmdText, setRules);
  toast({ ...t, actions: [undoMark(), ...t.link] });
}

/** PR 2.19 (Q7, P-205): why a second duty on one day in a training centre needs a written reason. */
export const TWO_RULE_TXT =
  'Σε αυτή τη μονάδα δεν επιτρέπονται δύο υπηρεσίες την ίδια μέρα. Γράψε αιτία για να μπει και στις δύο.';
