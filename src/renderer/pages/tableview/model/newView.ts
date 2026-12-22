// The choices of «Νέα προβολή»: what a line of the table is, and the sets of columns to start from.
//
// Purpose: `TILES` and `tilesFor`, `otherGroups`, `SECTIONS` and `sectionsFor`, `newDef` = the table of the choices.
// Does NOT: save the view (ui/NewViewDialog.tsx) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: plain lists, so a new kind of line or column set is one more entry here.
// Covering test: test/tableview-views-screen.test.ts.
import type { GroupKey, RowSpec, TableDef } from '../../../../core/tableview';
import { roomsOn } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../shared/domain';
import { DAY_ENDS, firstGroup, offered } from './edit';
import { GROUP_HEAD } from './grid';

/** A choice of «Τι είναι μια γραμμή του πίνακα». */
export interface Tile {
  id: 'person' | 'room' | 'group' | 'day' | 'office';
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
];

export const tilesFor = (s: AppState, hasOffices: boolean): Tile[] =>
  TILES.filter((t) => (t.needs === 'rooms' ? roomsOn(s.settings) : t.needs === 'offices' ? hasOffices : true));

/** The groups of «Άλλη ομάδα»: every group but the room, which has its own tile. */
export const otherGroups = (s: AppState): { id: GroupKey; label: string }[] =>
  (Object.keys(GROUP_HEAD) as GroupKey[])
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

export const sectionsFor = (by: RowSpec['by']): Section[] => SECTIONS.filter((x) => x.cols[by]);

/** The tick that is on when the window opens. */
export const firstTicks = (by: RowSpec['by']): string[] => (by === 'person' ? ['soldier', 'duty'] : ['strength']);

export const rowOf = (s: AppState, tile: Tile['id'], group: GroupKey | ''): RowSpec =>
  tile === 'person' || tile === 'day' || tile === 'office'
    ? { by: tile }
    : { by: 'group', key: tile === 'room' ? 'room' : group || otherGroups(s)[0]?.id || firstGroup(s) };

/** The table of the choices: the columns of the ticked sets that can be shown here, in the order of the sets. */
export function newDef(s: AppState, row: RowSpec, ticks: readonly string[], allOffices: boolean): TableDef {
  const ok = new Set(offered(s, row.by, allOffices).map((c) => c.id));
  const picked = sectionsFor(row.by)
    .filter((x) => ticks.includes(x.id))
    .flatMap((x) => x.cols[row.by] ?? []);
  const cols = [...new Set(picked.length ? picked : sectionsFor(row.by)[0].cols[row.by])].filter((id) => ok.has(id));
  const today = row.by === 'group' || row.by === 'office';
  return {
    v: 1,
    row,
    cols,
    period: { k: today ? 'today' : 'month' },
    ...(row.by === 'day' && { ends: DAY_ENDS }),
  };
}
