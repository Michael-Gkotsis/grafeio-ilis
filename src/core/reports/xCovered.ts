// Which columns of «Αναλύσεις» an old field of «Έντυπα» already gives, so the lists do not offer them twice.
//
// Purpose: `X_COVERED` (column id → the old field that says the same), `xAdds` (a column adds something to a list of
//   people) and `X_TWINS` (the same fact of a soldier and of a cadre member, for a list that has both).
// Does NOT: remove anything from a saved form (a stored `x:` column stays and is written) or rule the tables of records
//   (they have no old fields).
// Owner layer: core/reports (pure). Why: two chips with the same words would print two different things.
// Covering test: test/rec-cols.test.ts.
import type { RepKind } from '../model/reportTypes';
import { FIELDS } from './fields';
import { OWN_KEY } from './ownCols';

/** `has.*` prints «έχει» / «δεν έχει»; the old field prints the value itself, so the old one stays alone. */
export const X_COVERED: { soldier: Readonly<Record<string, string>>; cadre: Readonly<Record<string, string>> } = {
  soldier: {
    label: 'name',
    'f.rank': 'rank1',
    'f.esso': 'essos',
    'f.room': 'room',
    'f.platoon': 'unit',
    'f.si': 'si',
    'f.spec': 'spec',
    'f.eid': 'eid',
    'f.post': 'post',
    'f.role': 'role',
    'f.weapon': 'weapon',
    'f.wtype': 'wtype',
    'f.rack': 'rack',
    'f.wpos': 'wpos',
    'f.in': 'inOn',
    'f.disch': 'dischDay',
    'f.state': 'status',
    'f.back': 'aret',
    'lv.kan': 'lvKan',
    'lv.tap': 'lvTap',
    'lv.bmonths': 'bMonths',
    'has.phone': 'phone',
    'has.iban': 'iban',
    'has.amka': 'amka',
    'has.afm': 'afm',
    'has.email': 'email',
    'has.blood': 'blood',
    'has.asm': 'asm',
    'has.momPhone': 'momPhone',
    'has.dadPhone': 'dadPhone',
    'has.relEmail': 'relEmail',
  },
  cadre: {
    label: 'name',
    'cadre.rank': 'rank1',
    'cadre.origin': 'origin',
    'cadre.role': 'role',
    'cadre.sex': 'csex',
    'cadre.spec': 'spec',
    'cadre.state': 'status',
    'cadre.eid': 'cspec',
    'cadre.religion': 'religion',
    'cadre.apal': 'capal',
    'cadre.has.am': 'am',
    'cadre.has.phone': 'phone',
    'cadre.has.iban': 'iban',
    'cadre.has.amka': 'amka',
    'cadre.has.afm': 'afm',
  },
};

// the list of στελέχη has no old field for the weapon, a list with both has
const COVERED_BOTH: Readonly<Record<string, string>> = {
  'cadre.weapon': 'weapon',
  'cadre.wtype': 'wtype',
  'cadre.rack': 'rack',
  'cadre.wpos': 'wpos',
};

// the own fields are already a group of the old list (ownCols.ts)
const OWN: Record<'soldier' | 'cadre', string> = { soldier: OWN_KEY, cadre: 'cadre.' + OWN_KEY };

// in a list of statuses the row itself has a state and its days: the state of the man today would read as the same
const ROW_SAYS: Partial<Record<RepKind, readonly string[]>> = { status: ['f.state', 'f.back'] };

/** The column `id` is worth offering next to the old fields a list of this kind has. */
export function xAdds(side: 'soldier' | 'cadre', id: string, kind: RepKind): boolean {
  if (id.startsWith(OWN[side]) || ROW_SAYS[kind]?.includes(id)) return false;
  const old = X_COVERED[side][id] ?? COVERED_BOTH[id];
  return !old || !FIELDS[kind].some((f) => f.k === old);
}

/**
 * Column of a soldier → the column of a cadre member with the same fact. A list with both (duties, weapon moves,
 * «Κενός πίνακας») offers the first and writes both, so «Κρεβάτι» is one column on the paper.
 */
export const X_TWINS: Readonly<Record<string, string>> = {
  'f.state': 'cadre.state',
  'f.bed': 'cadre.bed',
  'f.locker': 'cadre.locker',
  'f.outOn': 'cadre.outon',
  'f.outWhy': 'cadre.outwhy',
  'f.outTo': 'cadre.outto',
  'f.monthmax': 'cadre.monthmax',
  'pd.duty': 'cadre.duties',
  'pd.hol': 'cadre.hol',
  'pd.away': 'cadre.days',
  'pd.pundays': 'cadre.pundays',
};
