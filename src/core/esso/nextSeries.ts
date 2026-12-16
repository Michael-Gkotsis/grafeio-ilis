// The series the wizard «Νέα ΕΣΣΟ» offers: the running one, and the next ones (the app proposes 4, the list adds more).
//
// Purpose: `nextSeries` (the next n series from today) and `essoChoices` (the groups «ΤΩΡΙΝΗ» and «ΕΠΟΜΕΝΕΣ» of the choice,
//   from the proposals plus the items of Λίστες › ΕΣΣΟ, with no duplicates and with the hidden ones out).
// Does NOT: save anything or write a list item (the proposals exist only at read time, like the derived rows of
//   `fieldLists.ts`); it never changes how a series is stored: the choice is still `{ s, y }`.
// Owner layer: core/esso (pure: no fs, no Electron, no React).
// Why: PB.4a (Michael 15/12, Q «the app proposes the next 4 itself; you can add or hide one in Λίστες › ΕΣΣΟ, like the ranks»).
// @decision Michael 15/12: the ΕΣΣΟ list fills itself with the next 4 series from today.
// @see test/pb4-esso-wizard.test.ts
import type { ISODate } from '../lib/dates';
import { fieldOptions } from '../people/fieldLists';
import { itemKey, type UserLists } from '../people/ranks';
import type { AppState } from '../model/state';
import { ESSO_SERIES, essoPersonTxt, nextEsso, parseEsso, type Esso } from './esso';

/** How many series the app proposes after the running one. */
export const PROPOSED = 4;

/** A number that grows with time: year x 4 + the place of the series. */
export const essoOrder = (e: Esso): number => e.y * 4 + ESSO_SERIES.indexOf(e.s);

/**
 * The next `n` series after `from`: Α΄ Β΄ Γ΄ Δ΄ of a year, then Α΄ of the next year.
 * @param from - the running series, or null (the first one then comes from the month of `today`)
 * @param today - ISODate, local app time
 * @param n - how many (default 4)
 */
export function nextSeries(from: Esso | null, today: ISODate, n = PROPOSED): Esso[] {
  const out: Esso[] = [];
  let e = nextEsso(from, today);
  for (let i = 0; i < n; i++) {
    out.push({ s: e.s, y: e.y });
    e = nextEsso(e, today);
  }
  return out;
}

/** What the step «ΕΣΣΟ» draws: the running series (when there is one), the later ones, and the one chosen at the start. */
export interface EssoChoices {
  now: Esso | null;
  /** Oldest first; the first is the proposal the wizard opens on. */
  next: Esso[];
}

/**
 * The choice of the step «ΕΣΣΟ».
 * @param state - the app state (the list items and the values the people have are read, nothing is written)
 * @param cur - the running series
 * @param today - ISODate, local app time
 * @returns `now` = `cur`; `next` = the proposals and the parsed items of the list «ΕΣΣΟ» that come after `cur`, no series
 *   twice, a hidden item (Λίστες › ΕΣΣΟ › Απόκρυψη) out; an item that is not a series («2026 Γ΄») is skipped
 */
export function essoChoices(
  state: Pick<AppState, 'people' | 'settings' | 'cadreList'>,
  cur: Esso | null,
  today: ISODate,
): EssoChoices {
  const lists: UserLists | undefined = state.settings.lists;
  const hidden = new Set((lists?.essos?.hide || []).map(itemKey));
  const proposed = nextSeries(cur, today).filter((e) => !hidden.has(itemKey(essoPersonTxt(e))));
  const listed = fieldOptions(state, 'essos', lists)
    .map(parseEsso)
    .filter((e): e is Esso => !!e);
  const byOrder = new Map<number, Esso>();
  for (const e of [...proposed, ...listed]) byOrder.set(essoOrder(e), { s: e.s, y: e.y });
  const floor = cur ? essoOrder(cur) : -Infinity;
  const next = [...byOrder.values()].filter((e) => essoOrder(e) > floor).sort((a, b) => essoOrder(a) - essoOrder(b));
  return { now: cur ? { ...cur } : null, next };
}

/** The series the wizard opens on: the first of `next`, else the plain next one (every proposal hidden). */
export const firstChoice = (c: EssoChoices, today: ISODate): Esso => c.next[0] ?? nextEsso(c.now, today);
