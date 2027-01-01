// The records of «Μέτρο στελέχους»: one benefit measure of one member that holds some day of the period.
//
// Purpose: `CMEAS` = columns and records, from `measureItems`.
// Does NOT: name a ready measure of the ΦΕΚ or say what it stops: that is health data, so it says only «Ευεργετικό μέτρο».
// Owner layer: core/tableview/things (pure).
// Why: the same measures and members as the tab «Ευεργετικά Μέτρα».
// Covering test: test/tableview-things-more.test.ts.
import { orderedCadre } from '../../cadre/cadre';
import { dutyCfgOf } from '../../cadre/dutyCfg';
import { measureItems, type MeasureItem, type MeasureMember, type MeasureState } from '../../cadre/measureList';
import { PRIVATE_MEASURE } from '../../cadre/readyMeasures';
import { dayOrd, type ISODate } from '../../lib/dates';
import type { MeasureStops } from '../../model/measures';
import type { AppState } from '../../model/state';
import { cadreCols, cadreName, type CadreSubject } from './cadrePeople';
import { cadreOwnCols } from './ownCols';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx } from './types';

interface CmeasRec extends CadreSubject {
  name: string;
  /** «Βασικό» or «Δικό μου»; null for a ready measure. */
  sort: string | null;
  start: ISODate | null;
  end: ISODate | null;
  state: string;
  live: boolean;
  left: number | null;
  why: string | null;
  stops: string | null;
  partner: string | null;
}

const STATE: Record<MeasureState, string> = { live: 'Ισχύει', ended: 'Έληξε', future: 'Δεν άρχισε' };
const DAY_NAMES = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'cmeas.' + id,
  name,
  section: 'Μέτρο στελέχους',
  means,
  how,
  page: { view: 'cadre', params: { cview: 'measures' }, label: 'Ευεργετικά Μέτρα' },
});
const FROM_MEASURE = 'Από το μέτρο του';

/** The words of what an own measure stops. */
function stopWords(x: MeasureStops, name: (id: string) => string): string | null {
  const parts = [
    x.all && 'Όλες οι υπηρεσίες',
    x.except && 'Όλες εκτός από ' + x.except.map(name).join(', '),
    x.h24 && '24ωρες',
    x.endsAfter && 'Όσες τελειώνουν μετά τις ' + x.endsAfter,
    x.dows?.length && x.dows.map((d) => DAY_NAMES[d]).join(', '),
    x.holidays && 'Αργίες',
    x.night && 'Νυχτερινές',
    x.nightMax !== undefined && 'Το πολύ ' + x.nightMax + ' νυχτερινές τον μήνα',
    x.pairNight && 'Όχι νυχτερινή μαζί με τον συνεργάτη',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/** The words of a built-in measure of one member. */
function basicWords(m: MeasureMember, name: (id: string) => string): string | null {
  if (m.services) return 'Μόνο: ' + m.services.map(name).join(', ');
  if (m.days) return m.days.map((d) => DAY_NAMES[d]).join(', ');
  return null;
}

function recOf(
  it: MeasureItem,
  m: MeasureMember,
  x: Pick<CmeasRec, 'c' | 'label' | 'cid'>,
  names: Names,
  today: ISODate,
): CmeasRec {
  const secret = !!it.ready;
  const end = m.to || null;
  const partner = m.with ? names.cadre.get(m.with) : undefined;
  return {
    ...x,
    key: 'cmeas:' + x.cid + '|' + it.id,
    name: secret ? PRIVATE_MEASURE : it.name,
    sort: secret ? null : it.basic ? 'Βασικό' : 'Δικό μου',
    start: m.from || null,
    end,
    state: STATE[m.state],
    live: m.state === 'live',
    left: end && m.state === 'live' ? dayOrd(end) - dayOrd(today) : null,
    why: secret ? null : m.why || null,
    stops: secret ? null : it.measure ? stopWords(it.measure.stops, names.svc) : basicWords(m, names.svc),
    partner: secret ? null : partner || null,
  };
}

interface Names {
  svc: (id: string) => string;
  cadre: Map<string, string>;
}

function items({ s, when, from, to }: ThingCtx): CmeasRec[] {
  const people = new Map(
    orderedCadre(s.cadreList || [])
      .filter((c) => c.active)
      .map((c) => [c.id, c]),
  );
  const svc = new Map(dutyCfgOf(s.settings).groups.flatMap((g) => g.services.map((x) => [x.id, x.name] as const)));
  const names: Names = {
    svc: (id) => svc.get(id) ?? id,
    cadre: new Map([...people.values()].map((c) => [c.id, cadreName(c)])),
  };
  return measureItems(s, when.today).flatMap((it) =>
    it.members.flatMap((m): CmeasRec[] => {
      const c = people.get(m.cid);
      if (!c || (m.from && m.from > to) || (m.to && m.to < from)) return [];
      return [recOf(it, m, { c, cid: c.id, label: cadreName(c) }, names, when.today)];
    }),
  );
}

const cols = (s: AppState): ThingCol<CmeasRec>[] => [
  textCol(
    'cmeas',
    w('name', 'Μέτρο στελέχους', 'Το ευεργετικό μέτρο', 'Τα έτοιμα λέγονται μόνο «Ευεργετικό μέτρο»'),
    (r) => r.name,
    true,
  ),
  textCol('cmeas', w('kind', 'Είδος μέτρου', 'Βασικό ή δικό σου', FROM_MEASURE), (r) => r.sort, true),
  dateCol('cmeas', w('from', 'Από', 'Η μέρα που άρχισε. «—» στα βασικά', FROM_MEASURE), (r) => r.start),
  dateCol('cmeas', w('to', 'Έως', 'Η τελευταία μέρα. «—» όταν δεν έχει λήξη', FROM_MEASURE), (r) => r.end),
  textCol(
    'cmeas',
    { ...w('state', 'Κατάσταση του μέτρου', 'Ισχύει, έληξε ή δεν άρχισε σήμερα', 'Από τις μέρες του'), now: true },
    (r) => r.state,
    true,
  ),
  setCol('cmeas', { ...w('live', 'Ισχύει', 'Ισχύει σήμερα', 'Από τις μέρες του'), now: true }, (r) => r.live),
  numCol(
    'cmeas',
    { ...w('left', 'Μέρες ως τη λήξη', 'Πόσες μέρες μένουν από σήμερα', 'Από το «Έως»'), now: true },
    (r) => r.left,
    {
      add: false,
    },
  ),
  textCol('cmeas', w('why', 'Αιτία', 'Ο λόγος που γράφτηκε', FROM_MEASURE), (r) => r.why),
  textCol(
    'cmeas',
    w('stops', 'Τι σταματά', 'Ποιες υπηρεσίες δεν κάνει ή ποιες μόνο κάνει', FROM_MEASURE),
    (r) => r.stops,
  ),
  textCol('cmeas', w('partner', 'Συνεργάτης', 'Δεν έχουν νυχτερινή την ίδια μέρα', FROM_MEASURE), (r) => r.partner),
  ...cadreCols<CmeasRec>('cmeas', s),
  ...cadreOwnCols<CmeasRec>('cmeas', s),
];

/** «Μέτρο στελέχους». */
export const CMEAS = source<CmeasRec>('cmeas', cols, items);
