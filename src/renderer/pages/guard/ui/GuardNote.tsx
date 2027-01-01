// The note row and the next-step banner above the seats of the «Θέσεις» tab.
// Purpose: `guardNote` = how long the duty of the day lasts and «Συμπλήρωσε τον μήνα…» (always in view);
//   `guardNext` = one sentence about the empty seats of the day with the main button (UX v2 rule R1).
// Does NOT: hold state (model/useGuard.ts) or fill anything by itself (the buttons call the old autofill / next empty).
// Owner layer: renderer/pages/guard. Why: the header had five buttons and the bar repeated them; the person needs one
//   next step (plan section 8).
// Covering test: test/ux-more-menu.test.ts, test/screens-main.test.ts.
import { leftTitle } from '../../../../core/duty/leftSeats';
import { addDays, DOW_FULL, weekday } from '../../../../shared/dates';
import { dutyStartOf } from '../../../../shared/domain';
import { Button, NextStep } from '../../../shared/ui';
import { breakLines, breaksLink, breakTitle } from '../model/breaksView';
import type { Guard } from '../model/useGuard';

const AUTOFILL_TIP =
  'Γεμίζει τις κενές θέσεις μόνο με όσους επιτρέπουν οι κανόνες. Σειρά: αργίες (Πέμπτη-Παρασκευή κρατά στην άκρη ' +
  'όσους χρωστάνε ΣΚ), μέρες χωρίς υπηρεσία, λιγότερες υπηρεσίες· από όσους είναι η σειρά τους, η υπηρεσία πάει σε ' +
  'όποιον δεν την έχει κάνει (εναλλαγή υπηρεσιών), μετά κλήρωση. Λεπτομέρειες στο «Κανόνες».';

/** The row: the hours of the duty of the day, and the month fill. */
export function guardNote(G: Guard) {
  const { state, date, people, setMonthOpen } = G;
  const at = dutyStartOf(state.settings);
  return (
    <div className="guard__note">
      <p className="guard__note-text">
        {'Η υπηρεσία της μέρας κρατά από '}
        <b>
          {DOW_FULL[weekday(date)]} {at}
        </b>
        {' ως '}
        <b>
          {DOW_FULL[weekday(addDays(date, 1))]} {at}
        </b>
        .
      </p>
      <Button
        variant="outline"
        disabled={!people.length}
        why={!people.length ? 'Δεν έχουν μπει στρατιώτες (μενού Στρατιώτες)' : ''}
        onClick={() => setMonthOpen(true)}
        data-tip="Γεμίζει τις κενές θέσεις πολλών ημερών, μία μέρα μετά την άλλη"
      >
        Συμπλήρωσε τον μήνα…
      </Button>
    </div>
  );
}

// A full day where some seats hold a person the rules forbid: not «πλήρης» (the list and «Ξαναγέμισε» are in BreaksDialog).
function brokenBanner(G: Guard) {
  const { dayBreaks, posts, pm, month, setBreaksOpen, refillBroken, otherDuty, today, date } = G;
  return (
    <NextStep
      tone="warn"
      title={breakTitle(
        posts.length,
        dayBreaks.length,
        dayBreaks.some((x) => x.left),
      )}
      actions={
        <>
          {!otherDuty && <Button onClick={() => refillBroken(dayBreaks)}>Ξαναγέμισε αυτές τις {dayBreaks.length}</Button>}
          <Button variant={otherDuty ? 'default' : 'outline'} onClick={() => setBreaksOpen(true)}>
            {breaksLink(date > today ? date : today, month.length)}
          </Button>
        </>
      }
      details={
        <ul className="breaks__lines">
          {breakLines(dayBreaks, posts, pm).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      }
    />
  );
}

/** The banner: how many seats are empty and what to do; nothing on a locked (past) day. */
export function guardNext(G: Guard) {
  const { empty, posts, locked, afWhy, autofill, nextEmpty, fr } = G;
  if (locked) return null;
  if (!empty.length && G.dayBreaks.length) return brokenBanner(G);
  if (!empty.length)
    return (
      <NextStep tone="ok" title="Η μέρα είναι πλήρης">
        Όλες οι {posts.length} θέσεις έχουν άτομο. Άλλαξε όποιον θέλεις από το «Άλλαξε» της θέσης.
      </NextStep>
    );
  const one = empty.length === 1;
  // a day with empty seats AND a seat of a man who left: the list must be reachable here too («Σήμερα» opens this day)
  const left = G.dayBreaks.filter((x) => x.left).length;
  return (
    <NextStep
      tone="warn"
      title={(one ? 'Λείπει 1 θέση' : 'Λείπουν ' + empty.length + ' θέσεις') + ' από τις ' + posts.length}
      actions={
        <>
          <Button disabled={!!afWhy} why={afWhy} onClick={autofill} data-tip={AUTOFILL_TIP} data-tip-side="bottom">
            Συμπλήρωσε αυτόματα{fr.tag}
          </Button>
          <Button
            variant="outline"
            onClick={nextEmpty}
            data-tip="Πάει στην επόμενη κενή θέση και ανοίγει την επιλογή ατόμου (πλήκτρο Ν)"
          >
            Επόμενη κενή
          </Button>
          {left > 0 && (
            <Button variant="outline" onClick={() => G.setBreaksOpen(true)}>
              {breaksLink(G.date > G.today ? G.date : G.today, G.month.length)}
            </Button>
          )}
        </>
      }
    >
      Η εφαρμογή βάζει όποιον έχει σειρά. Μετά αλλάζεις όποιον θέλεις.
      {left > 0 && <> {leftTitle(left)}.</>}
    </NextStep>
  );
}
