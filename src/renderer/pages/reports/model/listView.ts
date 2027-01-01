// Έντυπα: the words of the list. A saved form in one sentence, when it last came out, a file the user brought, a
// row of the «Ιστορικό», and which tab the route asks for.
// Purpose: `tabOf`, `formWords`, `lastWords`, `tplWords`, `histWhen`, `histSay`, `ListTab`.
// Does NOT: hold rules of the forms (core/reports gives `pickText`; model/text.ts gives `outWords`), read the store or
//   draw anything.
// Owner layer: renderer/pages/reports. Why: the list was a table with four columns; a row now says the form in words
//   (Έντυπα redesign, plan section 5, UX v2 rule R12: a setting shows its value).
// Covering test: test/reports-list-view.test.ts.
import type { RepHistEntry } from '../../../../shared/api';
import { DOW_FULL, addDays, dm, weekday, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import type { Settings } from '../../../../core/model/settings';
import { dailyOk, pickText, rowsSay, type RepTpl, type Report } from '../../../../shared/reports';
import { hasVals, noPeople } from '../../../../shared/values';
import { ANA_TITLE, tableWord } from './anaWords';
import { fitStatus, formShown } from './repShown';
import { fileName, outWords } from './text';

/** The tabs of the list: the papers of the day, the saved forms, the Excel files the user brought. */
export type ListTab = 'day' | 'ready' | 'tpls';

/**
 * The tab the route param `repTab` asks for. No param = the first tab, «Τα χαρτιά της μέρας»; `ready` and `tpls` are
 * the two tabs the screen always had.
 * @decision Michael 5/12 (Έντυπα redesign, D6): the first tab is «Τα χαρτιά της μέρας».
 */
export const tabOf = (param?: string): ListTab => (param === 'ready' || param === 'tpls' ? param : 'day');

// «και 1 πίνακας με αριθμούς», «και 2 πίνακες ακόμα: ΣΤΕΛΕΧΗ, καταστάσεις»
function tablesWords(r: Report): string[] {
  const vals = r.vals?.length && hasVals(r) ? r.vals.length : 0;
  const more = r.more || [];
  return [
    vals ? (vals === 1 ? '1 πίνακας με αριθμούς' : vals + ' πίνακες με αριθμούς') : '',
    more.length
      ? (more.length === 1 ? '1 πίνακας ακόμα: ' : more.length + ' πίνακες ακόμα: ') +
        more.map((t) => t.title || (t.ana ? ANA_TITLE.replace('Π', 'π') : tableWord(t.kind, undefined, t.rec).toLowerCase())).join(', ')
      : '',
  ].filter(Boolean);
}

/**
 * A saved form in one sentence: who is in it, its other tables, the file it fills and where it goes.
 * «Όλοι οι στρατιώτες · νέο αρχείο Excel · για αύριο».
 */
export function formWords(r: Report, state: Pick<AppState, 'settings'>, tpls: RepTpl[]): string {
  // a «Καταστάσεις» form with the usual groups names only the open ones
  const said = fitStatus(state.settings, r);
  const tpl = tpls.find((t) => t.id === r.tpl);
  const who = noPeople(r) ? 'Χωρίς πίνακα ατόμων' : pickText(said, state);
  return [
    [who, ...tablesWords(r)].join(', '),
    !tpl ? 'το Excel του δεν υπάρχει πια' : tpl.built ? '' : 'στο Excel «' + tpl.name + '»',
    outWords(r),
    r.day === 'tomorrow' ? 'για αύριο' : r.day === 'ask' ? 'ρωτά τη μέρα' : '',
    r.daily && dailyOk(r) ? 'βγαίνει και από «Τα χαρτιά της μέρας»' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * When a form last came out, as a sentence. `at` is «2026-10-19 09:12» (the answer of `repLast`), `today` an ISODate.
 * «Βγήκε τελευταία φορά σήμερα 09:12», «… χθες 18/10 09:12», «… στις 02/10 09:12», or «Δεν έχει βγει ακόμα».
 */
export function lastWords(at: string | undefined, today: ISODate): string {
  if (!at) return 'Δεν έχει βγει ακόμα';
  const [day, time] = at.split(' ');
  const when = day === today ? 'σήμερα' : day === addDays(today, -1) ? 'χθες ' + dm(day) : 'στις ' + dm(day);
  return 'Βγήκε τελευταία φορά ' + when + (time ? ' ' + time : '');
}

/** The files of the tab «Τα Excel που έφερα»: only the ones the user brought, not the ones the app made for a form (P-141 a). */
export const broughtTpls = (tpls: RepTpl[]): RepTpl[] => tpls.filter((t) => !t.built);

/** A file of the tab «Τα Excel που έφερα» in one sentence: where it came from and the forms that use it. */
export function tplWords(t: RepTpl, used: Report[], st: Pick<Settings, 'hide'> = {}): string {
  const from = t.built ? 'Το έφτιαξε η εφαρμογή για ένα έντυπό σου' : 'Το έφερες εσύ';
  const named = used.filter((r) => formShown(st, r));
  const by =
    used.length === 0
      ? 'δεν το χρησιμοποιεί ακόμα κανένα έντυπο'
      : !named.length
        ? 'το χρησιμοποιεί κι άλλο έντυπο'
        : used.length === 1
          ? 'το χρησιμοποιεί το έντυπο «' + used[0].name + '»'
          : named.length === used.length
            ? 'το χρησιμοποιούν ' + used.length + ' έντυπα: ' + used.map((r) => r.name).join(', ')
            : 'το χρησιμοποιούν ' + used.length + ' έντυπα, ανάμεσά τους: ' + named.map((r) => r.name).join(', ');
  return from + ' · ' + by;
}

/** The head of a row of the «Ιστορικό»: «Σάββατο 28/11 · 09:12» (`at` is «2026-11-28 09:12»). */
export function histWhen(at: string): string {
  const [day, time] = at.split(' ');
  return DOW_FULL[weekday(day)] + ' ' + dm(day) + (time ? ' · ' + time : '');
}

/** The sentence of a row of the «Ιστορικό»: how many, for which day, the file and its sheets. */
export function histSay(h: RepHistEntry, r: Pick<Report, 'kind'> & Pick<Partial<Report>, 'ana'>): string {
  const sheets = h.sheets?.length ? (h.sheets.length > 1 ? h.sheets.length + ' φύλλα' : 'φύλλο ' + h.sheets[0]) : '';
  return [
    rowsSay(r, h.n),
    'για ' + dm(h.date),
    'αρχείο «' + fileName(h.file) + '»',
    sheets,
    h.exists ? '' : 'το αρχείο δεν υπάρχει πια',
  ]
    .filter(Boolean)
    .join(' · ');
}
