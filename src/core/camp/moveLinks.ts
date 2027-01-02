// A drawing of the camp that comes from a file of another office: its links and its names here.
//
// Purpose: `matchLinks` (every linked service of the file once, with the service here that it is), `withLinks` (the
//   plans with the ids of this office) and `joinPlans` (put the sketches of the file after those of this office).
// Does NOT: read or open a file (main/features/camp), or ask the user (widgets/camp/ui/OpenFileDialog.tsx).
// Owner layer: core/camp (pure).
// Why: an id like «b1» means another service in another office, so only the NAME says which service it is here.
// Covering test: test/camp-move-links.test.ts.
import { splitLink } from './links';
import { upperKey } from '../lib/text';
import { CAMP_LIMITS } from './readCamp';
import type { CampItem, CampLink, CampPlan } from './types';

/** One service of this office that a link can point to. `seats` = its seat keys (soldiers' services only). */
export interface HereService {
  t: CampLink['t'];
  id: string;
  name: string;
  seats?: string[];
}

/** One linked service of the file. */
export interface LinkMatch {
  /** Tells it apart inside one file: type, id and name. */
  key: string;
  t: CampLink['t'];
  id: string;
  name: string;
  /** True when some place of the file has only some seats of it. */
  partial: boolean;
  /** The service here with the same name; null = the user must answer. */
  here: HereService | null;
  /** True when every «only some seats» of the file stays so with `here`. */
  keeps: boolean;
}

const known = (link: CampLink): boolean => link.t === 'svc' || link.t === 'cadre';

const keyOf = (link: Pick<CampLink, 't' | 'id' | 'name'>): string => `${link.t}|${link.id}|${upperKey(link.name)}`;

const sameName = (a: string, b: string): boolean => upperKey(a) === upperKey(b);

/** The seats of a link stay only with the same id and name, when the service here has every one of them. */
function keptSeats(link: CampLink, here: HereService): string[] | null {
  if (link.t !== 'svc' || !link.seats?.length) return null;
  if (link.id !== here.id || !sameName(link.name, here.name)) return null;
  return link.seats.every((k) => here.seats?.includes(k)) ? link.seats : null;
}

const linksOfPlans = (plans: readonly CampPlan[]): CampLink[] =>
  plans.flatMap((p) => p.items.flatMap((i) => (i.links ?? []).filter(known).flatMap(splitLink)));

/** The service here with this name: the one with the same id when two have the name; null = none. */
function hereOf(link: CampLink, choices: readonly HereService[]): HereService | null {
  const named = choices.filter((c) => c.t === link.t && sameName(c.name, link.name));
  return named.find((c) => c.id === link.id) ?? named[0] ?? null;
}

/** Every linked service of the file once, in the order of the plans. A link type this version does not know is left out. */
export function matchLinks(plans: readonly CampPlan[], choices: readonly HereService[]): LinkMatch[] {
  const links = linksOfPlans(plans);
  // why: a Map keeps the order of the first time a key is put in
  const once = new Map(links.map((l) => [keyOf(l), l] as const));
  return [...once].map(([key, link]) => {
    const here = hereOf(link, choices);
    const partial = links.filter((l) => keyOf(l) === key && l.t === 'svc' && l.seats?.length);
    return {
      key,
      t: link.t,
      id: link.id,
      name: link.name,
      partial: partial.length > 0,
      here,
      keeps: !!here && partial.every((l) => !!keptSeats(l, here)),
    };
  });
}

/** The link as this office keeps it. */
function moved(link: CampLink, here: HereService): CampLink {
  const seats = keptSeats(link, here);
  const { seats: _old, ...rest } = link as CampLink & { seats?: string[] };
  return { ...rest, t: here.t, id: here.id, name: here.name, ...(seats && { seats }) } as CampLink;
}

/** Two links of one place to the same service become one; without `seats` it means the whole service. */
function mergeLinks(links: readonly CampLink[]): CampLink[] {
  const byId = links.reduce((map, link) => {
    const key = `${link.t}|${link.id}`;
    const old = map.get(key);
    if (old?.t !== 'svc' || link.t !== 'svc') return map.set(key, old ?? link);
    const { seats, ...whole } = old;
    return map.set(key, seats && link.seats ? { ...whole, seats: [...new Set([...seats, ...link.seats])] } : whole);
  }, new Map<string, CampLink>());
  return [...byId.values()];
}

function movedItem(item: CampItem, answers: ReadonlyMap<string, HereService | null>): CampItem {
  if (!item.links) return item;
  const links = mergeLinks(
    item.links.filter(known).flatMap(splitLink).flatMap((link) => {
      const here = answers.get(keyOf(link));
      return here ? [moved(link, here)] : [];
    }),
  );
  const { links: _old, ...rest } = item;
  return links.length ? { ...rest, links } : rest;
}

/**
 * The plans with the links of this office.
 * @param answers `LinkMatch.key` → the service here; null or missing = the place stays with no link
 */
export function withLinks(plans: readonly CampPlan[], answers: ReadonlyMap<string, HereService | null>): CampPlan[] {
  return plans.map((p) => ({ ...p, items: p.items.map((i) => movedItem(i, answers)) }));
}

/** `name`, or `name (2)`… when it is taken; cut so that it stays inside the limit of a name. */
function freeName(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  const numbered = (n: number) => {
    const tail = ` (${n})`;
    return Array.from(name)
      .slice(0, CAMP_LIMITS.name - tail.length)
      .join('')
      .concat(tail);
  };
  let n = 2;
  while (taken.has(numbered(n))) n++;
  return numbered(n);
}

/**
 * The sketches of this office, then those of the file with new ids and free names.
 * Null when together they are more than `CAMP_LIMITS.plans`: nothing is cut.
 */
export function joinPlans(
  mine: readonly CampPlan[],
  theirs: readonly CampPlan[],
  newId: () => string,
): CampPlan[] | null {
  if (mine.length + theirs.length > CAMP_LIMITS.plans) return null;
  return theirs.reduce<CampPlan[]>(
    (all, plan) => {
      const name = freeName(plan.name, new Set(all.map((p) => p.name)));
      const items = plan.items.map((i) => ({ ...i, id: newId() }));
      return all.concat({ ...plan, id: newId(), name, items });
    },
    [...mine],
  );
}
