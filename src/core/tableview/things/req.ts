// The records of «Αίτηση»: one request of a soldier, on the day it was made.
//
// Purpose: `REQ` = columns and records.
// Does NOT: answer a request or say who may be approved.
// Owner layer: core/tableview/things (pure).
// Why: the same requests as «Καταστάσεις › Αιτήσεις».
// Covering test: test/tableview-things-more.test.ts.
import { dayOrd, type ISODate } from '../../lib/dates';
import { personMap } from '../../duty/indexes';
import { isWaiting, type PersonRequest } from '../../model/records';
import type { AppState } from '../../model/state';
import { TYPES } from '../../model/status';
import { PAGE } from '../columnsMeta';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';

interface ReqRec extends SoldierRec {
  r: PersonRequest;
  answer: string;
  /** A leave was written from this request. */
  became: boolean;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'req.' + id,
  name,
  section: 'Αίτηση',
  means,
  how,
  page: PAGE.requests,
});
const ASKED = 'Από την αίτηση';

const answerOf = (r: PersonRequest): string =>
  r.decision === 'ok'
    ? 'Εγκρίθηκε'
    : r.decision === 'no'
      ? 'Απορρίφθηκε'
      : r.old
        ? 'Παλιά, χωρίς απάντηση'
        : 'Περιμένει';

const leaveWord = (r: PersonRequest): string | null => (r.leave ? r.leave.kind || TYPES[r.leave.type].long : null);

function items({ s, from, to }: ThingCtx): ReqRec[] {
  const pm = personMap(s.people);
  const leaves = new Set(s.statuses.map((x) => x.id));
  return s.requests.flatMap((r): ReqRec[] => {
    const p = pm.get(r.pid);
    if (!p || r.date < from || r.date > to) return [];
    return [
      {
        key: 'req:' + r.id,
        label: (p.last + ' ' + p.first).trim(),
        pid: p.id,
        p,
        r,
        answer: answerOf(r),
        became: !!r.sid && leaves.has(r.sid),
      },
    ];
  });
}

const days = (a: ISODate, b: ISODate): number => dayOrd(b) - dayOrd(a) + 1;

const cols = (s: AppState): ThingCol<ReqRec>[] => [
  textCol(
    'req',
    w('text', 'Αίτηση', 'Τι ζητά', 'Όπως γράφτηκε στην αίτηση'),
    (x) => x.r.text || leaveWord(x.r) || null,
  ),
  dateCol('req', w('day', 'Μέρα αίτησης', 'Η μέρα που έγινε η αίτηση', ASKED), (x) => x.r.date),
  textCol(
    'req',
    w('kind', 'Είδος αίτησης', 'Αίτηση άδειας ή άλλη', 'Από το αν ζητά άδεια'),
    (x) => (x.r.leave ? 'Άδεια' : 'Άλλη'),
    true,
  ),
  textCol('req', w('leave', 'Είδος άδειας', 'Ποια άδεια ζητά', ASKED), (x) => leaveWord(x.r), true),
  dateCol('req', w('from', 'Από', 'Η πρώτη μέρα που ζητά', ASKED), (x) => x.r.leave?.from ?? null),
  dateCol('req', w('to', 'Έως', 'Η τελευταία μέρα που ζητά', ASKED), (x) => x.r.leave?.to ?? null),
  numCol('req', w('days', 'Μέρες', 'Πόσες μέρες ζητά', 'Από το «Από» ως το «Έως»'), (x) =>
    x.r.leave ? days(x.r.leave.from, x.r.leave.to) : null,
  ),
  textCol('req', w('out', 'Ώρα αναχώρησης', 'Η ώρα που θέλει να φύγει', ASKED), (x) => x.r.leave?.fromTime || null),
  textCol('req', w('back', 'Ώρα επιστροφής', 'Η ώρα που θα γυρίσει', ASKED), (x) => x.r.leave?.toTime || null),
  textCol('req', w('dest', 'Προορισμός', 'Πού θα πάει', ASKED), (x) => x.r.leave?.dest || null, true),
  dateCol(
    'req',
    w('pre', 'Επίσημη αρχή άδειας', 'Η πρώτη μέρα της άδειας όταν φεύγει πιο νωρίς', ASKED),
    (x) => x.r.leave?.leaveFrom ?? null,
  ),
  textCol('req', w('answer', 'Απάντηση', 'Τι έγινε με την αίτηση', ASKED), (x) => x.answer, true),
  dateCol('req', w('decided', 'Μέρα απάντησης', 'Η μέρα της απάντησης', ASKED), (x) => x.r.decided ?? null),
  setCol('req', w('waiting', 'Περιμένει', 'Δεν έχει απάντηση ακόμα', 'Όπως στη σελίδα «Αιτήσεις»'), (x) =>
    isWaiting(x.r),
  ),
  setCol(
    'req',
    w('became', 'Έγινε άδεια', 'Από την αίτηση γράφτηκε άδεια', 'Η άδεια της αίτησης υπάρχει'),
    (x) => x.became,
  ),
  ...soldierCols<ReqRec>('req', s),
  ...soldierOwnCols<ReqRec>('req', s),
];

/** «Αίτηση». */
export const REQ = source<ReqRec>('req', cols, items);
