// State of the wizard parts of PB.4b: the fast table «Γράψε τους γρήγορα» and the step «Θάλαμοι».
// Purpose: `useEssoRooms` keeps the table, the rooms chosen for the new men, the bed limits and the note after «Μοίρασε
//   όσους λείπουν»; it derives the new men (from the Excel preview or from the table) and what the start request adds.
// Does NOT: draw anything, call `window.api` or decide the rules (core/esso/roomPlan.ts, core/esso/fastRows.ts).
// Owner layer: renderer/pages/settings. Why: `useNewEsso` is already as long as a hook may be (PB.4a); this is its second half.
// Covering test: test/pb4b-esso-wizard-ui.test.ts, test/pb4b-esso-rooms.test.ts.
import { useMemo, useState } from 'react';
import type { EssoStart, ImportPreview } from '../../../../shared/api';
import { emptyFast, fastMen, toImportRows, type FastRow } from '../../../../core/esso/fastRows';
import { cleanBeds, menOf, readBeds, type NewMan } from '../../../../core/esso/roomPlan';
import type { Esso } from '../../../../core/esso/esso';
import { roomsOn } from '../../../../core/model/roomNames';
import { roomCfg } from '../../../../core/model/settingsAccess';
import type { Settings } from '../../../../core/model/settings';

/** What the request adds for the fast table, the rooms chosen and the bed limits (nothing when nothing was done). */
export function roomExtras(i: {
  ros: ImportPreview | null;
  fast: boolean;
  table: FastRow[];
  e: Esso;
  pick: Record<number, number>;
  beds: Record<string, number>;
  settings: Settings;
}): Pick<EssoStart, 'rows' | 'rooms' | 'beds'> {
  const rows = !i.ros && i.fast ? toImportRows(i.table, i.e) : [];
  const on = roomsOn(i.settings);
  const picked = Object.entries(i.pick);
  const beds = cleanBeds(i.beds, roomCfg(i.settings).n);
  const changed =
    JSON.stringify(Object.entries(beds).sort()) !==
    JSON.stringify(Object.entries(readBeds(i.settings.roomBeds)).sort());
  return {
    ...(rows.length ? { rows } : {}),
    ...(on && picked.length ? { rooms: { ...i.pick } } : {}),
    ...(on && changed ? { beds } : {}),
  };
}

/**
 * The fast table and the rooms of the new men.
 * @param ros - the Excel preview the sergeant picked (its `men` are the new men), or null
 * @param e - the chosen ΕΣΣΟ (written on the typed rows)
 */
export function useEssoRooms(ros: ImportPreview | null, e: Esso, settings: Settings) {
  const [fast, setFast] = useState(false);
  const [table, setTable] = useState<FastRow[]>(() => [emptyFast()]);
  // the room of a new man chosen in the step «Θάλαμοι»: row index → room
  const [pick, setPick] = useState<Record<number, number>>({});
  const [beds, setBeds] = useState<Record<string, number>>(() => readBeds(settings.roomBeds));
  const [note, setNote] = useState('');
  const men = useMemo<NewMan[]>(
    () => (ros ? (ros.men ?? []) : fast ? menOf(toImportRows(table, e)) : []),
    [ros, fast, table, e],
  );
  const skipRooms = () => {
    setPick({});
    setBeds(readBeds(settings.roomBeds));
    setNote('');
  };
  return {
    fast,
    setFast,
    table,
    setTable,
    typed: fastMen(table).length,
    pick,
    setPick,
    beds,
    setBeds,
    note,
    setNote,
    men,
    hasRooms: roomsOn(settings),
    skipRooms,
    extras: () => roomExtras({ ros, fast, table, e, pick, beds, settings }),
  };
}
