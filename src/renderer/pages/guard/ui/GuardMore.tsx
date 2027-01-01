// The «Περισσότερα ▾» menu of the «Υπηρεσίες» screen: the rare controls of the seats in one place.
// Purpose: `guardMore` builds `MoreMenu` with «Συμπλήρωσε μόνο από θαλάμους…», «Άδειασε τη μέρα…», the switch
//   «Αυστηρά Άοπλοι», «Κανόνες υπηρεσιών…» and «Νέα υπηρεσία…» (UX v2 rule R2, plan section 11).
// Does NOT: hold state (model/useGuard.ts) or change a rule by itself (the switch sends the same `setRules` command as
//   before, the question «Να αδειάσει η …;» is `clearDialog`).
// Owner layer: renderer/pages/guard. Why: these controls were spread over the header, the bar and the foot of the seats.
// Covering test: test/ux-more-menu.test.ts, test/screens-main.test.ts.
import { RULE_TXT, strictTxt } from '../../../../shared/rulesText';
import { wishCounts } from '../../../features/duty-wishes';
import { shownRules } from '../../../shared/lib/dutyShows';
import { MoreMenu } from '../../../shared/ui';
import { opState } from '../model/rulesView';
import type { Guard } from '../model/useGuard';

const ROOMS_TIP =
  'Προαιρετικά: η επόμενη αυτόματη συμπλήρωση (της μέρας ή του ΠΣΚ) παίρνει μόνο από όσους θαλάμους διαλέξεις. ' +
  'Δεν αποθηκεύεται.';

// The switch: saves the rules at once and says what it did.
async function toggleStrict(G: Guard) {
  const { state, run, toast } = G;
  const on = !state.rules.strictUnarmed;
  const nr = { ...state.rules, strictUnarmed: on };
  if (await run({ t: 'setRules', rules: nr, text: RULE_TXT(shownRules(nr, state.settings), state.settings) }, false))
    toast({
      text:
        'Αυστηρά Άοπλοι: ' +
        (on ? 'ανοιχτό. Ισχύει στην αυτόματη συμπλήρωση και στη λίστα «Μπορούν».' : 'κλειστό, κανονική σειρά.'),
    });
}

/** The menu. */
export function guardMore(G: Guard) {
  const { state, date, locked, g, fr, setRules, setAddOpen, setClearAsk } = G;
  const filled = Object.values(g).some(Boolean);
  const n = wishCounts(state, G.today);
  const strictTip = strictTxt(state.rules, state.settings) + (opState(state) ? ' Τώρα: ' + opState(state) + '.' : '');
  return (
    <MoreMenu
      resetKey={date}
      sections={[
        {
          key: 'fill',
          title: 'Συμπλήρωση',
          rows: [
            // with 0 rooms there is nothing to choose (PR 2.29)
            ...(fr.rooms
              ? [
                  {
                    key: 'rooms',
                    label: 'Συμπλήρωσε μόνο από θαλάμους…',
                    value: fr.onlyRooms.length ? fr.lbl : undefined,
                    tip: ROOMS_TIP,
                    onClick: () => fr.open(),
                  },
                ]
              : []),
            {
              key: 'strict',
              label: 'Αυστηρά Άοπλοι',
              checked: !!state.rules.strictUnarmed,
              tip: strictTip,
              onClick: () => toggleStrict(G),
            },
            {
              key: 'clear',
              label: 'Άδειασε τη μέρα…',
              danger: true,
              disabled: locked || !filled,
              why: locked ? 'Η μέρα είναι κλειδωμένη' : 'Δεν έχει κανέναν στις θέσεις',
              tip: 'Βγάζει όλους από τις θέσεις αυτής της μέρας (ρωτά πρώτα)',
              onClick: () => setClearAsk(true),
            },
          ],
        },
        {
          key: 'wishes',
          rows: [
            { key: 'wish', label: 'Επιθυμίες…', value: n.wishes, onClick: () => G.nav.set({ gwin: 'wishes' }) },
            { key: 'apart', label: 'Όχι μαζί…', value: n.apart, onClick: () => G.nav.set({ gwin: 'apart' }) },
          ],
        },
        {
          key: 'setup',
          title: 'Ρύθμιση',
          rows: [
            {
              key: 'rules',
              label: 'Κανόνες υπηρεσιών…',
              tip: 'Ισχύουν: ' + RULE_TXT(shownRules(state.rules, state.settings), state.settings),
              onClick: () => setRules(true),
            },
            {
              key: 'add',
              label: 'Νέα υπηρεσία…',
              tip: 'Π.χ. σκοπιά, πύλη, ΤΑΕ. Μπαίνει στο έντυπο σε δική της γραμμή.',
              onClick: () => setAddOpen(true),
            },
            {
              key: 'wizard',
              label: 'Οδηγός υπηρεσιών…',
              tip: 'Νέο σετ υπηρεσιών ή πολλές υπηρεσίες μαζί, με έλεγχο στο τέλος. Τίποτα δεν αποθηκεύεται πριν το τέλος.',
              onClick: () => G.nav.set({ svcwiz: '1' }),
            },
          ],
        },
      ]}
    />
  );
}
