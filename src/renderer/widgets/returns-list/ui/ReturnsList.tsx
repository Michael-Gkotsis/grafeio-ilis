// «Ποιοι γυρίζουν και πότε»: the list of people who are away on a day, grouped by the day they come back.
// Purpose: `ReturnsList`, shared by «Σήμερα» (short, with a limit) and Εξοδούχοι (all, with «Διόρθωση…»).
// Does NOT: decide who is away or when they return (shared/returns.ts does) or fix a return (features/back-fix does).
// Owner layer: renderer/widgets/returns-list. Why: moved verbatim from screens/returnsList.ts (Phase 5.3c part 2).
// Covering test: test/screens-main.test.ts (Σήμερα), test/outs-*.test.ts (Εξοδούχοι).
import { useMemo, useState } from 'react';
import { withAutoOuts } from '../../../../core/outs/autoOut';
import { TYPES, type Status } from '../../../../shared/domain';
import { statusLbl } from '../../../../shared/ranks';
import { backsAt, retDay, retWhen, returnsOn, type Back } from '../../../../shared/returns';
import { outLbl } from '../../../../shared/weekend';
import { RkName } from '../../../entities/person';
import { fnShown } from '../../../shared/lib/functions';
import { statusShown } from '../../../shared/lib/openSide';
import { BackFixDialog } from '../../../features/back-fix';
import { LeaveEndDialog, LeavesEndDialog, canEnd } from '../../../features/leave-end';
import { useNav, useStore, Writable, type Nav, type StoreValue } from '../../../shared/model';
import { useNowMin } from '../../../shared/lib/clock';
import { cx } from '../../../shared/lib/cx';
import { Badge, Button } from '../../../shared/ui';

/** Shown for people whose return is unknown because the next day is not declared yet (listed last, as a warning). */
const PENDING = 'Να δηλωθεί η επόμενη μέρα';

/** Props of `ReturnsList`. */
export interface ReturnsListProps {
  /** ISODate, the day asked about. */
  date: string;
  /** Show at most this many rows, then «Και άλλοι N στους Εξοδούχους». */
  limit?: number;
  /** Εξοδούχοι screen: a «Διόρθωση…» button per person on leave or DN. */
  fixable?: boolean;
  /** Minutes since midnight, local time («Σήμερα»): leaves out people who already came back by now. */
  at?: number;
  /** «Σήμερα» leaves out the statuses of a closed function (their status page or Εξοδούχοι). */
  keep?: (s: Status) => boolean;
}

/** What a row needs besides the person: the buttons that change something (read once by the list, never per row). */
interface RowActs {
  fixable?: boolean;
  setFix: (b: Back) => void;
  /** Ids of the leaves that can end now (today's list only). */
  endable: ReadonlySet<string>;
  ticked: ReadonlySet<string>;
  tick: (id: string) => void;
  endOne: (s: Status) => void;
}

/** «Και άλλοι 3 στους Εξοδούχους.»; with «Εξοδούχοι» closed the screen is not named. */
const moreText = (n: number, outs: boolean) => 'Και άλλοι ' + n + (outs ? ' στους Εξοδούχους.' : '.');

/** One person of the list: name link, status, when they return, «Γύρισε» for a leave, «Διόρθωση…» when `fixable`. */
function returnItem(b: Back, state: StoreValue['state'], nav: Nav, a: RowActs) {
  const { fixable, setFix, endable, ticked, tick, endOne } = a;
  return (
    <li key={b.p.id}>
      {endable.has(b.st.id) && (
        <Writable>
          <input
            type="checkbox"
            checked={ticked.has(b.st.id)}
            onChange={() => tick(b.st.id)}
            aria-label={'Γύρισε: ' + b.p.last}
          />{' '}
        </Writable>
      )}
      <button type="button" className="linkish" onClick={() => nav.openPerson(b.p.id)}>
        <RkName p={b.p} />
      </button>
      <span className={b.r.duty || b.r.pending ? 'txt-bad' : 'muted'}>
        <Badge tone={TYPES[b.st.type].tone} className="tag">
          {TYPES[b.st.type].cat === 'out' ? outLbl(b.st) : statusLbl(b.st, state.settings.lists)}
        </Badge>{' '}
        {retWhen(b.r)}
        {b.r.fix ? (
          <>
            {' '}
            <Badge tone="outline" data-tip="Διόρθωση του γραφείου">
              διόρθωση
            </Badge>
          </>
        ) : null}
        {endable.has(b.st.id) ? (
          <Writable>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => endOne(b.st)}
              data-tip="Γύρισε νωρίτερα: η άδεια τελειώνει τώρα"
            >
              Γύρισε
            </Button>
          </Writable>
        ) : null}
        {fixable && TYPES[b.st.type].cat === 'out' ? (
          <Button size="sm" variant="ghost" onClick={() => setFix(b)} data-tip="Άλλαξε πότε γυρνά, με λόγο">
            Άλλαξε
          </Button>
        ) : null}
      </span>
    </li>
  );
}

/** The rows the list shows: not those of a closed function, and `keep` of the caller. */
function shownBacks(state: StoreValue['state'], backs: Back[], keep?: (s: Status) => boolean): Back[] {
  // leaves with «Άδειες» closed (exits with «Εξοδούχοι») are not listed; with all open the list is the same
  const all = backs.filter((b) => statusShown(state.settings, b.st));
  return keep ? all.filter((b) => keep(b.st)) : all;
}

/** How many rows `ReturnsList` lists for the same question (the small widget of «Σήμερα»). */
export function backsCount(
  state: StoreValue['state'],
  date: string,
  at: number,
  keep?: (s: Status) => boolean,
): number {
  const view = withAutoOuts(state, date);
  return shownBacks(state, backsAt(view, returnsOn(view, date), date, at), keep).length;
}

/**
 * Who is away on `date` and when they must come back, grouped by return day; people who return for duty come first.
 * @decision Michael 2/11: «Σήμερα» showed ΚΑ people whose leave had already ended, hence `at`.
 */
export function ReturnsList({ date, limit, fixable, at, keep }: ReturnsListProps) {
  const { state, today } = useStore();
  const nav = useNav();
  const nowM = useNowMin();
  const view = useMemo(() => withAutoOuts(state, date), [state, date]); // automatic exit holders come back too
  const backs = useMemo(() => backsAt(view, returnsOn(view, date), date, at), [view, date, at]);
  const list = shownBacks(state, backs, keep);
  const [fix, setFix] = useState<Back | null>(null);
  const [one, setOne] = useState<Status | null>(null);
  const [many, setMany] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const endable = useMemo(
    () => new Set(date === today ? list.filter((b) => canEnd(b.st, today, nowM)).map((b) => b.st.id) : []),
    // `list` is new on each render only with `keep`; the set is small
    [list, date, today, nowM],
  );
  const tick = (id: string) =>
    setTicked((t) => {
      const n = new Set(t);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const acts: RowActs = { fixable, setFix, endable, ticked, tick, endOne: setOne };
  const chosen = list.filter((b) => ticked.has(b.st.id) && endable.has(b.st.id)).map((b) => b.st);
  if (!list.length) return <div className="empty">Κανείς δεν λείπει.</div>;
  const shown = limit ? list.slice(0, limit) : list;
  const grp = (b: Back) => (b.r.pending ? PENDING : retDay(b.r));
  const days = [...new Set(shown.map(grp))];
  return (
    <div className="backs">
      {days.map((d) => (
        <div key={d}>
          <div className={cx('backs__day', d === PENDING && 'txt-bad')}>{d}</div>
          <ul className="rows">{shown.filter((b) => grp(b) === d).map((b) => returnItem(b, state, nav, acts))}</ul>
        </div>
      ))}
      {limit && list.length > limit && (
        <p className="note rows__more">{moreText(list.length - limit, fnShown(state.settings, 'outs'))}</p>
      )}
      {chosen.length > 0 && (
        <Writable>
          <Button size="sm" onClick={() => setMany(true)}>
            Γύρισαν ({chosen.length})
          </Button>
        </Writable>
      )}
      {one && <LeaveEndDialog st={one} onClose={() => setOne(null)} />}
      {many && (
        <LeavesEndDialog
          sts={chosen}
          onClose={() => {
            setMany(false);
            setTicked(new Set());
          }}
        />
      )}
      {fix && <BackFixDialog b={fix} date={fix.exit ?? date} onClose={() => setFix(null)} />}
    </div>
  );
}
