// Στελέχη › Υπηρεσίες στελεχών › «Ποιος κάνει τι» (PA.5, Michael 15/12, mockup B12): members × services, with the measures.
// Purpose: `CadreWhoView` draws the bar (search, group, «Μόνο με μέτρα», link to «Ευεργετικά Μέτρα…»), the table in its own box
//   (one band for each group) and the footer note.
// Does NOT: hold state (model/useCadreWho.ts), the words (model/cadreWho.ts) or a rule (core/cadre/whoCadre.ts).
// Owner layer: renderer/pages/cadre. Why: the cadre version of the soldiers' «Ποιος κάνει τι». The box scrolls inside itself at
//   1024 px and the name column stays at the left. Every writing control is off in a read-only office (`useReadOnly`).
// Covering test: test/pa5-who-screen.test.ts.
import { Fragment } from 'react';
import { useReadOnly } from '../../../shared/model';
import { FindBar, GoLink } from '../../../shared/ui';
import { WHO_NOTE, sectionTitle, whoFindOn } from '../model/cadreWho';
import { useCadreWho } from '../model/useCadreWho';
import { WhoRow } from './CadreWhoRow';

/** The part «Ποιος κάνει τι». */
export function CadreWhoView() {
  const w = useCadreWho();
  const ro = useReadOnly();
  const { find, table } = w;
  const cols = table.services.length + 5;
  return (
    <div className="cwho">
      <FindBar
        label="Αναζήτηση και φίλτρα"
        q={find.q}
        onQ={(q) => w.setFind({ q })}
        placeholder="Γράψε επώνυμο…"
        selects={[
          {
            id: 'grp',
            label: 'Ομάδα',
            value: find.grp,
            options: [{ value: '', label: 'όλες' }, ...w.groups],
            onChange: (grp) => w.setFind({ grp }),
          },
        ]}
        chips={[]}
      >
        <label className="cwho__only">
          <input type="checkbox" checked={find.only} onChange={(e) => w.setFind({ only: e.target.checked })} /> Μόνο με
          μέτρα
        </label>
        <GoLink view="cadre" params={{ cview: 'measures' }}>
          Ευεργετικά Μέτρα…
        </GoLink>
      </FindBar>
      <div className="cwho__box">
        <table className="cwho__table">
          <thead>
            <tr>
              <th className="cwho__c cwho__h cwho__name">Στέλεχος</th>
              <th className="cwho__c cwho__h">Καμία</th>
              <th className="cwho__c cwho__h cwho__meas">Ευεργετικά μέτρα</th>
              {table.services.map((v) => (
                <th key={v.id} className="cwho__c cwho__h" data-tip={v.name}>
                  {v.short}
                  {v.h24 && <small className="cwho__h24">24ω</small>}
                </th>
              ))}
              <th className="cwho__c cwho__h">Όριο</th>
              <th className="cwho__c cwho__h">Μέρες</th>
            </tr>
          </thead>
          <tbody>
            {table.sections.map((sec) => (
              <Fragment key={sec.id}>
                <tr className="cwho__band">
                  <th colSpan={cols} className="cwho__c cwho__bandc">
                    {sectionTitle(sec)}
                  </th>
                </tr>
                {sec.members.map((m) => (
                  <WhoRow
                    key={sec.id + m.c.id}
                    m={m}
                    services={table.services}
                    canWrite={!ro}
                    onFlip={(svc, i) => w.flip(m, svc, m.cells[i])}
                    onNone={(on) => w.setNone(m, on)}
                    onDay={(d) => w.toggleDay(m, d)}
                    onMeasure={w.openMeasure}
                  />
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!table.sections.length && (
          <p className="cwho__empty">
            {table.total && whoFindOn(find)
              ? 'Κανένα στέλεχος δεν ταιριάζει με την αναζήτηση.'
              : 'Κανείς δεν έχει μπει σε ομάδα (Στοιχεία υπηρεσιών του στελέχους).'}
          </p>
        )}
      </div>
      <p className="cwho__note">{WHO_NOTE}</p>
    </div>
  );
}
