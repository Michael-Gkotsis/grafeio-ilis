// The columns of the catalogue of «Αναλύσεις» as columns of a form: `RepCol.f = 'x:<column id>'`.
//
// Purpose: `X_KEY`, `isXKey`, `xDefs` (what a table of soldiers or of a thing offers, with `x:label` = the name of the
//   record) and `stateFieldOf` (the `fieldOf` of `buildTemplate`: these columns and the own fields).
// Does NOT: list columns of its own (the catalogue does, so a new column or thing needs nothing here) or fill cells
//   (recResolve.ts).
// Owner layer: core/reports (pure).
// Covering test: test/rec-forms.test.ts.
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import { colTexts } from '../tableview/catalogue';
import { THINGS, thingCols } from '../tableview/things/catalogue';
import type { ColText, ThingKey } from '../tableview/types';
import type { fieldOf, FieldDef } from './fields';
import { ownFieldOf } from './ownFieldOf';
import type { RecOf } from './recShape';
import { X_KEY, isXKey } from './xKey';

export { X_KEY, isXKey };

/** A column as the screens of a form offer it. */
export interface XDef extends FieldDef {
  section: string;
  means: string;
  /** Its number depends on the days of the period. */
  period: boolean;
  /** It belongs to one office: a table of many offices does not offer it. */
  local?: true;
}

/** Width and side of a column by what it holds. */
function look(c: ColText): Pick<FieldDef, 'w' | 'al'> {
  if (c.date) return { w: 12, al: 'center' };
  if (c.of && c.val === 'set') return { w: 8, al: 'center' };
  if (c.val === 'num') return { w: 9, al: 'center' };
  return { w: 18, al: 'left' };
}

const defOf = (c: ColText): XDef => ({
  k: X_KEY + c.id,
  label: c.name,
  head: upper(c.name),
  ...look(c),
  section: c.section,
  means: c.means,
  period: c.shape === 'period' || !!c.steps,
  ...(c.local ? { local: true as const } : {}),
});

// why: the record of a vehicle is known by its plate
const LABELS: Partial<Record<RecOf, string>> = { soldier: 'Στρατιώτης', vehicle: 'Πινακίδα' };

// the office of the row, for a table whose rows come from many offices
const OFFICE_DEF: XDef = {
  k: X_KEY + 'office',
  label: 'Γραφείο',
  head: 'ΓΡΑΦΕΙΟ',
  w: 20,
  al: 'left',
  section: 'Στοιχεία',
  means: 'Το γραφείο της γραμμής',
  period: false,
};

/**
 * The columns of a table of `of`: first the name of the record.
 * @param offices - the rows come from many offices: «Γραφείο» is offered too
 */
export function xDefs(s: AppState, of: RecOf, offices?: boolean): XDef[] {
  const name = LABELS[of] ?? THINGS[of as ThingKey].name;
  const label: XDef = {
    k: X_KEY + 'label',
    label: name,
    head: upper(name),
    w: 24,
    al: 'left',
    section: 'Στοιχεία',
    means: 'Το όνομα της γραμμής',
    period: false,
  };
  const cols = of === 'soldier' ? colTexts(s).filter((c) => !c.of && c.rows.includes('person')) : thingCols(s, of);
  return [label, ...(offices ? [OFFICE_DEF] : []), ...cols.map(defOf)];
}

/** `ownFieldOf` with the `x:` columns of this state; the catalogue is read only when a form asks for one. */
export function stateFieldOf(s: AppState): typeof fieldOf {
  const own = ownFieldOf(s);
  let by: Map<string, XDef> | undefined;
  return (kind, k) => {
    if (!isXKey(k)) return own(kind, k);
    const all: RecOf[] = ['soldier', ...(Object.keys(THINGS) as ThingKey[])];
    // the name of a record differs by kind: the plain answer of `fieldOf` serves it
    by ??= new Map(all.flatMap((of) => xDefs(s, of, true).slice(1)).map((d) => [d.k, d]));
    return by.get(k) ?? own(kind, k);
  };
}
