// The records of «Υπηρεσία»: one seat of one day of the period, empty seats included.
//
// Purpose: `SEAT` = columns and records.
// Does NOT: list duties that are written without a seat (from Excel or from another office).
// Owner layer: core/tableview/things (pure).
// Why: the seats of a day are `postsOn`, so the empty ones equal «Κενές θέσεις».
// Covering test: test/tableview-things.test.ts.
import { dow, isWeekend } from '../../lib/dates';
import { postsOn } from '../../duty/posts';
import { holOf } from '../../duty/holidays';
import { cadreOf, personMap } from '../../duty/indexes';
import type { AppState } from '../../model/state';
import { blockName } from '../../reports/rowInfo';
import { PAGE } from '../columnsMeta';
import { daysIn } from '../period';
import { dateCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';

interface SeatRec extends SoldierRec {
  day: string;
  weekday: string;
  off: boolean;
  service: string;
  seat: string;
  hours: string | null;
  armed: boolean;
  empty: boolean;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'seat.' + id,
  name,
  section: 'Υπηρεσία',
  means,
  how,
  page: PAGE.guard,
});

const WEEKDAYS: Record<string, string> = {
  Κυρ: 'Κυριακή',
  Δευ: 'Δευτέρα',
  Τρί: 'Τρίτη',
  Τετ: 'Τετάρτη',
  Πέμ: 'Πέμπτη',
  Παρ: 'Παρασκευή',
  Σάβ: 'Σάββατο',
};

function items({ s, from, to }: ThingCtx): SeatRec[] {
  const pm = personMap(s.people);
  return daysIn(from, to).flatMap((d) => {
    const taken = s.guards?.[d] || {};
    const off = isWeekend(d) || holOf(s.settings, d) != null;
    const weekday = WEEKDAYS[dow(d)] || dow(d);
    return postsOn(s.settings, d).map((post): SeatRec => {
      const pid = taken[post.k];
      const p = pid == null ? undefined : pm.get(pid);
      const c = pid != null && !p ? cadreOf(s, pid) : undefined;
      const who = p || c;
      return {
        key: d + '|' + post.k,
        label: who ? (who.last + ' ' + who.first).trim() : pid == null ? 'Κενή' : '—',
        ...(p ? { pid: p.id, p } : {}),
        ...(c ? { cid: c.id } : {}),
        day: d,
        weekday,
        off,
        service: blockName(s, post.block) || '',
        seat: post.label,
        hours: post.hours || null,
        armed: !!post.armed,
        empty: pid == null,
      };
    });
  });
}

const cols = (s: AppState): ThingCol<SeatRec>[] => [
  dateCol('seat', w('day', 'Μέρα', 'Η μέρα της θέσης', 'Η μέρα της υπηρεσίας'), (r) => r.day),
  textCol('seat', w('dow', 'Ημέρα εβδομάδας', 'Η μέρα της εβδομάδας', 'Από την ημερομηνία'), (r) => r.weekday, true),
  setCol(
    'seat',
    {
      ...w('off', 'ΣΚ ή αργία', 'Η θέση πέφτει σε Σάββατο, Κυριακή ή αργία', 'Από την ημερομηνία και τις αργίες'),
      steps: true,
    },
    (r) => r.off,
  ),
  textCol('seat', w('service', 'Υπηρεσία', 'Η υπηρεσία της θέσης', 'Από τις υπηρεσίες'), (r) => r.service, true),
  textCol('seat', w('seat', 'Θέση', 'Η θέση μέσα στην υπηρεσία', 'Από τις υπηρεσίες'), (r) => r.seat, true),
  textCol('seat', w('hours', 'Ώρες', 'Οι ώρες της θέσης', 'Από τις υπηρεσίες'), (r) => r.hours, true),
  setCol('seat', { ...w('armed', 'Ένοπλη', 'Η θέση είναι ένοπλη', 'Από τις υπηρεσίες'), steps: true }, (r) => r.armed),
  setCol(
    'seat',
    { ...w('empty', 'Κενή θέση', 'Η θέση δεν έχει άνθρωπο', 'Καμία ανάθεση για τη μέρα'), steps: true },
    (r) => r.empty,
  ),
  ...soldierCols<SeatRec>('seat', s),
  ...soldierOwnCols<SeatRec>('seat', s),
];

/** «Υπηρεσία». */
export const SEAT = source<SeatRec>('seat', cols, items);
