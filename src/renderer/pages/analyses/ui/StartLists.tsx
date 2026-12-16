// The boxes under the cards of the start page: «Οι ερωτήσεις μου», «Συχνές ερωτήσεις» (and «Όλες (N)»), and the search result.
//
// Purpose: `QList` draws rows (`QRow`) with the small word at the right; `StartBoxes` is the two boxes and `FoundBox` the search.
// Does NOT: open a question (the caller gives `onGo`) or make the rows (model/startView.ts).
// Owner layer: renderer/pages/analyses. Why: a kept analysis opens its answer, a ready question opens its answer, both the same way.
// Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { READY } from '../../../../core/analytics/questions';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { Card } from '../../../shared/ui';
import { FREQUENT, groupedRows, keptRows, readyRows, type QRow } from '../model/startView';

/** A list of rows. */
export function QList({ rows, onGo, label }: { rows: QRow[]; onGo: (r: QRow) => void; label: string }) {
  return (
    <ul className="an__qlist" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}>
          <button type="button" className="an__qrow" onClick={() => onGo(r)}>
            <span className="an__qrow-title">{r.title}</span>
            <small className="an__qrow-tag">{r.tag}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** «Οι ερωτήσεις μου» and «Συχνές ερωτήσεις». */
export function StartBoxes({
  kept,
  onGo,
  mark,
}: {
  kept: SavedAnalysis[];
  onGo: (r: QRow) => void;
  mark?: (a: SavedAnalysis) => string;
}) {
  const [all, setAll] = useState(false);
  return (
    <div className="an__low">
      <Card title="Οι ερωτήσεις μου">
        {kept.length === 0 ? (
          <p className="an__note">Δεν έχεις κρατήσει καμία ακόμα.</p>
        ) : (
          <QList rows={keptRows(kept, mark)} onGo={onGo} label="Οι ερωτήσεις μου" />
        )}
      </Card>
      <Card title="Συχνές ερωτήσεις">
        {all ? (
          groupedRows().map((g) => (
            <section key={g.id} aria-label={g.label}>
              <h3 className="an__qgroup">{g.label}</h3>
              <QList rows={g.rows} onGo={onGo} label={g.label} />
            </section>
          ))
        ) : (
          <QList rows={readyRows(READY, FREQUENT)} onGo={onGo} label="Συχνές ερωτήσεις" />
        )}
        <button type="button" className="an__link" onClick={() => setAll((x) => !x)}>
          {all ? 'Λιγότερες' : 'Όλες (' + READY.length + ')'}
        </button>
      </Card>
    </div>
  );
}

/** The result of «Βρες ερώτηση…». */
export function FoundBox({ rows, onGo }: { rows: QRow[]; onGo: (r: QRow) => void }) {
  return (
    <Card title={'Βρέθηκαν ' + rows.length}>
      {rows.length === 0 ? (
        <p className="an__note">Καμία ερώτηση δεν ταιριάζει.</p>
      ) : (
        <QList rows={rows} onGo={onGo} label="Βρέθηκαν" />
      )}
    </Card>
  );
}
