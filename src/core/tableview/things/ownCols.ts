// The columns of the unit's own fields in a table of records that name a person (cadre, statuses, seats, weapons…).
//
// Purpose: `ownThingCols` = one column for each field; `soldierOwnCols` = the fields of the soldier of a record,
//   `cadreOwnCols` = those of its cadre member.
// Does NOT: read a type of field by itself (ownCol.ts does).
// Owner layer: core/tableview/things (pure).
// Why: a record of a soldier shows what his card says; a record of a cadre member only what a field for στελέχη says.
// Covering test: test/own-fields-tableview.test.ts.
import type { OwnField } from '../../model/ownField';
import type { AppState } from '../../model/state';
import { fieldsFor } from '../../people/ownFields';
import { PAGE } from '../columnsMeta';
import { ownValueCol } from '../ownCol';
import type { ThingKey } from '../types';
import { dateCol, numCol, textCol, type Words } from './make';
import type { CadreSubject } from './cadrePeople';
import type { SoldierRec } from './people';
import type { ThingCol } from './types';

/** The things whose ids do not start with their own key. */
const PREFIX: Partial<Record<ThingKey, string>> = { weapon: 'wpn', vehicle: 'veh', material: 'mat' };

/**
 * One column for each field.
 * @param keyOf - `p:<pid>` / `c:<cid>` of the record for this field; null = the record has no value
 * @param add - group lines and «Σύνολο» add the numbers up (only where one record is one person)
 * @param card - whose card holds the value, in the words of «Τι σημαίνει»
 */
export function ownThingCols<R>(
  of: ThingKey,
  fields: OwnField[],
  keyOf: (r: R, f: OwnField) => string | null,
  add: boolean,
  card = 'Από την καρτέλα του',
): ThingCol<R>[] {
  return fields.map((f): ThingCol<R> => {
    const v = ownValueCol(f);
    const x: Words = {
      id: (PREFIX[of] ?? of) + '.of:' + f.id,
      name: f.name,
      section: 'Δικά μου πεδία',
      means: 'Το πεδίο «' + f.name + '» που έφτιαξες',
      how: card,
      page: PAGE.people,
      ...(f.common ? {} : { local: true as const }),
      ...v.words,
    };
    const get = (r: R) => {
      const key = keyOf(r, f);
      return key === null ? null : v.get(key);
    };
    if (v.val === 'num') return { ...numCol(of, x, get, { add }), dec: v.dec, ...(add ? { ownSum: true } : {}) };
    return v.date ? dateCol(of, x, get) : textCol(of, x, get, v.split);
  });
}

/** The fields of soldiers, for a record of a soldier, and of a cadre member when the field is for στελέχη too. */
export const soldierOwnCols = <R extends SoldierRec>(of: ThingKey, s: AppState): ThingCol<R>[] =>
  ownThingCols<R>(
    of,
    fieldsFor(s, 'p'),
    (r, f) => {
      if (r.p) return 'p:' + r.p.id;
      const cid = r.hcid ?? r.cid;
      return cid && f.who !== 'p' ? 'c:' + cid : null;
    },
    false,
  );

/** The fields for στελέχη, for a record of a cadre member. */
export const cadreOwnCols = <R extends CadreSubject>(of: ThingKey, s: AppState): ThingCol<R>[] =>
  ownThingCols<R>(of, fieldsFor(s, 'c'), (r) => 'c:' + r.c.id, false);
