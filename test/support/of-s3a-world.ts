// A made-up unit with one own field of each kind the «Έντυπα» of stage 3a need: soldiers, a cadre member, seats.
import { apply, type Command, type Ctx } from '../../src/shared/commands';
import type { AppState } from '../../src/core/model/state';
import { postsOn } from '../../src/shared/rules';
import { defaultPick, type Report } from '../../src/shared/reports';
import { fakeState } from '../fixtures';

export const D = '2026-12-16';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++n };

export const run = (s: AppState, c: Command): AppState => apply(s, c, ctx).state;

type Draft = Extract<Command, { t: 'saveOwnField' }>['field'];

export function world() {
  let s = fakeState(6);
  const add = (f: Partial<Draft> & { name: string }) => {
    s = run(s, { t: 'saveOwnField', field: { desk: 'main', kind: 'text', who: 'pc', ...f } });
    return 'of:' + s.ownFields![s.ownFields!.length - 1].id;
  };
  const keys = {
    text: add({ name: 'Χόμπι' }),
    long: add({ name: 'Σημείωση', as: 'long' }),
    num: add({ name: 'Ύψος', as: 'num' }),
    date: add({ name: 'Λήξη διπλώματος', kind: 'date' }),
    yes: add({ name: 'Κολυμβητής', kind: 'yes' }),
    one: add({ name: 'Δίπλωμα', kind: 'list', items: ['Β', 'Γ', 'Δ'] }),
    many: add({ name: 'Γλώσσες', as: 'many', items: ['Αγγλικά', 'Γαλλικά'] }),
    cad: add({ name: 'Μόνο στελέχους', who: 'c' }),
    sol: add({ name: 'Μόνο στρατιώτη', who: 'p' }),
  };
  s = {
    ...s,
    cadreList: [{ id: 'c1', pid: 900001, last: 'ΔΟΚΙΜΙΔΗΣ', first: 'ΑΛΦΑΣ', rank: 'ΛΧΙΑΣ', active: true }] as never,
  };
  const id = (k: string) => k.slice(3);
  const put = (who: string, vals: Record<string, string>) => {
    s = run(s, {
      t: 'setOwnVals',
      who,
      vals: Object.fromEntries(Object.entries(vals).map(([k, v]) => [id(keys[k as keyof typeof keys]), v])),
    });
  };
  put('p:1', {
    text: 'σκάκι',
    long: 'μία\nδύο',
    num: '1,85',
    date: '2027-01-10',
    yes: '1',
    one: 'Γ',
    many: 'Αγγλικά, Γαλλικά',
  });
  put('p:2', { text: 'μπάσκετ', num: '1,70', date: '2026-12-01', yes: '0', one: 'Β', many: 'Γαλλικά' });
  put('p:3', { num: '1,92', one: 'Δ' });
  put('c:c1', { num: '1,80', one: 'Β', cad: 'ναι' });
  const post = postsOn(s.settings, D)[0].k;
  const post2 = postsOn(s.settings, D)[1].k;
  s = { ...s, guards: { [D]: { [post]: 1, [post2]: 900001 } } as never };
  return { s, keys };
}

export const form = (x: Partial<Report>): Report => ({
  id: 'r1',
  name: 'Δοκιμή',
  tpl: 't1',
  kind: 'people',
  sheet: '',
  head: 1,
  cols: [],
  cells: [],
  pick: defaultPick(),
  sort: 'name',
  day: 'today',
  out: 'file',
  ...x,
});
