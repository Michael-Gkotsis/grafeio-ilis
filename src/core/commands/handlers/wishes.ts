// Handler: wishes for duties and «Όχι μαζί».
//
// Purpose: `saveWish`, `dropWish`, `saveApart`, `dropApart`: each writes one list; one command = one undo. What ended
//   more than 60 days ago is dropped on the way.
// Does NOT: apply a wish (core/duty) or put the free text in the history (it shows only on the screens).
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/wishes-data.test.ts, test/wish-clash.test.ts.
import { pruneWishes, readApart, readWishes, wishSpan } from '../../duty/wishes';
import { type Person, shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';

const result = (state: AppState, ctx: Ctx, text: string): Result => ({
  state: pruneWishes(state, ctx.today),
  text,
  files: [],
});

function soldier(s: AppState, pid: number): Person {
  const p = s.people.find((x) => x.id === pid && x.active);
  if (!p) throw new Error('Δεν βρέθηκε ο στρατιώτης στη δύναμη');
  return p;
}
const nameOf = (s: AppState, pid: number): string => {
  const p = s.people.find((x) => x.id === pid);
  return p ? shortName(p) : '?';
};

// The list with the entry added, or put in the place of the one with its id.
function put<T extends { id: string }>(list: T[], entry: T, isNew: boolean): T[] {
  if (isNew) return [...list, entry];
  if (!list.some((x) => x.id === entry.id)) throw new Error('Δεν βρέθηκε η καταχώριση');
  return list.map((x) => (x.id === entry.id ? entry : x));
}
const without = <T extends { id: string }>(list: T[] | undefined, id: string): [T, T[]] => {
  const hit = list?.find((x) => x.id === id);
  if (!hit) throw new Error('Δεν βρέθηκε η καταχώριση');
  return [hit, list!.filter((x) => x !== hit)];
};

export function handleSaveWish(s: AppState, c: CommandOf<'saveWish'>, ctx: Ctx): Result {
  const p = soldier(s, c.wish.pid);
  const [wish] = readWishes([{ ...c.wish, id: c.wish.id || ctx.newId(), text: c.wish.text?.trim() }]);
  if (!wish) throw new Error('Λάθος ημερομηνίες: το «Έως» δεν μπορεί να είναι πριν από το «Από»');
  // one man cannot both want and not want a day; old data that has both is read and used as before
  const clash = s.wishes?.find(
    (x) => x.id !== wish.id && x.pid === wish.pid && x.want !== wish.want && x.from <= wish.to && wish.from <= x.to,
  );
  if (clash) {
    const had = clash.want === 'no' ? 'Όχι υπηρεσία' : 'Θέλει υπηρεσία';
    throw new Error('Έχει ήδη «' + had + '» ' + wishSpan(clash.from, clash.to) + '. Σβήσε το πρώτα.');
  }
  const what = wish.want === 'no' ? 'δεν θέλει υπηρεσία ' : 'θέλει υπηρεσία ';
  return result(
    { ...s, wishes: put(s.wishes || [], wish, !c.wish.id) },
    ctx,
    'Επιθυμία: ' + shortName(p) + ' ' + what + wishSpan(wish.from, wish.to),
  );
}

export function handleDropWish(s: AppState, c: CommandOf<'dropWish'>, ctx: Ctx): Result {
  const [hit, wishes] = without(s.wishes, c.id);
  return result({ ...s, wishes }, ctx, 'Σβήστηκε η επιθυμία: ' + nameOf(s, hit.pid) + ' ' + wishSpan(hit.from, hit.to));
}

const pairText = (s: AppState, a: number, b: number) => nameOf(s, a) + ' – ' + nameOf(s, b);

export function handleSaveApart(s: AppState, c: CommandOf<'saveApart'>, ctx: Ctx): Result {
  const d = c.apart;
  if (d.a === d.b) throw new Error('Διάλεξε δύο διαφορετικούς στρατιώτες');
  soldier(s, d.a);
  soldier(s, d.b);
  const [pair] = readApart([{ ...d, id: d.id || ctx.newId(), text: d.text?.trim() }]);
  if (!pair) throw new Error('Λάθος στοιχεία');
  const same = (x: typeof pair) => x.id !== pair.id && [x.a, x.b].includes(pair.a) && [x.a, x.b].includes(pair.b);
  if (s.apart?.some((x) => same(x) && (!x.to || x.to >= ctx.today)))
    throw new Error('Το «Όχι μαζί» για αυτούς τους δύο υπάρχει ήδη');
  const how = pair.how === 'svc' ? ' (στην ίδια υπηρεσία)' : ' (την ίδια μέρα)';
  return result(
    { ...s, apart: put(s.apart || [], pair, !d.id) },
    ctx,
    'Όχι μαζί: ' + pairText(s, pair.a, pair.b) + how,
  );
}

export function handleDropApart(s: AppState, c: CommandOf<'dropApart'>, ctx: Ctx): Result {
  const [hit, apart] = without(s.apart, c.id);
  return result({ ...s, apart }, ctx, 'Σβήστηκε το «Όχι μαζί»: ' + pairText(s, hit.a, hit.b));
}
