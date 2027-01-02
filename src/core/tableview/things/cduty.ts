// The records of «Υπηρεσία στελέχους»: one duty of one member on one day, of the schedule or on a seat.
//
// Purpose: `CDUTY` = columns and records; the column «Μετρά» adds up to the «Υπηρεσίες» of the cadre table.
// Does NOT: fill or judge a duty.
// Owner layer: core/tableview/things (pure).
// Why: the duties come from `dutyIndex`, the same source as «Υπηρεσίες στελεχών».
// Covering test: test/tableview-things-more.test.ts.
import { cadreOn } from '../../people/strengthDay';
import { orderedCadre } from '../../cadre/cadre';
import { dutyCfgOf } from '../../cadre/dutyCfg';
import { dutyIndex, type DayDuty } from '../../cadre/dutyCount';
import { countOf, onceKeyOfCadre } from '../../duty/dutyOnce';
import { holOf } from '../../duty/holidays';
import { dayOrd, dow, isWeekend, type ISODate } from '../../lib/dates';
import type { Cadre, CadreDuty } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import { PAGE } from '../columnsMeta';
import { cadreCols, cadreName, type CadreSubject } from './cadrePeople';
import { cadreOwnCols } from './ownCols';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx } from './types';
import { WEEKDAYS } from './weekdays';

interface CdutyRec extends CadreSubject {
  day: ISODate;
  off: boolean;
  holiday: string | null;
  service: string;
  groups: string | null;
  from: string;
  h24: boolean | null;
  auto: boolean;
  why: string | null;
  /** Free days before this one since his last duty; null = no earlier duty. */
  rest: number | null;
  /** What this record counts: 0 for the second duty of a day with «Μετρά για 1». */
  counts: number;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'cduty.' + id,
  name,
  section: 'Υπηρεσία στελέχους',
  means,
  how,
  page: PAGE.cadre,
});
const FROM_PLAN = 'Από το πρόγραμμα ή τη θέση';

function services(s: AppState) {
  const { groups } = dutyCfgOf(s.settings);
  return {
    byId: new Map(groups.flatMap((g) => g.services.map((x) => [x.id, x] as const))),
    groupsOfSvc: (id: string): string | null =>
      groups
        .filter((g) => g.services.some((x) => x.id === id))
        .map((g) => g.name)
        .join(', ') || null,
  };
}

type Duty = Pick<CdutyRec, 'service' | 'groups' | 'from' | 'h24' | 'auto' | 'why'> & { id: string };

function dutiesOfDay(x: DayDuty, m: ReturnType<typeof services>): Duty[] {
  const roster = x.roster.map((r: CadreDuty): Duty => {
    const svc = m.byId.get(r.svc);
    return {
      id: r.id,
      service: svc?.name ?? r.svc,
      groups: m.groupsOfSvc(r.svc),
      from: 'Πρόγραμμα',
      h24: svc ? !!svc.h24 : null,
      auto: !!r.auto,
      why: r.why || null,
    };
  });
  const seats = x.seat.map(
    (r): Duty => ({
      id: r.k,
      service: r.svc?.name ?? r.label,
      groups: r.svc ? m.groupsOfSvc(r.svc.id) : null,
      from: 'Θέση υπηρεσίας',
      h24: r.svc ? !!r.svc.h24 : null,
      auto: false,
      why: null,
    }),
  );
  return [...roster, ...seats];
}

function recsOf(s: AppState, c: Cadre, days: [ISODate, DayDuty][], x: ThingCtx): CdutyRec[] {
  const m = services(s);
  let last: ISODate | null = null;
  return days.flatMap(([d, x2]) => {
    const list = dutiesOfDay(x2, m);
    const rest = last ? dayOrd(d) - dayOrd(last) - 1 : null;
    let left = countOf(s.dutyOnce, d, onceKeyOfCadre(c.id), list.length);
    if (list.length) last = d;
    if (d < x.from || d > x.to) return [];
    return list.map((duty, i): CdutyRec => {
      const counts = Math.min(1, left);
      left -= counts;
      return {
        ...duty,
        key: 'cduty:' + c.id + '|' + d + '|' + duty.id + '|' + i,
        label: cadreName(c),
        cid: c.id,
        c,
        day: d,
        off: isWeekend(d) || holOf(s.settings, d) != null,
        holiday: holOf(s.settings, d) ?? null,
        rest,
        counts,
      };
    });
  });
}

function items(x: ThingCtx): CdutyRec[] {
  const idx = dutyIndex(x.s);
  return orderedCadre(x.s.cadreList || [])
    .filter((c) => c.active || cadreOn(c, x.from))
    .flatMap((c) =>
      recsOf(
        x.s,
        c,
        [...(idx.get(c.id) || [])].sort((a, b) => a[0].localeCompare(b[0])),
        x,
      ),
    )
    .sort((a, b) => a.day.localeCompare(b.day));
}

const cols = (s: AppState): ThingCol<CdutyRec>[] => [
  textCol('cduty', w('service', 'Υπηρεσία στελέχους', 'Η υπηρεσία που έκανε', FROM_PLAN), (r) => r.service, true),
  dateCol('cduty', w('day', 'Μέρα', 'Η μέρα της υπηρεσίας', FROM_PLAN), (r) => r.day),
  textCol(
    'cduty',
    w('dow', 'Ημέρα εβδομάδας', 'Η μέρα της εβδομάδας', 'Από την ημερομηνία'),
    (r) => WEEKDAYS[dow(r.day)] ?? null,
    true,
  ),
  setCol(
    'cduty',
    {
      ...w('off', 'ΣΚ ή αργία', 'Πέφτει σε Σάββατο, Κυριακή ή αργία', 'Από την ημερομηνία και τις αργίες'),
      steps: true,
    },
    (r) => r.off,
  ),
  textCol('cduty', w('holiday', 'Αργία', 'Το όνομα της αργίας', 'Από τις αργίες'), (r) => r.holiday, true),
  textCol(
    'cduty',
    w(
      'svcgroup',
      'Ομάδα της υπηρεσίας',
      'Σε ποιες ομάδες ανήκει η υπηρεσία',
      'Από τις «Ομάδες» των υπηρεσιών στελεχών',
    ),
    (r) => r.groups,
    true,
  ),
  textCol('cduty', w('source', 'Από πού', 'Πρόγραμμα στελεχών ή θέση υπηρεσίας', FROM_PLAN), (r) => r.from, true),
  setCol('cduty', w('h24', '24ωρη', 'Η υπηρεσία είναι 24ωρη', 'Από την υπηρεσία'), (r) => r.h24),
  setCol('cduty', w('auto', 'Από τη συμπλήρωση', 'Την έβαλε η αυτόματη συμπλήρωση', FROM_PLAN), (r) => r.auto),
  textCol('cduty', w('why', 'Αιτία', 'Γιατί μπήκε', FROM_PLAN), (r) => r.why),
  numCol(
    'cduty',
    w(
      'rest',
      'Μέρες χωρίς υπηρεσία πριν',
      'Πόσες μέρες πέρασαν από την προηγούμενη',
      'Από την προηγούμενη υπηρεσία του',
    ),
    (r) => r.rest,
    { add: false },
  ),
  numCol(
    'cduty',
    {
      ...w('count', 'Μετρά', 'Πόσο μετρά στις υπηρεσίες του', 'Μια μέρα με «Μετρά για 1» μετρά μία φορά'),
      steps: true,
    },
    (r) => r.counts,
  ),
  ...cadreCols<CdutyRec>('cduty', s),
  ...cadreOwnCols<CdutyRec>('cduty', s),
];

/** «Υπηρεσία στελέχους». */
export const CDUTY = source<CdutyRec>('cduty', cols, items);
