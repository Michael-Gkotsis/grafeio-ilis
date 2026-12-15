// «Αλλαγή μέσα στην περίοδο» of «Ίδια άτομα για Χ μέρες» (Michael 1/12; main #435).
// Purpose: `stayAskDialog`, a plain function called as `{stayAskDialog(G)}`: a change by hand inside a period asks
//   «Μόνο αυτή τη μέρα» or «Ως το τέλος της περιόδου», then runs `assign` again with the answer.
// Does NOT: decide when to ask (model/useGuardActions.ts `assign`) or fill the next days (command `assign` with `toEnd`).
// Owner layer: renderer/pages/guard. Why: new dialog of main #435 in the rewrite design (shared `Dialog`, `Button`,
//   the `note` text class).
// Covering test: test/stay-days.test.ts (the command), bench:screens.
import { StayPutConfirm, stayPutNeedsAsk } from '../../../features/stay-put';
import { Button, Dialog } from '../../../shared/ui';
import type { Guard } from '../model/useGuard';

/** The question, or nothing when no change waits. */
export function stayAskDialog(G: Guard) {
  const { stayAsk, setStayAsk, posts, assign, state, date } = G;
  if (!stayAsk) return null;
  const post = posts.find((q) => q.k === stayAsk.k);
  const days = post?.stay?.days ?? 0;
  const answer = async (toEnd: boolean) => {
    const a = stayAsk;
    setStayAsk(null);
    await assign(a.k, a.pid, a.instead, a.reason, a.move, toEnd, a.dropOut);
  };
  // P-196: «Ως το τέλος» puts him on every day, so first the user sees who goes out
  if (stayAsk.confirm && post)
    return (
      <StayPutConfirm
        x={post}
        pid={stayAsk.pid}
        from={date}
        onYes={() => answer(true)}
        onNo={() => setStayAsk(null)}
      />
    );
  const toEnd = () =>
    post && stayPutNeedsAsk(state, post, date, stayAsk.pid) ? setStayAsk({ ...stayAsk, confirm: true }) : answer(true);
  return (
    <Dialog
      size="sm"
      title="Αλλαγή μέσα στην περίοδο"
      description={
        'Η υπηρεσία έχει ίδια άτομα για ' +
        days +
        ' μέρες. Έμειναν ' +
        stayAsk.left +
        (stayAsk.left === 1 ? ' μέρα' : ' μέρες') +
        ' ως το τέλος της περιόδου.'
      }
      onClose={() => setStayAsk(null)}
      footer={
        <>
          <Button variant="outline" onClick={() => setStayAsk(null)}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={() => answer(false)}>
            Μόνο αυτή τη μέρα
          </Button>
          <Button onClick={toEnd}>Ως το τέλος της περιόδου</Button>
        </>
      }
    >
      <p className="note">
        «Ως το τέλος» βάζει τον ίδιο στη θέση όλες τις επόμενες μέρες της περιόδου, όποιος κι αν είναι εκεί. Πρώτα
        δείχνει ποιοι βγαίνουν. Δεν μπαίνει τις μέρες που λείπει ή έχει άλλη θέση.
      </p>
    </Dialog>
  );
}
