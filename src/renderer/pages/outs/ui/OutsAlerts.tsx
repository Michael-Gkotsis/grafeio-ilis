// The notices above the «Εξοδούχοι» list: ΔΝ with an undeclared return day, the room proposal, and who comes back.
// Purpose: `pendAlerts`, `roomsAlert`: plain functions that return the markup, called as `{pendAlerts(o)}`,
//   so the screen's render count does not change (they are not components); `BacksBox` is a component on purpose: it
//   follows the clock alone, the screen does not (PR 3.1, P-133).
// Does NOT: hold state (model/useOuts.ts) or decide anything (model/view.ts).
// Owner layer: renderer/pages/outs. Why: moved verbatim from screens/guard.ts (Phase 6).
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { roomsOn } from '../../../../shared/domain';
import { Alert, Badge, Button } from '../../../shared/ui';
import { ReturnsList } from '../../../widgets/returns-list';
import { dayNameIn, dm, dow, parseD } from '../../../../shared/dates';
import { theDay } from '../../../../shared/returns';
import type { Outs } from '../model/useOuts';
import { useBacksNow } from '../model/useBacks';
import { useStore } from '../../../shared/model';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { roomsTxt } from '../model/view';

/** One warning per day whose ΔΝ return is not known because the next day is not declared. */
export const pendAlerts = (o: Outs) =>
  o.pendDays.map(([d, who]) => (
    <Alert key={d} tone="warn">
      <span>
        <b>Δεν έχει δηλωθεί {theDay(d)}</b>
        {' και δεν έχει εκπαίδευση το πρωί, οπότε δεν ξέρουμε πότε γυρνούν ('}
        {who.join(', ')}
        {'). Δήλωσε τους εξοδούχους εκείνης της μέρας ή άλλαξε το «Αύριο εκπαίδευση». '}
        <Button size="sm" variant="secondary" onClick={() => o.nav.set({ outDate: d })}>
          Άνοιγμα {dayNameIn(d, o.today)}
        </Button>
      </span>
    </Alert>
  ));

/**
 * «Αυτόματοι εξοδούχοι»: a day with no duties yet (nobody is automatic, with a link to the Υπηρεσίες) or a calculated day
 * (what «αυτόματα» means, with a link to the setting). Nothing when the setting is off.
 */
export const autoAlerts = (o: Outs) =>
  o.autoDay === 'empty' && dutyShows(o.settings).guard ? (
    <Alert tone="warn">
      <span>
        <b>
          {dow(o.date)} {dm(o.date)}: δεν έχουν μπει ακόμα υπηρεσίες.
        </b>{' '}
        Οι αυτόματοι εξοδούχοι μπαίνουν μόλις συμπληρωθούν οι υπηρεσίες της μέρας. Ό,τι ορίσεις εδώ με το χέρι μένει.{' '}
        <Button size="sm" variant="secondary" onClick={() => o.nav.go('guard', { guardDate: o.date })}>
          Άνοιγμα Υπηρεσιών {dm(o.date)}
        </Button>
      </span>
    </Alert>
  ) : o.autoDay === 'on' || o.autoDay === 'night' ? (
    <Alert tone="info">
      <span>
        <b>Αυτόματοι εξοδούχοι.</b>{' '}
        {o.autoDay === 'night'
          ? 'Βραδινή εκπαίδευση: κανείς δεν βγαίνει μόνος του απόψε.'
          : 'Όσοι δεν έχουν ' +
            (dutyShows(o.settings).guard ? 'υπηρεσία ή ' : '') +
            'κατάσταση που τους κρατά μέσα είναι ήδη εξοδούχοι («αυτόματα»). Άλλαξε όποιον θέλεις σε «Μένει» ή «ΔΝ». Το Excel γράφει ό,τι βλέπεις εδώ.'}{' '}
        <Button size="sm" variant="ghost" onClick={() => o.nav.go('templates', { tab: 'hkrows' })}>
          Ρυθμίσεις →
        </Button>
      </span>
    </Alert>
  ) : null;

/**
 * Saturday and Sunday: the rooms that go out and the button that proposes them, with «Άλλοι θάλαμοι αυτό το ΣΚ…» (PR 2.21).
 * A day with no rule still has the button, so the sergeant can say the rooms of the weekend.
 */
export const roomsAlert = (o: Outs, onOther: () => void) => {
  if (!o.sat && parseD(o.date).getDay() !== 0) return null;
  // 0 rooms: no rooms of the weekend to choose (PR 2.29)
  if (!roomsOn(o.settings)) return null;
  const day = o.sat ? 'Σάββατο' : 'Κυριακή';
  const other = (
    <Button size="sm" variant="outline" onClick={onOther}>
      Άλλοι θάλαμοι αυτό το ΣΚ…
    </Button>
  );
  if (!o.rooms)
    return (
      <Alert tone="info">
        <span>
          {day}: δεν υπάρχει περιορισμός θαλάμων. {other}
        </span>
      </Alert>
    );
  return (
    <Alert tone="info">
      <span>
        {day}
        {': βγαίνουν οι '}
        <b>θάλαμοι {roomsTxt(o.rooms, o.settings)}</b>
        {o.ownRooms ? ' (διάλεξες άλλους γι’ αυτό το ΣΚ)' : ', μένουν οι υπόλοιποι (όπως στους Κανόνες υπηρεσιών)'}
        {'. '}
        <Button size="sm" variant="secondary" onClick={o.byRooms}>
          Πρότεινε θαλάμους {roomsTxt(o.rooms, o.settings)}
        </Button>{' '}
        {other}
      </span>
    </Alert>
  );
};

/**
 * «Ποιοι γυρίζουν και πότε»: the folded list of who is away and when they come back. A component of its own, so only it
 * follows the clock (the men back by now leave the count and the list, P-133). In a short window (`short`) it is the
 * button «Γυρίζουν N» of the hours line, and «Όλοι στη Δύναμη» is inside the open list.
 */
export function BacksBox({ o, short }: { o: Outs; short?: boolean }) {
  const { today } = useStore();
  const { left, at } = useBacksNow(o.outView, o.backs, o.date, today);
  const all = (
    <button
      type="button"
      className="linkish backs-box__all"
      onClick={(e) => {
        e.preventDefault();
        o.nav.go('strength', { strengthDate: o.date });
      }}
      data-tip="Όλοι με το πότε γυρνούν: παρόντες, κωλυόμενοι, απόντες"
    >
      Όλοι στη Δύναμη →
    </button>
  );
  return (
    <details className={short ? 'backs-box backs-box--line' : 'note backs-box'}>
      <summary>
        {short ? 'Γυρίζουν' : 'Ποιοι γυρίζουν και πότε'} <span className="cnt">{left.length}</span>
        {left.some((b) => b.r.duty) ? (
          <>
            {' '}
            <Badge tone="bad">κάποιοι για υπηρεσία</Badge>
          </>
        ) : null}
        {o.pendDays.length ? (
          <>
            {' '}
            <Badge tone="warn">να δηλωθεί η επόμενη μέρα</Badge>
          </>
        ) : null}
        {!short && all}
      </summary>
      {short && all}
      <ReturnsList date={o.date} fixable={true} at={at} />
    </details>
  );
}
