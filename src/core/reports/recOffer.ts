// What «Ποιους αφορά» of a form offers besides the kinds of list: which things of «Αναλύσεις», in which group, under
// which name, and which things it leaves out because an old kind already has the same rows.
//
// Purpose: `COVERED`, `thingLabel`, `recLabel`, `offerGroups`.
// Does NOT: say which things the unit has or shows (renderer/shared/lib/thingsOffered.ts).
// Owner layer: core/reports (pure). Why: no record may be offered twice; the old kinds stay first, because saved forms
//   and their papers rest on them.
// Covering test: test/rec-screens-model.test.ts.
import type { RepKind } from '../model/reportTypes';
import { THINGS } from '../tableview/things/catalogue';
import type { ThingKey } from '../tableview/types';
import type { RecOf } from './recTypes';

/** The things an old kind of list already gives, with the reason. */
export const COVERED: Partial<Record<ThingKey, { kind: RepKind; why: string }>> = {
  cadre: { kind: 'cadre', why: '«Στελέχη»: one row for each cadre member, with its own columns and conditions.' },
  status: { kind: 'status', why: '«Καταστάσεις»: one row for each status of the day, with the data of the soldier.' },
  seat: { kind: 'duty', why: '«Υπηρεσίες ημέρας»: one row for each seat of the day, with who has it.' },
  wmove: { kind: 'wmove', why: '«Κινήσεις όπλων»: one row for each way out of a weapon.' },
};
// why `weapon` is not here: the old «Οπλισμός» has one row for each soldier; the thing has one row for each weapon

const LABELS: Partial<Record<ThingKey, string>> = {
  out: 'Εξοδούχοι',
  weapon: 'Όλα τα όπλα',
  material: 'Υλικά',
  aev: 'Συντηρήσεις, καύσιμα',
};

/** The name of the choice of a thing. */
export const thingLabel = (of: ThingKey): string => LABELS[of] ?? THINGS[of].title;

/** The name of what a table of records holds. */
export const recLabel = (of: RecOf): string => (of === 'soldier' ? 'Στρατιώτες' : thingLabel(of));

/** One choice: an old kind of list, or a thing. */
export type Offer = { kind: RepKind; of?: undefined } | { of: ThingKey; kind?: undefined };
/** One group of choices. */
export interface OfferGroup {
  title: string;
  items: Offer[];
}

const k = (kind: RepKind): Offer => ({ kind });
const t = (of: ThingKey): Offer => ({ of });

const GROUPS: OfferGroup[] = [
  { title: 'Άτομα', items: [k('people'), k('cadre'), t('cadre')] },
  {
    title: 'Καταστάσεις και υπηρεσίες',
    items: [
      k('status'),
      t('status'),
      k('duty'),
      t('seat'),
      t('out'),
      t('req'),
      t('smove'),
      t('end'),
      t('cduty'),
      t('cabs'),
      t('cmeas'),
    ],
  },
  {
    title: 'Υλικό και γραφείο',
    items: [
      k('weapon'),
      t('weapon'),
      t('place'),
      k('wmove'),
      t('wmove'),
      t('vehicle'),
      t('material'),
      t('aev'),
      t('room'),
      t('bed'),
      t('locker'),
      t('note'),
      k('blank'),
    ],
  },
];

// why: the title must not name the duties when no choice of the group is about them (closed function)
const titleOf = (title: string, items: Offer[]): string =>
  title === 'Καταστάσεις και υπηρεσίες' && !items.some((x) => ['duty', 'seat', 'cduty'].includes((x.of ?? x.kind)!))
    ? 'Καταστάσεις'
    : title;

/**
 * The groups with their choices; a group with none is left out.
 * @param kinds - the kinds of list that show
 * @param things - the things that show
 * @param current - the thing of the open table: it stays, also when an old kind covers it
 */
export const offerGroups = (kinds: readonly RepKind[], things: readonly ThingKey[], current?: ThingKey): OfferGroup[] =>
  GROUPS.map((g) => {
    const items = g.items.filter((x) =>
      x.of ? things.includes(x.of) && (x.of === current || !COVERED[x.of]) : kinds.includes(x.kind as RepKind),
    );
    return { title: titleOf(g.title, items), items };
  }).filter((g) => g.items.length);
