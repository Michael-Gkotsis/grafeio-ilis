// The panel «Πάτημα στο «ΑΠΟΝΤΕΣ»»: the people of today behind a tile, grouped by reason (mockup S1).
//
// Purpose: `PressPanel` says «24 άτομα σήμερα» and lists each group with its header in CAPITALS and its count, then the
//   names (rank, surname, initial, like «Ποιοι είναι»); a name opens the person card (own office, soldiers). A measure with
//   no people behind its number says so and offers «Άνοιξε τον δείκτη».
// Does NOT: ask the people (useTiles.ts) or change anything.
// Owner layer: renderer/pages/analyses. Why: a number must lead back to its people; the panel is a card beside the editor.
// Covering test: test/analyses-tiles-screen.test.ts.
import { Button, Card } from '../../../shared/ui';
import { handText } from '../model/tilePress';
import type { TilesModel } from '../model/useTiles';

const plural = (n: number): string => n + (n === 1 ? ' άτομο' : ' άτομα');

/** The panel of the pressed tile (`t.pressed` and `t.view` are set). */
export function PressPanel({ t }: { t: TilesModel }) {
  const { pressed, view } = t;
  if (!pressed || !view) return null;
  return (
    <Card
      title={
        'Πάτημα στο «' + pressed.shown.title + '»' + (view.kind === 'people' && view.days ? ' · ' + view.days : '')
      }
    >
      {view.kind === 'wait' && <p className="an__note">Ψάχνω τα άτομα…</p>}
      {view.kind === 'none' && <p className="an__note">{view.words}</p>}
      {view.kind === 'people' && (
        <>
          <p className="an__note">{plural(view.total) + (view.days ? '' : ' σήμερα')}</p>
          {view.hand ? <p className="an__note">{handText(view.hand)}</p> : null}
          <div className="an__press">
            {view.groups.map((g) => (
              <section key={g.key || 'all'} className="an__pgroup">
                {g.label && (
                  <h4 className="an__pgroup-head">
                    <span>{g.label}</span>
                    <b>{g.people.length}</b>
                  </h4>
                )}
                <ul className="an__who">
                  {g.people.map((p) => (
                    <li key={p.key}>
                      {t.canOpen && p.key.startsWith('p:') ? (
                        <button type="button" className="an__link an__pname" onClick={() => t.openPerson(p.key)}>
                          <span className="an__who-rank">{p.rank}</span> {p.name}
                        </button>
                      ) : (
                        <>
                          <span className="an__who-rank">{p.rank}</span> {p.name}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
      <div className="an__pbar">
        <Button variant="outline" size="sm" onClick={() => t.openMeasure(pressed.tile.measure)}>
          Άνοιξε τον δείκτη
        </Button>
        <Button variant="ghost" size="sm" onClick={t.closePress}>
          Κλείσε
        </Button>
      </div>
    </Card>
  );
}
