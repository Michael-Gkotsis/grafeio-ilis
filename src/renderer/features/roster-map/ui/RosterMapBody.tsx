// The body of the dialog «Αντιστοίχιση…» of the roster of another unit: the tabs and the step.
//
// Purpose: `RosterMapBody` shows the steps Φύλλα · Στήλες · Λέξεις · Δοκιμή of the model; every column, rank, status
//   word and ΙΛΗ value shows what the app thinks: Σίγουρο · Πρόταση (one click «Σωστό») · Δεν το ξέρω.
// Does NOT: hold state or save (RosterMapDialog and useRosterMap do). What stays unknown is never read or written.
// Owner layer: renderer/features/roster-map. Imports shared/ui and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts); the body renders without a dialog, for tests.
// Covering test: test/roster-unit.test.ts.
import type { ColView } from '../../../../core/excel-in/rosterUnit';
import type { RosterModel, Trial } from '../../../../core/excel-in/rosterUnitModel';
import type { RosterProfile } from '../../../../core/model/tplStore';
import { Alert, Tabs } from '../../../shared/ui';
import type { Step } from '../model/rosterNow';
import { ColsStep } from './ColsStep';
import { SheetsStep } from './SheetsStep';
import { TrialStep } from './TrialStep';
import { WordsStep, type WordsStepProps } from './WordsStep';

/** Props of `RosterMapBody`. */
export interface BodyProps extends Omit<WordsStepProps, 'model'> {
  model: RosterModel;
  ros: RosterProfile;
  step: Step;
  trial: Trial | null;
  onStep(s: Step): void;
  setRole(name: string, role: string): void;
  setRefill(name: string, on: boolean): void;
  setPick(c: ColView, role: string): void;
  setOrder(o: 'last-first' | 'first-last'): void;
}

const unsure = (w: { state: string }) => w.state === 'suggest' || w.state === 'unknown';

/** The body. */
export function RosterMapBody(p: BodyProps) {
  const { model, step } = p;
  if (!model.found)
    return (
      <Alert tone="bad">
        <span>Στο φύλλο δεν βρέθηκε πίνακας με ονόματα. Διάλεξε άλλο φύλλο ως κατάλογο.</span>
      </Alert>
    );
  const need =
    model.statusWords.filter(unsure).length +
    model.subWords.filter(unsure).length +
    model.asks.filter((a) => !a.value).length;
  const items = [
    { value: 'sheets', label: '1. Φύλλα' },
    { value: 'cols', label: '2. Στήλες' },
    { value: 'words', label: '3. Λέξεις' + (need ? ' · ' + need + ' να δεις' : '') },
    { value: 'try', label: '4. Δοκιμή' },
  ];
  return (
    <div className="tm">
      <Tabs value={step} onChange={(v: string) => p.onStep(v as Step)} items={items} />
      {step === 'sheets' && <SheetsStep model={model} ros={p.ros} setRole={p.setRole} setRefill={p.setRefill} />}
      {step === 'cols' && <ColsStep model={model} ros={p.ros} setPick={p.setPick} setOrder={p.setOrder} />}
      {step === 'words' && (
        <WordsStep
          model={model}
          setStatus={p.setStatus}
          setSub={p.setSub}
          createStatus={p.createStatus}
          createSub={p.createSub}
          setAsk={p.setAsk}
        />
      )}
      {step === 'try' && <TrialStep trial={p.trial} />}
    </div>
  );
}
