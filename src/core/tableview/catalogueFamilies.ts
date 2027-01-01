// Day families: a column for each Σ.Ι., service, leave kind, move reason and own medical kind.
//
// Purpose: `familyColumns(settings)`.
// Does NOT: count: sets come from `metricsOf`, leave and move kinds from the statuses of the moment.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue.test.ts, test/tableview-catalogue-equality.test.ts.
import { TYPES } from '../model/status';
import type { Settings } from '../model/settings';
import { blocksOf } from '../model/settingsAccess';
import { statusesAt } from '../duty/presence';
import { leaveKeyOf } from '../leaves/rules';
import { MED_LIKE, moveStays, ownMed } from '../people/kinds';
import { isReprimand } from '../people/reprimand';
import { itemKey, listOf, listRows } from '../people/ranks';
import { siCombos, siOf } from '../people/si';
import { dayNum, daySet, type Spec } from './colHelpers';
import { AHEAD_TEXT, PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';
import { seatReason, statusReason } from './reasons';

type Family = NonNullable<Spec['family']>;

const fam = (id: string, label: string): Family => ({ id, label });
/** Each key once (two names can give one key). */
const once = <T>(l: T[], key: (x: T) => string): T[] => [...new Map(l.map((x) => [key(x), x])).values()];

/** The strength of the day by Σ.Ι. label, once for a day (the metric `si:` knows only the men of now). */
const withSi = (c: DayCtx, label: string): Set<number> =>
  c
    .once('siSets', () => {
      const strong = c.set('str.total');
      return c.c.s.people.reduce((m, p) => {
        if (!p.si || !strong.has(p.id)) return m;
        const at = siOf(p, c.c.s.settings.lists).label;
        return m.set(at, (m.get(at) ?? new Set<number>()).add(p.id));
      }, new Map<string, Set<number>>());
    })
    .get(label) ?? new Set<number>();

const siFamily = (st: Settings): ColDef[] =>
  once(siCombos(st.lists?.si), (x) => x).map((label) =>
    daySet(
      {
        id: 'si:' + label,
        name: 'Σ.Ι. ' + label,
        pctName: 'Ποσοστό Σ.Ι. ' + label,
        section: 'Δύναμη',
        means: 'Οι στρατιώτες με Σ.Ι. ' + label,
        how: 'Η Σ.Ι. της καρτέλας τους',
        page: PAGE.people,
        family: fam('si', 'Μία στήλη για κάθε Σ.Ι.'),
      },
      (c) => withSi(c, label),
    ),
  );

/** The services of the metrics (`duty.b:` exists only for these). */
const blocks = (st: Settings) => (blocksOf(st) || st.blocks).filter((b) => !b.hidden);

const serviceFamily = (st: Settings): ColDef[] =>
  blocks(st).map((b) => ({
    ...daySet(
      {
        id: 'duty.b:' + b.id,
        name: b.name,
        pctName: 'Ποσοστό σε υπηρεσία «' + b.name + '»',
        section: 'Υπηρεσίες',
        means: 'Οι στρατιώτες που έχουν θέση στην υπηρεσία «' + b.name + '» τη μέρα',
        how: 'Ο καθένας μετρά μία φορά',
        not: 'Τα στελέχη',
        page: PAGE.guard,
        family: fam('svc', 'Μία στήλη για κάθε υπηρεσία'),
        local: true,
      },
      (c) => c.set('duty.b:' + b.id),
    ),
    reason: seatReason,
  }));

const emptyFamily = (st: Settings): ColDef[] =>
  blocks(st).map((b) =>
    dayNum(
      {
        id: 'duty.be:' + b.id,
        name: b.name + ': κενές',
        section: 'Υπηρεσίες',
        means: 'Οι θέσεις της υπηρεσίας «' + b.name + '» που δεν έχουν άνθρωπο',
        how: 'Οι θέσεις της μείον όσες έχουν όνομα',
        ahead: AHEAD_TEXT,
        page: PAGE.guard,
        family: fam('svcEmpty', 'Κενές θέσεις για κάθε υπηρεσία'),
        local: true,
      },
      (c) => c.num('duty.be:' + b.id),
    ),
  );

/** The soldiers of the `st.<type>` set whose first status of that type at the moment passes `test`. */
const ofStatus = (c: DayCtx, type: 'LEAVE' | 'APS', test: (kind: string | undefined) => boolean): Set<number> =>
  new Set(
    [...c.set('st.' + type)].filter((pid) => {
      const x = statusesAt(c.vc.s, pid, c.d, c.vc.at).find((s) => s.type === type);
      return !!x && test(x.kind);
    }),
  );

const leaveFamily = (st: Settings): ColDef[] =>
  once(listOf(st.lists, 'leaveKinds', { border: !!st.border }), (name) => leaveKeyOf({ type: 'LEAVE', kind: name })!).map(
    (name) => {
      const key = leaveKeyOf({ type: 'LEAVE', kind: name })!;
      return {
        ...daySet(
          {
            id: 'lk:' + key,
            name,
            pctName: 'Ποσοστό σε άδεια «' + name + '»',
            section: 'Άδειες',
            means: 'Όσοι είναι τη μέρα σε άδεια «' + name + '»',
            how: 'Η άδεια αυτού του είδους που καλύπτει τη μέρα',
            page: PAGE.leave,
            clock: true,
            family: fam('leave', 'Μία στήλη για κάθε είδος άδειας'),
          },
          (c) => ofStatus(c, 'LEAVE', (kind) => leaveKeyOf({ type: 'LEAVE', kind }) === key),
        ),
        reason: statusReason((x) => x.type === 'LEAVE'),
      };
    },
  );

const moveFamily = (st: Settings): ColDef[] =>
  once(
    listOf(st.lists, 'moveWhys').filter((w) => moveStays(w, st.lists)),
    itemKey,
  ).map((w) => ({
    ...daySet(
      {
        id: 'mv:' + itemKey(w),
        name: w,
        pctName: 'Ποσοστό με κίνηση «' + w + '»',
        section: 'Καταστάσεις',
        means: 'Όσοι έχουν τη μέρα την κίνηση «' + w + '»',
        how: 'Η κίνηση αυτού του λόγου που καλύπτει τη μέρα',
        page: PAGE.moves,
        clock: true,
        family: fam('move', 'Μία στήλη για κάθε λόγο κίνησης'),
      },
      (c) => ofStatus(c, 'APS', (kind) => itemKey(kind || '') === itemKey(w)),
    ),
    reason: statusReason((x) => x.type === 'APS'),
  }));

/** The user's own medical kinds (the base ones have their own columns). */
export const ownMedNames = (st: Settings): string[] => {
  const base = MED_LIKE.map((k) => TYPES[k].label);
  return once(
    listOf(st.lists, 'medKinds').filter((n) => !base.includes(n)),
    itemKey,
  );
};

const medFamily = (st: Settings): ColDef[] =>
  ownMedNames(st).map((name) => ({
    ...daySet(
      {
        id: 'med.kind:' + name,
        name,
        pctName: 'Ποσοστό με ιατρικό «' + name + '»',
        section: 'Ιατρικά',
        means: 'Όσοι έχουν το ιατρικό «' + name + '» τη μέρα',
        how: 'Το ιατρικό αυτού του είδους που καλύπτει τη μέρα',
        page: PAGE.med,
        clock: true,
        family: fam('med', 'Μία στήλη για κάθε δικό σου ιατρικό'),
      },
      (c) => c.set('med.kind:' + name),
    ),
    reason: statusReason((x) => MED_LIKE.includes(x.type) && ownMed(st.lists, x.kind)?.name === name),
  }));

/** A column for each penalty kind of a day; «Επίπληξη» is only a record, so nobody «has» it on a day. */
const punFamily = (st: Settings): ColDef[] =>
  listRows(st.lists, 'punKinds')
    .filter(({ name }) => !isReprimand({ type: 'PUN', kind: name }, st.lists))
    .map(({ name }) => {
      const key = itemKey(name);
      const ofKind = (x: { type: string; kind?: string }) => x.type === 'PUN' && itemKey(x.kind || '') === key;
      return {
        ...daySet(
          {
            id: 'pun:' + key,
            name,
            pctName: 'Ποσοστό με ποινή «' + name + '»',
            section: 'Ποινές',
            means: 'Όσοι εκτίουν τη μέρα ποινή «' + name + '»',
            how: 'Η ποινή αυτού του είδους που καλύπτει τη μέρα',
            page: PAGE.pun,
            clock: true,
            family: fam('pun', 'Μία στήλη για κάθε είδος ποινής'),
          },
          (c) => new Set([...c.set('st.PUN')].filter((pid) => statusesAt(c.vc.s, pid, c.d, c.vc.at).some(ofKind))),
        ),
        reason: statusReason(ofKind),
      };
    });

/** The day families of the unit. */
export const familyColumns = (st: Settings): ColDef[] => [
  ...siFamily(st),
  ...serviceFamily(st),
  ...emptyFamily(st),
  ...leaveFamily(st),
  ...moveFamily(st),
  ...medFamily(st),
  ...punFamily(st),
];
