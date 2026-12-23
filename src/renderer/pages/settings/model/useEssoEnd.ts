// State of the wizard «Τέλος ΕΣΣΟ…»: the draft, the lines of the check and the press that runs ONE command (PD.2d).
// Purpose: `useEssoEnd(g, onClose)`.
// Does NOT: draw anything (ui/sections/EssoEndWizard.tsx) or decide a word (model/essoEnd.ts).
// Owner layer: renderer/pages/settings. Why: keeps the window under the size limit.
// Covering test: test/pd2d-wizard.test.ts, test/pd2d-screen.test.ts.
import { useEffect, useMemo, useState } from 'react';
import type { GuestEsso } from '../../../../core/model/documents';
import { dirTail } from '../../../../core/lib/folderTail';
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
import { archiveMiss, endRun, type ArchiveChoice } from './essoEndRun';

/** Everything the window reads and calls. */
export function useEssoEnd(g: GuestEsso, onClose: () => void) {
  const { state, run, today, undoMark, lastText } = useStore();
  const toast = useToast();
  const nav = useNav();
  const [d, setD] = useState<EndDraft>(() => endDraft(state, g, today));
  const [arch, setArch] = useState<ArchiveChoice>({ on: true, root: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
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
    settings: state.settings,
    today,
  });
  useEffect(() => {
    // the default folder = the archive root of «Νέα ΕΣΣΟ»; a failed read leaves it empty and the button says why
    window.api
      .essoInfo()
      .then((i) => setArch((a) => (a.root ? a : { ...a, root: i.archiveRoot })))
      .catch(() => undefined);
  }, []);
  const pickRoot = async () => {
    const dir = await window.api.essoDir(arch.root || undefined);
    if (dir) setArch((a) => ({ ...a, root: dir }));
  };
  const save = async () => {
    setBusy(true);
    setErr('');
    const r = await endRun(g, arch, {
      archive: (root, name) => window.api.essoEndArchive(root, name),
      run: async () => !!(await run(endCmd(g, d, leaving, today), false)),
    });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    const first = impact.seats[0];
    toast({
      text: (lastText?.() || 'Τέλος ΕΣΣΟ') + (r.dir ? ' · αρχείο στο ' + dirTail(r.dir) : ''),
      actions: [
        ...(first ? [{ label: 'Δες τις', fn: () => nav.go('guard', { guardDate: first.date }) }] : []),
        undoMark(),
      ],
    });
    onClose();
  };
  const miss = endMiss(d, leaving.length) || archiveMiss(arch);
  return { g, d, set, state, today, men, leaving, impact, lines, miss, save, arch, setArch, pickRoot, err, busy };
}

export type EssoEndModel = ReturnType<typeof useEssoEnd>;
