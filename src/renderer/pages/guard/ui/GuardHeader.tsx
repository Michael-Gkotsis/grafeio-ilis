// The header of the «Υπηρεσίες» screen: title, the cycle, «Κανόνες», «Αυστηρά Άοπλοι», autofill (with «Θάλαμοι…»)
// and Excel.
// Purpose: `guardHeader`, a plain function called as `{guardHeader(G)}`.
// Does NOT: hold state (model/useGuard.ts) or change the rules by itself (the switch sends `setRules`).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); same markup, commands and
//   texts.
// Covering test: test/screens-main.test.ts, test/ux-names.test.ts.
import type { ChangeEvent } from 'react';
import { addDays, DOW_GEN, dm, dow, parseD } from '../../../../shared/dates';
import { dutyStartOf } from '../../../../shared/domain';
import { RULE_TXT, strictTxt } from '../../../../shared/rulesText';
import { Button, PageHeader } from '../../../shared/ui';
import { opState } from '../model/rulesView';
import type { Guard } from '../model/useGuard';

const AUTOFILL_TIP =
  'Γεμίζει τις κενές θέσεις μόνο με όσους επιτρέπουν οι κανόνες. Σειρά: αργίες (Πέμπτη-Παρασκευή κρατά στην άκρη ' +
  'όσους χρωστάνε ΣΚ), μέρες χωρίς υπηρεσία, λιγότερες υπηρεσίες· από όσους είναι η σειρά τους, η υπηρεσία πάει σε ' +
  'όποιον δεν την έχει κάνει (εναλλαγή υπηρεσιών), μετά κλήρωση. Λεπτομέρειες στο «Κανόνες».';

const ROOMS_TIP =
  'Προαιρετικά: η επόμενη αυτόματη συμπλήρωση (της μέρας ή του ΠΣΚ) παίρνει μόνο από όσους θαλάμους διαλέξεις. ' +
  'Δεν αποθηκεύεται.';

// The switch «Αυστηρά Άοπλοι» of the header: saves the rules at once and says what it does.
function strictSwitch(G: Guard) {
  const { state, run, toast } = G;
  return (
    <label
      className="strict-sw"
      data-tip={strictTxt(state.rules, state.settings) + (opState(state) ? ' Τώρα: ' + opState(state) + '.' : '')}
      data-tip-side="bottom"
    >
      <input
        type="checkbox"
        className="ui-check"
        checked={!!state.rules.strictUnarmed}
        onChange={async (e: ChangeEvent<HTMLInputElement>) => {
          const on = e.target.checked;
          const nr = { ...state.rules, strictUnarmed: on };
          if (await run({ t: 'setRules', rules: nr, text: RULE_TXT(nr, state.settings) }, false))
            toast({
              text:
                'Αυστηρά Άοπλοι: ' +
                (on ? 'ανοιχτό. Ισχύει στην αυτόματη συμπλήρωση και στο «Επόμενος».' : 'κλειστό, κανονική σειρά.'),
            });
        }}
      />
      Αυστηρά Άοπλοι
    </label>
  );
}

/** The header with its buttons. */
export function guardHeader(G: Guard) {
  const { state, date, setRules, afWhy, autofill, mobile, xb, exportX, fr, hpF, people, setMonthOpen } = G;
  return (
    <PageHeader
      title={'Υπηρεσίες ' + DOW_GEN[parseD(date).getDay()] + ' ' + dm(date)}
      sub={
        <>
          {'Κύκλος '}
          <b className="mono-lg">
            {dow(date)} {dm(date)} {dutyStartOf(state.settings)} → {dow(addDays(date, 1))} {dm(addDays(date, 1))}{' '}
            {dutyStartOf(state.settings)}
          </b>
        </>
      }
    >
      <div className="page-head__acts">
        <Button
          variant="outline"
          onClick={() => setRules(true)}
          data-tip={'Ισχύουν: ' + RULE_TXT(state.rules, state.settings)}
        >
          Κανόνες
        </Button>
        {strictSwitch(G)}
        <Button disabled={!!afWhy} why={afWhy} onClick={autofill} data-tip={AUTOFILL_TIP} data-tip-side="left">
          Συμπλήρωσε αυτόματα{fr.tag}
        </Button>
        {/* main #437 (7b6a4eb): also here, not only in the bar that shows after a scroll */}
        <Button
          variant="outline"
          disabled={!people.length}
          why={!people.length ? 'Δεν έχουν μπει στρατιώτες (μενού Στρατιώτες)' : ''}
          onClick={() => setMonthOpen(true)}
          data-tip="Γεμίζει τις κενές θέσεις πολλών ημερών, μία μέρα μετά την άλλη"
        >
          Συμπλήρωσε τον μήνα…
        </Button>
        <Button variant="ghost" size="sm" className="rooms-btn" onClick={() => fr.open()} data-tip={ROOMS_TIP}>
          {fr.onlyRooms.length ? 'Θάλαμοι: ' + fr.lbl : 'Θάλαμοι…'}
        </Button>
        {hpF.nodeAt('hd')}
        {!mobile && (
          <Button variant="outline" disabled={!!xb} onClick={exportX}>
            {xb === 'froura' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
          </Button>
        )}
      </div>
    </PageHeader>
  );
}
