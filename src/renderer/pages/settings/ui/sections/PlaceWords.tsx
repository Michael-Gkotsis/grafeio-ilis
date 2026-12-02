// The card «Λέξεις θέσης» of «Ρυθμίσεις › Οπλισμός και υλικό».
// Purpose: `PlaceWords` edits the place words (the first word of a seat, e.g. «ΚΙΒΩΤΙΟ 53» → ΚΙΒΩΤΙΟ) and what each means.
// Does NOT: keep the form (model/useAssetsCard.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348); split from AssetsCard.tsx
//   in #381 to keep each file small.
// Covering test: test/screens-assets.test.ts.
import { PLACE_MEANS } from '../../../../../core/assets/assets';
import { Button, Card, Select, type ValueEvent } from '../../../../shared/ui';
import type { AssetsCardModel } from '../../model/useAssetsCard';

/** The card «Λέξεις θέσης». */
export function PlaceWords({ m }: { m: AssetsCardModel }) {
  return (
    <Card title="Λέξεις θέσης">
      <p className="note" style={{ margin: '0 0 8px' }}>
        Η πρώτη λέξη της θέσης (π.χ. «ΚΙΒΩΤΙΟ 53» → ΚΙΒΩΤΙΟ) λέει τι σημαίνει. Χρησιμεύουν στα φίλτρα και στα αρχεία
        άλλων μονάδων. Η λέξη «Οπλοβαστός» είναι αυτή που γράφεται στο Excel για τα όπλα με θέση οπλοβαστού.
      </p>
      {m.f.places.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a place word has no id; its position is its identity
        <div className="field-row" key={i}>
          <div className="field">
            <label className="field__label" htmlFor={'pw-w-' + i}>
              Λέξη
            </label>
            <input
              id={'pw-w-' + i}
              className="ui-input"
              value={p.word}
              placeholder="π.χ. ΚΙΒΩΤΙΟ"
              onChange={(e) => m.setP(i, { word: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={'pw-m-' + i}>
              Σημαίνει
            </label>
            <Select
              id={'pw-m-' + i}
              className="ui-input"
              value={p.means}
              onChange={(e: ValueEvent) => m.setP(i, { means: e.target.value as typeof p.means })}
            >
              {PLACE_MEANS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
          <div className="field" style={{ flex: 2 }}>
            <label className="field__label" htmlFor={'pw-n-' + i}>
              Σημείωση
            </label>
            <input
              id={'pw-n-' + i}
              className="ui-input"
              value={p.note || ''}
              onChange={(e) => m.setP(i, { note: e.target.value })}
            />
          </div>
          <Button size="sm" variant="ghost" style={{ alignSelf: 'end' }} onClick={() => m.dropPlace(i)}>
            Σβήσε
          </Button>
        </div>
      ))}
      <div>
        <Button size="sm" variant="outline" onClick={m.addPlace}>
          + Λέξη θέσης
        </Button>
      </div>
    </Card>
  );
}
