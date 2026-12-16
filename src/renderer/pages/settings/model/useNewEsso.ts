// State of the «Νέα ΕΣΣΟ» wizard: the step, the chosen ΕΣΣΟ, the unit header, the folders, the roster file and the start.
// Purpose: `useNewEsso`, the hooks of `NewEssoWizard`, in the order the dialog always called them.
// Does NOT: draw the steps (ui/sections/NewEssoWizard.tsx, NewEssoSteps.tsx) or hold the text rules (essoView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/esso.ts (Phase 6); hook order is unchanged.
// Covering test: test/settings-esso-view.test.ts, test/screens-dialogs-shell.test.ts.
import { useMemo, useState } from 'react';
import { currentEsso, essoName, parseEsso, type Esso } from '../../../../shared/esso';
import { essoChoices, firstChoice } from '../../../../core/esso/nextSeries';
import type { EssoInfo, EssoStart, ImportPreview } from '../../../../shared/api';
import { unitKindOf, type UnitKind } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { essoStartArgs, joinDir } from './essoView';
import { stayArgs } from './essoStay';
import { useEssoRooms } from './useEssoRooms';
import type { EssoStarted } from './useEsso';

/** The unit header the wizard lets the sergeant correct (three header lines and the name in the report title). */
export type UnitForm = {
  unitKind: UnitKind;
  unit: [string, string, string];
  unitName: string;
};

/** Asks for a folder, starting at `def`; a picked folder goes to `set`. */
const choose = async (def: string, set: (d: string) => void) => {
  const d = await window.api.essoDir(def);
  if (d) set(d);
};

/** «Διάλεξε Δυναμολόγιο»: reads the file the user picks; a failure shows in `err`. */
const rosterPicker = (setErr: (s: string | null) => void, setRos: (r: ImportPreview) => void) => async () => {
  const r = await window.api.essoRoster();
  if (!r) return;
  if (!r.ok) {
    setErr(r.error);
    return;
  }
  setErr(null);
  setRos(r);
};

/** What `startRunner` needs from the wizard. */
interface StartDeps {
  args: () => EssoStart;
  stay: ReadonlySet<number>;
  e: Esso;
  refresh: () => Promise<unknown>;
  toast: ReturnType<typeof useToast>;
  onDone: (r: EssoStarted) => void;
  setBusy: (b: boolean) => void;
  setErr: (s: string | null) => void;
}

/** «Ξεκίνα την …»: sends the request (the same `EssoStart` as always, plus the optional end), shows a failure in `err`. */
const startRunner = (d: StartDeps) => async () => {
  d.setBusy(true);
  d.setErr(null);
  try {
    const r = await window.api.essoStart({ ...d.args(), ...stayArgs(d.stay) });
    if (!r.ok) {
      d.setErr(r.error);
      return;
    }
    await d.refresh();
    d.toast({ text: 'Ξεκίνησε η ' + essoName(d.e) });
    d.onDone(r);
  } finally {
    d.setBusy(false);
  }
};

/**
 * Everything `NewEssoWizard` reads and calls.
 * @param info - what the main process knows about the archive and the Excel files
 * @param onDone - called with the result once the new ΕΣΣΟ was started
 * @returns the store `today`, the current ΕΣΣΟ `cur`, the form (`step`, `e`, `u`, `root`, `dir`, `ros`, `ack`) with
 *   its setters, `busy`, `err`, the derived `same`, `target` and `rosEsso`, and `choose`, `pickRoster`, `start`
 */
export function useNewEsso(info: EssoInfo, onDone: (r: EssoStarted) => void) {
  const { state, refresh, today } = useStore();
  const toast = useToast();
  const cur = currentEsso(state);
  const [step, setStep] = useState(1);
  // PB.4a: the ΕΣΣΟ is chosen from the list «ΕΣΣΟ» plus the next 4 series; the first one is the proposal
  const choices = useMemo(() => essoChoices(state, cur, today), [state, cur, today]);
  const [e, setE] = useState<Esso>(() => firstChoice(choices, today));
  // the planned end of training, ISODate or '' (optional)
  const [end, setEnd] = useState('');
  // Where the unit is (Michael, 18/10): ίλη → ΗΚΑΙ, λόχος → ΗΚΑΛ; the header changes with it and is fixed here.
  const [u, setU] = useState<UnitForm>(() => ({
    unitKind: unitKindOf(state.settings),
    unit: [...state.settings.unit] as [string, string, string],
    unitName: state.settings.unitName,
  }));
  const [root, setRoot] = useState<string>(info.archiveRoot);
  // The sergeant's own folder for the new ΕΣΣΟ; null means newRoot\<name>.
  const [dir, setDir] = useState<string | null>(null);
  const [ros, setRos] = useState<ImportPreview | null>(null);
  // the file name of the new empty roster (optional)
  const [rosName, setRosName] = useState('');
  // the soldiers who stay with all their data (step 2); nobody at the start, as before
  const [stay, setStay] = useState<ReadonlySet<number>>(() => new Set());
  const [query, setQuery] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rm = useEssoRooms(ros, e, state.settings);
  const same = cur && cur.s === e.s && cur.y === e.y;
  const target = dir || joinDir(info.newRoot, essoName(e));
  const rosEsso = ros?.essos ? parseEsso(ros.essos) : null;
  const pickRoster = rosterPicker(setErr, setRos);
  const start = startRunner({ args: () => essoStartArgs(e, root, dir, ros, u, rosName, end, rm.extras()), stay, e, refresh, toast, onDone, setBusy, setErr });
  return {
    ...rm,
    today,
    settings: state.settings,
    rosName,
    setRosName,
    cur,
    step,
    setStep,
    e,
    setE,
    choices,
    end,
    setEnd,
    u,
    setU,
    root,
    setRoot,
    dir,
    setDir,
    ros,
    setRos,
    stay,
    setStay,
    query,
    setQuery,
    state,
    ack,
    setAck,
    busy,
    err,
    setErr,
    same,
    target,
    rosEsso,
    choose,
    pickRoster,
    start,
  };
}
