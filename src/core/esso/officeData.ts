// «Νέα ΕΣΣΟ…»: the data of the OFFICE that stays, although parts of it name soldiers by number.
//
// Purpose: `officeData` (own fields of the cards, saved views of «Αναλύσεις», orders between offices) for the new state.
// Does NOT: keep the soldiers' own records (stayers.ts) or the cadre and the register (esso.ts).
// Owner layer: core/esso (pure: no fs, no Electron, no React); imported by `esso.ts`.
// Why: the numbers of the soldiers start again from 1, so a number left over from the old series would mean another man.
// Covering test: test/own-fields-esso.test.ts.
import type { AppState } from '../model/state';
import type { OwnField } from '../model/ownField';
import { MAN_COL } from '../tableview/compare';
import { colsIn } from '../tableview/own/walk';
import { viewDef, type SavedView } from '../tableview/savedView';
import type { TableDef } from '../tableview/types';

/** The soldier of a row key of a table: «p12», or «<office>/p12» in «Όλη η Μονάδα»; null = not a soldier's row. */
const pidOf = (key: string): number | null => {
  const m = /(?:^|\/)p(\d+)$/.exec(key);
  return m ? +m[1] : null;
};

/** Every soldier number the table is built on: the filter «Στρατιώτης», a comparison of soldiers, its own rows. */
function menOf(def: TableDef): number[] {
  const conds = [...(def.who ?? []), ...(def.rows ?? [])].flat();
  const filtered = conds.flatMap((c) => (c.f === MAN_COL && (c.op === 'is' || c.op === 'not') ? c.v.map(Number) : []));
  const compared = def.cmp?.by === 'person' ? def.cmp.ids : [];
  const own = def.row.by === 'person' ? (def.ownRows ?? []).flatMap((r) => colsIn(r.f)) : [];
  return [...filtered, ...compared, ...own.flatMap((k) => pidOf(k) ?? [])];
}

/**
 * The view for the new series, or null when it is about a soldier who goes (it would show another man). Rows of leaving
 * soldiers hidden by hand are only taken out of the view. A view this version cannot read stays as it came.
 */
function keptView(v: SavedView, stay: ReadonlySet<number>): SavedView | null {
  const def = viewDef(v);
  if (!def) return v;
  if (menOf(def).some((pid) => !stay.has(pid))) return null;
  if (def.row.by !== 'person') return v;
  const raw = v.def as TableDef;
  const hide = raw.hide?.filter((key) => {
    const pid = pidOf(key);
    return pid === null || stay.has(pid);
  });
  return hide && hide.length < raw.hide!.length ? { ...v, def: { ...raw, hide } } : v;
}

/** Every field stays (also hidden ones); the values of the cadre stay, those of soldiers only for the men who stay. */
const keptField = (f: OwnField, stay: ReadonlySet<number>): OwnField => ({
  ...f,
  vals: Object.fromEntries(Object.entries(f.vals).filter(([k]) => !k.startsWith('p:') || stay.has(+k.slice(2)))),
});

/**
 * What a new ΕΣΣΟ keeps of the office's own data; keys missing in `s` stay missing.
 * `ordersIn` must stay: without it the office above sees its orders as not done, sends them again and they run twice.
 * `proposals` are NOT kept: their stored commands name soldiers of the old series.
 * @param stay ids of the soldiers who stay (empty = none)
 */
export function officeData(s: AppState, stay: ReadonlySet<number>): Partial<AppState> {
  const keep: Partial<AppState> = {};
  if (s.ownFields) keep.ownFields = s.ownFields.map((f) => keptField(f, stay));
  if (s.tableViews) keep.tableViews = s.tableViews.flatMap((v) => keptView(v, stay) ?? []);
  if (s.ordersIn) keep.ordersIn = s.ordersIn;
  if (s.ordersOut) keep.ordersOut = s.ordersOut;
  return keep;
}
