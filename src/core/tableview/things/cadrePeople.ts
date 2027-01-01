// The facts of the cadre member of a record (rank, Ο/Σ, θέση, φύλο, ομάδα).
//
// Purpose: `cadreCols(of, s)` = the five columns of a thing whose record is about a cadre member.
// Does NOT: show a private field.
// Owner layer: core/tableview/things (pure).
// Why: the three cadre kinds are grouped and filtered by the same facts.
// Covering test: test/tableview-things-more.test.ts.
import { dutyCfgOf, personOf } from '../../cadre/dutyCfg';
import { groupsOf } from '../../cadre/groupsOf';
import type { Cadre } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import { PAGE } from '../columnsMeta';
import type { CellV, ThingKey } from '../types';
import { textCol } from './make';
import type { ThingCol, ThingRec } from './types';

/** A record with the cadre member it is about. */
export interface CadreSubject extends ThingRec {
  c: Cadre;
}

export function cadreCols<R extends CadreSubject>(of: ThingKey, s: AppState): ThingCol<R>[] {
  const names = new Map(dutyCfgOf(s.settings).groups.map((g) => [g.id, g.name]));
  const col = (key: string, name: string, means: string, how: string, get: (c: Cadre) => CellV): ThingCol<R> =>
    textCol<R>(
      of,
      { id: of + '.' + key, name, section: 'Στέλεχος', means, how, page: PAGE.cadre },
      (r) => get(r.c),
      true,
    );
  const card = 'Από την καρτέλα του';
  return [
    col('rank', 'Βαθμός', 'Ο βαθμός του στελέχους', card, (c) => c.rank || null),
    col('spec', 'Ο/Σ', 'Το όπλο ή το σώμα του', card, (c) => c.spec || null),
    col('role', 'Θέση στη μονάδα', 'Η θέση του στη μονάδα', card, (c) => c.role || null),
    col('sex', 'Φύλο', 'Άνδρας ή γυναίκα, αν το έχεις γράψει', card, (c) =>
      c.sex === 'Α' ? 'Άνδρας' : c.sex === 'Θ' ? 'Γυναίκα' : null,
    ),
    col('team', 'Ομάδα υπηρεσιών', 'Οι ομάδες υπηρεσιών του', 'Από τις «Ομάδες» των υπηρεσιών στελεχών', (c) => {
      const own = groupsOf(personOf(s, c.id)).flatMap((id) => names.get(id) ?? []);
      return own.length ? own.join(', ') : null;
    }),
  ];
}

/** «ΝΙΚΟΥ ΑΝΝΑ»: the name in the first column. */
export const cadreName = (c: Cadre): string => (c.last + ' ' + c.first).trim();
