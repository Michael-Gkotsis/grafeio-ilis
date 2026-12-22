// The added soldier columns of the duties.
//
// Purpose: `dutyMoreColumns(state)`: the counts of seats over the period (armed, unarmed, by service, above).
// Does NOT: count duties itself: it uses `checkRow`, `dutyCheckCells` and the seats of `soldierDays`.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue-equality.test.ts, test/tableview-catalogue-who.test.ts.
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import { dutyLimitOf } from '../duty/dutyLimit';
import { dutyCheckCells } from '../duty/dutyCheckCells';
import { checkOwnCols, CHECK_BASE } from '../duty/checkCols';
import { checkRow } from '../cadre/checkRoster';
import { counted, ONE, perCol } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { fmtDayName } from './fmt';
import { daysIn } from './period';
import { aboveDays, armedUnits, unarmedUnits, type SeatUnit } from './soldierDays';
import { dayLines, listed, spec } from './soldierCols';
import type { Listed } from './whoCommon';

const unitList = (l: SeatUnit[]): Listed => ({
  heads: ['Θέση'],
  rows: l.map((u) => ({ name: fmtDayName(u.d), cells: [u.seats.map((s) => s.text).join(', ')] })),
  n: l.length,
});
const dutyMore = (): ColDef[] => [
  counted(
    spec(
      'pd.week',
      'Καθημερινές',
      'Υπηρεσίες',
      'Πόσες από τις υπηρεσίες του δεν είναι σε ΣΚ ή αργία',
      'Υπηρεσίες μείον ΣΚ και αργίες',
      PAGE.check,
    ),
    (c, p) => c.duties(p.id) - (c.range.get(p.id)?.hol ?? 0),
  ),
  listed(
    spec(
      'pd.arm',
      'Ένοπλες',
      'Υπηρεσίες',
      'Πόσες από τις υπηρεσίες του ήταν με όπλο',
      'Οι υπηρεσίες σε ένοπλη θέση. Μέρα με δύο υπηρεσίες που μετρά για 1 είναι ένοπλη αν η μία είναι ένοπλη',
      PAGE.check,
      'Όσες έγραψες με το χέρι ή ήρθαν από Excel: δεν έχουν θέση',
    ),
    (c, p) => unitList(armedUnits(c, p)),
  ),
  listed(
    spec(
      'pd.unarm',
      'Άοπλες',
      'Υπηρεσίες',
      'Πόσες από τις υπηρεσίες του ήταν χωρίς όπλο',
      'Οι υπηρεσίες σε άοπλη θέση',
      PAGE.check,
      'Όσες έγραψες με το χέρι ή ήρθαν από Excel: δεν έχουν θέση',
    ),
    (c, p) => unitList(unarmedUnits(c, p)),
  ),
  perCol(
    spec(
      'pd.max',
      'Όριο υπηρεσιών',
      'Υπηρεσίες',
      'Πόσες υπηρεσίες επιτρέπονται για αυτόν',
      'Το δικό του όριο, αλλιώς το όριο των Κανόνων',
      PAGE.people,
    ),
    'none',
    ONE,
    { per: (c, p) => dutyLimitOf(c.s.rules, p)?.max ?? null },
  ),
  listed(
    spec(
      'pd.above',
      'Υπηρεσίες για τη Μονάδα',
      'Υπηρεσίες',
      'Πόσες από τις υπηρεσίες του είναι σε θέσεις του γραφείου πάνω από εμάς',
      'Οι θέσεις που έστειλε το γραφείο πάνω από εμάς',
      PAGE.check,
    ),
    (c, p) => dayLines(aboveDays(c, p)),
  ),
];

/** The check row of one soldier over the period (soldiers have no cadre schedule). */
function checkOf(c: Ctx, p: Person) {
  const days = c.once('check:days', () => daysIn(c.period.from, c.period.to));
  const cells = c.once('check:cells', () => dutyCheckCells(c.s, days).per);
  return checkRow(c.s, p, days, [], cells.get(p.id), new Map());
}

const checkDays = (c: Ctx, p: Person, own: string | null, kind: string | null): Listed => {
  const days = daysIn(c.period.from, c.period.to);
  const cells = c.once('check:cells', () => dutyCheckCells(c.s, days).per).get(p.id);
  const lines = days.flatMap((d) =>
    (cells?.get(d) || [])
      .filter((u) => (own ? u.own === own : u.kind === kind))
      .map((u) => ({ name: fmtDayName(d), cells: [u.code] })),
  );
  return { heads: ['Θέση'], rows: lines, n: lines.length };
};

const serviceColumns = (st: Settings): ColDef[] => {
  const one = (
    id: string,
    name: string,
    list: (c: Ctx, p: Person) => Listed,
    count: (c: Ctx, p: Person) => number,
    local: boolean,
  ): ColDef =>
    counted(
      {
        ...spec(
          id,
          name,
          'Υπηρεσίες',
          'Πόσες υπηρεσίες «' + name + '» έχει στο διάστημα',
          'Όπως η στήλη του «Έλεγχος υπηρεσιών»',
          PAGE.check,
        ),
        family: { id: 'ps', label: 'Μία στήλη για κάθε υπηρεσία' },
        ...(local ? { local: true as const } : {}),
      },
      count,
      list,
    );
  return [
    ...CHECK_BASE.map(([name, kind]) =>
      one(
        'ps:' + kind,
        name,
        (c, p) => checkDays(c, p, null, kind),
        (c, p) => checkOf(c, p).byKind[kind] || 0,
        false,
      ),
    ),
    ...checkOwnCols(st, 'all').map(({ name }) =>
      one(
        'ps:o:' + name,
        name,
        (c, p) => checkDays(c, p, name, null),
        (c, p) => checkOf(c, p).own[name] || 0,
        true,
      ),
    ),
  ];
};

/** The duty columns added to the soldiers. */
export const dutyMoreColumns = (st: Settings): ColDef[] => [...dutyMore(), ...serviceColumns(st)];
