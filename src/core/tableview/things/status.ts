// The records of «Κατάσταση»: one leave, medical record, penalty, movement or request of a soldier that touches the period.
//
// Purpose: `STATUS_THING` = columns and records.
// Does NOT: list exits (they are «Έξοδος»), planned moves of the strength, the cadre or «μόνο σημείωση» records.
// Owner layer: core/tableview/things (pure).
// Why: a status is a stretch of days, so one record is one row, with its days inside the period.
// Covering test: test/tableview-things.test.ts.
import { dayOrd, type ISODate } from '../../lib/dates';
import { personMap } from '../../duty/indexes';
import type { Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { TYPES, type Status } from '../../model/status';
import { live, statusLbl } from '../../people/kinds';
import { lvStart, preOf } from '../../statuses/hours';
import { punLevel } from '../../statuses/punLevels';
import { PAGE } from '../columnsMeta';
import type { ColPage } from '../types';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';

interface StatusRec extends SoldierRec {
  kind: string;
  type: string;
  why: string | null;
  start: ISODate;
  end: ISODate | null;
  open: boolean;
  /** Days of the whole record; null when it has no end. */
  days: number | null;
  /** Days inside the period. */
  inside: number;
  /** The record behind it; a request has none. */
  st?: Status;
}

const w = (id: string, name: string, means: string, how: string, page: ColPage): Words => ({
  id: 'status.' + id,
  name,
  section: 'Κατάσταση',
  means,
  how,
  page,
});

/** «Ομάδα»: the words of the screens. */
const KIND: Record<string, string> = {
  med: 'Ιατρικό',
  abs: 'Άδεια',
  pun: 'Ποινή',
  kol: 'Κωλυόμενος',
  // ΣΤΕΠ and «Νοσοκομείο» are records of «Ιατρικά», like the medical ones
  other: 'Ιατρικό',
};
/** Unauthorised absences: «Ιατρικά» lists them too, but they are not medical. */
const ABSENT: ReadonlySet<Status['type']> = new Set(['AGN', 'LIP', 'ADK']);
const kindWord = (st: Status): string => {
  if (st.type === 'APS') return 'Κίνηση';
  if (ABSENT.has(st.type)) return 'Άλλη απουσία';
  return KIND[TYPES[st.type].cat] || TYPES[st.type].long;
};

const span = (a: ISODate, b: ISODate): number => dayOrd(b) - dayOrd(a) + 1;
const overlapDays = (a: ISODate, b: ISODate, from: ISODate, to: ISODate): number =>
  Math.max(0, span(a > from ? a : from, b < to ? b : to));

function statusRec(s: AppState, st: Status, p: Person, from: ISODate, to: ISODate): StatusRec {
  const start = lvStart(st);
  const end = st.open ? null : st.to;
  return {
    key: 's:' + st.id,
    label: (p.last + ' ' + p.first).trim(),
    pid: p.id,
    p,
    kind: kindWord(st),
    type: statusLbl(st, s.settings.lists),
    why: st.kind || st.dest || null,
    start,
    end,
    open: !!st.open,
    days: end ? span(start, end) : null,
    inside: overlapDays(start, end ?? to, from, to),
    st,
  };
}

const decisionWord = (r: { decision?: 'ok' | 'no'; old?: boolean }): string =>
  r.decision === 'ok'
    ? 'Εγκρίθηκε'
    : r.decision === 'no'
      ? 'Απορρίφθηκε'
      : r.old
        ? 'Παλιά, χωρίς απάντηση'
        : 'Περιμένει';

function items({ s, when, from, to }: ThingCtx): StatusRec[] {
  const pm = personMap(s.people);
  const statuses = live(s).flatMap((st): StatusRec[] => {
    const p = pm.get(st.pid);
    if (!p || TYPES[st.type].cat === 'out') return [];
    const start = lvStart(st);
    if (start > to || (!st.open && st.to < from)) return [];
    return [statusRec(s, st, p, from, to)];
  });
  const requests = s.requests.flatMap((r): StatusRec[] => {
    const p = pm.get(r.pid);
    if (!p || r.date < from || r.date > to) return [];
    const l = r.leave;
    const a = l?.from ?? r.date;
    const b = l?.to ?? r.date;
    return [
      {
        key: 'r:' + r.id,
        label: (p.last + ' ' + p.first).trim(),
        pid: p.id,
        p,
        kind: 'Αίτηση',
        type: decisionWord(r),
        why: l ? l.kind || TYPES[l.type].long : null,
        start: a,
        end: b,
        open: false,
        days: l ? span(a, b) : null,
        inside: l ? overlapDays(a, b, from, to) : 0,
      },
    ];
  });
  const all = [...statuses, ...requests];
  return when.skip?.length ? all.filter((r) => !when.skip!.includes(r.kind)) : all;
}

/** «Μέρα ποινής» is the start when no other day was written, as the page writes it. */
const punDay = (st: Status): ISODate => st.on || st.from;

/** The facts of the record itself; a request has none of them («—»). */
const statusFacts = (): ThingCol<StatusRec>[] => {
  const text = (id: string, name: string, means: string, page: ColPage, get: (st: Status) => string | undefined) =>
    textCol<StatusRec>('status', w(id, name, means, 'Από την εγγραφή', page), (r) => (r.st && get(r.st)) || null);
  const pun = (get: (st: Status) => string | undefined) => (st: Status) => (st.type === 'PUN' ? get(st) : undefined);
  return [
    text('note', 'Σημείωση', 'Η σημείωση της εγγραφής', PAGE.med, (st) => st.note),
    text(
      'by',
      'Ποιος την έβαλε',
      'Ποιος τιμώρησε',
      PAGE.pun,
      pun((st) => st.by),
    ),
    text(
      'level',
      'Επίπεδο διοίκησης',
      'Το επίπεδο του διοικητή που τιμώρησε',
      PAGE.pun,
      pun((st) => punLevel(st.byLvl)?.label),
    ),
    text(
      'reason',
      'Αιτία ποινής',
      'Το «διότι» της ποινής',
      PAGE.pun,
      pun((st) => st.reason),
    ),
    dateCol(
      'status',
      w('on', 'Μέρα ποινής', 'Η μέρα που τιμωρήθηκε', 'Από την ποινή. Αλλιώς η αρχή της', PAGE.pun),
      (r) => (r.st?.type === 'PUN' ? punDay(r.st) : null),
    ),
    text('out', 'Ώρα αναχώρησης', 'Η ώρα που φεύγει την πρώτη μέρα', PAGE.leave, (st) => st.fromTime),
    text('back', 'Ώρα επιστροφής', 'Η ώρα που γυρίζει την τελευταία μέρα', PAGE.leave, (st) => st.toTime),
    text('dest', 'Προορισμός', 'Πού πάει', PAGE.leave, (st) => st.dest),
    numCol(
      'status',
      w('free', 'Μέρες που δεν χρεώνονται', 'Αργίες στις άκρες και μέρες πορείας', 'Από την εγγραφή', PAGE.leave),
      (r) => (r.st && TYPES[r.st.type].cat === 'abs' ? (r.st.free ?? 0) : null),
    ),
    setCol(
      'status',
      w('onDuty', 'Εν υπηρεσία', 'Αναρρωτική μετά από ατύχημα ή ασθένεια στην υπηρεσία', 'Από την εγγραφή', PAGE.leave),
      (r) => (r.st ? !!r.st.onDuty : null),
    ),
    setCol(
      'status',
      w('early', 'Με προαναχώρηση', 'Έφυγε πριν από την επίσημη αρχή της άδειας', 'Από την εγγραφή', PAGE.leave),
      (r) => (r.st ? !!preOf(r.st) : null),
    ),
    dateCol(
      'status',
      w(
        'official',
        'Επίσημη αρχή άδειας',
        'Η πρώτη μέρα της άδειας όταν έφυγε πιο νωρίς',
        'Από την εγγραφή',
        PAGE.leave,
      ),
      (r) => (r.st && preOf(r.st) ? r.st.leaveFrom! : null),
    ),
  ];
};

const cols = (s: AppState): ThingCol<StatusRec>[] => [
  ...soldierCols<StatusRec>('status', s),
  textCol(
    'status',
    w('kind', 'Ομάδα', 'Άδεια, ιατρικό, ποινή, κίνηση ή αίτηση', 'Από το είδος της εγγραφής', PAGE.med),
    (r) => r.kind,
    true,
  ),
  textCol(
    'status',
    w(
      'type',
      'Κατάσταση',
      'Η κατάσταση όπως τη γράφει η εφαρμογή',
      'Από την εγγραφή. Στην αίτηση: η απάντηση',
      PAGE.med,
    ),
    (r) => r.type,
    true,
  ),
  textCol(
    'status',
    w('why', 'Λόγος', 'Ο λόγος ή το είδος της άδειας', 'Από την εγγραφή', PAGE.leave),
    (r) => r.why,
    true,
  ),
  dateCol('status', w('from', 'Από', 'Η πρώτη μέρα της εγγραφής', 'Από την εγγραφή', PAGE.leave), (r) => r.start),
  dateCol(
    'status',
    w('to', 'Έως', 'Η τελευταία μέρα της εγγραφής', 'Από την εγγραφή. «—» όταν δεν έχει λήξη', PAGE.leave),
    (r) => r.end,
  ),
  numCol(
    'status',
    w(
      'days',
      'Μέρες',
      'Πόσες μέρες είναι όλη η εγγραφή',
      'Από το «Από» ως το «Έως». «—» όταν δεν έχει λήξη',
      PAGE.leave,
    ),
    (r) => r.days,
  ),
  numCol(
    'status',
    {
      ...w(
        'inside',
        'Μέρες στο διάστημα',
        'Πόσες μέρες της εγγραφής πέφτουν στο διάστημα',
        'Μόνο οι μέρες μέσα στο διάστημα',
        PAGE.leave,
      ),
      steps: true,
    },
    (r) => r.inside,
  ),
  setCol(
    'status',
    w('open', 'Ανοιχτή', 'Η εγγραφή δεν έχει λήξη', 'Η δήλωση έγινε χωρίς «Έως»', PAGE.med),
    (r) => r.open,
  ),
  ...statusFacts(),
  ...soldierOwnCols<StatusRec>('status', s),
];

/** «Κατάσταση». */
export const STATUS_THING = source<StatusRec>('status', cols, items);
