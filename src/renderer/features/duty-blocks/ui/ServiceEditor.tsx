// One service of the wizard «Οδηγός υπηρεσιών»: the 4 steps of «Νέα υπηρεσία», driven from outside.
//
// Purpose: `ServiceEditor` holds the form of ONE service (`useBlockForm`, `BlockSteps` unchanged), the step and «Από πότε;», and
//   tells the wizard what it has (`onReport`: the `addBlock` fields, why it cannot be saved, a few facts for the list at the
//   left). On the last step it draws `actions` (the wizard's «+ Πρόσθεσε κι άλλη υπηρεσία», «Φτιάξε άλλη μία σαν αυτή…» and
//   «Τελείωσα ›»).
// Does NOT: save anything (the wizard sends ONE command at its end), pick the set (`phase` only gives the services that can be
//   the start and the codes that are taken) or know how the wizard keeps its list: `snap` is opaque to it.
// Owner layer: renderer/features/duty-blocks. Why: PB.3a. `features/svc-wizard` may not import this slice, so the page that
//   opens the wizard gives it this component (the same turn-around as `bring` of the first-start wizard).
// Covering test: test/pb3-svc-wizard-ui.test.ts, test/ux-new-service-steps.test.ts.
import { useEffect, useState, type ReactNode } from 'react';
import { blocksOf, type Phase } from '../../../../shared/domain';
import type { ServiceIn } from '../../../../core/commands/blockCmds';
import { useStore } from '../../../shared/model';
import { Button, Why } from '../../../shared/ui';
import { glanceOf } from '../model/glance';
import { FROM_DEFAULT, NEW_STEPS, fromDayOf, fromWhy, stepWhy, type StepKey, type WhenPick } from '../model/steps';
import { useBlockForm } from '../model/useBlockForm';
import type { BlockF } from '../model/view';
import { BlockSteps } from './BlockSteps';

/** What the editor keeps of a service so it can be opened again: the form and «Από πότε;». */
export interface ServiceSnap {
  f: BlockF;
  when: WhenPick;
}

/** What the editor tells the wizard after every change. */
export interface ServiceReport {
  /** The `addBlock` fields, or `null` while the service cannot be saved. */
  service: ServiceIn | null;
  /** Why it cannot be saved (`''` = it can). */
  why: string;
  name: string;
  /** Seats the service has (hidden ones are not counted). */
  seats: number;
  armed: boolean;
  /** «24ωρη», «Βάρδιες κάθε 2 ώρες»…: the hours as the glance says them. */
  hours: string;
  /** What the editor needs to open this service again. */
  snap: ServiceSnap;
  /** The start of «Φτιάξε άλλη μία σαν αυτή…»: this service without its name and code. */
  like: ServiceSnap;
}

/** Props of `ServiceEditor`. */
export interface ServiceEditorProps {
  /** The set whose services can be the start («Όπως μια υπηρεσία που έχω ήδη»); for a new set the one it copies. */
  phase: Phase;
  phaseLabel: string;
  /** `ServiceReport.snap` of an earlier visit, or of `like`; `undefined` = a blank service. */
  initial?: unknown;
  onReport: (r: ServiceReport) => void;
  /** Drawn under the last step. */
  actions?: ReactNode;
}

const isSnap = (v: unknown): v is ServiceSnap => !!v && typeof v === 'object' && 'f' in v && 'when' in v;

/** The service editor; mount it with a `key` per service so a new one starts blank. */
export function ServiceEditor({ phase, phaseLabel, initial, onReport, actions }: ServiceEditorProps) {
  const { state, today, tomorrow } = useStore();
  const snap0 = isSnap(initial) ? initial : undefined;
  const form = useBlockForm(undefined, phase, snap0?.f);
  const { f } = form;
  const [step, setStep] = useState<StepKey>(snap0 ? 'review' : 'name');
  const [when, setWhen] = useState<WhenPick>(snap0?.when ?? FROM_DEFAULT);
  const from = fromDayOf(when, today, tomorrow);
  const why = form.why || fromWhy(when);
  const at = NEW_STEPS.findIndex(([k]) => k === step);
  const nextWhy = stepWhy(step, f) || (step === 'arms' ? form.needErr : '');
  const seats = form.shown.length;
  const glance = glanceOf(f, undefined, form.shown, form.own, undefined, state.ownFields);
  useEffect(() => {
    const c = form.cmd();
    const service: ServiceIn | null =
      !why && c.t === 'addBlock'
        ? (({ t: _t, phase: _p, ...rest }) => ({ ...rest, ...(from ? { from } : {}) }))(c)
        : null;
    onReport({
      service,
      why,
      name: f.name.trim(),
      seats,
      armed: f.armed,
      hours: glance.hours,
      snap: { f, when },
      like: { f: { ...f, name: '', code: '', codes: {} }, when },
    });
  }, [f, when, why, from, seats, glance.hours]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="svc-editor">
      <BlockSteps
        form={form}
        id="sw"
        step={step}
        onStep={setStep}
        others={blocksOf(state.settings, phase).filter((x) => x.kind !== 'ly' && x.who !== 'cadre' && !x.gone)}
        phaseLabel={phaseLabel}
        when={when}
        onWhen={setWhen}
        from={from}
        tomorrow={tomorrow}
      />
      {step === 'review' && actions}
      <div className="svc-editor__nav">
        <Why text={step === 'review' ? why : nextWhy} />
        {at > 0 && (
          <Button variant="outline" onClick={() => setStep(NEW_STEPS[at - 1][0])}>
            ‹ Πίσω
          </Button>
        )}
        {step !== 'review' && (
          <Button disabled={!!nextWhy} why={nextWhy} onClick={() => setStep(NEW_STEPS[at + 1][0])}>
            Επόμενο ›
          </Button>
        )}
      </div>
    </div>
  );
}
