// The list of «Ευεργετικά Μέτρα»: the four built-in measures first, then the own ones, with the members who have each.
//
// Purpose: `measureItems` (one item per measure with its members and their state today), `BUILTIN_MEASURES`, `builtinOf`,
//   `activeMembers` (how many members have a measure that holds today) and `measureName`.
// Does NOT: stop anyone from a duty (measures.ts and the checks of dutyEligible.ts do), save anything or draw anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: PA.4 (Michael 15/12): the four measures of today («Στοιχεία υπηρεσιών» of each member: `none`, `only`, `no24`,
//   `noDow`) are shown as the first four items of the list, read from the same fields: no data moves and an older version
//   keeps working. Only the own measures are stored in the new fields.
// Covering test: test/pa4-measures-core.test.ts.
import type { ISODate } from '../lib/dates';
import type { CadreDutyPerson } from '../model/cadreRecord';
import type { Measure } from '../model/measures';
import type { AppState } from '../model/state';
import { orderedCadre } from './cadre';
import { readMeasures, readMemberMeasures } from './measureRead';
import { allMeasures, isReadyId, sameAsReady } from './readyMeasures';
import { memberEnd } from './measures';

/** A built-in measure: its id ('b:' + the field of `CadreDutyPerson`) and its name. */
export interface BuiltinMeasure {
  id: 'b:none' | 'b:only' | 'b:no24' | 'b:noDow';
  name: string;
}
/** The four built-in measures, in the order of the list. */
export const BUILTIN_MEASURES: readonly BuiltinMeasure[] = [
  { id: 'b:none', name: 'Καμία υπηρεσία' },
  { id: 'b:only', name: 'Μόνο κάποιες υπηρεσίες' },
  { id: 'b:no24', name: 'Όχι 24ωρες' },
  { id: 'b:noDow', name: 'Όχι κάποιες μέρες' },
];
/** The built-in measure with this id, or undefined (an own measure). */
export const builtinOf = (id: string): BuiltinMeasure | undefined => BUILTIN_MEASURES.find((b) => b.id === id);

/** Where a member's measure stands today: it holds, it ended, or it starts later. */
export type MeasureState = 'live' | 'ended' | 'future';

/** One member of a measure. `from` is '' for a built-in measure (it has no start day). */
export interface MeasureMember {
  cid: string;
  from: ISODate | '';
  to: ISODate | '';
  why: string;
  state: MeasureState;
  /** Built-in «Μόνο κάποιες υπηρεσίες»: the service ids. */
  services?: string[];
  /** Built-in «Όχι κάποιες μέρες»: the weekdays (0 = Sunday). */
  days?: number[];
  /** A measure with `pairNight`: the id of the partner. */
  with?: string;
}

/** One line of the list. `measure` is set for an own measure. */
export interface MeasureItem {
  id: string;
  name: string;
  basic: boolean;
  hidden: boolean;
  /** A ready measure of the ΦΕΚ (id `f:…`); `changed` = the unit stored its own version of it. */
  ready?: boolean;
  changed?: boolean;
  measure?: Measure;
  members: MeasureMember[];
}

const stateOf = (from: ISODate | '', to: ISODate | '', today: ISODate): MeasureState =>
  from && from > today ? 'future' : to && to < today ? 'ended' : 'live';

/** The member of a built-in measure that this person has, or null. */
function builtinMember(
  id: BuiltinMeasure['id'],
  cid: string,
  p: CadreDutyPerson,
  today: ISODate,
): MeasureMember | null {
  const base = { cid, from: '' as const };
  if (id === 'b:none' && p.none)
    return { ...base, to: p.none.until || '', why: '', state: stateOf('', p.none.until || '', today) };
  if (id === 'b:only' && p.only?.services?.length)
    return {
      ...base,
      to: p.only.until || '',
      why: '',
      services: [...p.only.services],
      state: stateOf('', p.only.until || '', today),
    };
  if (id === 'b:no24' && p.no24)
    return { ...base, to: p.no24.until || '', why: p.no24.why || '', state: stateOf('', p.no24.until || '', today) };
  if (id === 'b:noDow' && p.noDow?.length) return { ...base, to: '', why: '', days: [...p.noDow], state: 'live' };
  return null;
}

/**
 * The whole list: the four built-in measures (read from the fields of each member's «Στοιχεία υπηρεσιών»), then the
 * ready ones of the ΦΕΚ, then the own ones of `settings.measures`. Members are the active cadre, in the order of the hierarchy.
 * @param s - the state
 * @param today - ISODate, local app time
 */
export function measureItems(s: AppState, today: ISODate): MeasureItem[] {
  const people = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const stored = readMeasures(s.settings.measures);
  const built = BUILTIN_MEASURES.map(
    (b): MeasureItem => ({
      id: b.id,
      name: b.name,
      basic: true,
      hidden: false,
      members: people.flatMap((c) => {
        const m = builtinMember(b.id, c.id, s.cadreDutyOf?.[c.id] || {}, today);
        return m ? [m] : [];
      }),
    }),
  );
  const mine = allMeasures(s.settings.measures).map(
    (m): MeasureItem => ({
      id: m.id,
      name: m.name,
      basic: false,
      hidden: !!m.hidden,
      ...(isReadyId(m.id) ? { ready: true, changed: stored.some((x) => x.id === m.id && !sameAsReady(x)) } : {}),
      measure: m,
      members: people.flatMap((c) => {
        const mm = readMemberMeasures(s.cadreDutyOf?.[c.id]?.measures).find((x) => x.mid === m.id);
        if (!mm) return [];
        const to = memberEnd(m, mm) || '';
        const partner = mm.with ? { with: mm.with } : {};
        return [{ cid: c.id, from: mm.from, to, why: mm.why || '', state: stateOf(mm.from, to, today), ...partner }];
      }),
    }),
  );
  return [...built, ...mine];
}

/** The name of a measure by id (built-in or own); the id itself when it is unknown. */
export const measureName = (s: Pick<AppState, 'settings'>, id: string): string =>
  builtinOf(id)?.name ?? allMeasures(s.settings.measures).find((m) => m.id === id)?.name ?? id;

/** How many active members have a measure that holds today (the number in the tab). */
export function activeMembers(s: AppState, today: ISODate): number {
  const live = new Set<string>();
  for (const it of measureItems(s, today)) for (const m of it.members) if (m.state === 'live') live.add(m.cid);
  return live.size;
}
