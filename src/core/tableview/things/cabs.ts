// The records of «Απουσία στελέχους»: one absence or penalty of a member, and «Δεν θέλει υπηρεσία».
//
// Purpose: `CABS` = columns and records that overlap the period.
// Does NOT: list members who are out of the strength, or count the days again (core/cadre does).
// Owner layer: core/tableview/things (pure).
// Why: the same records as «Καταστάσεις» with «Στελέχη»; «Ομάδα» is the page that lists the record.
// Covering test: test/tableview-things-more.test.ts.
import { cadreOn } from '../../people/strengthDay';
import { cadreStatusOf, orderedCadre } from '../../cadre/cadre';
import { cadrePageOf, type CadrePage } from '../../cadre/cadrePage';
import { daysCharged } from '../../cadre/leaveDays';
import { dayOrd, type ISODate } from '../../lib/dates';
import type { Cadre, CadreAbs, CadreNoDuty } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import { isCadreReprimand } from '../../people/reprimand';
import { punLevel } from '../../statuses/punLevels';
import { PAGE } from '../columnsMeta';
import { cadreCols, cadreName, type CadreSubject } from './cadrePeople';
import { cadreOwnCols } from './ownCols';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx } from './types';

interface CabsRec extends CadreSubject {
  group: string;
  kind: string;
  start: ISODate;
  end: ISODate;
  inside: number;
  note: string | null;
  free: number;
  charged: number;
  pun?: CadreAbs['pun'];
  reprimand: boolean;
}

const GROUP: Record<CadrePage, string> = { med: 'Ιατρικό', pun: 'Ποινή', leave: 'Άδεια', kin: 'Κίνηση' };
const NO_DUTY = 'Δεν θέλει υπηρεσία';

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'cabs.' + id,
  name,
  section: 'Απουσία στελέχους',
  means,
  how,
  page: PAGE.cadre,
});
const FROM_ABS = 'Από την εγγραφή';
const FROM_PUN = 'Από την ποινή';

const span = (a: ISODate, b: ISODate): number => dayOrd(b) - dayOrd(a) + 1;

const recOf = (c: Cadre, x: CadreAbs | CadreNoDuty, from: ISODate, to: ISODate) => ({
  label: cadreName(c),
  cid: c.id,
  c,
  start: x.from,
  end: x.to,
  inside: Math.max(0, span(x.from > from ? x.from : from, x.to < to ? x.to : to)),
  note: x.note || null,
});

function items({ s, when, from, to }: ThingCtx): CabsRec[] {
  const lists = s.settings.lists;
  const byId = new Map(
    orderedCadre(s.cadreList || [])
      .filter((c) => cadreOn(c, from))
      .map((c) => [c.id, c]),
  );
  const skip = new Set(when.skip || []);
  const abs = (s.cadreAbs || []).flatMap((a): CabsRec[] => {
    const c = byId.get(a.cid);
    if (!c || a.from > to || a.to < from) return [];
    const st = cadreStatusOf(a, lists);
    const page = cadrePageOf(st.col, lists);
    if (skip.has('cabs:' + page)) return [];
    return [
      {
        ...recOf(c, a, from, to),
        key: 'cabs:' + a.id,
        group: GROUP[page],
        kind: st.label,
        free: a.free || 0,
        charged: daysCharged(a, a.from, a.to, false, s.settings),
        ...(a.pun ? { pun: a.pun } : {}),
        reprimand: isCadreReprimand(a, lists),
      },
    ];
  });
  if (skip.has('cabs:noduty')) return abs;
  const noDuty = (s.cadreNoDuty || []).flatMap((x): CabsRec[] => {
    const c = byId.get(x.cid);
    if (!c || x.from > to || x.to < from) return [];
    return [
      {
        ...recOf(c, x, from, to),
        key: 'noduty:' + x.id,
        group: NO_DUTY,
        kind: NO_DUTY,
        free: 0,
        charged: 0,
        reprimand: false,
      },
    ];
  });
  return [...abs, ...noDuty];
}

const cols = (s: AppState): ThingCol<CabsRec>[] => [
  textCol('cabs', w('kind', 'Απουσία στελέχους', 'Το είδος της απουσίας', FROM_ABS), (r) => r.kind, true),
  textCol(
    'cabs',
    w('group', 'Ομάδα', 'Άδεια, ιατρικό, ποινή, κίνηση ή «Δεν θέλει υπηρεσία»', 'Από τη σελίδα που τη δείχνει'),
    (r) => r.group,
    true,
  ),
  dateCol('cabs', w('from', 'Από', 'Η πρώτη μέρα', FROM_ABS), (r) => r.start),
  dateCol('cabs', w('to', 'Έως', 'Η τελευταία μέρα', FROM_ABS), (r) => r.end),
  numCol('cabs', w('days', 'Μέρες', 'Πόσες μέρες είναι όλη η εγγραφή', 'Από το «Από» ως το «Έως»'), (r) =>
    span(r.start, r.end),
  ),
  numCol(
    'cabs',
    {
      ...w(
        'inside',
        'Μέρες στο διάστημα',
        'Πόσες μέρες της εγγραφής πέφτουν στο διάστημα',
        'Μόνο οι μέρες μέσα στο διάστημα',
      ),
      steps: true,
    },
    (r) => r.inside,
  ),
  numCol('cabs', w('free', 'Μέρες που δεν χρεώνονται', 'Αργίες στις άκρες και μέρες πορείας', FROM_ABS), (r) => r.free),
  numCol(
    'cabs',
    w('charged', 'Μέρες χωρίς τις ελεύθερες', 'Οι ημερολογιακές μέρες μείον όσες δεν χρεώνονται', FROM_ABS),
    (r) => (r.group === NO_DUTY ? null : r.charged),
  ),
  textCol('cabs', w('note', 'Σημείωση', 'Η σημείωση της εγγραφής', FROM_ABS), (r) => r.note),
  setCol('cabs', w('isPun', 'Με ποινή', 'Η εγγραφή έχει ποινή', FROM_ABS), (r) => !!r.pun),
  textCol('cabs', w('pun', 'Ποινή', 'Το είδος της ποινής', FROM_PUN), (r) => r.pun?.kind || null, true),
  textCol('cabs', w('by', 'Ποιος την έβαλε', 'Ποιος τιμώρησε', FROM_PUN), (r) => r.pun?.by || null, true),
  textCol(
    'cabs',
    w('level', 'Επίπεδο διοίκησης', 'Το επίπεδο του διοικητή που τιμώρησε', FROM_PUN),
    (r) => punLevel(r.pun?.lvl)?.label ?? null,
    true,
  ),
  textCol('cabs', w('reason', 'Αιτία ποινής', 'Το «διότι» της ποινής', FROM_PUN), (r) => r.pun?.reason || null),
  dateCol('cabs', w('on', 'Μέρα ποινής', 'Η μέρα που τιμωρήθηκε', 'Από την ποινή. Αλλιώς η αρχή της'), (r) =>
    r.pun ? r.pun.on || r.start : null,
  ),
  setCol('cabs', w('reprimand', 'Επίπληξη', 'Μόνο καταγραφή, δεν μετρά ως απουσία', FROM_PUN), (r) => r.reprimand),
  ...cadreCols<CabsRec>('cabs', s),
  ...cadreOwnCols<CabsRec>('cabs', s),
];

/** «Απουσία στελέχους». */
export const CABS = source<CabsRec>('cabs', cols, items);
