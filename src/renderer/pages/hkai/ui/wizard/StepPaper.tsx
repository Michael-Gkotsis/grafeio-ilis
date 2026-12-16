// Step 1 «Χαρτί» of the «Οδηγός ΗΚΑΙ»: the paper (ΗΚΑΙ or ΗΚΑΛ), the form, the hour of the count and the folder.
//
// Purpose: `StepPaper` (mockup A11). The paper comes from the unit kind and changes through the same question as
//   Ρυθμίσεις › Μονάδα και έντυπα (`UnitKindDialog`). The form is the app's own or the unit's Excel («Χάρτης…» opens).
// Does NOT: save by itself (the model does, with the commands of the settings).
// Owner layer: renderer/pages/hkai. Why: PB.2a; PB.2b adds the third paper ΗΚΑΠ, which has no form of the app, so the
//   tile «Το έντυπο της εφαρμογής» is off for it and the note says why.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { UnitKindDialog } from '../../../../features/unit-kind';
import { DEFAULT_HK_TIME } from '../../../../../shared/rules';
import { HK, hasAppForm } from '../../../../../shared/unit';
import { Button, TimeField } from '../../../../shared/ui';
import { wizardKinds } from '../../model/wizard';
import type { useHkWizard } from '../../model/useHkWizard';

type Model = ReturnType<typeof useHkWizard>;

/** A large choice: a title, a line of help and an optional tag. */
function Choice(p: {
  title: string;
  help: string;
  tag?: string;
  on: boolean;
  onPick: () => void;
  id?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      id={p.id}
      className="hkwiz__tile"
      aria-pressed={p.on}
      disabled={p.disabled}
      onClick={p.onPick}
    >
      <b>{p.title}</b>
      <span className="hkwiz__help">{p.help}</span>
      {p.tag && <span className="hkwiz__tag">{p.tag}</span>}
    </button>
  );
}

/** The two papers. */
function Papers({ m }: { m: Model }) {
  const { kind, chooseKind } = m;
  return (
    <div className="hkwiz__tiles hkwiz__tiles--3">
      {wizardKinds().map((k) => (
        <Choice
          key={k.id}
          id={'hkwiz-kind-' + k.id}
          title={k.report}
          help={k.unit}
          tag={k.id === kind ? 'Τώρα' : undefined}
          on={k.id === kind}
          onPick={() => chooseKind(k.id)}
        />
      ))}
    </div>
  );
}

/** «Με ποιο έντυπο;»: the app's form, or the unit's own Excel. */
function Forms({ m }: { m: Model }) {
  const appOff = !hasAppForm(m.state.settings);
  return (
    <div className="hkwiz__tiles">
      <Choice
        title="Το έντυπο της εφαρμογής"
        help={
          appOff
            ? 'Η ΗΚΑΠ δεν έχει έντυπο της εφαρμογής. Διάλεξε το Excel της μονάδας.'
            : 'Έτοιμο. Ρυθμίζεις γραμμές, στήλες, κεφαλίδα και πίσω σελίδα στα επόμενα βήματα.'
        }
        tag={m.own || appOff ? undefined : 'Τώρα'}
        on={!m.own && !appOff}
        disabled={appOff}
        onPick={m.useApp}
      />
      <Choice
        title="Το Excel της μονάδας μου…"
        help="Διαλέγεις το αρχείο. Ανοίγει ο «Χάρτης…»: λες τι μπαίνει σε κάθε κελί, με προτάσεις από τις επικεφαλίδες. Μετά γυρνάς εδώ, στο βήμα 5."
        tag={m.own ? 'Τώρα' : undefined}
        on={m.own}
        onPick={m.pickOwn}
      />
    </div>
  );
}

/** The step. */
export function StepPaper({ m }: { m: Model }) {
  const { state, askKind, setAskKind, kindOnly, switchAll } = m;
  const hk = HK();
  return (
    <div className="hkwiz__step">
      <Papers m={m} />
      {askKind && (
        <UnitKindDialog
          state={state}
          to={askKind}
          onAll={() => switchAll(askKind)}
          onKindOnly={() => kindOnly(askKind)}
          onClose={() => setAskKind(null)}
        />
      )}
      <h3 className="hkwiz__sub">Με ποιο έντυπο;</h3>
      <Forms m={m} />
      {m.own && (
        <p className="hkwiz__note">
          Τα βήματα 2, 3 και 4 γίνονται μέσα στον χάρτη.{' '}
          <Button variant="link" onClick={m.ownMap}>
            Άνοιξε τον χάρτη…
          </Button>
        </p>
      )}
      <TimeField
        id="hkwiz-time"
        label={'Η ' + hk + ' μετρά στις'}
        value={state.rules.hkTime || DEFAULT_HK_TIME}
        onChange={m.setHkTime}
        help="Όποιος φεύγει μετά από αυτή την ώρα μετρά στη μέρα. Το ίδιο με Κανόνες › Ώρες."
      />
      <div className="field">
        <span className="field__label">Πού γράφεται το αρχείο</span>
        <code className="hkwiz__path">{m.folder}</code>
        <span className="field__help">Όπως σήμερα. Αλλάζει στους Φακέλους αρχείων.</span>
      </div>
    </div>
  );
}
