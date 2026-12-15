// Making a form: the call to the main process, the busy flag and the pre-flight gate.
// Purpose: `useExportRunner` returns `exec` (one export, with `ack` = «Το ξέρω, συνέχισε»), `start` (what the buttons call),
// the pending `gate` (checks that stopped an export) and the busy kind. A second click while busy does nothing.
// Does NOT: draw the gate dialog (ExportProvider.tsx) or the buttons (widgets/export).
// Owner layer: renderer/shared/model. Why: moved verbatim from renderer/common.ts (Phase 5.3b).
// Covering test: test/reports-flow.test.ts.
import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { ExportKind, TplStop } from '../../../shared/api';
import type { ISODate } from '../../../shared/dates';
import type { Check } from '../../../shared/preflight';
import type { Sig } from '../../../shared/sigs';
import { useToast, warnN, type ToastIn } from '../ui';
import { isLeavesClosedWarning } from '../../../shared/hkaiText';
import { fileWhere } from '../lib/folderTail';
import { useMapOpen } from './mapOpen';
import { useLeavesAlways, useLeavesToday } from './useLeavesAlways';
import { useStore } from './store';
import { usePrintFile } from './usePrintFile';

/**
 * An export the pre-flight stopped: the checks to show, and `resolve` for whoever waits for the answer.
 * `tpl`: the unit's services file did not fill (a map that is not finished, an unknown form): the gate offers
 * «Άνοιξε τον χάρτη…» and «Βγάλ' το με το έντυπο της εφαρμογής»; `ack` is the answer the stopped export already had.
 */
export type Gate = {
  kind: ExportKind;
  date: ISODate;
  label: string;
  print: boolean;
  sigs?: Sig[];
  headId?: string;
  checks: Check[];
  tpl?: TplStop;
  /** The unit's own file is in use: the window also offers «Μία φορά με το έντυπο της εφαρμογής» (PR 2.13). */
  own?: TplStop;
  ack?: boolean;
  resolve: (ok: boolean) => void;
};

/** What `exportOnce` needs from the hook. */
interface RunCtx {
  toast: ReturnType<typeof useToast>;
  sync: () => Promise<unknown>;
  printFile: ReturnType<typeof usePrintFile>;
  busyRef: { current: boolean };
  setBusy: (k: ExportKind | null) => void;
  setGate: Dispatch<SetStateAction<Gate | null>>;
  openMap: ReturnType<typeof useMapOpen>;
  leavesToday: (date: ISODate) => Promise<boolean>;
  leavesAlways: () => Promise<boolean>;
}
type ExecFn = (
  kind: ExportKind,
  date: ISODate,
  label: string,
  ack: boolean,
  print?: boolean,
  sigs?: Sig[],
  headId?: string,
  appTpl?: boolean,
  dir?: string,
) => Promise<boolean>;

/**
 * «Βγήκε η ΦΡΟΥΡΑ» but «Βγήκαν οι εξοδούχοι»: the verb follows the article of the form label (full test 4/12).
 * @param label - e.g. «η ΦΡΟΥΡΑ του ΠΣΚ», «οι εξοδούχοι και παραμένοντες»
 * @param one - the verb for a singular label
 * @param many - the verb for a label that starts with «οι » or «τα »
 * @see test/elegxos-0412-full-b.test.ts
 */
export const verbFor = (label: string, one: string, many: string): string => (/^(οι|τα) /.test(label) ? many : one);

/** The toast after a file came out: its name, the warnings, and the buttons to print it or open the folder. */
function doneToast(
  c: RunCtx,
  label: string,
  file: string,
  warnings: string[],
  print: boolean,
  mapOpen?: TplStop,
  leaves?: { today: () => void; always: () => void },
): ToastIn {
  return {
    ...(warnings.length
      ? {
          tone: 'warn' as const,
          title: `${verbFor(label, 'Βγήκε', 'Βγήκαν')} ${label}, με ${warnN(warnings.length)}`,
          items: warnings,
        }
      : { title: `${verbFor(label, 'Βγήκε', 'Βγήκαν')} ${label}` }),
    text: fileWhere(file),
    actions: [
      ...(print
        ? []
        : [
            {
              label: 'Εκτύπωση',
              fn: () => {
                c.printFile(file);
              },
            },
          ]),
      { label: 'Φάκελος', fn: () => window.api.openFolder('output') },
      // seats of the day the unit's form has no place for (P-151)
      // the leaves of the day are not on the back page (P-219): the two answers are here, not only inside «Δες το χαρτί»
      ...(leaves
        ? [
            { label: 'Γράψε τις σήμερα', fn: leaves.today },
            { label: 'Γράφε τις πάντα', fn: leaves.always },
          ]
        : []),
      ...(mapOpen ? [{ label: mapOpen.see ? 'Δες τα' : 'Άνοιξε τον χάρτη…', fn: () => c.openMap(mapOpen.form) }] : []),
    ],
  };
}

/**
 * The two buttons of a paper whose folder is not there (P-173): «Ξαναδοκίμασε» (same folder, maybe the stick is back) and
 * «Γράψε σε άλλο φάκελο…» (a folder picker; this time only, the saved folder does not change).
 * @param dir the folder that failed; the picker starts there
 * @param go makes the export again; `undefined` = the same folder as before
 */
export function dirActions(dir: string, go: (dir?: string) => void) {
  return [
    { label: 'Ξαναδοκίμασε', fn: () => go() },
    {
      label: 'Γράψε σε άλλο φάκελο…',
      fn: async () => {
        const picked = await window.api.dirPick(dir);
        if (picked) go(picked);
      },
    },
  ];
}

/**
 * One export. A failure with checks opens the gate and waits for the answer; a locked file offers «Ξανά» (`again`).
 * `appTpl`: this time with the form of the app, not the unit's file.
 */
async function exportOnce(
  c: RunCtx,
  again: ExecFn,
  kind: ExportKind,
  date: ISODate,
  label: string,
  ack: boolean,
  print = false,
  sigs?: Sig[],
  headId?: string,
  appTpl = false,
  dir?: string,
): Promise<boolean> {
  if (c.busyRef.current) return false;
  c.busyRef.current = true;
  c.setBusy(kind);
  let r: Awaited<ReturnType<typeof window.api.exportFile>>;
  try {
    r = await window.api.exportFile(kind, date, {
      open: !print,
      print,
      ack,
      ...(sigs ? { sigs } : {}),
      ...(headId ? { headId } : {}),
      ...(appTpl ? { appTpl: true } : {}),
      ...(dir ? { dir } : {}),
    });
  } catch (e) {
    r = { ok: false, error: String(e) } as typeof r;
  } finally {
    c.busyRef.current = false;
    c.setBusy(null);
  }
  if (!r.ok) {
    const tpl = r.tplStop;
    if (r.checks?.length)
      return new Promise<boolean>((resolve) =>
        c.setGate((g) => {
          g?.resolve(false);
          return {
            kind,
            date,
            label,
            print,
            sigs,
            headId,
            checks: r.checks!,
            ...(tpl ? { tpl, ack } : {}),
            ...(r.ownForm ? { own: r.ownForm } : {}),
            resolve,
          };
        }),
      );
    c.toast({
      tone: 'bad',
      title: `Δεν βγήκε ${label}.`,
      text: r.error,
      actions: r.locked
        ? [
            {
              label: 'Ξανά',
              fn: () => {
                again(kind, date, label, ack, print, sigs, headId, appTpl, dir);
              },
            },
          ]
        : r.dirStop
          ? dirActions(r.dirStop.dir, (d) => again(kind, date, label, ack, print, sigs, headId, appTpl, d ?? dir))
          : undefined,
    });
    return false;
  }
  await c.sync(); // «βγήκε» και ιστορικό: μόνο ό,τι άλλαξε
  const leaves =
    kind === 'hkai' && r.warnings.some(isLeavesClosedWarning)
      ? { today: () => void c.leavesToday(date), always: () => void c.leavesAlways() }
      : undefined;
  c.toast(doneToast(c, label, r.file, r.warnings, print, r.mapOpen, leaves));
  return true;
}

/**
 * Βγάζει ένα έντυπο από το template και ανοίγει το αρχείο στο Excel (ή, με print, την προεπισκόπηση εκτύπωσης).
 * Πρώτα ο προέλεγχος (έρευνα §3.6): ✕ σταματά με «Δείξε μου», ⚠ θέλει «Το ξέρω, συνέχισε» και γράφεται στο ιστορικό.
 */
export function useExportRunner() {
  const toast = useToast();
  const { sync } = useStore();
  const printFile = usePrintFile();
  const openMap = useMapOpen();
  // the two leaves answers change with every state; a ref keeps `exec` (and the export context) the same object, so a
  // command does not render every screen that uses the export again (bench: «μετά από εντολή (statuses)»)
  const now = { always: useLeavesAlways().always, today: useLeavesToday() };
  const leaves = useRef(now);
  leaves.current = now;
  const [gate, setGate] = useState<Gate | null>(null);
  // Ποιο έντυπο βγαίνει τώρα: τα κουμπιά δείχνουν «Δημιουργία…» και δεύτερο κλικ δεν ξεκινά δεύτερη εξαγωγή
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const busyRef = useRef(false);
  const exec: ExecFn = useCallback(
    (
      kind: ExportKind,
      date: ISODate,
      label: string,
      ack: boolean,
      print = false,
      sigs?: Sig[],
      headId?: string,
      appTpl = false,
      dir?: string,
    ) =>
      exportOnce(
        {
          toast,
          sync,
          printFile,
          busyRef,
          setBusy,
          setGate,
          openMap,
          leavesToday: (d) => leaves.current.today(d),
          leavesAlways: () => leaves.current.always(),
        },
        exec,
        kind,
        date,
        label,
        ack,
        print,
        sigs,
        headId,
        appTpl,
        dir,
      ),
    [toast, sync, printFile, openMap],
  );
  const start = useCallback(
    (kind: ExportKind, date: ISODate, label: string, print?: boolean, sigs?: Sig[], headId?: string) =>
      exec(kind, date, label, false, !!print, sigs, headId),
    [exec],
  );
  return { gate, setGate, busy, exec, start };
}
