// The provider of the export context, and the pre-flight gate dialog.
// Purpose: `ExportProvider` gives the buttons below it `start` and the busy kind; when the pre-flight stops an export it
// shows the checks («Δείξε μου» for each) and, for warnings only, «Το ξέρω, συνέχισε». When the unit's services file did
// not fill (`gate.tpl`, main #590) the window says «Το πρότυπο … δεν είναι έτοιμο» and offers «Άνοιξε τον χάρτη…» and
// «Βγάλ' το με το έντυπο της εφαρμογής» (this time only).
// Does NOT: draw the buttons (widgets/export) or make the file (useExportRunner.tsx).
// Owner layer: renderer/shared/model. Why: moved verbatim from renderer/common.ts (Phase 5.3b); Shell mounts it once.
// Covering test: test/reports-flow.test.ts, test/cell-map-stop.test.ts.
import type { ReactNode } from 'react';
import { dayName, dmy } from '../../../shared/dates';
import type { Check } from '../../../shared/preflight';
import { GO } from '../lib/exportGo';
import { Button, Dialog } from '../ui';
import { ExportBusyCtx, ExportCtx } from './export';
import { useMapOpen } from './mapOpen';
import { useNav } from './nav';
import { useExportRunner, verbFor, type Gate } from './useExportRunner';

type Runner = ReturnType<typeof useExportRunner>;

/** What the gate needs from the provider: the checks by level and the actions of its buttons. */
interface GateCtx {
  errs: Check[];
  warns: Check[];
  close: (ok: boolean) => void;
  show: (c: Check) => void;
  openMap: ReturnType<typeof useMapOpen>;
  /** Opens step 1 of the «Οδηγός ΗΚΑΙ/ΗΚΑΠ» (the only way out of an `ownOnly` stop). */
  wizard: () => void;
}

/** The footer when the unit's template is not ready: «Άκυρο», the form of the app for this time, or the map screen. */
function tplFoot(r: Runner, gate: Gate, c: GateCtx) {
  // PB.2b: ΗΚΑΠ has no form of the app, so there is nothing to «Βγάλ' το με…» and no map yet: only the wizard
  if (gate.tpl!.ownOnly)
    return (
      <>
        <Button variant="outline" onClick={() => c.close(false)}>
          Άκυρο
        </Button>
        <Button
          data-autofocus=""
          onClick={() => {
            c.close(false);
            c.wizard();
          }}
        >
          Οδηγός ΗΚΑΠ…
        </Button>
      </>
    );
  return (
    <>
      <Button variant="outline" onClick={() => c.close(false)}>
        Άκυρο
      </Button>
      <Button
        variant={gate.tpl!.missing ? 'default' : 'outline'}
        data-autofocus={gate.tpl!.missing ? '' : undefined}
        data-tip="Μόνο αυτή τη φορά. Το αρχείο σου μένει στα Αρχεία Excel."
        onClick={async () => {
          r.setGate(null);
          gate.resolve(
            await r.exec(gate.kind, gate.date, gate.label, !!gate.ack, gate.print, gate.sigs, gate.headId, true),
          );
        }}
      >
        Βγάλ' το με το έντυπο της εφαρμογής
      </Button>
      {!gate.tpl!.missing && (
        <Button
          data-autofocus=""
          onClick={() => {
            c.close(false);
            c.openMap(gate.tpl!.form);
          }}
        >
          Άνοιξε τον χάρτη…
        </Button>
      )}
    </>
  );
}

/** The footer of the gate: only «Κλείσιμο» when a check failed, else «Άκυρο» and «Το ξέρω, συνέχισε». */
function gateFoot(r: Runner, errs: Check[], close: (ok: boolean) => void) {
  const { gate, setGate, exec } = r;
  if (errs.length)
    return (
      <Button data-autofocus="" onClick={() => close(false)}>
        Κλείσιμο
      </Button>
    );
  return (
    <>
      <Button variant="outline" data-autofocus="" onClick={() => close(false)}>
        Άκυρο
      </Button>
      {gate!.own && (
        <Button
          variant="outline"
          data-tip="Μόνο αυτή τη φορά. Το αρχείο σου μένει στα Αρχεία Excel."
          onClick={async () => {
            const g = gate!;
            setGate(null);
            g.resolve(await exec(g.kind, g.date, g.label, true, g.print, g.sigs, g.headId, true));
          }}
        >
          Μία φορά με το έντυπο της εφαρμογής
        </Button>
      )}
      <Button
        onClick={async () => {
          const g = gate!;
          setGate(null);
          g.resolve(await exec(g.kind, g.date, g.label, true, g.print, g.sigs, g.headId));
        }}
      >
        Το ξέρω, συνέχισε
      </Button>
    </>
  );
}

/** The gate dialog: every check with its «Δείξε μου», then the note about what continuing means. */
function gateDialog(r: Runner, gate: Gate, c: GateCtx) {
  const { errs, warns, close, show } = c;
  return (
    <Dialog
      role="alertdialog"
      title={
        gate.tpl
          ? gate.tpl.ownOnly
            ? 'Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας'
            : gate.tpl.missing
              ? 'Δεν βρέθηκε το έντυπο «' + gate.tpl.file + '»'
              : 'Το πρότυπο «' + gate.tpl.file + '» δεν είναι έτοιμο'
          : errs.length
            ? 'Δεν ' + verbFor(gate.label, 'μπορεί να βγει ', 'μπορούν να βγουν ') + gate.label
            : 'Έλεγχος πριν ' + verbFor(gate.label, 'βγει ', 'βγουν ') + gate.label
      }
      description={dayName(gate.date) + ' ' + dmy(gate.date)}
      onClose={() => close(false)}
      footer={gate.tpl ? tplFoot(r, gate, c) : gateFoot(r, errs, close)}
    >
      <ul className="preflight">
        {[...errs, ...warns].map((c, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the checks have no id; the position is the identity (as before)
          <li key={i} className={c.level === 'err' ? 'is-err' : 'is-warn'}>
            <span className="preflight__ic">{c.level === 'err' ? '✕' : '⚠'}</span>
            <span>{c.text}</span>
            {c.go && (
              <Button size="sm" variant="link" onClick={() => show(c)}>
                Δείξε μου
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="note" style={{ margin: 0 }}>
        {gate.tpl?.ownOnly
          ? 'Η ΗΚΑΠ δεν έχει έντυπο της εφαρμογής. Διάλεξε το Excel της μονάδας στον Οδηγό ΗΚΑΠ και λες μία φορά τι μπαίνει σε κάθε κελί.'
          : gate.tpl?.missing
            ? "Το αρχείο της μονάδας δεν είναι σε αυτόν τον υπολογιστή. Διάλεξέ το ξανά στα Αρχεία Excel των Ρυθμίσεων, ή βγάλ' το αυτή τη φορά με το έντυπο της εφαρμογής."
            : gate.tpl
              ? 'Η εφαρμογή γράφει σε έντυπο άλλης μονάδας μόνο όταν ξέρει τι μπαίνει σε κάθε κελί. Στον χάρτη το λες μία φορά.'
              : errs.length
                ? 'Διόρθωσε τα ✕ και ξαναδοκίμασε. Έτσι δεν φεύγει ποτέ λάθος έντυπο.'
                : 'Αν συνεχίσεις, οι προειδοποιήσεις γράφονται στο Ιστορικό.'}
      </p>
    </Dialog>
  );
}

/** Mount once around the app (Shell does). `children` can use `useExport` and `useExportBusy`. */
export function ExportProvider({ children }: { children?: ReactNode }) {
  const r = useExportRunner();
  const { gate, setGate, busy, start } = r;
  const nav = useNav();
  const openMap = useMapOpen();
  const close = (ok: boolean) => {
    const g = gate;
    setGate(null);
    g?.resolve(ok);
  };
  const wizard = () => nav.go('hkai', { hkwiz: '1' });
  const errs = gate ? gate.checks.filter((c) => c.level === 'err') : [];
  const warns = gate ? gate.checks.filter((c) => c.level === 'warn') : [];
  const show = (c: Check) => {
    const g = gate!;
    close(false);
    if (c.go) {
      const [v, p] = GO[c.go](g.date);
      nav.go(v, p);
    }
  };
  return (
    <ExportCtx.Provider value={start}>
      <ExportBusyCtx.Provider value={busy}>
        {children}
        {gate && gateDialog(r, gate, { errs, warns, close, show, openMap, wizard })}
      </ExportBusyCtx.Provider>
    </ExportCtx.Provider>
  );
}
