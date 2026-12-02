// The editor of one category in «Ρυθμίσεις › Οπλισμός και υλικό»: name, kind, maintenance, and the three lists.
// Purpose: `CatEditor` draws the category the user chose: name, kind, «κάθε N μήνες», for vehicles the km or hours, then the
//   types, the usual accessories (with a default quantity) and the own fields, each as chips.
// Does NOT: keep the form (model/useAssetsCard.ts) or apply a name (model/useCatLists.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #381, Michael 24/11).
// Covering test: test/screens-assets.test.ts, test/asset-settings-lists.test.ts.
import { Badge, Button, Select, type ValueEvent } from '../../../../shared/ui';
import { CAT_KINDS, type CatForm } from '../../model/assetsForm';
import type { AssetsCardModel } from '../../model/useAssetsCard';
import type { useCatLists } from '../../model/useCatLists';
import { Chips } from './AssetChips';

type Lists = ReturnType<typeof useCatLists>;

const accText = (a: CatForm['accs'][number]) => a.name + (Number(a.qty) > 1 ? ' · ' + Number(a.qty) : '');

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
          style={{ maxWidth: '110px' }}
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

/** The three lists: types, usual accessories, own fields. */
function CatLists({ m, l, c }: { m: AssetsCardModel; l: Lists; c: CatForm }) {
  const open = (what: 'type' | 'acc' | 'field', i: number, name: string, qty = '') => l.setAsk({ what, i, name, qty });
  return (
    <>
      <div className="field">
        <span className="field__label">Τύποι</span>
        <Chips
          label="Τύποι"
          items={c.types}
          addLabel="+ Τύπος"
          onAdd={() => open('type', -1, '')}
          onEdit={(i) => open('type', i, c.types[i])}
          onRemove={(i) => l.delType(c, i)}
        />
        <span className="field__help">
          Η μετονομασία ενός τύπου που υπάρχει ήδη αλλάζει αμέσως και τις εγγραφές που τον έχουν (αναιρείται με Ctrl+Z).
        </span>
      </div>
      <div className="field">
        <span className="field__label">Παρελκόμενα που έχει συνήθως</span>
        <Chips
          label="Παρελκόμενα"
          items={c.accs.map(accText)}
          addLabel="+ Παρελκόμενο"
          onAdd={() => open('acc', -1, '')}
          onEdit={(i) => open('acc', i, c.accs[i].name, c.accs[i].qty)}
          onRemove={(i) => m.setC(c.id, { accs: c.accs.filter((_, j) => j !== i) })}
        />
        <span className="field__help">Τα σημειωμένα με αριθμό έχουν αυτή την ποσότητα (π.χ. 2 γεμιστήρες).</span>
      </div>
      <div className="field">
        <span className="field__label">Δικά σου πεδία</span>
        <Chips
          label="Δικά σου πεδία"
          items={c.fields.map((x) => x.name)}
          addLabel="+ Πεδίο"
          onAdd={() => open('field', -1, '')}
          onEdit={(i) => open('field', i, c.fields[i].name)}
          onRemove={(i) => m.setC(c.id, { fields: c.fields.filter((_, j) => j !== i) })}
        />
      </div>
    </>
  );
}

/** The card of the chosen category. */
export function CatEditor({ m, l, c }: { m: AssetsCardModel; l: Lists; c: CatForm }) {
  const n = m.used(c.id);
  return (
    <section className="ui-card asset-set__edit" key={c.id}>
      <div className="ui-card__head">
        <h2>
          {c.name || 'Νέα κατηγορία'} <Badge tone="outline">{n} είδη</Badge>
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => l.delCat(c)}
          data-tip={n ? 'Έχει ' + n + ' είδη: θα φαίνονται χωρίς κατηγορία (δεν σβήνονται)' : 'Σβήσε την κατηγορία'}
        >
          Σβήσε…
        </Button>
      </div>
      <div className="ui-card__body">
        <CatTop m={m} c={c} />
        <CatLists m={m} l={l} c={c} />
      </div>
    </section>
  );
}
