// The «Λέξεις» step of the weapons file of another unit: weapon types, place words and holder texts the app is not sure about.
//
// Purpose: `WordsStep` lists the words of the file with what the engine understood in three cards; the user confirms,
//   picks from the list, creates a new type or place word, or ignores the word.
// Does NOT: save anything (the dialog does) or change the file. What stays unknown is never put in the register.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts).
// Covering test: test/weapon-unit.test.ts.
import type { WeaponModel } from '../../../../core/excel-in/weaponUnitPlan';
import type { WWord } from '../../../../core/excel-in/weaponUnitResolve';
import { Alert } from '../../../shared/ui';
import type { Grp } from '../model/weaponNow';
import { WordRow, type WordRowProps } from './WordRow';

/** Props of `WordsStep`. */
export interface WordsStepProps {
  model: WeaponModel;
  setType(w: WWord, v: string): void;
  setPlace(w: WWord, v: string): void;
  setHolder(w: WWord, v: string): void;
  createType(w: WWord, cat: string, name: string): void;
  createPlace(w: WWord): void;
}

const HOLD: Grp[] = [
  {
    group: 'Τι είναι',
    value: 'free',
    label: 'Κάτοχος που δεν είναι στο Δυναμολόγιο (αχρέωτο, το κείμενο μένει στη σημείωση)',
  },
  { group: 'Τι είναι', value: 'place', label: 'Είναι λέξη θέσης (π.χ. Α.Ο)' },
  { group: 'Αγνόησε', value: 'skip', label: 'Μην περάσεις αυτή τη γραμμή' },
];

type BlockProps = Omit<WordRowProps, 'w'> & { title: string; list: WWord[] };

/** A card with the words of one kind; nothing when there are none. */
function WordBlock({ title, list, ...row }: BlockProps) {
  if (!list.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>
          {title} ({list.length})
        </h2>
      </div>
      <div className="tm__wgrid tm__wgrid--head">
        <span>Η λέξη του αρχείου</span>
        <span>Τι σημαίνει</span>
        <span />
      </div>
      {list.map((w) => (
        <WordRow key={w.key} w={w} {...row} />
      ))}
    </section>
  );
}

/** The step. */
export function WordsStep({ model, setType, setPlace, setHolder, createType, createPlace }: WordsStepProps) {
  const row = { catOpts: model.catOpts, createType, createPlace };
  const none = !model.typeWords.length && !model.placeWords.length && !model.holderWords.length;
  return (
    <div className="tm">
      <div className="tm__note">
        <Alert tone="info">
          <span>
            Ό,τι δεν ξέρει η εφαρμογή δεν το μαντεύει: η γραμμή περιμένει απάντηση και δεν μπαίνει στο Μητρώο. «_» ή
            κενό στο όνομα σημαίνει αχρέωτο.
          </span>
        </Alert>
      </div>
      <WordBlock title="Τύποι όπλων" list={model.typeWords} opts={model.catOpts} set={setType} kind="type" {...row} />
      <WordBlock
        title="Λέξεις θέσης"
        list={model.placeWords}
        opts={model.meansOpts}
        set={setPlace}
        kind="place"
        {...row}
      />
      <WordBlock
        title="Κείμενα στη στήλη ονόματος που δεν είναι άτομα"
        list={model.holderWords}
        opts={HOLD}
        set={setHolder}
        kind="holder"
        {...row}
      />
      {none && <p className="note">Δεν υπάρχει κάτι να δεις εδώ.</p>}
    </div>
  );
}
