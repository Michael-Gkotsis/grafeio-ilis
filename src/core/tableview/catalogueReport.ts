// Day columns of the daily report (ΗΚΑΙ, ΗΚΑΛ, ΗΚΑΠ).
//
// Purpose: `reportColumns(settings)`: the totals and one column for each report column and row.
// Does NOT: count: the numbers come from `metricsOf`, so they equal the report.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Why: «{ΗΚΑΙ}» stays in the texts; catalogue.ts puts the name of the report of the unit.
// Covering tests: test/tableview-catalogue-equality.test.ts.
import { WITH_CADRE } from '../analytics/withCadre';
import type { Settings } from '../model/settings';
import { HK_A, HK_K, hkColsOf, hkRowList } from '../people/hkRows';
import { hkColLabelS } from '../people/hkInfoCols';
import { dayNum, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';

const spec = (id: string, name: string, means: string, how: string, not?: string): Spec => ({
  id,
  name,
  section: '{ΗΚΑΙ}',
  means,
  how,
  ...(not ? { not } : {}),
  page: PAGE.report,
});

const num = (x: Spec): ColDef => dayNum(x, (c) => c.num(x.id));

const inFamily = (x: Spec, id: string, label: string): ColDef => num({ ...x, family: { id, label } });

const totals = (): ColDef[] => [
  num(
    spec(
      'hk.total',
      '{ΗΚΑΙ}: Δύναμη' + WITH_CADRE,
      'Στρατιώτες και στελέχη, όπως τους γράφει η {ΗΚΑΙ}',
      'Το γενικό σύνολο της {ΗΚΑΙ}',
    ),
  ),
  num(
    spec(
      'hk.kol',
      '{ΗΚΑΙ}: Κωλυόμενοι' + WITH_CADRE,
      'Όσοι είναι σε στήλη κωλυομένων της {ΗΚΑΙ}',
      'Υπηρεσία, ΕΥ, ποινή και οι άλλες στήλες κωλυομένων, στρατιώτες και στελέχη',
      'Δεν είναι ο ίδιος αριθμός με τους «Κωλυόμενους» της Δύναμης',
    ),
  ),
  num(
    spec(
      'hk.apo',
      '{ΗΚΑΙ}: Απόντες' + WITH_CADRE,
      'Όσοι είναι σε στήλη απόντων της {ΗΚΑΙ}',
      'Άδειες, νοσοκομείο και οι άλλες στήλες απόντων, στρατιώτες και στελέχη',
      'Τους εξοδούχους, αν η {ΗΚΑΙ} δεν έχει στήλη για αυτούς',
    ),
  ),
  num(
    spec(
      'hk.avail',
      '{ΗΚΑΙ}: Διαθέσιμοι' + WITH_CADRE,
      'Η δύναμη της {ΗΚΑΙ} χωρίς τους απόντες',
      'Δύναμη μείον Απόντες. Οι κωλυόμενοι είναι μέσα',
    ),
  ),
  num(
    spec(
      'hk.soldiers',
      '{ΗΚΑΙ}: Στρατιώτες',
      'Οι στρατιώτες που γράφει η {ΗΚΑΙ}',
      'Το μέρος της δύναμης της {ΗΚΑΙ} χωρίς τα στελέχη',
    ),
  ),
  num(
    spec(
      'hk.cadre',
      '{ΗΚΑΙ}: Στελέχη',
      'Τα στελέχη που γράφει η {ΗΚΑΙ}',
      'Το μέρος της δύναμης της {ΗΚΑΙ} χωρίς τους στρατιώτες',
    ),
  ),
];

const columnFamilies = (st: Settings): ColDef[] => {
  const own = hkColsOf(st.lists);
  const kol = [
    ...HK_K.filter(([k]) => k !== 'bl').map(([k]) => k),
    ...own.filter((o) => o.grp === 'kol').map((o) => o.key),
  ];
  const abs = [...HK_A.map(([k]) => k), ...own.filter((o) => o.grp !== 'kol').map((o) => o.key)];
  const of = (group: 'k' | 'a', key: string): ColDef => {
    const label = hkColLabelS(key, st);
    const kolGroup = group === 'k';
    return inFamily(
      spec(
        'hk.' + group + ':' + key,
        '{ΗΚΑΙ} ' + (kolGroup ? 'κωλ.: ' : 'απ.: ') + label + WITH_CADRE,
        'Όσοι είναι στη στήλη «' + label + '» των ' + (kolGroup ? 'κωλυομένων' : 'απόντων'),
        'Στρατιώτες και στελέχη, όπως τους γράφει η {ΗΚΑΙ}',
      ),
      kolGroup ? 'hkKol' : 'hkApo',
      'Μία στήλη για κάθε στήλη ' + (kolGroup ? 'κωλυομένων' : 'απόντων') + ' της {ΗΚΑΙ}',
    );
  };
  return [...kol.map((k) => of('k', k)), ...abs.map((k) => of('a', k))];
};

const rowFamily = (st: Settings): ColDef[] => {
  const label = 'Μία στήλη για κάθε γραμμή της {ΗΚΑΙ}';
  return hkRowList(st.lists).flatMap((r) => [
    inFamily(
      spec(
        'hk.row:' + r,
        '{ΗΚΑΙ} γραμμή: ' + r,
        'Η δύναμη της γραμμής «' + r + '»',
        'Όσοι μετρούν σε αυτή τη γραμμή της {ΗΚΑΙ}',
      ),
      'hkRow',
      label,
    ),
    inFamily(
      spec(
        'hk.rowa:' + r,
        '{ΗΚΑΙ} γραμμή: ' + r + ', απόντες',
        'Οι απόντες της γραμμής «' + r + '»',
        'Όσοι της γραμμής είναι σε στήλη απόντων',
      ),
      'hkRow',
      label,
    ),
  ]);
};

/** The columns of the daily report. */
export const reportColumns = (st: Settings): ColDef[] => [...totals(), ...columnFamilies(st), ...rowFamily(st)];
