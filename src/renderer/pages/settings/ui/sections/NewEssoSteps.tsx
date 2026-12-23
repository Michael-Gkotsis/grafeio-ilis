// Steps 2 and 4 of the «Νέα ΕΣΣΟ» wizard and its footer buttons, as plain functions of the wizard model.
// Purpose: `stepTwo` (the archive, shown as step 4), `stepThree` (the soldiers' Excel, shown as step 2) and `wizardFooter`;
//   step 1 is NewEssoFirst.tsx, step 5 NewEssoCheck.tsx.
// Does NOT: hold state (model/useNewEsso.ts) or open the dialog (NewEssoWizard.tsx).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/esso.ts (Phase 6); plain functions, not
//   components, so the render counts stay the ones of the htm version.
// Covering test: test/screens-dialogs-shell.test.ts (snapshot esso-NewEssoWizard), test/settings-esso-view.test.ts.
import type { ChangeEvent } from 'react';
import { dmy } from '../../../../../shared/dates';
import { essoName } from '../../../../../shared/esso';
import { newStem } from '../../../../../shared/fileNames';
import type { EssoInfo } from '../../../../../shared/api';
import { HK } from '../../../../../shared/unit';
import { fnShown } from '../../../../shared/lib/functions';
import { Alert, Badge, Button, Segmented, Why } from '../../../../shared/ui';
import type { EssoStepId } from '../../model/essoView';
import type { WizardModel } from './wizardModel';
import { FastTable } from './NewEssoFast';

export type { WizardModel };

/** Step 4 «Αρχείο τωρινής»: the archive folder and what goes into it. */
export function stepTwo(m: WizardModel, info: EssoInfo) {
  const { cur, today, root, setRoot, choose, state } = m;
  const hkai = fnShown(state.settings, 'hkai');
  const guard = fnShown(state.settings, 'guard', 'p');
  const holds = ['στρατιώτες', 'καταστάσεις', guard && 'υπηρεσίες', hkai && HK(), 'ιστορικό'].filter(Boolean);
  const papers = [guard && 'ΦΡΟΥΡΑ', hkai && HK(), fnShown(state.settings, 'outs') && 'εξοδούχοι'].filter(Boolean);
  return (
    <>
      <div className="field">
        <span className="field__label">Φάκελος αρχείου ΕΣΣΟ</span>
        <div className="toolbar">
          <span className="plan__fn" title={root}>
            {root}
          </span>
          <Button size="sm" variant="outline" onClick={() => choose(root, setRoot)}>
            Άλλαξε…
          </Button>
        </div>
        <span className="field__help">
          Εκεί φτιάχνεται ο φάκελος «{cur ? essoName(cur) : 'ΕΣΣΟ'} (έως {dmy(today)})». Για σιγουριά διάλεξε USB ή άλλο
          δίσκο· αντίγραφο της βάσης κρατιέται και στα αντίγραφα ασφαλείας.
        </span>
      </div>
      <div className="field">
        <span className="field__label">Τι μπαίνει στο αρχείο</span>
        <ul className="hist">
          <li>Η βάση της εφαρμογής ({holds.join(', ')})</li>
          {info.files.map((f) => (
            <li key={f.label + f.file}>
              {f.label}
              {': '}
              <span className="plan__fn" title={f.file}>
                {f.file}
              </span>
              {!f.exists && (
                <>
                  {' '}
                  <Badge tone="bad">δεν βρέθηκε</Badge>
                </>
              )}
            </li>
          ))}
          {!info.files.length && <li className="muted">Κανένα Excel δεν είναι συνδεδεμένο.</li>}
        </ul>
        <span className="field__help">
          Τα έντυπα που βγήκαν{papers.length ? ' (' + papers.join(', ') + ')' : ''} δεν αντιγράφονται· μένουν εκεί που
          είναι: {info.outDirs.join(' · ')}.
        </span>
      </div>
    </>
  );
}

/** Step 2 «Στρατιώτες» (the old «Excel νέας»): the folder of the new Excel files and the Δυναμολόγιο (empty, or the sergeant's file). */
/** The optional file name of the new empty roster; empty = the default name (shown in the box). */
function rosterNameField(m: WizardModel) {
  const { settings, e, u, today, rosName, setRosName } = m;
  return (
    <>
      <label className="field__label" htmlFor="ne-name" style={{ marginTop: '8px' }}>
        Όνομα αρχείου (προαιρετικό)
      </label>
      <input
        id="ne-name"
        className="ui-input"
        maxLength={120}
        placeholder={newStem({ ...settings, essos: e, unitName: u.unitName }, 'people', today)}
        value={rosName}
        onChange={(ev: ChangeEvent<HTMLInputElement>) => setRosName(ev.target.value)}
      />
      <span className="field__help">Κενό = το προκαθορισμένο όνομα (στο πεδίο).</span>
    </>
  );
}

/** The three choices of «Δυναμολόγιο»: the sergeant's Excel, the fast table, or a new file with no soldiers. */
function RosterChoice({ m }: { m: WizardModel }) {
  const { ros, setRos, fast, setFast, pickRoster } = m;
  return (
    <Segmented
      value={ros ? 'file' : fast ? 'fast' : 'new'}
      onChange={(v: string) => {
        if (v === 'file') {
          pickRoster();
          return;
        }
        setRos(null);
        setFast(v === 'fast');
      }}
      items={[
        { value: 'file', label: 'Έχω το Excel της νέας ΕΣΣΟ…' },
        { value: 'fast', label: 'Γράψε τους γρήγορα' },
        { value: 'new', label: 'Νέο, χωρίς στρατιώτες' },
      ]}
    />
  );
}

export function stepThree(m: WizardModel, info: EssoInfo) {
  const { e, setE, dir, setDir, ros, fast, target, rosEsso, choose, pickRoster } = m;
  return (
    <>
      <div className="field">
        <span className="field__label">Φάκελος για τα Excel της νέας ΕΣΣΟ</span>
        <div className="toolbar">
          <span className="plan__fn" title={target}>
            {target}
          </span>
          <Button size="sm" variant="outline" onClick={() => choose(dir || info.newRoot, setDir)}>
            Άλλαξε…
          </Button>
          {dir && (
            <Button size="sm" variant="ghost" onClick={() => setDir(null)}>
              Προεπιλογή
            </Button>
          )}
        </div>
        <span className="field__help">
          Γίνεται ο φάκελος των αρχείων: εκεί πηγαίνουν από τώρα και τα έντυπα που βγάζεις, όχι πια στον φάκελο ή στο
          USB της προηγούμενης ΕΣΣΟ.
        </span>
      </div>
      <div className="field">
        <span className="field__label">Δυναμολόγιο</span>
        <RosterChoice m={m} />
        {ros ? (
          <span className="field__help">
            <b>{ros.file}</b>: {ros.active} σε δύναμη από {ros.total}
            {ros.essos ? ' · ΕΣΣΟ ' + ros.essos : ''}
            {
              '. Αντιγράφεται στον φάκελο της νέας, οι στρατιώτες μπαίνουν στην εφαρμογή και τα φύλλα που λείπουν (ΤΙΜΩΡΗΜΕΝΟΙ, ΑΔΕΙΕΣ, ΠΟΣΤΑ…) προστίθενται εκεί. '
            }
            <Button variant="link" onClick={pickRoster}>
              Άλλο αρχείο
            </Button>
          </span>
        ) : fast ? (
          <span className="field__help">
            Ένας πίνακας: γράφεις ή επικολλάς γραμμές από Excel (Ctrl+V). Φτιάχνεται ΔΥΝΑΜΟΛΟΓΙΟ {essoName(e)} με
            αυτούς.
          </span>
        ) : (
          <span className="field__help">
            Φτιάχνεται κενό ΔΥΝΑΜΟΛΟΓΙΟ {essoName(e)} με όλα τα φύλλα του. Τους βάζεις μετά, έναν έναν.
          </span>
        )}
        {!ros && fast && <FastTable m={m} />}
        {!ros && rosterNameField(m)}
        {ros?.warnings.map((w) => (
          <Alert key={w} tone="warn">
            <span>{w}</span>
          </Alert>
        ))}
        {rosEsso && (rosEsso.s !== e.s || rosEsso.y !== e.y) && (
          <Alert tone="warn">
            <span>
              Το αρχείο γράφει {essoName(rosEsso)}, ενώ διάλεξες {essoName(e)}
              {'. '}
              <Button variant="link" onClick={() => setE(rosEsso)}>
                Κράτα {essoName(rosEsso)}
              </Button>
            </span>
          </Alert>
        )}
      </div>
      {fnShown(m.state.settings, 'guard', 'p') && (
        <p className="note">
          Φτιάχνεται επίσης ο ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ {essoName(e)} με το φύλλο του μήνα. Όλα συνδέονται μόνα τους στα «Αρχεία
          Excel».
        </p>
      )}
    </>
  );
}

/** The buttons under the wizard: «Άκυρο» + «Συνέχεια» on step 1, «Πίσω» + «Συνέχεια» (and «Παράλειψη θαλάμων» on the rooms), then «Πίσω» + the start button. */
export function wizardFooter(m: WizardModel, onClose: () => void, steps: { id: EssoStepId }[]) {
  const { e, step, setStep, setErr, ack, busy, start } = m;
  const back = (
    <Button
      variant="outline"
      disabled={busy}
      onClick={() => {
        setErr(null);
        setStep(step - 1);
      }}
    >
      Πίσω
    </Button>
  );
  return step === 1 ? (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button onClick={() => setStep(2)}>Συνέχεια</Button>
    </>
  ) : step < steps.length ? (
    <>
      {back}
      {steps[step - 1].id === 'rooms' && (
        <Button
          variant="ghost"
          onClick={() => {
            m.skipRooms();
            setStep(step + 1);
          }}
        >
          Παράλειψη θαλάμων
        </Button>
      )}
      <Button onClick={() => setStep(step + 1)}>Συνέχεια</Button>
    </>
  ) : (
    <>
      <Why text={!ack && !busy && 'Τσέκαρε πρώτα το κουτάκι πιο πάνω'} />
      {back}
      <Button
        variant="destructive"
        disabled={!ack || busy}
        why={!ack ? 'Τσέκαρε πρώτα το κουτάκι πιο πάνω' : undefined}
        onClick={start}
      >
        {busy ? 'Γίνεται…' : 'Ξεκίνα την ' + essoName(e)}
      </Button>
    </>
  );
}
