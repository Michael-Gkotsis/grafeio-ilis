// How the page shows the open view.
//
// Purpose: `defOf` (its table with the chosen period), `titleOf` (the name over the table) and the words of a row of the
//   view switch.
// Does NOT: keep or save a view (model/savedViews.ts, model/useViews.ts).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-view.test.ts.
import {
  cmpWords,
  groupWords,
  isOwnKey,
  THINGS,
  type RowSpec,
  type TableDef,
  type ThingKey,
} from '../../../../core/tableview';
import { asksEveryOffice } from '../../../../core/tableview/savedView';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { STEP_ROWS } from './barWords';
import { periodLabel, readPeriod } from './period';
import { ANY_OFFICE, type OfficeWords } from './officeWords';

type Fields = Partial<Pick<AppState, 'ownFields'>>;

/**
 * The table the screen asks: the view with the period of the route. A table of days closes with the mean and the
 * largest number only (the approved mockup has no «Μικρότερο» line).
 */
export function defOf(view: { def: TableDef }, tvp: unknown): TableDef {
  const period = readPeriod(tvp) ?? view.def.period;
  const ends = view.def.row.by === 'day' ? { ends: ['mean', 'max'] as TableDef['ends'] } : {};
  return { ...view.def, period, ...ends };
}

/**
 * Whose numbers the view asks. From the own office a view about every office («Όλη η Μονάδα σήμερα», or one saved while
 * «Όλη η Μονάδα» was shown) reads the copies of the offices below; without this it showed only the own office under that name.
 */
export const askScopeOf = (view: { every?: boolean }, scope: string): string =>
  scope === 'own' && asksEveryOffice(view) ? 'ALL' : scope;

const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

/** «Μέρες · 9 στήλες» at the right of a view in the switch. */
export function viewShape(def: TableDef, every = false, office = ANY_OFFICE, s?: Fields): string {
  const row = def.row;
  if (def.cmp) return 'Σύγκριση: ' + cmpWords(def, [office.one, office.many]) + ' · ' + def.cols.length + ' στήλες';
  const what =
    row.by === 'day'
      ? STEP_ROWS[row.step ?? 'day']
      : row.by === 'person'
        ? 'Στρατιώτες'
        : row.by === 'group'
          ? groupWords(s, row.key).many
          : row.by === 'thing'
            ? cap(THINGS[row.of].many)
            : asksEveryOffice({ every })
              ? office.Many
              : 'Όλο το γραφείο';
  return what + ' · ' + def.cols.length + ' στήλες';
}

export const THING_TITLES: Record<ThingKey, string> = {
  cadre: 'Στελέχη',
  status: 'Καταστάσεις',
  seat: 'Υπηρεσίες',
  weapon: 'Όπλα',
  wmove: 'Κινήσεις όπλων',
  out: 'Έξοδοι',
  vehicle: 'Οχήματα',
};

const CMP_TITLES: Record<string, string> = {
  room: 'θαλάμων',
  platoon: 'ουλαμών',
  esso: 'σειρών ΕΣΣΟ',
  person: 'στρατιωτών',
  period: 'περιόδων',
};

/** What one line is: soldiers under group lines are still soldiers. */
function lineOf(def: TableDef): string {
  const row = def.row;
  // a comparison of periods has its own lines, whatever the rows of the engine are
  if (def.cmp?.by === 'period') return 'period';
  if (row.by === 'group') return 'group:' + row.key;
  if (row.by === 'thing') return 'thing:' + row.of + (row.fold ? ':' + row.under : '');
  if (row.by === 'day' && row.step) return 'day:' + row.step;
  return row.by;
}

function linesName(row: RowSpec, allOffices: boolean, office: OfficeWords, s?: Fields): string {
  if (row.by === 'group') return groupWords(s, row.key).many;
  if (row.by === 'thing') return THING_TITLES[row.of];
  if (row.by === 'day') return STEP_ROWS[row.step ?? 'day'];
  if (row.by === 'person') return 'Στρατιώτες';
  return allOffices ? office.Many : 'Όλο το γραφείο';
}

/**
 * The name over the table, in the Excel and on paper: the name of the view, or, when a line is no longer what it was in
 * the view, the name of the new lines with the period. Without this «Υπηρεσίες του μήνα ανά θάλαμο» headed a list of weapons.
 */
export function titleOf(
  view: { name: string; def: TableDef },
  def: TableDef,
  allOffices: boolean,
  today: ISODate,
  office: OfficeWords = ANY_OFFICE,
  s?: Fields,
): string {
  if (lineOf(view.def) === lineOf(def)) return view.name;
  const cmp = def.cmp;
  if (cmp) {
    const kind = cmp.by === 'group' && def.row.by === 'group' ? def.row.key : cmp.by;
    const name = isOwnKey(kind)
      ? 'Σύγκριση: ' + groupWords(s, kind).head
      : 'Σύγκριση ' + (kind === 'office' ? office.genMany : (CMP_TITLES[kind] ?? ''));
    // the periods are in the headings
    return cmp.by === 'period' ? name : name + ' · ' + periodLabel(def.period, today);
  }
  return linesName(def.row, allOffices, office, s) + ' · ' + periodLabel(def.period, today);
}
