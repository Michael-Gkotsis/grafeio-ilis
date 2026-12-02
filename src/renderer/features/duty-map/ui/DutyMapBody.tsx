// The body of the dialog «Αντιστοίχιση…» of the duty check of another unit: the summary, the tabs and the step.
//
// Purpose: `DutyMapBody` shows the steps Στήλες · Λέξεις · Δοκιμή of the model; every code shows what the app thinks:
//   Σίγουρο (green) · Πρόταση (one click) · Δεν το ξέρω (pick from a list, or create a new service / status).
// Does NOT: hold state or save (DutyMapDialog and useDutyMap do). What stays unknown is never read or written.
// Owner layer: renderer/features/duty-map. Imports shared/ui and core only.
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts); the body renders without a dialog, for tests.
// Covering test: test/duty-unit-grid.test.ts.
import type { CodeView, DutyModel, Role, Trial } from '../../../../core/excel-in/dutyGrid';
import type { DutyMeaning } from '../../../../core/model/tplStore';
import { Alert, Badge, Tabs } from '../../../shared/ui';
import type { DutyCreate, Step } from '../model/dutyNow';
import { ColsStep } from './ColsStep';
import { TrialStep } from './TrialStep';
import { WordsStep } from './WordsStep';

/** Props of `DutyMapBody`. */
export interface BodyProps {
  model: DutyModel;
  step: Step;
  picks: Record<number, Role | ''>;
  choices: Record<string, DutyMeaning | null>;
  creates: Record<string, DutyCreate>;
  trial: Trial | null;
  now(v: CodeView): { state: string; value: string };
  onStep(s: Step): void;
  setPick(c: number, r: string): void;
  setChoice(v: CodeView, value: string): void;
  setCreate(v: CodeView, kind: 'service' | 'status', name: string): void;
}

/** The body. */
export function DutyMapBody(p: BodyProps) {
  const { model, step } = p;
  if (!model.found)
    return (
      <Alert tone="bad">
        <span>
          Στο φύλλο δεν βρέθηκε μηνιαίο πλέγμα (σειρά ημερών 1, 2, 3… με άτομα από κάτω). Διάλεξε άλλο φύλλο ή δείξε τις
          στήλες με το κουμπί «Στήλες…».
        </span>
      </Alert>
    );
  const nWords = model.codes.filter((c) => ['suggest', 'unknown'].includes(p.now(c).state) && !p.creates[c.key]).length;
  const items = [
    { value: 'cols', label: '1. Στήλες' },
    { value: 'words', label: '2. Λέξεις (' + model.codes.length + ')' + (nWords ? ' · ' + nWords + ' να δεις' : '') },
    { value: 'try', label: '3. Δοκιμή' },
  ];
  const all = model.codes.map((c) => p.now(c).state);
  const n = (s: string) => all.filter((x) => x === s).length;
  return (
    <div className="tm">
      <div className="tm__sum">
        <Badge tone="ok">{n('sure')} σίγουροι</Badge>
        <Badge tone="warn">{n('suggest')} προτάσεις</Badge>
        <Badge tone="bad">{n('unknown')} δεν τους ξέρω</Badge>
        {n('mine') > 0 && <Badge tone="info">{n('mine')} τους όρισες εσύ</Badge>}
      </div>
      <Tabs value={step} onChange={(v: string) => p.onStep(v as Step)} items={items} />
      {step === 'cols' && <ColsStep model={model} picks={p.picks} setPick={p.setPick} />}
      {step === 'words' && (
        <WordsStep model={model} now={p.now} setChoice={p.setChoice} setCreate={p.setCreate} creates={p.creates} />
      )}
      {step === 'try' && <TrialStep trial={p.trial} />}
    </div>
  );
}
