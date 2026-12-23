// «Πού μπαίνει»: a table of which headers each document may use, and which one comes first (★).
// Purpose: `WhereTab` writes the choice at once (`setSettings`), so it can be undone from the history.
// Does NOT: design a header (DesignTab.tsx).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts WhereTab).
// Covering test: test/screens-settings-guide.test.ts, test/doc-head.test.ts.
import { TODAY_NAME, headName, headUseOf, headsOf, setDefault, toggleUse } from '../../../../../shared/docHead';
import { paperShown } from '../../../../shared/lib/sectionRules';
import { useStore } from '../../../../shared/model';
import { Badge } from '../../../../shared/ui';
import { allState, starAll, tickAll } from '../../../../../core/forms/headsAll';
import { HEAD_FORMS, formLabel } from '../../../../entities/doc-head';

/** The table. */
export function WhereTab() {
  const { state, run } = useStore();
  const st = state.settings;
  const all = headsOf(st);
  const save = (headUse: typeof st.headUse, text: string) => {
    if (headUse === st.headUse) return;
    run({ t: 'setSettings', settings: { headUse }, text }, false);
  };
  return (
    <div className="hd-where">
      <p className="note" style={{ margin: '0 0 10px' }}>
        Τσέκαρε <b>✓</b> ποιες επικεφαλίδες μπορεί να πάρει κάθε έγγραφο. Το αστέρι <b className="hd-star-on">★</b>{' '}
        είναι η αρχική: με αυτήν βγαίνει αν δεν διαλέξεις άλλη τη στιγμή που το βγάζεις.
      </p>
      <div className="hd-tbl-wrap">
        <table className="hd-tbl">
          <thead>
            <tr>
              <th scope="col">Έγγραφο</th>
              {all.map((h) => (
                <th key={h.id} scope="col" className="hd-tbl__h">
                  {h.name}
                </th>
              ))}
              <th scope="col" className="hd-tbl__def">
                Αρχική
              </th>
            </tr>
          </thead>
          <tbody>
            {HEAD_FORMS.filter((f) => paperShown(st, f)).map((f) => {
              const u = headUseOf(st, f);
              return (
                <tr key={f}>
                  <th scope="row">
                    <span className="hd-doc">{formLabel(f)}</span>{' '}
                    <Badge tone={f === 'hd' ? 'info' : 'ok'}>{f === 'hd' ? 'Word' : 'Excel'}</Badge>
                    {f === 'reports' && (
                      <small className="muted" style={{ display: 'block', fontWeight: 400 }}>
                        αρχική για νέα έντυπα
                      </small>
                    )}
                  </th>
                  {all.map((h) => {
                    const on = u.on.includes(h.id);
                    const def = u.def === h.id;
                    const only = on && u.on.length === 1;
                    return (
                      <td key={h.id} className={def ? 'is-def' : ''}>
                        <span className="hd-cell">
                          <input
                            type="checkbox"
                            className="ui-check"
                            checked={on}
                            disabled={only}
                            data-tip={only ? 'Κάθε έγγραφο χρειάζεται τουλάχιστον μία επικεφαλίδα' : undefined}
                            aria-label={formLabel(f) + ': επιτρέπεται η «' + h.name + '»'}
                            onChange={() => save(toggleUse(st, f, h.id), formLabel(f) + ': επικεφαλίδες')}
                          />
                          {on ? (
                            <button
                              type="button"
                              className={'hd-star' + (def ? ' is-on' : '')}
                              aria-pressed={def}
                              aria-label={formLabel(f) + ': αρχική η «' + h.name + '»'}
                              data-tip={def ? 'Η αρχική' : 'Κάν’ τη αρχική'}
                              onClick={() =>
                                save(setDefault(st, f, h.id), formLabel(f) + ': αρχική επικεφαλίδα «' + h.name + '»')
                              }
                            >
                              {def ? '★' : '☆'}
                            </button>
                          ) : (
                            <span className="hd-star hd-star--off" aria-hidden="true">
                              ☆
                            </span>
                          )}
                        </span>
                      </td>
                    );
                  })}
                  <td className="hd-tbl__def">{headName(st, u.def)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">
                <span className="hd-doc">Όλα τα χαρτιά</span>
              </th>
              {all.map((h) => {
                const n = allState(st, HEAD_FORMS, h.id);
                const every = n.on === n.total;
                return (
                  <td key={h.id} className={n.def === n.total ? 'is-def' : ''}>
                    <span className="hd-cell">
                      <input
                        type="checkbox"
                        className="ui-check"
                        checked={every}
                        ref={(el) => {
                          if (el) el.indeterminate = n.on > 0 && !every;
                        }}
                        aria-label={'Όλα τα χαρτιά: επιτρέπεται η «' + h.name + '»'}
                        data-tip={every ? 'Βγάλ’ τη από όλα τα χαρτιά' : 'Βάλ’ τη σε όλα τα χαρτιά'}
                        onChange={() => save(tickAll(st, HEAD_FORMS, h.id), 'όλα τα χαρτιά: επικεφαλίδες')}
                      />
                      <button
                        type="button"
                        className={'hd-star' + (n.def === n.total ? ' is-on' : '')}
                        aria-pressed={n.def === n.total}
                        aria-label={'Όλα τα χαρτιά: αρχική η «' + h.name + '»'}
                        data-tip="Κάν’ τη αρχική σε όλα τα χαρτιά"
                        onClick={() =>
                          save(starAll(st, HEAD_FORMS, h.id), 'όλα τα χαρτιά: αρχική επικεφαλίδα «' + h.name + '»')
                        }
                      >
                        {n.def === n.total ? '★' : '☆'}
                      </button>
                    </span>
                  </td>
                );
              })}
              <td className="hd-tbl__def" />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="note" style={{ margin: '10px 0 0' }}>
        Η γραμμή «Όλα τα χαρτιά» κάνει την αλλαγή σε όλα μαζί. Νέα επικεφαλίδα δεν μπαίνει πουθενά μόνη της· την
        τσεκάρεις εδώ. Τα έγγραφα με αστέρι στην «{TODAY_NAME}» βγαίνουν ακριβώς όπως τώρα.
      </p>
    </div>
  );
}
