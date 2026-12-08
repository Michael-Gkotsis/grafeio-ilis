// The body of the dialog «Αντιστοίχιση…» of the weapons file of another unit: the tabs and the step.
//
// Purpose: `WeaponMapBody` shows the steps Φύλλα · Στήλες · Λέξεις · Δοκιμή of the model; every sheet, column, type, place
//   word and holder text shows what the app thinks: Σίγουρο · Πρόταση (one click «Σωστό») · Δεν το ξέρω.
// Does NOT: hold state or save (WeaponMapDialog and useWeaponMap do). What stays unknown is never put in the register.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts); the body renders without a dialog, for tests.
// Covering test: test/weapon-unit.test.ts.
import type { WColView } from '../../../../core/excel-in/weaponUnit';
import type { WeaponModel } from '../../../../core/excel-in/weaponUnitPlan';
import { Tabs } from '../../../shared/ui';
import type { Step } from '../model/weaponNow';
import { ColsStep } from './ColsStep';
import { SheetsStep } from './SheetsStep';
import { TrialStep } from './TrialStep';
import { WordsStep, type WordsStepProps } from './WordsStep';

/** Props of `WeaponMapBody`. */
export interface BodyProps extends Omit<WordsStepProps, 'model'> {
  model: WeaponModel;
  step: Step;
  onStep(s: Step): void;
  setRole(name: string, role: string): void;
  setCat(name: string, cat: string): void;
  setPick(c: WColView, role: string): void;
}

const unsure = (w: { state: string }) => w.state === 'suggest' || w.state === 'unknown';

/** The body. */
export function WeaponMapBody(p: BodyProps) {
  const { model, step } = p;
  const need =
    model.typeWords.filter(unsure).length +
    model.placeWords.filter(unsure).length +
    model.holderWords.filter((w) => w.state === 'unknown').length;
  const items = [
    { value: 'sheets', label: '1. Φύλλα' },
    { value: 'cols', label: '2. Στήλες' },
    { value: 'words', label: '3. Λέξεις' + (need ? ' · ' + need + ' να δεις' : '') },
    { value: 'try', label: '4. Δοκιμή' },
  ];
  return (
    <div className="tm">
      <Tabs value={step} onChange={(v: string) => p.onStep(v as Step)} items={items} />
      {step === 'sheets' && <SheetsStep model={model} setRole={p.setRole} setCat={p.setCat} />}
      {step === 'cols' && <ColsStep model={model} setPick={p.setPick} />}
      {step === 'words' && (
        <WordsStep
          model={model}
          setType={p.setType}
          setPlace={p.setPlace}
          setHolder={p.setHolder}
          createType={p.createType}
          createPlace={p.createPlace}
        />
      )}
      {step === 'try' && <TrialStep model={model} />}
    </div>
  );
}
