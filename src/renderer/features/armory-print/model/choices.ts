// The choices of the window: the drawing or the list of racks, and which.
//
// Purpose: `listOf` = the rooms or racks that can be ticked; `tickedKeys`, `paperOf`, `useChoices`.
// Does NOT: draw or ask main.
// Owner layer: renderer/features/armory-print. Why: «all» is kept as null, so a rack drawn later is in it too.
// Covering test: test/armory-print-window.test.ts.
import { useState } from 'react';
import { rackId, type WeaponPaper, type WeaponWhat } from '../../../../core/armory/paper';
import type { Armory } from '../../../../core/armory/places';
import { rackName } from '../../../../core/armory/words';
import type { ISODate } from '../../../../core/lib/dates';
import type { WeaponPlan } from '../../../../core/model/weaponPlan';
import type { PrintStart } from './types';

export interface Choices {
  what: WeaponWhat;
  /** The ticked rooms and racks; null = all. */
  room: string[] | null;
  rack: string[] | null;
}

export interface Row {
  key: string;
  name: string;
}

/** The rooms («Σχέδιο») or the racks («Οπλοβαστός») that can be printed. */
export const listOf = (plans: readonly WeaponPlan[], armory: Armory, what: WeaponWhat): Row[] =>
  what === 'room'
    ? plans.map((p) => ({ key: p.id, name: p.name }))
    : armory.racks.map((r) => ({ key: rackId(r), name: rackName(r.item) }));

export const tickedKeys = (rows: readonly Row[], c: Choices): string[] => {
  const picked = c[c.what];
  return rows.flatMap((r) => (!picked || picked.includes(r.key) ? [r.key] : []));
};

export const paperOf = (rows: readonly Row[], c: Choices, day: ISODate): WeaponPaper => ({
  what: c.what,
  keys: tickedKeys(rows, c),
  day,
});

/** Why nothing can be printed, or '' when it can. */
export const whyNot = (paper: WeaponPaper): string =>
  paper.keys.length ? '' : paper.what === 'room' ? 'Διάλεξε χώρο' : 'Διάλεξε οπλοβαστό';

export function useChoices(start?: PrintStart) {
  const [c, setC] = useState<Choices>({
    what: start?.what ?? 'room',
    room: start?.what === 'room' ? [start.key] : null,
    rack: start?.what === 'rack' ? [start.key] : null,
  });
  const set = (patch: Partial<Choices>) => setC((old) => ({ ...old, ...patch }));
  return { c, set };
}
