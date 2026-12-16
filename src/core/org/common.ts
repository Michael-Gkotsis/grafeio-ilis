// «Κοινές ρυθμίσεις» (L3.5b, pure): what the unit sends down so a company has the same holidays, lists and duty rules.
//
// Purpose: `CommonPayload` (the fields of the command `takeCommon`), `commonOf` (the payload from the unit's own settings and
//   rules), `mergeHolidays`, `mergeLists`, `mergeRules` (the company's side), `commonParts` (the Greek names of the parts).
// Does NOT: run the command (core/commands/handlers/common.ts), send it (main `orgOrder`) or touch signers, forms, rooms, weapons.
// Owner layer: core/org (pure: no fs, no Electron, no React).
// Why (plan answer 3, Michael 8/12): the higher office wins, but only on the three common things. The company keeps what is its
//   own: its own holidays, its own list items, the rule keys that name its rooms or its own duties (`LOCAL_RULES`).
// Covering test: test/levels-common.test.ts.
import type { ISODate } from '../lib/dates';
import type { ListId, ListItem, UserList, UserLists } from '../model/lists';
import type { Rules } from '../model/dutyRules';
import type { Settings } from '../model/settings';
import { itemKey } from '../people/ranks';

/** The three parts a unit can send. */
export type CommonPart = 'holidays' | 'lists' | 'rules';

/** The fields of `takeCommon`: only the parts that are there change the company. */
export type CommonPayload = {
  holidays?: Record<ISODate, string>;
  holidaysOff?: ISODate[];
  holidaysYearly?: string[];
  lists?: UserLists;
  rules?: Partial<Rules>;
};

/**
 * The lists that go down: the ones that are only added or hidden items (ranks, origins, specialities, kinds…). Not `subUnits`
 * («Λόχοι / Ίλες» of unit mode): it names the parts of ONE office, not a common thing.
 */
export const COMMON_LISTS: readonly ListId[] = [
  'soldierRanks',
  'cadreRanks',
  'origins',
  'specs',
  'punKinds',
  'leaveKinds',
  'cadreAbs',
  'medKinds',
  'siUnarmed',
  'weaponTypes',
  'weaponOut',
  'religions',
  'eids',
  'moveWhys',
  'essos',
  'posts',
  'roles',
  'cadreRoles',
];

/** Rule keys that stay with the company: they name its own rooms and its own duties. */
export const LOCAL_RULES: readonly (keyof Rules)[] = ['outRooms', 'strictOrder'];

/** The names of the parts in the history line. */
export const PART_NAMES: Record<CommonPart, string> = {
  holidays: 'Αργίες',
  lists: 'Λίστες',
  rules: 'Κανόνες υπηρεσιών',
};

const unique = <T>(a: readonly T[]): T[] => [...new Set(a)];
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The payload for the parts the user ticked, from the unit's own settings and rules. A part with nothing in it is left out. */
export function commonOf(settings: Settings, rules: Rules, parts: readonly CommonPart[]): CommonPayload {
  const out: CommonPayload = {};
  if (parts.includes('holidays')) {
    out.holidays = { ...settings.holidays };
    if (settings.holidaysOff?.length) out.holidaysOff = [...settings.holidaysOff];
    if (settings.holidaysYearly?.length) out.holidaysYearly = [...settings.holidaysYearly];
  }
  if (parts.includes('lists')) {
    const lists: UserLists = {};
    for (const id of COMMON_LISTS) {
      const l = settings.lists?.[id];
      if (l && (l.add?.length || l.hide?.length))
        lists[id] = { ...(l.add?.length && { add: l.add }), ...(l.hide?.length && { hide: l.hide }) };
    }
    out.lists = lists;
  }
  if (parts.includes('rules')) {
    const r: Partial<Rules> = { ...rules };
    for (const k of LOCAL_RULES) delete r[k];
    out.rules = r;
  }
  return out;
}

/** The parts a payload carries, in the order of the screen. */
export const commonParts = (p: CommonPayload): CommonPart[] => [
  ...(p.holidays || p.holidaysOff || p.holidaysYearly ? (['holidays'] as const) : []),
  ...(p.lists ? (['lists'] as const) : []),
  ...(p.rules ? (['rules'] as const) : []),
];

/** Holidays: the company's own stay, the unit's win on the same date; the removed and the yearly ones are added with no repeat. */
export function mergeHolidays(
  company: Pick<Settings, 'holidays' | 'holidaysOff' | 'holidaysYearly'>,
  unit: CommonPayload,
): Pick<Settings, 'holidays' | 'holidaysOff' | 'holidaysYearly'> {
  const off = unique([...(company.holidaysOff ?? []), ...(unit.holidaysOff ?? [])]).sort();
  const yearly = unique([...(company.holidaysYearly ?? []), ...(unit.holidaysYearly ?? [])]).sort();
  return {
    holidays: { ...company.holidays, ...unit.holidays },
    ...(off.length > 0 && { holidaysOff: off }),
    ...(yearly.length > 0 && { holidaysYearly: yearly }),
  };
}

function mergeList(company: UserList | undefined, unit: UserList): UserList {
  const add = [...(company?.add ?? [])];
  for (const item of unit.add ?? []) {
    const at = add.findIndex((x) => itemKey(x.name) === itemKey(item.name));
    if (at >= 0)
      add[at] = item; // same key: the higher office wins
    else add.push(item);
  }
  const added = new Set((unit.add ?? []).map((x: ListItem) => itemKey(x.name)));
  const hide = unique([...(company?.hide ?? []), ...(unit.hide ?? [])]).filter((k) => !added.has(k));
  return { ...(add.length > 0 && { add }), ...(hide.length > 0 && { hide }) };
}

/** Lists: for each list the unit sends, its items are added or replace the same key; the company's own items stay; hidden keys join. */
export function mergeLists(company: UserLists | undefined, unit: UserLists): UserLists {
  const out: UserLists = { ...company };
  for (const id of COMMON_LISTS) {
    const u = unit[id];
    if (u) out[id] = mergeList(company?.[id], u);
  }
  return out;
}

/** Rules: every shared key is the unit's value (a key the unit has not set goes away); the keys in `LOCAL_RULES` stay. */
export function mergeRules(company: Rules, unit: Partial<Rules>): Rules {
  const out: Record<string, unknown> = { ...company };
  const sharedKeys = new Set<string>(
    [...Object.keys(company), ...Object.keys(unit)].filter((k) => !LOCAL_RULES.includes(k as keyof Rules)),
  );
  for (const k of sharedKeys) {
    const v = (unit as Record<string, unknown>)[k];
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return out as unknown as Rules;
}

/** True when the payload would change nothing on this company (so the command says so instead of writing). */
export function commonChanges(company: { settings: Settings; rules: Rules }, p: CommonPayload): boolean {
  const next = commonApply(company, p);
  return !same(next.settings, company.settings) || !same(next.rules, company.rules);
}

/** The company's settings and rules after the payload. */
export function commonApply(
  company: { settings: Settings; rules: Rules },
  p: CommonPayload,
): { settings: Settings; rules: Rules } {
  let settings = company.settings;
  if (p.holidays || p.holidaysOff || p.holidaysYearly) settings = { ...settings, ...mergeHolidays(settings, p) };
  if (p.lists) settings = { ...settings, lists: mergeLists(settings.lists, p.lists) };
  return { settings, rules: p.rules ? mergeRules(company.rules, p.rules) : company.rules };
}
