// The pure rules of the drawing mode of «Στρατόπεδο».
//
// Purpose: the first plan, what a new piece starts with, which services a place has, the seats of a link, and a new
//   place for a service.
// Does NOT: draw (ui/) or save the drawing (model/useCampDraw.ts).
// Owner layer: renderer/widgets/camp. Why: every change of a link is one pure step, so it can be tested.
// Covering test: test/camp-draw.test.ts.
import { linkPosts, sameLink, splitLink, type CampChoice } from '../../../../core/camp/links';
import { CAMP_PIECES, CAMP_SIZE, PLACE } from '../../../../core/camp/pieces';
import type { CampItem, CampLink, CampPlan } from '../../../../core/camp/types';
import { allPosts, postsOf, seatAlias } from '../../../../core/duty/posts';
import type { Post } from '../../../../core/model/duty';
import type { Settings } from '../../../../core/model/settings';
import { addItem, isPlanError, type MakeItem } from '../../../../core/plan/edit';
import { withPoints, type Point } from '../../../../core/plan/lines';
import { addDays, type ISODate } from '../../../../core/lib/dates';

/** The name of a new duty place; a place with this name takes the name of its first service. */
export const PLACE_NAME = 'Θέση υπηρεσίας';
/** The longest name of a plan. */
export const PLAN_NAME_MAX = 40;

const FENCE: readonly Point[] = [
  [80, 80],
  [1200, 80],
  [2320, 80],
  [2320, 1520],
  [1200, 1520],
  [80, 1520],
];

/** «Στρατόπεδο», then «Στρατόπεδο 2»…: the first name no plan has. */
export function nextPlanName(plans: readonly CampPlan[]): string {
  const taken = new Set(plans.map((p) => p.name));
  const name = (n: number) => (n === 1 ? 'Στρατόπεδο' : `Στρατόπεδο ${n}`);
  return name(Array.from({ length: plans.length + 1 }, (_, i) => i + 1).find((n) => !taken.has(name(n)))!);
}

/** A new plan: a closed fence along the edge and a gate on its lower side, to pull into shape. */
export function newCampPlan(plans: readonly CampPlan[], newId: () => string): CampPlan {
  const fence = withPoints<CampItem>({ id: newId(), k: 'fence', x: 0, y: 0, w: 0, h: 0, closed: true }, FENCE);
  const gate: CampItem = { id: newId(), k: 'gate', x: 1350, y: 1500, w: 100, h: 40 };
  return { id: newId(), name: nextPlanName(plans), ...CAMP_SIZE, items: [fence, gate] };
}

// The points a new line starts with, from its corner.
const START: Readonly<Record<string, { pts: readonly Point[]; closed?: true }>> = {
  fence: {
    pts: [
      [0, 0],
      [300, 0],
      [300, 200],
      [0, 200],
    ],
    closed: true,
  },
  road: {
    pts: [
      [0, 0],
      [300, 0],
    ],
  },
  route: {
    pts: [
      [0, 100],
      [150, 0],
      [300, 100],
    ],
  },
};

/**
 * What the drawing tool calls for a new or copied piece: a new id, the points of a new line, and none of the links,
 * phone or note of the original.
 */
export const makeCampItem =
  (newId: () => string): MakeItem<CampItem> =>
  ({ links: _links, phone: _phone, note: _note, ...item }) => {
    const next: CampItem = { ...item, id: newId() };
    const line = START[next.k];
    if (!line || next.pts) return next;
    const at = line.pts.map(([x, y]): Point => [next.x + x, next.y + y]);
    return withPoints({ ...next, ...(line.closed && { closed: true }) }, at);
  };

/** The piece with this id changed; the same plan when there is none. */
export function patchItem(plan: CampPlan, id: string, patch: Partial<CampItem>): CampPlan {
  if (!plan.items.some((i) => i.id === id)) return plan;
  return { ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) };
}

const linksOf = (item: CampItem): CampLink[] => item.links ?? [];

const linkOf = (choice: CampChoice): CampLink => ({ t: choice.t, id: choice.id, name: choice.name });

const hasDefaultName = (item: CampItem): boolean => !item.label || item.label === PLACE_NAME;

/** Ticks or unticks a service at a place. The first tick on a place with the default name names it. */
export function toggleLink(plan: CampPlan, itemId: string, choice: CampChoice): CampPlan {
  const item = plan.items.find((i) => i.id === itemId);
  if (!item) return plan;
  const links = linksOf(item);
  const on = links.some((l) => sameLink(l, choice));
  // unticking one of the two of an old «Λ/Υ και Δ/Υ» link keeps the other
  const next = on ? links.flatMap(splitLink).filter((l) => !sameLink(l, choice)) : [...links, linkOf(choice)];
  const named = !on && !links.length && hasDefaultName(item) && (item.k === PLACE || item.k === 'route');
  return patchItem(plan, itemId, { links: next, ...(named && { label: choice.name }) });
}

/** True when some place or route of the plan has this service. */
export const hasPlace = (plan: CampPlan, choice: CampChoice): boolean =>
  plan.items.some((i) => linksOf(i).some((l) => sameLink(l, choice)));

/**
 * The seats of a service as the list «Μόνο κάποιες θέσεις…» shows them: those of the set in force, or of whichever set
 * has the service. A seat of a newer version that stands for a seat of the first one is not listed again.
 */
export function serviceSeats(settings: Settings, id: string): Post[] {
  const link: CampLink = { t: 'svc', id, name: '' };
  const now = linkPosts(link, postsOf(settings));
  const posts = now.length ? now : linkPosts(link, allPosts(settings));
  const alias = seatAlias(settings, settings.phase);
  // a deleted first version is not listed, so the seats of the newer one stand for themselves
  return posts.filter((p) => !(p.of && posts.some((q) => q.k === alias.get(p.k))));
}

/** The text of one seat: its code and its hours. */
export const seatText = (post: Post): string =>
  [post.code, post.slots?.join(', ') || post.hrs].filter(Boolean).join(' · ');

/**
 * Writes the seats of the services of a place. `chosen` = service id → seat keys; all seats of a service = no `seats`.
 */
export function withSeats(
  plan: CampPlan,
  itemId: string,
  chosen: ReadonlyMap<string, readonly string[]>,
  settings: Settings,
): CampPlan {
  const item = plan.items.find((i) => i.id === itemId);
  if (!item) return plan;
  const links = linksOf(item).map((link): CampLink => {
    const keys = link.t === 'svc' ? chosen.get(link.id) : undefined;
    if (link.t !== 'svc' || !keys) return link;
    const all = serviceSeats(settings, link.id).every((p) => keys.includes(p.k));
    const { seats: _old, ...rest } = link;
    return all ? rest : { ...rest, seats: [...keys] };
  });
  return patchItem(plan, itemId, { links });
}

/** A new place near the middle of the plan, named and linked; null when the plan cannot take one. */
export function addPlace(
  plan: CampPlan,
  choice: CampChoice,
  make: MakeItem<CampItem>,
): { plan: CampPlan; id: string } | null {
  const next = addItem(plan, CAMP_PIECES, make, PLACE, undefined, choice.name);
  if (isPlanError(next)) return null;
  const id = next.items[next.items.length - 1]!.id;
  return { plan: patchItem(next, id, { links: [linkOf(choice)] }), id };
}

/** The duty day that runs now: before the change hour it is the day of yesterday. `dutyStart` = «HH:MM». */
export function campDayNow(today: ISODate, nowMin: number, dutyStart: string): ISODate {
  const [h, m] = dutyStart.split(':').map(Number);
  return nowMin < (h || 0) * 60 + (m || 0) ? addDays(today, -1) : today;
}
