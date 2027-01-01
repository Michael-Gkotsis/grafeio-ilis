// Έντυπα › form page, «Στήλες»: which columns of «Αναλύσεις» a table offers, their groups and their days.
//
// Purpose: `xOffer` (all and offered `x:` columns of a table), `xGroups`, `recGroups` (the list «+ Πρόσθεσε στήλη»),
//   `usesDays`, `daysWords`, `fitGuesses` (the headings of a file of the user).
// Does NOT: count anything (core/reports/recResolve.ts) or decide what is closed (shared/lib/colFn.ts).
// Owner layer: renderer/pages/reports. Why: the list, the select and the combination of a column offer the same things.
// Covering test: test/rec-cols.test.ts.
import type { ColOpts, RepKind } from '../../../../core/model/reportTypes';
import type { Settings } from '../../../../core/model/settings';
import type { AppState } from '../../../../core/model/state';
import { paperChoices, periodKey } from '../../../../core/tableview/paperPeriod';
import { comboOf } from '../../../../core/reports/combo';
import type { RecOf } from '../../../../core/reports/recTypes';
import { xDefs, type XDef } from '../../../../core/reports/xCols';
import { X_TWINS, xAdds } from '../../../../core/reports/xCovered';
import { X_KEY, isXKey, xId, xSides } from '../../../../core/reports/xKey';
import type { TplInspect } from '../../../../shared/api';
import { colFn, colShown } from '../../../shared/lib/colFn';
import { fnShown } from '../../../shared/lib/functions';
import type { FieldChoice, FieldGroup } from './colRows';
import { namesClosed, tipShown } from './repShown';

/** The `x:` columns of one table: `all` names the ones a form has, `offered` may be put on it. */
export interface XOffer {
  all: XDef[];
  offered: XDef[];
}
const LABEL = X_KEY + 'label';

// the weapon pages say «Κινήσεις όπλων»; the singular of the catalogue reads as the «Κινήσεις» of the men
const FORM_NAMES: Readonly<Record<string, string>> = { [X_KEY + 'pd.wmoves']: 'Κινήσεις όπλων' };

/** `of` = what a table of records holds; without it a list of people adds to its old fields. */
export function xOffer(state: AppState, kind: RepKind, of?: RecOf, offices?: boolean): XOffer {
  if (of) return sideOffer(state, of, offices);
  const [first, cadre] = xSides(kind).map((side) => {
    const { all, offered } = sideOffer(state, side);
    return { all, offered: offered.filter((d) => xAdds(side, xId(d.k), kind)) };
  });
  if (!cadre) return first;
  // a list with both: a fact both have is one column, and the other columns of the cadre say whose they are
  const twins = new Set(first.offered.map((d) => X_KEY + X_TWINS[xId(d.k)]));
  const keep = new Set(cadre.offered.filter((d) => !twins.has(d.k)).map((d) => d.k));
  const theirs = cadre.all
    .filter((d) => d.k !== LABEL)
    .map((d) => ({ ...d, section: 'Στελέχη · ' + d.section.replace(/ στελεχών$/, '') }));
  return { all: [...first.all, ...theirs], offered: [...first.offered, ...theirs.filter((d) => keep.has(d.k))] };
}

// the columns of one thing: `offered` = those of the open functions
function sideOffer(state: AppState, side: RecOf, offices?: boolean): XOffer {
  const st = state.settings;
  // why: with the soldiers' «Υπηρεσίες» closed, the section of the cadre duties must say whose they are
  const ofCadre = !fnShown(st, 'guard');
  const all = xDefs(state, side, offices).map((d) => ({
    ...d,
    label: FORM_NAMES[d.k] ?? d.label,
    section: ofCadre && d.section === 'Υπηρεσίες' && cadreColumn(d) ? 'Υπηρεσίες στελεχών' : d.section,
    means: tipShown(st, d.means),
  }));
  // a name that speaks about a closed function is not offered, also when the column itself belongs to an open one;
  // in a column of the cadre the word «υπηρεσία» is of their own duties, which `colShown` has already judged
  const offered = all.filter(
    (d) =>
      d.k === LABEL ||
      (d.k === X_KEY + 'office' && !!offices) ||
      (!(offices && d.local) &&
        colShown(st, { id: xId(d.k), section: d.section }) &&
        !namesClosed(st, d.section + ' ' + d.label, cadreColumn(d) ? 'guard' : undefined)),
  );
  return { all, offered };
}

// a column whose own function is one of the cadre («Υπηρεσίες στελεχών», their leaves…)
const cadreColumn = (d: XDef): boolean => {
  const f = colFn({ id: xId(d.k), section: d.section });
  return f?.side === 'c' && f.fn.startsWith('cadre');
};

const lower = (s: string) => s.toLocaleLowerCase('el');
const choice = (d: XDef): FieldChoice => ({ k: d.k, name: d.label, hint: d.means });
const found = (q: string, words: string[]) => !q || words.some((w) => lower(w).includes(q));

/** The columns in the sections of «Αναλύσεις», in their order. */
export function xGroups(offered: XDef[], q: string): FieldGroup[] {
  const t = lower(q.trim());
  const by = new Map<string, FieldChoice[]>();
  for (const d of offered) {
    if (!found(t, [d.label, d.head, d.section])) continue;
    by.set(d.section, [...(by.get(d.section) ?? []), choice(d)]);
  }
  return [...by].map(([title, fields]) => ({ id: 'x:' + title, title, fields }));
}

const AA: FieldChoice = { k: 'aa', name: 'Α/Α', hint: 'Αύξων αριθμός' };
/** What the user may write on a table of records besides the columns of the thing. */
export const REC_HAND: FieldChoice[] = [
  { k: 'blank', name: 'Κενή στήλη', hint: 'Για γράψιμο με το χέρι' },
  { k: 'combo', name: 'Συνδυασμός στοιχείων', hint: 'Δύο στοιχεία σε ένα κελί' },
];

/** The list of a table of records: Α/Α in the first group, the hand columns last. */
export function recGroups(offered: XDef[], q: string): FieldGroup[] {
  const t = lower(q.trim());
  const groups = xGroups(offered, q);
  const aa = found(t, [AA.name, AA.hint]) ? [AA] : [];
  const hand = REC_HAND.filter((f) => found(t, [f.name, f.hint]));
  const [first, ...rest] = groups;
  const head = aa.length
    ? [first ? { ...first, fields: [...aa, ...first.fields] } : { id: 'x:aa', title: 'Στοιχεία', fields: aa }]
    : groups.slice(0, 1);
  return [...head, ...rest, ...(hand.length ? [{ id: 'hand', title: 'Άλλα', fields: hand }] : [])];
}

/** The column counts over days, so «Για ποιες μέρες» says which. A combination: one of its items does. */
export function usesDays(c: { f: string; o?: ColOpts }, all: XDef[]): boolean {
  const keys = c.f === 'combo' ? comboOf(c.o).parts : [c.f];
  return keys.some((k) => all.some((d) => d.k === k && d.period));
}

/** «ο μήνας του εντύπου»: the days of a column in the words of the choice. */
export function daysWords(o: ColOpts | undefined, essos: Settings['essos']): string {
  const per = o?.per ?? { k: 'month' };
  const key = periodKey(per);
  const label = paperChoices(per, !!essos?.from).find((x) => x.value === key)?.label ?? '';
  return label.charAt(0).toLocaleLowerCase('el') + label.slice(1);
}

/**
 * The headings main read on a file of the user, without the columns the table does not offer (a closed function):
 * such a column «θέλει απάντηση» like one the app does not know.
 */
export function fitGuesses(state: AppState, kind: RepKind, of: RecOf | undefined, insp: TplInspect): TplInspect {
  const { offered } = xOffer(state, kind, of);
  const ok = (f: string) => !isXKey(f) || offered.some((d) => d.k === f);
  return { ...insp, headers: insp.headers.map((h) => (h.f && !ok(h.f) ? { ...h, f: null } : h)) };
}
