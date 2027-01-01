// The groups a soldier can be put in (room, platoon, rank, ΕΣΣΟ, Σ.Ι., Ο/Σ, specialty, post, role; «man» for the filter).
//
// Purpose: `splitBy` = the groups of some soldiers in the order of the page, each with its soldiers.
// Does NOT: count anything.
// Owner layer: core/tableview (pure).
// Why: rows by group, group lines of the person rows and the lists must group the same way.
// Covering test: test/tableview-run.test.ts.
import { collator } from '../lib/text';
import { platoonsOf, roomCfg } from '../model/settingsAccess';
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { roomName, roomsOn } from '../model/roomNames';
import { siOf } from '../people/si';
import { emptyLine, groupField, isOwnKey, ownPlace } from './ownGroups';
import type { GroupKey } from './types';

/** One group with its soldiers. */
export interface Group {
  id: string;
  label: string;
  members: Person[];
}

/** The group of one soldier: `id` ('' = none), the shown label and the order among the groups. */
export interface Place {
  id: string;
  label: string;
  order: number | string;
}
const LAST = Number.MAX_SAFE_INTEGER;
const text = (v: string, none: string): Place =>
  v ? { id: v, label: v, order: v } : { id: '', label: none, order: LAST };

/** The group of a soldier by `key`. */
export function placeOf(s: AppState, key: GroupKey): (p: Person) => Place {
  const st = s.settings;
  if (isOwnKey(key)) return ownPlace(groupField(s, key));
  if (key === 'man') return (p) => ({ id: String(p.id), label: fullName(p), order: fullName(p) });
  if (key === 'room')
    return (p) =>
      p.room == null
        ? { id: '', label: 'Χωρίς θάλαμο', order: LAST }
        : { id: String(p.room), label: roomName(st, p.room), order: p.room };
  if (key === 'platoon') {
    const list = platoonsOf(st);
    return (p) => {
      const i = p.room == null ? -1 : list.findIndex((u) => u.rooms.includes(p.room!));
      return i < 0
        ? { id: '', label: 'Χωρίς ουλαμό', order: LAST }
        : { id: list[i].name, label: list[i].name, order: i };
    };
  }
  if (key === 'rank') return (p) => text(p.rank, 'Χωρίς βαθμό');
  if (key === 'esso') return (p) => text(p.essos, 'Χωρίς ΕΣΣΟ');
  if (key === 'eid') return (p) => text(p.eid || '', 'Χωρίς ειδικότητα');
  if (key === 'spec') return (p) => text(p.spec, 'Χωρίς Ο/Σ');
  if (key === 'post') return (p) => text(p.post || '', 'Χωρίς πόστο');
  if (key === 'role') return (p) => text(p.role || '', 'Χωρίς ρόλο');
  return (p) => text(siOf(p, st.lists).label, 'Χωρίς Σ.Ι.');
}

const byOrder = (a: Place, b: Place) =>
  typeof a.order === 'number' && typeof b.order === 'number'
    ? a.order - b.order || collator.compare(a.label, b.label)
    : typeof a.order === 'number'
      ? 1
      : typeof b.order === 'number'
        ? -1
        : collator.compare(a.order, b.order);

/** True when the key can split: the rooms and platoons need a unit with rooms. */
export const canSplit = (s: AppState, key: GroupKey): boolean => {
  if (isOwnKey(key)) return !!groupField(s, key);
  return (key !== 'room' && key !== 'platoon') || roomsOn(s.settings);
};

/**
 * The name of a group that exists even when nobody is in it now: a room of the unit, a platoon of the list, a series a
 * soldier of the file has. Null when there is no such group.
 */
export function knownGroup(s: AppState, key: GroupKey, id: string): string | null {
  if (!canSplit(s, key)) return null;
  const place = placeOf(s, key);
  const held = s.people.find((p) => place(p).id === id);
  if (held) return place(held).label;
  if (isOwnKey(key)) return emptyLine(s, key, id);
  if (key === 'room') {
    const n = Number(id);
    return Number.isInteger(n) && n >= 1 && n <= roomCfg(s.settings).n ? roomName(s.settings, n) : null;
  }
  return key === 'platoon' && platoonsOf(s.settings).some((u) => u.name === id) ? id : null;
}

/** The groups of `people`, in the order of the page; soldiers with no value come last. */
export function splitBy(s: AppState, key: GroupKey, people: Person[]): Group[] {
  const place = placeOf(s, key);
  const found = new Map<string, { at: Place; members: Person[] }>();
  for (const p of people) {
    const at = place(p);
    const g = found.get(at.id);
    if (g) g.members.push(p);
    else found.set(at.id, { at, members: [p] });
  }
  return [...found.values()]
    .sort((a, b) => byOrder(a.at, b.at))
    .map((g) => ({ id: g.at.id, label: g.at.label, members: g.members }));
}
