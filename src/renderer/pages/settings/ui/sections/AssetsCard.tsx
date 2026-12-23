// «Ρυθμίσεις › Οπλισμός και υλικό»: the categories on the left, the chosen one on the right, then place words and warning days.
// Purpose: `AssetsCard` edits the `assets` setting. Left: the categories in three groups (Όπλα, Υλικό, Οχήματα) with the
//   count of items. Right: the chosen category (name, kind, maintenance, types, usual accessories, own fields). All of it is
//   user data, not code: what you write here shows in the «Μητρώο» tab of «Οπλισμός», on the «Οχήματα» screen and in the
//   Excel «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ».
// Does NOT: keep the form (model/useAssetsCard.ts, model/useCatLists.ts) or change the existing Excel files.
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, #381, Michael 17/11 and
//   24/11). A category with items can be deleted: the items show without a category.
// Covering test: test/screens-assets.test.ts, test/settings-assets-form.test.ts, test/asset-settings-lists.test.ts.
import { fnShown } from '../../../../shared/lib/functions';
import { Alert, Button, Card, Dialog } from '../../../../shared/ui';
import { useAssetsCard, type AssetsCardModel } from '../../model/useAssetsCard';
import { dupErr, namesOf, useCatLists } from '../../model/useCatLists';
import { NameDialog } from './AssetChips';
import { CatEditor } from './CatEditor';
import { PlaceWords } from './PlaceWords';

/** The list of categories in three groups. */
function CatNav({ m }: { m: AssetsCardModel }) {
  return (
    <nav className="asset-set__cats" aria-label="Κατηγορίες">
      {m.kinds.map(([k, l]) => (
        <div key={k}>
          <div className="asset-set__sec">{l}</div>
          {m.f.cats
            .filter((x) => x.kind === k)
            .map((x) => (
              <button
                type="button"
                key={x.id}
                className={'asset-set__cat' + (x.id === m.sel ? ' is-on' : '')}
                aria-current={x.id === m.sel ? 'true' : undefined}
                onClick={() => m.setSel(x.id)}
              >
                <span>{x.name || 'Νέα κατηγορία'}</span>
                <span className="asset-set__n">{m.used(x.id)}</span>
              </button>
            ))}
        </div>
      ))}
      <button type="button" className="asset-set__add" onClick={m.addCat}>
        + Κατηγορία
      </button>
    </nav>
  );
}

/** The card. */
export function AssetsCard() {
  const m = useAssetsCard();
  const l = useCatLists(m);
  const { f, dirty, bad, cat: c } = m;
  const { ask, del } = l;
  const weapons = fnShown(m.state.settings, 'weapons');
  const vehicles = fnShown(m.state.settings, 'vehicles');
  return (
    <div className="stack" data-assets-set="">
      <p className="note" style={{ margin: 0 }}>
        {weapons && (
          <>
            Το <b>Μητρώο</b> του Οπλισμού κρατά όπλα και υλικό{vehicles ? ', και ' : '. '}
          </>
        )}
        {vehicles && (
          <>
            {weapons ? 'η' : 'Η'} οθόνη <b>Οχήματα</b> τα οχήματα.{' '}
          </>
        )}
        Οι κατηγορίες, οι τύποι, τα παρελκόμενα και τα πεδία τους είναι δικά σου
        {weapons ? ': ό,τι γράψεις εδώ φαίνεται στο Μητρώο και στο Excel «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ».' : '.'} Δεν αλλάζει τα
        υπάρχοντα Excel.
      </p>
      <div className="asset-set">
        <CatNav m={m} />
        {c && <CatEditor m={m} l={l} c={c} />}
      </div>
      {ask && c && (
        <NameDialog
          ask={ask}
          qty={ask.what === 'acc'}
          title={
            (ask.i < 0 ? 'Νέος ' : 'Μετονομασία: ') +
            (ask.what === 'type' ? 'τύπος' : ask.what === 'acc' ? 'παρελκόμενο' : 'πεδίο')
          }
          error={dupErr(namesOf(c, ask.what), ask.i)}
          onClose={() => l.setAsk(null)}
          onOk={(name, qty) => l.submit(c, ask, name, qty)}
        />
      )}
      {del && (
        <Dialog
          role="alertdialog"
          title={del.kind === 'cat' ? 'Να σβηστεί η κατηγορία;' : 'Να αφαιρεθεί ο τύπος;'}
          onClose={() => l.setDel(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => l.setDel(null)}>
                Άκυρο
              </Button>
              <Button onClick={del.ok}>{del.kind === 'cat' ? 'Σβήσε' : 'Αφαίρεσε'}</Button>
            </>
          }
        >
          <p style={{ margin: 0 }}>{del.text}</p>
        </Dialog>
      )}
      {weapons && <PlaceWords m={m} />}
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
