// Στελέχη › Υπηρεσίες στελεχών › «Σ.Ι. και καταστάσεις» (PA.6a, Michael 15/12, mockup B15): which Σ.Ι. and which status do which service.
// Purpose: `CadreSiView` draws the switch «Με λόγια / Πίνακας», the two tables (or the sentences) and the notes.
// Does NOT: hold state (model/useCadreSi.ts), the words (model/cadreSi.ts) or a rule (core/cadre/cadreWhoRules.ts).
// Owner layer: renderer/pages/cadre. Why: the cadre version of the soldiers' Σ.Ι. and Καταστάσεις cards. Optional: an empty Σ.Ι.
//   of a member means no limits. Every writing control is off in a read-only office (`useReadOnly`).
// Covering test: test/pa6-cadre-si-screen.test.ts.
import { useReadOnly } from '../../../shared/model';
import { Segmented } from '../../../shared/ui';
import {
  NOTE_FIELD,
  NOTE_STATES,
  NO_SERVICES,
  SI_TITLE,
  ST_TITLE,
  withSiLine,
  wordLines,
  type SiRowView,
  type SiView,
} from '../model/cadreSi';
import { useCadreSi } from '../model/useCadreSi';
import { SiTable } from './CadreSiTable';

/** The sentences of one table. */
function Words({ title, rows, view }: { title: string; rows: SiRowView[]; view: SiView }) {
  return (
    <section className="csi__sec">
      <h3 className="csi__title">{title}</h3>
      <ul className="csi__words">
        {wordLines(rows, view.services).map((l) => (
          <li key={l.labels} className="csi__word">
            <b>{l.labels}</b>
            {' — '}
            {l.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The part «Σ.Ι. και καταστάσεις». */
export function CadreSiView() {
  const w = useCadreSi();
  const ro = useReadOnly();
  const { view } = w;
  if (!view.services.length)
    return (
      <div className="csi">
        <p className="csi__empty">{NO_SERVICES}</p>
      </div>
    );
  return (
    <div className="csi">
      <Segmented
        small={true}
        label="Πώς τις βλέπεις"
        value={w.mode}
        onChange={w.setMode}
        items={[
          { value: 'words', label: 'Με λόγια' },
          { value: 'grid', label: 'Πίνακας' },
        ]}
      />
      {w.mode === 'words' ? (
        <>
          <Words title={SI_TITLE} rows={view.si} view={view} />
          <Words title={ST_TITLE} rows={view.st} view={view} />
        </>
      ) : (
        <>
          <SiTable
            title={SI_TITLE}
            line={withSiLine(view.withSi)}
            rows={view.si}
            services={view.services}
            canWrite={!ro}
            counts={true}
            stored={view.siStored}
            onFlip={(r, i) => w.flip('si', r, i)}
            onAllYes={() => w.allYes('si')}
            onReset={() => w.reset('si')}
          />
          <SiTable
            title={ST_TITLE}
            rows={view.st}
            services={view.services}
            canWrite={!ro}
            counts={false}
            stored={view.stStored}
            onFlip={(r, i) => w.flip('st', r, i)}
            onAllYes={() => w.allYes('st')}
            onReset={() => w.reset('st')}
          />
        </>
      )}
      <p className="csi__note">{NOTE_STATES}</p>
      <p className="csi__note">{NOTE_FIELD}</p>
    </div>
  );
}
