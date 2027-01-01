// The rows, groups and words of «Ρυθμίσεις › Λειτουργίες».
//
// Purpose: `FN_COLUMNS` (the groups of the side menu in two columns), `fnName`, `switchChange` (what one switch does:
//   save at once or ask first), `setupChange` and `askChange` (the answer of the question of «Στρατιώτες»).
// Does NOT: decide what a closed function takes away (shared/lib/functions.ts) or draw anything.
// Owner layer: renderer/pages/settings. Why: one press = one `setSettings` with its undo text, tested without React.
// Covering test: test/closed-settings.test.ts.
import { HK } from '../../../../shared/unit';
import {
  closesWith,
  fnNext,
  fnsNext,
  setupHide,
  setupOf,
  type Fn,
  type Setup,
  type CloseAsk,
} from '../../../shared/lib/functions';
import { SCREEN_TABLE, isShown } from '../../../shared/lib/shown';
import type { Settings } from '../../../../core/model/settings';

type Hide = Pick<Settings, 'hide'>;

/** A group of the page: its heading and its functions. */
export interface FnGroup {
  head: string;
  fns: readonly Fn[];
}

/** The two columns of the page: the groups and the order of the side menu. */
export const FN_COLUMNS: readonly (readonly FnGroup[])[] = [
  [
    { head: 'Ημέρα', fns: ['home', 'guard', 'outs', 'strength', 'hkai'] },
    { head: 'Άνθρωποι', fns: ['people', 'cadre', 'rooms'] },
    { head: 'Βοήθεια', fns: ['guide', 'history', 'diag'] },
  ],
  [
    { head: 'Καταστάσεις', fns: ['records.med', 'records.pun', 'records.leave', 'records.req', 'records.kin', 'ends'] },
    { head: 'Χαρτιά και υλικό', fns: ['reports', 'analyses', 'hd', 'weapons', 'vehicles', 'exchange'] },
    { head: 'Σημειώσεις και ρυθμίσεις', fns: ['notes', 'templates'] },
  ],
];

/** The name of a function as the menu writes it («ΗΚΑΛ» in a Λόχος). */
export function fnName(fn: Fn): string {
  if (fn === 'hkai') return HK();
  const [view, tab] = fn.split('.') as [string, string?];
  const row = SCREEN_TABLE.find((x) => x[0] === view);
  return (tab === undefined ? row?.[1] : row?.[3].find((t) => t[0] === tab)?.[1]) ?? fn;
}

/** A change to save: the new `settings.hide` and the text of the history line and the undo toast. */
export interface HideChange {
  hide: string[];
  text: string;
}

/**
 * What one switch or tab box does. Closing «Στρατιώτες» (also by its last tab) asks first when there is something to ask.
 * @param id - `weapons`, `records.med` or `guard.who`
 * @param what - «οθόνης «Οπλισμός»»
 */
export function switchChange(st: Hide, id: Fn, hidden: boolean, what: string): HideChange | { ask: CloseAsk } {
  const hide = fnNext(st, id, hidden);
  const ask = isShown(st, 'people') && !isShown({ hide }, 'people') ? closesWith(st, 'people') : null;
  return ask ? { ask } : { hide, text: (hidden ? 'κλείσιμο ' : 'άνοιγμα ') + what };
}

/** A press on a set-up; null when the app already is that set-up. */
export function setupChange(st: Hide, s: Setup): HideChange | null {
  return setupOf(st) === s.id ? null : { hide: setupHide(s.id), text: 'η εφαρμογή για «' + s.label + '»' };
}

/** The button of the question: «Στρατιώτες» and the ticked functions close in one change. */
export const askChange = (st: Hide, ticked: readonly Fn[]): HideChange => ({
  hide: fnsNext(st, ['people', ...ticked], true),
  text: 'κλείσιμο ' + ['people', ...ticked].map((f) => '«' + fnName(f) + '»').join(', '),
});

/** «Κλείσε τους Στρατιώτες» or «Κλείσε 4 λειτουργίες». */
export const askButton = (ticked: readonly Fn[]): string =>
  ticked.length ? 'Κλείσε ' + (ticked.length + 1) + ' λειτουργίες' : 'Κλείσε τους Στρατιώτες';

/** «Σήμερα, Δύναμη και Λήξεις». */
export function fnList(fns: readonly Fn[]): string {
  const names = fns.map(fnName);
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' και ' + names[names.length - 1];
}
