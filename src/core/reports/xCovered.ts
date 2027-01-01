// Which columns of «Αναλύσεις» an old field of «Έντυπα» already gives, so the lists do not offer them twice.
//
// Purpose: `X_COVERED` (column id → the old field that says the same) and `xAdds` (a column adds something to a list
//   of soldiers or cadre).
// Does NOT: remove anything from a saved form (a stored `x:` column stays and is written) or rule the tables of records
//   (they have no old fields).
// Owner layer: core/reports (pure). Why: two chips with the same words would print two different things.
// Covering test: test/rec-cols.test.ts.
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

// the own fields are already a group of the old list (ownCols.ts)
const OWN: Record<'soldier' | 'cadre', string> = { soldier: OWN_KEY, cadre: 'cadre.' + OWN_KEY };

/** The column `id` is worth offering next to the old fields of that side. */
export const xAdds = (side: 'soldier' | 'cadre', id: string): boolean =>
  !(id in X_COVERED[side]) && !id.startsWith(OWN[side]);
