// «Ρυθμίσεις › Μητρώο οπλισμού»: the categories (name, kind, types, fields, maintenance every N months), the place words
//   and the days of the maintenance warning.
// Purpose: `AssetsCard` edits the `assets` setting. All of it is user data, not code: what you write here shows in the
//   «Μητρώο» tab of «Οπλισμός», on the «Οχήματα» screen and in the Excel «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ».
// Does NOT: keep the form (model/useAssetsCard.ts) or change the existing Excel files.
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, Michael 17/11). A category
//   with items can be deleted: the items show without a category.
// Covering test: test/screens-assets.test.ts, test/settings-assets-form.test.ts.
import { PLACE_MEANS } from '../../../../../core/assets/assets';
import { Alert, Badge, Button, Card, Select, type ValueEvent } from '../../../../shared/ui';
import type { CatForm } from '../../model/assetsForm';
import { CAT_KINDS } from '../../model/assetsForm';
import { useAssetsCard, type AssetsCardModel } from '../../model/useAssetsCard';

/** The numbers and the kind of one category. */
function CatTop({ m, c }: { m: AssetsCardModel; c: CatForm }) {
  return (
    <div className="field-row">
      <div className="field" style={{ flex: 2 }}>
        <label className="field__label" htmlFor={'ac-n-' + c.id}>
          Όνομα
        </label>
        <input
          id={'ac-n-' + c.id}
          className="ui-input"
          value={c.name}
          placeholder="π.χ. Τυφέκια"
          onChange={(e) => m.setC(c.id, { name: e.target.value })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={'ac-k-' + c.id}>
          Είδος
        </label>
        <Select
          id={'ac-k-' + c.id}
          className="ui-input"
          value={c.kind}
          onChange={(e: ValueEvent) => m.setC(c.id, { kind: e.target.value as CatForm['kind'] })}
        >
          {CAT_KINDS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={'ac-e-' + c.id}>
          Συντήρηση κάθε (μήνες)
        </label>
        <input
          id={'ac-e-' + c.id}
          className="ui-input"
          type="number"
          min="0"
          max="120"
          style={{ maxWidth: '90px' }}
          value={c.every}
          onChange={(e) => m.setC(c.id, { every: e.target.value })}
        />
      </div>
      {c.kind === 'vehicle' && (
        <>
          <div className="field">
            <label className="field__label" htmlFor={'ac-km-' + c.id}>
              Συντήρηση κάθε N {c.hours ? 'ώρες' : 'χλμ'}
            </label>
            <input
              id={'ac-km-' + c.id}
              className="ui-input"
              type="number"
              min="0"
              style={{ maxWidth: '110px' }}
              value={c.everyKm}
              placeholder="5000"
              onChange={(e) => m.setC(c.id, { everyKm: e.target.value })}
            />
          </div>
          <label
            className="check"
            style={{ alignSelf: 'end', paddingBottom: '8px' }}
            data-tip="Για ερπυστριοφόρα: η ένδειξη είναι ώρες κινητήρα και φαίνεται «ώρ.» αντί για «χλμ»"
          >
            <input type="checkbox" checked={c.hours} onChange={(e) => m.setC(c.id, { hours: e.target.checked })} />
            <span>Μετρά ώρες κινητήρα</span>
          </label>
        </>
      )}
    </div>
  );
}

/** One category. */
function CatCard({ m, c }: { m: AssetsCardModel; c: CatForm }) {
  const n = m.used(c.id);
  return (
    <Card
      title={
        <>
          {c.name || 'Νέα κατηγορία'} <Badge tone="outline">{n} είδη</Badge>
        </>
      }
      actions={
        <Button
          size="sm"
          variant="ghost"
          onClick={() => m.dropCat(c.id)}
          data-tip={n ? 'Έχει ' + n + ' είδη: θα φαίνονται χωρίς κατηγορία (δεν σβήνονται)' : 'Σβήσε την κατηγορία'}
        >
          Σβήσε
        </Button>
      }
    >
      <CatTop m={m} c={c} />
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor={'ac-t-' + c.id}>
            Τύποι (ένας ανά γραμμή)
          </label>
          <textarea
            id={'ac-t-' + c.id}
            className="ui-input"
            rows={3}
            value={c.types}
            placeholder="G3A3"
            onChange={(e) => m.setC(c.id, { types: e.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={'ac-f-' + c.id}>
            Πεδία της κατηγορίας (ένα ανά γραμμή)
          </label>
          <textarea
            id={'ac-f-' + c.id}
            className="ui-input"
            rows={3}
            value={c.fields}
            placeholder="π.χ. Αριθμός κάνης"
            onChange={(e) => m.setC(c.id, { fields: e.target.value })}
          />
        </div>
      </div>
    </Card>
  );
}

/** The card «Λέξεις θέσης». */
function PlaceWords({ m }: { m: AssetsCardModel }) {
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

/** The card. */
export function AssetsCard() {
  const m = useAssetsCard();
  const { f, dirty, bad } = m;
  return (
    <div className="stack" data-assets-set="">
      <p className="note" style={{ margin: 0 }}>
        Το <b>Μητρώο</b> του Οπλισμού κρατά όπλα και υλικό, και η οθόνη <b>Οχήματα</b> τα οχήματα (κατηγορίες είδους
        «Οχήματα»). Οι κατηγορίες, οι τύποι και τα πεδία τους είναι δικά σου: ό,τι γράψεις εδώ φαίνεται στο Μητρώο και
        στο Excel «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ». Δεν αλλάζει τα υπάρχοντα Excel.
      </p>
      {f.cats.map((c) => (
        <CatCard key={c.id} m={m} c={c} />
      ))}
      <div>
        <Button variant="outline" onClick={m.addCat}>
          + Κατηγορία
        </Button>
      </div>
      <PlaceWords m={m} />
      <Card title="Προειδοποίηση συντήρησης">
        <div className="field">
          <label className="field__label" htmlFor="as-warn">
            Προειδοποίηση συντήρησης πριν από (μέρες)
          </label>
          <input
            id="as-warn"
            className="ui-input"
            type="number"
            min="0"
            max="365"
            style={{ maxWidth: '110px' }}
            value={f.warn}
            onChange={(e) => m.setF({ ...f, warn: e.target.value })}
          />
        </div>
        <p className="note" style={{ margin: 0 }}>
          Το φίλτρο «Συντήρηση σε N μέρες» του Μητρώου δείχνει και όσα έχουν περάσει την ημερομηνία.
        </p>
      </Card>
      {bad && (
        <Alert tone="warn">Κάθε κατηγορία και κάθε λέξη θέσης θέλει όνομα· χρειάζεται τουλάχιστον μία κατηγορία.</Alert>
      )}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          disabled={!dirty || bad}
          why={bad ? 'Λείπει: όνομα κατηγορίας ή λέξης θέσης' : 'Δεν άλλαξε τίποτα'}
          onClick={m.save}
        >
          Αποθήκευση
        </Button>
        <Button variant="outline" disabled={!dirty} why="Δεν άλλαξε τίποτα" onClick={m.discard}>
          Άκυρο
        </Button>
        <span style={{ flex: 1 }}></span>
        <Button
          variant="ghost"
          onClick={m.reset}
          data-tip="Βάζει ξανά τις κατηγορίες και τις λέξεις θέσης της εφαρμογής (αποθηκεύεται με «Αποθήκευση»)"
        >
          Επαναφορά προεπιλογών
        </Button>
      </div>
    </div>
  );
}
