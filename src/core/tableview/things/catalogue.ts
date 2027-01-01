// The kinds of rows of other things, their words, their columns and their start columns.
//
// Purpose: `THINGS` (heading and count words), `START_COLS`, `thingSource`, `thingCols`, `thingCol`, `fitsRow`.
// Does NOT: count (run.ts).
// Owner layer: core/tableview/things (pure).
// Why: the engine and the screen ask one place what fits a kind of row.
// Covering test: test/tableview-things.test.ts.
import type { AppState } from '../../model/state';
import type { ColText, RowSpec, ThingKey } from '../types';
import { CADRE } from './cadre';
import { OUT_THING } from './out';
import { BED_THING, LOCKER_THING } from './roomPlaces';
import { ROOM_THING } from './rooms';
import { SEAT } from './seat';
import { STATUS_THING } from './status';
import type { ThingSource } from './types';
import { VEHICLE } from './vehicle';
import { WEAPON, WMOVE } from './weapon';

/** The words of one kind of row. */
export interface ThingWords {
  /** The chip. */
  head: string;
  /** The heading of the first column: what its names are. */
  name: string;
  /** The order of the rows when nothing is sorted. */
  order: string;
  one: string;
  many: string;
}

export const THINGS: Record<ThingKey, ThingWords> = {
  cadre: { head: 'Στέλεχος', name: 'Στέλεχος', order: 'Στέλεχος', one: 'στέλεχος', many: 'στελέχη' },
  status: { head: 'Κατάσταση', name: 'Στρατιώτης', order: 'όπως γράφτηκαν', one: 'εγγραφή', many: 'εγγραφές' },
  seat: { head: 'Υπηρεσία', name: 'Όνομα', order: 'Μέρα', one: 'θέση', many: 'θέσεις' },
  weapon: { head: 'Όπλο', name: 'Όπλο', order: 'Όπλο', one: 'όπλο', many: 'όπλα' },
  wmove: { head: 'Κίνηση όπλου', name: 'Όνομα', order: 'όπως γράφτηκαν', one: 'κίνηση', many: 'κινήσεις' },
  out: { head: 'Έξοδος', name: 'Στρατιώτης', order: 'Μέρα', one: 'έξοδος', many: 'έξοδοι' },
  vehicle: { head: 'Όχημα', name: 'Όχημα', order: 'Όχημα', one: 'όχημα', many: 'οχήματα' },
  room: { head: 'Θάλαμος', name: 'Θάλαμος', order: 'Θάλαμος', one: 'θάλαμος', many: 'θάλαμοι' },
  bed: { head: 'Κρεβάτι', name: 'Κρεβάτι', order: 'Θάλαμος και αριθμός', one: 'κρεβάτι', many: 'κρεβάτια' },
  locker: { head: 'Φοριαμός', name: 'Φοριαμός', order: 'Θάλαμος και αριθμός', one: 'φοριαμός', many: 'φοριαμοί' },
};

/** «3 θέσεις», «1 όπλο». */
export const thingCount = (of: ThingKey, n: number): string => n + ' ' + (n === 1 ? THINGS[of].one : THINGS[of].many);

const SOURCES: Record<ThingKey, ThingSource> = {
  cadre: CADRE,
  status: STATUS_THING,
  seat: SEAT,
  weapon: WEAPON,
  wmove: WMOVE,
  out: OUT_THING,
  vehicle: VEHICLE,
  room: ROOM_THING,
  bed: BED_THING,
  locker: LOCKER_THING,
};

/** The columns a new table of each thing starts with. */
export const START_COLS: Record<ThingKey, string[]> = {
  cadre: ['cadre.rank', 'cadre.role', 'cadre.state', 'cadre.duties'],
  status: ['status.kind', 'status.type', 'status.why', 'status.from', 'status.to', 'status.days'],
  seat: ['seat.day', 'seat.service', 'seat.seat', 'seat.hours'],
  weapon: ['wpn.type', 'wpn.state', 'wpn.rack', 'wpn.holder', 'wpn.out'],
  wmove: ['wmove.no', 'wmove.reason', 'wmove.outDay', 'wmove.inDay', 'wmove.days'],
  out: ['out.day', 'out.kind', 'out.from', 'out.to'],
  vehicle: ['veh.cat', 'veh.type', 'veh.state', 'veh.next', 'veh.km'],
  room: ['rm.beds', 'rm.taken', 'rm.free', 'rm.cover', 'rm.nobed', 'rm.nolocker', 'rm.tonight'],
  bed: ['bed.room', 'bed.state', 'bed.who', 'bed.locker', 'bed.tonight'],
  locker: ['lk.room', 'lk.state', 'lk.count', 'lk.who'],
};

export const thingSource = (of: ThingKey): ThingSource => SOURCES[of];

/** The columns of the thing `of` for this state. */
export const thingCols = (s: AppState, of: ThingKey): ColText[] => SOURCES[of].cols(s);

/** The kind a column id belongs to, by its first word. */
const PREFIX: Record<string, ThingKey> = {
  cadre: 'cadre',
  status: 'status',
  seat: 'seat',
  wpn: 'weapon',
  wmove: 'wmove',
  out: 'out',
  veh: 'vehicle',
  rm: 'room',
  bed: 'bed',
  lk: 'locker',
};
export const thingOfId = (id: string): ThingKey | undefined => PREFIX[id.slice(0, id.indexOf('.'))];

/** The column with this id, or undefined. */
export function thingCol(s: AppState, id: string): ColText | undefined {
  const of = thingOfId(id);
  return of ? thingCols(s, of).find((c) => c.id === id) : undefined;
}

/** Does the column fit this kind of row? The one rule of the engine and the screen. */
export const fitsRow = (col: Pick<ColText, 'of' | 'rows'>, row: RowSpec): boolean =>
  row.by === 'thing' ? col.of === row.of : !col.of && col.rows.includes(row.by);
