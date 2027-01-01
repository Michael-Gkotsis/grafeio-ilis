// Which function a column of «Αναλύσεις» belongs to, and if it shows («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `colFn`, `colShown`, `idShown` and the one table of rules behind them.
// Does NOT: cut a stored table or a view (pages/tableview/model/shownCols.ts does).
// Owner layer: renderer/shared/lib, next to functions.ts. Why: the tables page and the measures of «Έντυπα»
//   (formShown.ts) follow the same rules, and a page cannot import a page.
// Covering tests: test/closed-tables.test.ts, test/reports-val-add.test.ts.
import type { ColDef } from '../../../core/tableview/colDef';
import type { Settings } from '../../../core/model/settings';
import type { EndKind } from '../../../core/model/endDays';
import { cadreAbsFn, fnShown, sideShown, type Fn, type Side } from './functions';
import { END_FN } from './openSide';

type Hide = Pick<Settings, 'hide'>;

/** The function of a column; `side` = whose thing it is, `also` = the sides its words name as well. */
export interface ColFn {
  fn: Fn;
  side?: Side;
  also?: readonly Side[];
  /** A second function that must be open too. */
  and?: Fn;
}

const p = (fn: Fn): ColFn => ({ fn, side: 'p' });
const c = (fn: Fn): ColFn => ({ fn, side: 'c' });
const any = (fn: Fn, ...also: Side[]): ColFn => ({ fn, ...(also.length && { also }) });

/** By the id; the first rule that fits wins. */
const RULES: readonly (readonly [RegExp, ColFn])[] = [
  [/^str\.all$/, any('strength', 'p', 'c')],
  // the places of the κατόψεις; before the rules of the soldier and cadre columns
  // why 'p' everywhere: «Θάλαμος» is a word of the soldiers, so nothing of it shows while they are closed
  [/^(rm\.kind|lk\.cadre|cadre\.(bed|locker|livesIn))$/, any('rooms', 'p', 'c')],
  [/^(rm|bed|lk|plan)\.|^f\.(bed|locker)$/, any('rooms', 'p')],
  [/^str\.free$/, p('guard')],
  [/^f\.(noduty|nocaps|nocapsn|offdays|skip|skipwhy|monthmax)$/, p('guard')],
  [/^f\.(wtype|rack|wpos)$/, any('weapons', 'p')],
  [/^(lu:|f\.(resident|leaveset|over|bbefore)$)/, p('records.leave')],
  [/^(pn:|pnd:|pun:)/, p('records.pun')],
  [/^pd\.reqok$/, p('records.req')],
  [/^pd\.moves$/, p('records.kin')],
  [/^pd\.(present|kol|gone)$/, p('strength')],
  [/^cadre\.(svc:|(h24|noduty|skip|monthmax)$)/, c('cadre.duty')],
  [/^cadre\.(q(ent|used|left):|apal$)/, c('records.leave')],
  [/^cadre\.pun/, c('records.pun')],
  [/^cadre\.measures$/, c('cadre.measures')],
  [/^cadre\.leave$/, c('records.leave')],
  [/^cadre\.punished$/, c('records.pun')],
  [/^cadre\.(weapon|wtype|rack|wpos)$/, any('weapons', 'c')],
  [/^cadre\.hk$/, any('hkai', 'c')],
  [/^look\.(away|out|back)$/, p('records.leave')],
  [/^look\.disch$/, p('ends')],
  [/^flow\.out$/, p('records.kin')],
  [/^(str|flow|kol)\./, p('strength')],
  [/^duty\.people$/, any('guard', 'c')],
  // why: it stands under «Υπηρεσίες», and it counts soldiers
  [/^pd\.men$/, any('guard', 'p')],
  [/^(duty\.|ps:|dt\.last$|pd\.(duty|hol|diff|can|per|week|arm|unarm|max|above)$)/, p('guard')],
  [/^(pd\.(out|dn)$|dt\.out$|out\.(rank|room|esso)$)/, p('outs')],
  [/^(cat\.abs$|st\.(HON|SICK)$|lk:|pk:|lv\.|pd\.(away|leave|leaves)$)/, p('records.leave')],
  // why: these columns speak about leaves
  [/^(req\.(kind|leave|pre|became)|status\.(early|official))$/, p('records.leave')],
  // why: «Εν υπηρεσία» is the word of the duties
  [/^status\.onDuty$/, p('guard')],
  // why: it names both sides
  [/^end\.who$/, any('ends', 'p', 'c')],
  [/^(req\.|pd\.req$)/, p('records.req')],
  [/^(st\.APS$|mv:|pd\.(aps|apsn|mv)$)/, p('records.kin')],
  [/^(st\.PUN$|pd\.(pun|pundays)$)/, p('records.pun')],
  [/^(st\.(STEP|NOS|AGN|LIP|ADK|EY|EA|EARV|EO)$|cat\.med$|med\.kind:|pm:|pd\.(med|meds)$)/, p('records.med')],
  [/^(wmove\.(person|rank|room)|mat\.(rank|room))$/, p('people')],
  [/^(w\.moves\.|wr:|pd\.wmoves$|wmove\.|wpn\.moves$)/, p('weapons.moves')],
  [/^(status|seat|wpn|out|req|smove|end)\.(rank|room|esso)$/, p('people')],
  [/^smove\./, p('records.kin')],
  [/^(end\.|ends\.)/, any('ends')],
  [/^note\./, any('notes')],
  [/^cabs\./, c('cadre')],
  [/^cduty\./, c('cadre.duty')],
  [/^cmeas\./, c('cadre.measures')],
  // why: these two speak about soldiers by name
  [/^(miss|f)\.weapon$/, any('weapons', 'p')],
  [/^place\.proom$/, p('people')],
  [/^(wp\.|wt:|wpn\.|mat\.|place\.)/, p('weapons')],
  [/^hk\.soldiers$/, any('hkai', 'p')],
  [/^hk\.cadre$/, any('hkai', 'c')],
  [/^hk\./, any('hkai')],
  [/^cadre\.(duty|duties|hol|last)$/, c('cadre.duty')],
  [/^cadre\./, c('cadre')],
  [/^status\./, p('records')],
  [/^seat\./, any('guard')],
  [/^out\./, p('outs')],
  [/^(veh\.|aev\.(km|kmsince|litres)$)/, any('vehicles')],
  // why: the other columns of a history line are of the weapons and of the vehicles; their lines follow `skipKinds`
  [/^aev\./, any('analyses')],
  [/^(miss\.|has\.|of:|f\.|si:|dt\.disch$)/, p('people')],
];

/** For an id no rule knows. */
const SECTIONS: Record<string, ColFn> = {
  Δύναμη: p('strength'),
  Υπηρεσίες: p('guard'),
  Άδειες: p('records.leave'),
  Ιατρικά: p('records.med'),
  Έξοδοι: p('outs'),
  Αιτήσεις: p('records.req'),
  Στοιχεία: p('people'),
  Οπλισμός: p('weapons'),
  Στελέχη: c('cadre'),
  ΗΚΑΙ: any('hkai'),
  Υλικά: p('weapons'),
  Λήξεις: any('ends'),
};

/** The columns of one kind of cadre absence: days of a member, and members of a day. */
const ABSENCE = /^cadre\.(abs|on):/;
const END_COL = 'ends.k:';

function fnOfId(id: string): ColFn | null {
  const absence = ABSENCE.exec(id)?.[0];
  if (absence) return c(cadreAbsFn(id.slice(absence.length)));
  if (id.startsWith(END_COL)) {
    const kind = id.slice(END_COL.length) as EndKind;
    const side = kind === 'measure' || kind === 'apal' || kind === 'cadre' ? 'c' : 'p';
    const fn: Fn = kind === 'cadre' ? 'cadre' : END_FN[kind];
    return { fn, side, and: 'ends' };
  }
  return RULES.find(([re]) => re.test(id))?.[1] ?? null;
}

/** The function of a column; null when neither its id nor its section is known. */
export const colFn = (col: Pick<ColDef, 'id' | 'section'>): ColFn | null =>
  fnOfId(col.id) ?? SECTIONS[col.section] ?? null;

const fnOpen = (st: Hide, f: ColFn): boolean =>
  fnShown(st, f.fn, f.side) && (!f.and || fnShown(st, f.and)) && (f.also ?? []).every((side) => sideShown(st, side));

/** A column of the catalogue may show. */
export function colShown(st: Hide, col: Pick<ColDef, 'id' | 'section'>): boolean {
  const f = colFn(col);
  return !f || fnOpen(st, f);
}

/** The same by the id alone, for a stored definition or a measure. */
export function idShown(st: Hide, id: string): boolean {
  const f = fnOfId(id);
  return !f || fnOpen(st, f);
}
