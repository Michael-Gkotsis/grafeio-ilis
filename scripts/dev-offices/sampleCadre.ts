// The cadre of a sample office: ranks, roles and sexes of a fixed list, names from the seed.
//
// Purpose: `makeCadre` (22 members) and `signatureOf` (the line of a signer).
// Does NOT: run commands (sampleSetup.ts saves them).
// Owner layer: scripts (dev tool only).
// Why: each office needs other people, but the same make-up of ranks and roles.
// Covering test: test/dev-offices-sample.test.ts.
import { kindText } from '../../src/core/model/unitWords';
import { FEMALE_NAMES, feminine, MALE_NAMES, SURNAMES } from './sampleNames';
import type { World } from './sampleRun';
import { numbersOf } from './samplePeople';

export interface CadreSpec {
  rank: string;
  spec: string;
  last: string;
  first: string;
  sex: 'Α' | 'Θ';
  role: string;
}

/** rank, specialty (`*` = of the arm), sex, role in ίλη words */
const LIST: [string, string, 'Α' | 'Θ', string][] = [
  ['ΙΛΧΟΣ', '*', 'Α', 'ΔΚΤΗΣ ΙΛΗΣ'],
  ['ΥΠΛΓΟΣ', '*', 'Α', 'ΥΔΚΤΗΣ ΙΛΗΣ'],
  ['ΥΠΛΓΟΣ', 'ΠΖ', 'Θ', 'ΔΚΤΗΣ 1ου ΟΥΛΑΜΟΥ'],
  ['ΑΝΘΛΓΟΣ', '*', 'Α', 'ΔΚΤΗΣ 2ου ΟΥΛΑΜΟΥ'],
  ['ΑΝΘΛΓΟΣ', '*', 'Θ', 'ΔΚΤΗΣ 3ου ΟΥΛΑΜΟΥ'],
  ['ΑΝΘΣΤΗΣ', '*', 'Α', 'ΔΚΤΗΣ 4ου ΟΥΛΑΜΟΥ'],
  ['ΑΛΧΙΑΣ', '*', 'Α', 'ΑΛΧΙΑΣ ΙΛΗΣ'],
  ['ΕΠΛΧΙΑΣ', '*', 'Α', 'ΛΟΧΙΑΣ ΙΛΗΣ'],
  ['ΕΠΛΧΙΑΣ', 'ΤΧ', 'Θ', 'ΥΠΕΥΘΥΝΟΣ ΟΧΗΜΑΤΩΝ'],
  ['ΕΠΛΧΙΑΣ', '*', 'Α', 'ΟΠΛΟΝΟΜΟΣ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Θ', 'ΕΚΠΑΙΔΕΥΤΡΙΑ'],
  ['ΛΧΙΑΣ', 'ΠΖ', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Θ', 'ΕΚΠΑΙΔΕΥΤΡΙΑ'],
  ['ΛΧΙΑΣ', 'ΜΧ', 'Α', 'ΜΗΧΑΝΙΚΟΣ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', 'ΥΓ', 'Θ', 'ΝΟΣΗΛΕΥΤΡΙΑ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Α', 'ΕΚΠΑΙΔΕΥΤΗΣ'],
  ['ΛΧΙΑΣ', '*', 'Θ', 'ΕΚΠΑΙΔΕΥΤΡΙΑ'],
];

const ARM: Record<World['kind'], string> = { ili: 'ΤΘ', lochos: 'ΠΖ', pyr: 'ΠΒ' };
/** Officer titles of an ίλη have other names in a λόχος and a πυροβολαρχία. */
const rankFor = (w: World, rank: string): string => (w.kind !== 'ili' && rank === 'ΙΛΧΟΣ' ? 'ΛΓΟΣ' : rank);
const roleFor = (w: World, role: string): string =>
  kindText(w.kind === 'lochos' ? role.replace('ου ΟΥΛΑΜΟΥ', 'ης ΔΙΜΟΙΡΙΑΣ') : role, w.kind, 'ili');

export function makeCadre(w: World): CadreSpec[] {
  const used = new Set<string>();
  return LIST.map(([rank, spec, sex, role]) => {
    let base = w.rnd.pick(SURNAMES);
    while (used.has(base)) base = w.rnd.pick(SURNAMES);
    used.add(base);
    return {
      rank: rankFor(w, rank),
      spec: spec === '*' ? ARM[w.kind] : spec,
      last: sex === 'Θ' ? feminine(base) : base,
      first: w.rnd.pick(sex === 'Θ' ? FEMALE_NAMES : MALE_NAMES),
      sex,
      role: roleFor(w, role),
    };
  });
}

/** «ΕΠΛΧΙΑΣ (ΤΘ) ΕΠΩΝΥΜΟ ΟΝΟΜΑ». */
export const signatureOf = (c: CadreSpec): string => `${c.rank} (${c.spec}) ${c.last} ${c.first}`;

/** The record of a member as `saveCadre` takes it. */
export function cadreRecord(w: World, c: CadreSpec, i: number) {
  const n = numbersOf(w.slot);
  return {
    ...c,
    am: n.am(i),
    phone: '69' + w.rnd.digits(8),
    ...(i < 10 ? { weapon: n.pistol(i), wtype: 'COLT M1911A1' } : {}),
    ...(i % 4 === 0 ? { iban: 'GR' + w.rnd.digits(25), amka: w.rnd.digits(11), afm: w.rnd.digits(9) } : {}),
    religion: 'Χριστιανός Ορθόδοξος',
  };
}
