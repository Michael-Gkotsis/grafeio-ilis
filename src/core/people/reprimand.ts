// «Επίπληξη»: the penalty that is only a record.
//
// Purpose: `punKindsOf` (the penalty kinds a window offers), `isReprimand` (is this penalty only a record?), `noReprimands`
//   (the statuses without them, cached) and the same for the στελέχη: `isCadreReprimand`, `liveCadreAbs`.
// Does NOT: decide what is shown: the card, the list «Ποινές» and «4. ΠΟΙΝΕΣ» read all the statuses.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: with a reprimand a man goes out, does duties and counts as present as if it did not exist; one test here, read by
//   `noNotes` (kinds.ts), keeps every rule and count in step.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-levels.test.ts.
import type { CadreAbs } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import type { Status } from '../model/status';
import { itemKey, listRows } from './ranks';
import { REPRIMAND } from './readyItems';

/** What the windows say under the kind. */
export const REPRIMAND_NOTE = 'Μόνο καταγραφή: δεν μετρά πουθενά.';

const KEY = itemKey(REPRIMAND.name);

/** True for a penalty «Επίπληξη», unless the user has an own penalty kind of that name (that one behaves as any kind). */
export function isReprimand(s: Pick<Status, 'type' | 'kind'>, lists: UserLists | undefined): boolean {
  if (s.type !== 'PUN' || !s.kind || itemKey(s.kind) !== KEY) return false;
  const own = lists?.punKinds?.add?.find((x) => itemKey(x.name) === KEY);
  return !own || !!own.ready;
}

/**
 * The penalty kinds the windows offer: the base ones and the user's own that are not hidden, plus «Επίπληξη» (ready, never
 * stored). `listOf` stays as it was, so lists and Excel drop-downs of a unit with no own kinds do not change.
 */
export const punKindsOf = (lists: UserLists | undefined): string[] =>
  listRows(lists, 'punKinds')
    .filter((x) => !x.hidden)
    .map((x) => x.name);

const cache = new WeakMap<Status[], { k: unknown; out: Status[] }>();

/** The statuses without the reprimands; the same array when there is none. */
export function noReprimands(statuses: Status[], lists: UserLists | undefined): Status[] {
  const k = lists?.punKinds?.add;
  const c = cache.get(statuses);
  if (c && c.k === k) return c.out;
  const kept = statuses.filter((x) => !isReprimand(x, lists));
  const out = kept.length === statuses.length ? statuses : kept;
  cache.set(statuses, { k, out });
  return out;
}

/** The same for a στέλεχος: a status of the column «ΤΙΜΩΡΗΜΕΝΟΙ» with the kind «Επίπληξη». */
export const isCadreReprimand = (a: Pick<CadreAbs, 'pun'>, lists: UserLists | undefined): boolean =>
  !!a.pun?.kind && isReprimand({ type: 'PUN', kind: a.pun.kind }, lists);

const cadreCache = new WeakMap<CadreAbs[], { k: unknown; out: CadreAbs[] }>();

/** The statuses of the στελέχη that count for a day (duties, ΗΚΑΙ, plan); the same array when there is no reprimand. */
export function liveCadreAbs(all: CadreAbs[], lists: UserLists | undefined): CadreAbs[] {
  const k = lists?.punKinds?.add;
  const c = cadreCache.get(all);
  if (c && c.k === k) return c.out;
  const kept = all.filter((a) => !isCadreReprimand(a, lists));
  const out = kept.length === all.length ? all : kept;
  cadreCache.set(all, { k, out });
  return out;
}
