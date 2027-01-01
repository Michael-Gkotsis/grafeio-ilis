// The record of one cadre member in the table «Στέλεχος», and the short form of the words of its columns.
//
// Purpose: `CadreRec`, `Kind`, `w`.
// Does NOT: list columns (cadre.ts, cadreMore.ts).
// Owner layer: core/tableview/things (pure).
// Why: two column files read the same record without importing each other.
// Covering test: test/tableview-things.test.ts.
import type { Cadre, CadreAbs } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import type { ISODate } from '../../lib/dates';
import { PAGE } from '../columnsMeta';
import type { Words } from './make';
import type { ThingRec } from './types';

export type Kind = 'present' | 'kol' | 'away';

export interface CadreRec extends ThingRec {
  c: Cadre;
  /** «Παρών», or the reason of the state of the day. */
  state: string;
  kind: Kind;
  /** Duties of the period: day → number. */
  duties: [ISODate, number][];
  /** Last day with a duty up to the reference day. */
  last: ISODate | null;
  abs: CadreAbs[];
  days: ISODate[];
  from: ISODate;
  to: ISODate;
  /** The reference day. */
  ref: ISODate;
  s: AppState;
}

export const w = (id: string, name: string, section: string, means: string, how: string): Words => ({
  id: 'cadre.' + id,
  name,
  section,
  means,
  how,
  page: PAGE.cadre,
});
