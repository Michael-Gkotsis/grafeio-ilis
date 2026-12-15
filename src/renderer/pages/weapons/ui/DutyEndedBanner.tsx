// The banner at the top of «Κινήσεις»: weapons marked out by hand for a duty that has ended (PR 2.22b, P-112 d).
// Purpose: `DutyEndedBanner`: «N όπλα βγήκαν για υπηρεσία που έληξε (ΣΚΟΠΙΑ, 22/12 13:00).» with «Γύρισαν» (one command
//   `backDutyWeapons`, one undo) and the men and weapons in the details.
// Does NOT: change how «Όπλα εκτός» counts (the weapons are out until the clerk presses) or draw anything when the
//   list is empty (a banner that shows only with such moves: no change to bench/ui).
// Owner layer: renderer/pages/weapons. Why: the move stayed «Εκτός» for ever when the duty ended.
// Covering test: test/pr222b-duty-weapons-back.test.ts.
import { useMemo } from 'react';
import { useStore } from '../../../shared/model';
import { Button, NextStep, useToast } from '../../../shared/ui';
import { nowHM } from '../../../../shared/dates';
import type { Person } from '../../../../shared/domain';
import { endedDutyMoves } from '../../../../core/weapons/dutyEnded';
import { endedBannerTitle, endedWho } from '../../../../core/weapons/dutyEndedText';

/** The banner, or nothing. `pm` = people by id. */
export function DutyEndedBanner({ pm }: { pm: ReadonlyMap<number, Person> }) {
  const { state, today, run, undoMark } = useStore();
  const toast = useToast();
  const list = useMemo(
    () => endedDutyMoves(state, { day: today, hm: nowHM() }),
    [state.weaponLog, state.guards, state.dutyLog, state.settings, today],
  );
  if (!list.length) return null;
  const back = async () => {
    if (await run({ t: 'backDutyWeapons', ids: list.map((e) => e.move.id) }, false))
      toast({ text: 'Γύρισαν ' + list.length + (list.length === 1 ? ' όπλο' : ' όπλα'), actions: [undoMark()] });
  };
  return (
    <NextStep
      tone="warn"
      title={endedBannerTitle(list)}
      actions={<Button onClick={back}>Γύρισαν</Button>}
      details={
        <ul>
          {list.map((e) => (
            <li key={e.move.id}>{endedWho(e, pm)}</li>
          ))}
        </ul>
      }
    >
      Γράφονται ως «ΛΗΞ ΥΠΗΡΕΣΙΑΣ» στην ώρα που τελείωσε η υπηρεσία · μία αναίρεση τα ξαναβγάζει εκτός
    </NextStep>
  );
}
