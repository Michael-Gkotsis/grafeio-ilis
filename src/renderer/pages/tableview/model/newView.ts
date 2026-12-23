// The choices of «Νέα προβολή»: what a line of the table is, and the sets of columns to start from.
//
// Purpose: `TILES` and `tilesFor`, `otherGroups`, `SECTIONS` and `sectionsFor`, `newDef` = the table of the choices.
// Does NOT: save the view (ui/NewViewDialog.tsx) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: plain lists, so a new kind of line or column set is one more entry here.
// Covering test: test/tableview-views-screen.test.ts.
import {
  START_COLS,
  thingCols,
  type LineGroup,
  type RowSpec,
  type TableDef,
  type ThingKey,
} from '../../../../core/tableview';
import { roomsOn } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../shared/domain';
import { DAY_ENDS, firstGroup, offered } from './edit';
import { GROUP_HEAD } from './grid';
import { colShown, idShown } from './shownCols';
import { offeredThings } from './things';
import { sideShown } from '../../../shared/lib/functions';

/** A choice of «Τι είναι μια γραμμή του πίνακα». */
export interface Tile {
  id: 'person' | 'room' | 'group' | 'day' | 'office' | 'thing';
  label: string;
  /** Only with rooms, or only with offices below. */
  needs?: 'rooms' | 'offices';
}

export const TILES: Tile[] = [
  { id: 'person', label: 'Στρατιώτης' },
  { id: 'room', label: 'Θάλαμος', needs: 'rooms' },
  { id: 'group', label: 'Άλλη ομάδα' },
  { id: 'day', label: 'Μέρα' },
  { id: 'office', label: 'Γραφείο', needs: 'offices' },
  { id: 'thing', label: 'Κάτι άλλο' },
];

/** A kind of line with something to show: soldiers and their groups need «Στρατιώτες». */
function tileShown(s: AppState, id: Tile['id']): boolean {
  if (id === 'thing') return offeredThings(s).length > 0;
  if (id === 'day' || id === 'office') return offered(s, id, false).length > 0;
  return sideShown(s.settings, 'p');
}

export const tilesFor = (s: AppState, hasOffices: boolean): Tile[] =>
  TILES.filter(
    (t) =>
      (t.needs === 'rooms' ? roomsOn(s.settings) : t.needs === 'offices' ? hasOffices : true) && tileShown(s, t.id),
  );

/** The groups of «Άλλη ομάδα»: every group but the room, which has its own tile. */
export const otherGroups = (s: AppState): { id: LineGroup; label: string }[] =>
  (Object.keys(GROUP_HEAD) as LineGroup[])
    .filter((k) => k !== 'room' && (k !== 'platoon' || roomsOn(s.settings)))
    .map((k) => ({ id: k, label: GROUP_HEAD[k] }));

/** A tick of «Ξεκίνα με στήλες από»: its columns for each kind of line. */
export interface Section {
  id: string;
  label: string;
  cols: Partial<Record<RowSpec['by'], string[]>>;
}

export const SECTIONS: Section[] = [
  {
    id: 'soldier',
    label: 'Στοιχεία στρατιώτη',
    cols: { person: ['f.rank', 'f.room', 'f.esso'] },
  },
  {
    id: 'strength',
    label: 'Δύναμη',
    cols: {
      day: ['str.present', 'str.away', 'str.free'],
      group: ['str.total', 'str.present', 'str.away'],
      office: ['str.total', 'str.present', 'str.away'],
    },
  },
  {
    id: 'duty',
    label: 'Υπηρεσίες',
    cols: {
      day: ['duty.men', 'duty.empty'],
      person: ['pd.duty', 'pd.hol', 'dt.last'],
      group: ['pd.men', 'pd.duty', 'pd.per'],
      office: ['duty.men', 'duty.empty', 'pd.duty'],
    },
  },
  {
    id: 'leave',
    label: 'Άδειες',
    cols: {
      day: ['cat.abs', 'look.out', 'look.back'],
      person: ['pd.leave', 'lv.kan'],
      group: ['cat.abs', 'pd.leave'],
      office: ['cat.abs', 'pd.leave'],
    },
  },
  {
    id: 'medical',
    label: 'Ιατρικά',
    cols: {
      day: ['cat.med', 'st.EY'],
      person: ['pd.med', 'pd.meds'],
      group: ['cat.med', 'pd.med'],
      office: ['cat.med', 'pd.med'],
    },
  },
  {
    id: 'exits',
    label: 'Έξοδοι',
    cols: {
      day: ['out.out', 'out.dn', 'out.stay'],
      person: ['pd.out', 'pd.dn', 'dt.out'],
      group: ['pd.out', 'pd.dn'],
      office: ['pd.out', 'pd.dn'],
    },
  },
  {
    id: 'weapons',
    label: 'Οπλισμός',
    cols: {
      day: ['wp.with', 'wp.in', 'wp.out'],
      person: ['f.weapon', 'pd.wmoves'],
      group: ['wp.with', 'wp.in', 'wp.out'],
      office: ['wp.with', 'wp.in', 'wp.out'],
    },
  },
];

/** The ticks of a thing are the sections of its columns: the start columns of each, else its first four. */
function thingSections(s: AppState, of: ThingKey): Section[] {
  const cols = thingCols(s, of).filter((c) => colShown(s.settings, c));
  const start = new Set(START_COLS[of]);
  return [...new Set(cols.map((c) => c.section))].map((section) => {
    const ids = cols.filter((c) => c.section === section).map((c) => c.id);
    const own = ids.filter((id) => start.has(id));
    return { id: 'thing:' + section, label: section, cols: { thing: own.length ? own : ids.slice(0, 4) } };
  });
}

export const sectionsFor = (s: AppState, row: RowSpec): Section[] =>
  row.by === 'thing'
    ? thingSections(s, row.of)
    : SECTIONS.filter((x) => x.cols[row.by]?.some((id) => idShown(s.settings, id)));

/** The ticks that are on when the window opens. */
export function firstTicks(s: AppState, row: RowSpec): string[] {
  if (row.by !== 'thing') return row.by === 'person' ? ['soldier', 'duty'] : ['strength'];
  const start = new Set(START_COLS[row.of]);
  return thingSections(s, row.of)
    .filter((x) => x.cols.thing!.some((id) => start.has(id)))
    .map((x) => x.id);
}

/** @param of - the thing of the tile «Κάτι άλλο»; '' = the first one the unit has */
export function rowOf(s: AppState, tile: Tile['id'], group: LineGroup | '', of: ThingKey | '' = ''): RowSpec {
  if (tile === 'person' || tile === 'day' || tile === 'office') return { by: tile };
  if (tile === 'thing') return { by: 'thing', of: of || offeredThings(s)[0] };
  return { by: 'group', key: tile === 'room' ? 'room' : group || otherGroups(s)[0]?.id || firstGroup(s) };
}

/** The table of the choices: the columns of the ticked sets that can be shown here, in the order of the sets. */
export function newDef(s: AppState, row: RowSpec, ticks: readonly string[], allOffices: boolean): TableDef {
  const ok = new Set(offered(s, row, allOffices).map((c) => c.id));
  const sections = sectionsFor(s, row);
  const picked = sections.filter((x) => ticks.includes(x.id)).flatMap((x) => x.cols[row.by] ?? []);
  const cols = [...new Set(picked.length ? picked : sections[0]?.cols[row.by])].filter((id) => ok.has(id));
  const today = row.by === 'group' || row.by === 'office';
  return {
    v: 1,
    row,
    cols,
    period: { k: today ? 'today' : 'month' },
    ...(row.by === 'day' && { ends: DAY_ENDS }),
  };
}
