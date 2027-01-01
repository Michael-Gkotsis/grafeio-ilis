// The records of «Κίνηση δύναμης»: a secondment or own move reason, a move out of the strength or back, an exit.
//
// Purpose: `SMOVE` = columns and records; «Φάση» is the phase of the tab «Κινήσεις» for the rows that the tab lists.
// Does NOT: list a move twice (the move that wrote a status is that status) or write anything.
// Owner layer: core/tableview/things (pure).
// Why: the same rows and phases as «Καταστάσεις › Κινήσεις» (core/people/moveItems.ts), also the older ones.
// Covering test: test/tableview-things-more.test.ts.
import { dayOrd, type ISODate } from '../../lib/dates';
import { personMap } from '../../duty/indexes';
import type { Move, Person } from '../../model/person';
import type { AppState } from '../../model/state';
import type { Status } from '../../model/status';
import { moveItems, type MovePhase } from '../../people/moveItems';
import { PAGE } from '../columnsMeta';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { soldierCols, type SoldierRec } from './people';
import type { ThingCol, ThingCtx } from './types';

interface SmoveRec extends SoldierRec {
  word: string;
  side: string;
  where: string | null;
  note: string | null;
  start: ISODate;
  /** The last day; null = no end, or one day only. */
  end: ISODate | null;
  open: boolean;
  hour: string | null;
  back: ISODate | null;
  planned: boolean;
  phase: string | null;
  inside: number;
}

const w = (id: string, name: string, means: string, how: string): Words => ({
  id: 'smove.' + id,
  name,
  section: 'Κίνηση δύναμης',
  means,
  how,
  page: PAGE.moves,
});
const FROM_MOVE = 'Από την κίνηση';

const PHASE: Record<MovePhase, string> = { now: 'Τώρα', next: 'Μελλοντική', past: 'Έληξε' };
const STAYS = 'Μένει στη δύναμη';
const LEAVES = 'Φεύγει από τη δύναμη';
const RETURNS = 'Γυρίζει στη δύναμη';

const span = (a: ISODate, b: ISODate): number => dayOrd(b) - dayOrd(a) + 1;

interface Ctx {
  from: ISODate;
  to: ISODate;
  today: ISODate;
  phase: Map<string, MovePhase>;
}

const head = (p: Person) => ({ label: (p.last + ' ' + p.first).trim(), pid: p.id, p });
const phaseWord = (c: Ctx, key: string): string | null => {
  const x = c.phase.get(key);
  return x ? PHASE[x] : null;
};

function statusRec(c: Ctx, x: Status, p: Person): SmoveRec {
  const end = x.open ? null : x.to;
  const a = x.from > c.from ? x.from : c.from;
  const b = end && end < c.to ? end : c.to;
  return {
    ...head(p),
    key: 's' + x.id,
    word: x.kind?.trim() || 'Απόσπαση',
    side: STAYS,
    where: x.note || null,
    note: null,
    start: x.from,
    end,
    open: !!x.open,
    hour: x.fromTime || null,
    back: null,
    planned: x.from > c.today,
    phase: phaseWord(c, 's' + x.id),
    inside: Math.max(0, span(a, b)),
  };
}

/** A move of the card; the exit of the strength takes the phase of the tab's «Εκτός δύναμης» row. */
function moveRec(c: Ctx, m: Move, p: Person): SmoveRec {
  const key = 'm' + p.id + '|' + m.id;
  const exit = m.dir === 'out' && !p.active && p.outOn === m.on;
  return {
    ...head(p),
    key,
    word: m.why,
    side: m.dir === 'out' ? LEAVES : RETURNS,
    where: m.where || null,
    note: null,
    start: m.on,
    end: m.back || null,
    open: false,
    hour: m.at || null,
    back: m.back || null,
    planned: !m.done && m.on > c.today,
    phase: phaseWord(c, exit ? 'o' + p.id : key),
    inside: 1,
  };
}

/** A man who is out of the strength with no move written for that day. */
function exitRec(c: Ctx, p: Person, on: ISODate): SmoveRec {
  return {
    ...head(p),
    key: 'o' + p.id,
    word: 'Εκτός δύναμης',
    side: LEAVES,
    where: p.outTo || null,
    note: p.outWhy || null,
    start: on,
    end: null,
    open: false,
    hour: p.outAt || null,
    back: null,
    planned: false,
    phase: phaseWord(c, 'o' + p.id),
    inside: 1,
  };
}

function personRecs(c: Ctx, p: Person, statuses: ReadonlySet<string>): SmoveRec[] {
  const moves = p.moves || [];
  // the move that wrote a status is that status; its return is the end of the status
  const written = new Set(moves.filter((m) => m.dir === 'out' && m.st && statuses.has(m.st)).map((m) => m.id));
  const own = moves.filter((m) => !written.has(m.id) && !(m.dir === 'in' && m.of && written.has(m.of)));
  const inPeriod = (d: ISODate) => d >= c.from && d <= c.to;
  const recs = own.filter((m) => inPeriod(m.on)).map((m) => moveRec(c, m, p));
  const on = p.outOn;
  const gone = !p.active && on && on <= c.today && !moves.some((m) => m.dir === 'out' && m.on === on);
  return gone && inPeriod(on) ? [...recs, exitRec(c, p, on)] : recs;
}

function items({ s, when, from, to }: ThingCtx): SmoveRec[] {
  const pm = personMap(s.people);
  const c: Ctx = { from, to, today: when.today, phase: new Map(moveItems(s, when.today).map((x) => [x.key, x.phase])) };
  const aps = s.statuses.filter((x) => x.type === 'APS');
  const ids = new Set(aps.map((x) => x.id));
  const fromStatus = aps.flatMap((x) => {
    const p = pm.get(x.pid);
    return p && x.from <= to && (x.open || x.to >= from) ? [statusRec(c, x, p)] : [];
  });
  return [...fromStatus, ...s.people.flatMap((p) => personRecs(c, p, ids))];
}

const cols = (s: AppState): ThingCol<SmoveRec>[] => [
  textCol(
    'smove',
    w('what', 'Κίνηση δύναμης', 'Απόσπαση ή άλλος λόγος κίνησης', 'Όπως στη σελίδα «Κινήσεις»'),
    (r) => r.word,
    true,
  ),
  textCol(
    'smove',
    w('side', 'Στη δύναμη', 'Αν φεύγει, γυρίζει ή μένει στη δύναμη', 'Από το είδος της κίνησης'),
    (r) => r.side,
    true,
  ),
  textCol('smove', w('where', 'Πού', 'Πού πάει ή από πού γυρίζει', FROM_MOVE), (r) => r.where, true),
  textCol(
    'smove',
    w('why', 'Αιτία εξόδου', 'Γιατί βγήκε από τη δύναμη, χωρίς κίνηση', 'Από την καρτέλα του'),
    (r) => r.note,
    true,
  ),
  dateCol('smove', w('from', 'Από', 'Η μέρα της κίνησης', FROM_MOVE), (r) => r.start),
  dateCol('smove', w('to', 'Έως', 'Η τελευταία μέρα. «—» όταν δεν έχει', FROM_MOVE), (r) => r.end),
  numCol('smove', w('days', 'Μέρες', 'Πόσες μέρες είναι', 'Από το «Από» ως το «Έως». «—» χωρίς «Έως»'), (r) =>
    r.end ? span(r.start, r.end) : null,
  ),
  numCol(
    'smove',
    {
      ...w(
        'inside',
        'Μέρες στο διάστημα',
        'Πόσες μέρες πέφτουν στο διάστημα',
        'Χωρίς τέλος μετρά μόνο η μέρα της κίνησης',
      ),
      steps: true,
    },
    (r) => r.inside,
  ),
  textCol('smove', w('hour', 'Ώρα', 'Η ώρα της κίνησης', FROM_MOVE), (r) => r.hour),
  dateCol('smove', w('back', 'Μέρα επιστροφής', 'Η μέρα που θα γυρίσει', FROM_MOVE), (r) => r.back),
  textCol(
    'smove',
    w('phase', 'Φάση', 'Τώρα, μελλοντική ή έληξε', 'Όπως στη σελίδα «Κινήσεις». «—» όταν η σελίδα δεν τη δείχνει πια'),
    (r) => r.phase,
    true,
  ),
  setCol('smove', w('planned', 'Δεν άρχισε', 'Ξεκινά μετά από σήμερα', 'Από τη μέρα της κίνησης'), (r) => r.planned),
  setCol('smove', w('open', 'Ανοιχτή', 'Δεν έχει λήξη', 'Η δήλωση έγινε χωρίς «Έως»'), (r) => r.open),
  ...soldierCols<SmoveRec>('smove', s),
  ...soldierOwnCols<SmoveRec>('smove', s),
];

/** «Κίνηση δύναμης». */
export const SMOVE = source<SmoveRec>('smove', cols, items);
