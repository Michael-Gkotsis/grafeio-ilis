// How the value of one own field reads as a column, whoever the record is about.
//
// Purpose: `ownValueCol(field)` = what the column shows and how it filters, by the type of the field.
// Does NOT: make the column (catalogueSoldier.ts for soldiers, things/ownCols.ts for records) or pick whose value it is.
// Owner layer: core/tableview (pure).
// Why: the table of soldiers, of cadre and of records must read one type of field the same way.
// Covering test: test/own-fields-tableview.test.ts.
import { ownDecimals, ownLine, ownNum, ownValue, typeOf } from '../people/ownFields';
import type { OwnField } from '../model/ownField';
import type { CellV } from './types';

/** What a column of an own field is made of. `key` = `p:<pid>` or `c:<cid>`. */
export interface OwnValueCol {
  get: (key: string) => CellV;
  val: 'num' | 'text';
  dec: 0 | 1 | 2;
  date?: true;
  /** The values can group records and be picked in a filter. */
  split?: true;
  /** A group line counts the records with this value. */
  mark?: string;
  /** Words that replace the usual ones («Πώς μετράει», «Δεν μετράει»). */
  words?: { how: string; not: string };
}

/** A sum of decimals without the dust of binary numbers. */
export const exact = (n: number): number => Math.round(n * 1e6) / 1e6;

/** A phone says only «έχει» / «δεν έχει»; a number is a real number; a date sorts as a day. */
export function ownValueCol(f: OwnField): OwnValueCol {
  const col = valueCol(f);
  // a common field of a total that this office does not have: its cells are empty
  return f.lacks ? { ...col, get: () => null } : col;
}

function valueCol(f: OwnField): OwnValueCol {
  const t = typeOf(f);
  if (t === 'phone')
    return {
      get: (key) => (ownValue(f, key) ? 'έχει' : 'δεν έχει'),
      val: 'text',
      dec: 0,
      split: true,
      mark: 'έχει',
      words: { how: 'Γράφει μόνο «έχει» ή «δεν έχει»', not: 'Την τιμή: δεν φαίνεται ποτέ εδώ' },
    };
  if (t === 'num') return { get: (key) => ownNum(f, key), val: 'num', dec: ownDecimals(f) };
  if (t === 'date') return { get: (key) => ownValue(f, key) || null, val: 'text', dec: 0, date: true };
  return {
    get: (key) => ownLine(f, key) || null,
    val: 'text',
    dec: 0,
    split: true,
    ...(t === 'yes' ? { mark: 'Ναι' } : {}),
  };
}
