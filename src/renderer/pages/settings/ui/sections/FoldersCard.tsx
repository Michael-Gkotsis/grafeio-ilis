// «Ρυθμίσεις › Φάκελοι αρχείων»: where the app makes its files: one general folder, and optionally one for each form
// and for the new Excel of each kind.
// Purpose: `FoldersCard`; a row is a plain function.
// Does NOT: hold state (model/useFolders.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); the markup, keys and
//   text nodes are exactly what the htm version rendered.
// Covering test: test/screens-settings-guide.test.ts.
import type { ReactNode } from 'react';
import type { DirTarget } from '../../../../../shared/api';
import { KIND, NEW_KINDS } from '../../../../../shared/sources';
import { fnShown } from '../../../../shared/lib/functions';
import { joinWords } from '../../../../shared/lib/joinWords';
import { kindShown, paperShown } from '../../../../shared/lib/sectionRules';
import { Badge, Button, Card } from '../../../../shared/ui';
import { monthDir } from '../../model/essoView';
import { formRowId } from '../../model/formsView';
import { formList } from '../../model/sourcesView';
import { useFolders } from '../../model/useFolders';

type FoldersModel = ReturnType<typeof useFolders>;

/** One folder row: the label, the folder in use, «Άλλαξε…», «Άνοιξε» and (when it has its own) the reset button. */
function folderRow(
  m: FoldersModel,
  key: string,
  t: DirTarget,
  label: string,
  own: string | undefined,
  extra?: ReactNode,
  sub = '',
) {
  const { general, choose, reset } = m;
  return (
    <li key={key} className="srcrow">
      <div className="srcrow__main">
        <b>{label}</b>
        {own && t !== 'output' && (
          <>
            {' '}
            <Badge tone="info">δικός του</Badge>
          </>
        )}
        <small>
          <span className="plan__fn" title={own || general}>
            {sub ? monthDir(own || general) : own || general}
          </span>
          {!own && t !== 'output' ? ' (ο γενικός)' : ''}
        </small>
      </div>
      <div className="srcrow__act">
        <Button size="sm" variant="outline" onClick={() => choose(t, label)}>
          Άλλαξε…
        </Button>
        <Button size="sm" variant="ghost" onClick={() => window.api.dirOpen(t)}>
          Άνοιξε
        </Button>
        {own && (
          <Button
            size="sm"
            variant="ghost"
            data-tip={t === 'output' ? 'Ο φάκελος Έγγραφα\\Γραφείο Ίλης' : 'Να πηγαίνει στον γενικό φάκελο'}
            onClick={() => reset(t, label)}
          >
            {t === 'output' ? 'Προεπιλογή' : 'Στον γενικό'}
          </Button>
        )}
      </div>
      {extra}
    </li>
  );
}

/** Goes to the row of the form in the card «Έντυπα» and puts the cursor on its «Φάκελος…» button. */
function showFormRow(f: string): void {
  const row = document.getElementById(formRowId(f));
  row?.scrollIntoView?.({ block: 'center' });
  row?.querySelector<HTMLButtonElement>('[data-folder-btn]')?.focus();
}

/**
 * The «Έντυπα» rows: the folder of each paper as text only. It is set in the card «Έντυπα» above (P-041: one place);
 * «Άλλαξε» leads there.
 */
function formRows(m: FoldersModel) {
  const { state, forms, general } = m;
  const list = formList(state.settings).filter(([f]) => paperShown(state.settings, f));
  return list.map(([f, label]) => {
    const b = forms[f] || {};
    const dir = b.dir || general;
    return (
      <li key={f} className="srcrow">
        <div className="srcrow__main">
          <b>{label}</b>
          <small>
            <span className="plan__fn" title={dir}>
              {b.monthly === false ? dir : monthDir(dir)}
            </span>
            {b.dir ? '' : ' (ο γενικός)'}
          </small>
        </div>
        <div className="srcrow__act">
          <Button size="sm" variant="outline" onClick={() => showFormRow(f)}>
            Άλλαξε
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.api.dirOpen({ form: f })}>
            Άνοιξε
          </Button>
        </div>
      </li>
    );
  });
}

/** The «Νέα Excel ανά είδος» rows: one folder per kind, with the file in use. */
function newKindRows(m: FoldersModel) {
  const { st } = m;
  return NEW_KINDS.filter((k) => kindShown(st, k)).map((k) => {
    const file = st.sources?.[k]?.file;
    return folderRow(
      m,
      k,
      { kind: k },
      KIND[k].label,
      st.newDirs?.[k],
      file && (
        <small className="srcrow__opt" style={{ cursor: 'default' }}>
          {'Τωρινό αρχείο: '}
          <span className="plan__fn" title={file}>
            {file}
          </span>
        </small>
      ),
    );
  });
}

/** The «Φάκελοι αρχείων» card. */
export function FoldersCard() {
  const m = useFolders();
  const { st } = m;
  const forms = formRows(m);
  const kinds = newKindRows(m);
  const sheets = joinWords(
    [
      fnShown(st, 'records', 'p') && 'οι καταστάσεις',
      (fnShown(st, 'people') || fnShown(st, 'guard')) && 'τα πόστα',
      fnShown(st, 'people') && 'τα εκτός δύναμης',
      fnShown(st, 'guard') && 'οι δυνατότητες',
    ],
    'και',
  );
  return (
    <Card title="Φάκελοι αρχείων">
      <p className="note" style={{ marginTop: 0 }}>
        Πού φτιάχνει η εφαρμογή τα αρχεία της. Ό,τι δεν έχει δικό του φάκελο πάει στον <b>γενικό</b>. Τα αρχεία που
        έχουν ήδη φτιαχτεί μένουν εκεί που είναι· στον νέο φάκελο πηγαίνουν τα επόμενα.
      </p>
      <ul className="srclist">{folderRow(m, 'output', 'output', 'Γενικός φάκελος', st.outputDir || undefined)}</ul>
      {forms.length > 0 && (
        <>
          <h4 className="folders__h">Έντυπα</h4>
          <p className="note" style={{ marginTop: 0 }}>
            Ο φάκελος κάθε εντύπου αλλάζει σε ένα μέρος: στην κάρτα «Έντυπα» πιο πάνω («Φάκελος…»). Εδώ φαίνεται μόνο.
          </p>
          <ul className="srclist">{forms}</ul>
        </>
      )}
      {kinds.length > 0 && (
        <>
          <h4 className="folders__h">Νέα Excel ανά είδος</h4>
          <p className="note" style={{ marginTop: 0 }}>
            Όταν πατάς «Νέο αρχείο…» σε ένα είδος στα Αρχεία Excel, το Excel φτιάχνεται κατευθείαν σε αυτόν τον φάκελο.
            {sheets ? ` Όταν έχει οριστεί Δυναμολόγιο, ${sheets} μπαίνουν ως νέο φύλλο εκεί («Νέο φύλλο…»).` : ''}
          </p>
          <ul className="srclist">{kinds}</ul>
        </>
      )}
    </Card>
  );
}
