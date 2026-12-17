// State of the wizard «Τέλος ΕΣΣΟ…»: the draft, the lines of the check and the press that runs ONE command (PD.2d).
// Purpose: `useEssoEnd(g, onClose)`.
// Does NOT: draw anything (ui/sections/EssoEndWizard.tsx) or decide a word (model/essoEnd.ts).
// Owner layer: renderer/pages/settings. Why: keeps the window under the size limit.
// Covering test: test/pd2d-wizard.test.ts, test/pd2d-screen.test.ts.
import { useMemo, useState } from 'react';
import type { GuestEsso } from '../../../../core/model/documents';
import { dutyStartOf } from '../../../../core/model/settingsAccess';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import {
  endCmd,
  endDraft,
  endImpact,
  endLeavers,
  endLines,
  endMiss,
  organicNow,
  seriesMen,
  type EndDraft,
} from './essoEnd';

/** Everything the window reads and calls. */
export function useEssoEnd(g: GuestEsso, onClose: () => void) {
  const { state, run, today, undoMark, lastText } = useStore();
  const toast = useToast();
  const nav = useNav();
  const [d, setD] = useState<EndDraft>(() => endDraft(state, g, today));
  const set = (p: Partial<EndDraft>) => setD((x) => ({ ...x, ...p }));
  const men = useMemo(() => seriesMen(state.people, g), [state.people, g]);
  const leaving = useMemo(() => endLeavers(men, d.stay), [men, d.stay]);
  const impact = useMemo(
    () => endImpact(state, men, d, today),
    [state.guards, state.statuses, state.people, state.assets, state.settings, men, d.on, d.at, d.stay, today],
  );
  const organic = useMemo(() => organicNow(state), [state.people, state.settings]);
  const lines = endLines({
    g,
    d,
    men,
    impact,
    organic,
    hkTime: state.rules?.hkTime,
    dutyStart: dutyStartOf(state.settings),
    today,
  });
  const save = async () => {
    if (!(await run(endCmd(g, d, leaving, today), false))) return;
    const first = impact.seats[0];
    toast({
      text: lastText?.() || 'Τέλος ΕΣΣΟ',
      actions: [
        ...(first ? [{ label: 'Δες τις', fn: () => nav.go('guard', { guardDate: first.date }) }] : []),
        undoMark(),
      ],
    });
    onClose();
  };
  return { d, set, state, today, men, leaving, impact, lines, miss: endMiss(d, leaving.length), save };
}

export type EssoEndModel = ReturnType<typeof useEssoEnd>;
