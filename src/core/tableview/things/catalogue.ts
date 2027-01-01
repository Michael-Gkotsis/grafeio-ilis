// The kinds of rows of other things, their words, their columns and their start columns.
//
// Purpose: `THINGS` (heading and count words), `START_COLS`, `thingSource`, `thingCols`, `thingCol`, `fitsRow`.
// Does NOT: count (run.ts).
// Owner layer: core/tableview/things (pure).
// Why: the engine and the screen ask one place what fits a kind of row.
// Covering test: test/tableview-things.test.ts.
import type { AppState } from '../../model/state';
import type { ColText, RowSpec, ThingKey } from '../types';
import { AEV } from './aev';
import { CABS } from './cabs';
import { CADRE } from './cadre';
import { CDUTY } from './cduty';
import { CMEAS } from './cmeas';
import { END } from './end';
import { MATERIAL } from './material';
import { NOTE } from './note';
import { OUT_THING } from './out';
import { PLACE } from './place';
import { REQ } from './req';
import { BED_THING, LOCKER_THING } from './roomPlaces';
import { ROOM_THING } from './rooms';
import { SEAT } from './seat';
import { SMOVE } from './smove';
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
  /** The kind in the plural, as a title. */
  title: string;
  /** «κάθε …»: one record of this kind. */
  each: string;
  /** The order of the rows when nothing is sorted. */
  order: string;
  one: string;
  many: string;
  /** The gender of `one`: «Ποια οχήματα», «καμία αίτηση». */
  g: 'm' | 'f' | 'n';
  /** The genitive plural in capitals, for the title of a paper: «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ». */
  gen: string;
}

export const THINGS: Record<ThingKey, ThingWords> = {
  cadre: {
    head: 'Στέλεχος',
    title: 'Στελέχη',
    each: 'στέλεχος',
    name: 'Στέλεχος',
    order: 'Στέλεχος',
    one: 'στέλεχος',
    many: 'στελέχη',
    g: 'n',
    gen: 'ΣΤΕΛΕΧΩΝ',
  },
  status: {
    head: 'Κατάσταση',
    title: 'Καταστάσεις',
    each: 'κατάσταση',
    name: 'Στρατιώτης',
    order: 'όπως γράφτηκαν',
    one: 'εγγραφή',
    many: 'εγγραφές',
    g: 'f',
    gen: 'ΚΑΤΑΣΤΑΣΕΩΝ',
  },
  seat: {
    head: 'Υπηρεσία',
    title: 'Υπηρεσίες',
    each: 'θέση',
    name: 'Όνομα',
    order: 'Μέρα',
    one: 'θέση',
    many: 'θέσεις',
    g: 'f',
    gen: 'ΥΠΗΡΕΣΙΩΝ',
  },
  weapon: {
    head: 'Όπλο',
    title: 'Όπλα',
    each: 'όπλο',
    name: 'Όπλο',
    order: 'Όπλο',
    one: 'όπλο',
    many: 'όπλα',
    g: 'n',
    gen: 'ΟΠΛΩΝ',
  },
  place: {
    head: 'Θέση όπλου',
    title: 'Θέσεις όπλων',
    each: 'θέση όπλου',
    name: 'Θέση',
    order: 'Οπλοβαστός και θέση',
    one: 'θέση',
    many: 'θέσεις',
    g: 'f',
    gen: 'ΘΕΣΕΩΝ ΟΠΛΩΝ',
  },
  wmove: {
    head: 'Κίνηση όπλου',
    title: 'Κινήσεις όπλων',
    each: 'κίνηση όπλου',
    name: 'Όνομα',
    order: 'όπως γράφτηκαν',
    one: 'κίνηση',
    many: 'κινήσεις',
    g: 'f',
    gen: 'ΚΙΝΗΣΕΩΝ ΟΠΛΩΝ',
  },
  out: {
    head: 'Έξοδος',
    title: 'Έξοδοι',
    each: 'έξοδο',
    name: 'Στρατιώτης',
    order: 'Μέρα',
    one: 'έξοδος',
    many: 'έξοδοι',
    g: 'f',
    gen: 'ΕΞΟΔΟΥΧΩΝ',
  },
  vehicle: {
    head: 'Όχημα',
    title: 'Οχήματα',
    each: 'όχημα',
    name: 'Όχημα',
    order: 'Όχημα',
    one: 'όχημα',
    many: 'οχήματα',
    g: 'n',
    gen: 'ΟΧΗΜΑΤΩΝ',
  },
  material: {
    head: 'Υλικό',
    title: 'Υλικό',
    each: 'είδος υλικού',
    name: 'Υλικό',
    order: 'Υλικό',
    one: 'είδος',
    many: 'είδη',
    g: 'n',
    gen: 'ΥΛΙΚΩΝ',
  },
  aev: {
    head: 'Συμβάν μητρώου',
    title: 'Συντηρήσεις και καύσιμα',
    each: 'εγγραφή',
    name: 'Είδος',
    order: 'Μέρα',
    one: 'εγγραφή',
    many: 'εγγραφές',
    g: 'f',
    gen: 'ΣΥΝΤΗΡΗΣΕΩΝ ΚΑΙ ΚΑΥΣΙΜΩΝ',
  },
  req: {
    head: 'Αίτηση',
    title: 'Αιτήσεις',
    each: 'αίτηση',
    name: 'Στρατιώτης',
    order: 'όπως γράφτηκαν',
    one: 'αίτηση',
    many: 'αιτήσεις',
    g: 'f',
    gen: 'ΑΙΤΗΣΕΩΝ',
  },
  smove: {
    head: 'Κίνηση δύναμης',
    title: 'Κινήσεις δύναμης',
    each: 'κίνηση δύναμης',
    name: 'Στρατιώτης',
    order: 'όπως γράφτηκαν',
    one: 'κίνηση',
    many: 'κινήσεις',
    g: 'f',
    gen: 'ΚΙΝΗΣΕΩΝ ΔΥΝΑΜΗΣ',
  },
  end: {
    head: 'Λήξη',
    title: 'Λήξεις',
    each: 'λήξη',
    name: 'Όνομα',
    order: 'Μέρα',
    one: 'λήξη',
    many: 'λήξεις',
    g: 'f',
    gen: 'ΛΗΞΕΩΝ',
  },
  note: {
    head: 'Σημείωση',
    title: 'Σημειώσεις',
    each: 'σημείωση',
    name: 'Σημείωση',
    order: 'όπως γράφτηκαν',
    one: 'σημείωση',
    many: 'σημειώσεις',
    g: 'f',
    gen: 'ΣΗΜΕΙΩΣΕΩΝ',
  },
  cabs: {
    head: 'Απουσία στελέχους',
    title: 'Απουσίες στελεχών',
    each: 'απουσία στελέχους',
    name: 'Στέλεχος',
    order: 'όπως γράφτηκαν',
    one: 'απουσία',
    many: 'απουσίες',
    g: 'f',
    gen: 'ΑΠΟΥΣΙΩΝ ΣΤΕΛΕΧΩΝ',
  },
  cduty: {
    head: 'Υπηρεσία στελέχους',
    title: 'Υπηρεσίες στελεχών',
    each: 'υπηρεσία στελέχους',
    name: 'Στέλεχος',
    order: 'Μέρα',
    one: 'υπηρεσία',
    many: 'υπηρεσίες',
    g: 'f',
    gen: 'ΥΠΗΡΕΣΙΩΝ ΣΤΕΛΕΧΩΝ',
  },
  cmeas: {
    head: 'Μέτρο στελέχους',
    title: 'Μέτρα στελεχών',
    each: 'μέτρο στελέχους',
    name: 'Στέλεχος',
    order: 'Μέτρο',
    one: 'μέτρο',
    many: 'μέτρα',
    g: 'n',
    gen: 'ΜΕΤΡΩΝ ΣΤΕΛΕΧΩΝ',
  },
  room: {
    head: 'Θάλαμος',
    title: 'Θάλαμοι',
    each: 'θάλαμο',
    name: 'Θάλαμος',
    order: 'Θάλαμος',
    one: 'θάλαμος',
    many: 'θάλαμοι',
    g: 'm',
    gen: 'ΘΑΛΑΜΩΝ',
  },
  bed: {
    head: 'Κρεβάτι',
    title: 'Κρεβάτια',
    each: 'κρεβάτι',
    name: 'Κρεβάτι',
    order: 'Θάλαμος και αριθμός',
    one: 'κρεβάτι',
    many: 'κρεβάτια',
    g: 'n',
    gen: 'ΚΡΕΒΑΤΙΩΝ',
  },
  locker: {
    head: 'Φοριαμός',
    title: 'Φοριαμοί',
    each: 'φοριαμό',
    name: 'Φοριαμός',
    order: 'Θάλαμος και αριθμός',
    one: 'φοριαμός',
    many: 'φοριαμοί',
    g: 'm',
    gen: 'ΦΟΡΙΑΜΩΝ',
  },
};

/** «3 θέσεις», «1 όπλο». */
export const thingCount = (of: ThingKey, n: number): string => n + ' ' + (n === 1 ? THINGS[of].one : THINGS[of].many);

const SOURCES: Record<ThingKey, ThingSource> = {
  cadre: CADRE,
  status: STATUS_THING,
  seat: SEAT,
  weapon: WEAPON,
  place: PLACE,
  wmove: WMOVE,
  out: OUT_THING,
  vehicle: VEHICLE,
  material: MATERIAL,
  aev: AEV,
  req: REQ,
  smove: SMOVE,
  end: END,
  note: NOTE,
  cabs: CABS,
  cduty: CDUTY,
  cmeas: CMEAS,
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
  place: ['place.rack', 'place.state', 'place.weapon', 'place.type', 'place.holder'],
  wmove: ['wmove.no', 'wmove.reason', 'wmove.outDay', 'wmove.inDay', 'wmove.days'],
  out: ['out.day', 'out.kind', 'out.from', 'out.to'],
  vehicle: ['veh.cat', 'veh.type', 'veh.state', 'veh.next', 'veh.km'],
  material: ['mat.cat', 'mat.type', 'mat.qty', 'mat.holder', 'mat.state'],
  aev: ['aev.day', 'aev.what', 'aev.km', 'aev.litres', 'aev.who'],
  req: ['req.text', 'req.day', 'req.leave', 'req.from', 'req.to', 'req.answer'],
  smove: ['smove.what', 'smove.where', 'smove.from', 'smove.to', 'smove.phase'],
  end: ['end.what', 'end.kind', 'end.day', 'end.left'],
  note: ['note.at', 'note.who', 'note.rem', 'note.open'],
  cabs: ['cabs.kind', 'cabs.group', 'cabs.from', 'cabs.to', 'cabs.days'],
  cduty: ['cduty.service', 'cduty.day', 'cduty.dow', 'cduty.count'],
  cmeas: ['cmeas.name', 'cmeas.from', 'cmeas.to', 'cmeas.state'],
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
  place: 'place',
  wmove: 'wmove',
  out: 'out',
  veh: 'vehicle',
  mat: 'material',
  aev: 'aev',
  req: 'req',
  smove: 'smove',
  end: 'end',
  note: 'note',
  cabs: 'cabs',
  cduty: 'cduty',
  cmeas: 'cmeas',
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
