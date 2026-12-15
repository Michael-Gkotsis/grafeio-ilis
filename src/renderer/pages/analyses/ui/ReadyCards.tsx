// «Έτοιμες αναλύσεις»: the row of six wide cards above the questions of the gallery.
//
// Purpose: `ReadyCards` draws a card for each ready analysis (title, the sentence of what it answers, «Άνοιξε ›»).
// Does NOT: ask any question (no small pictures: the gallery opens with no extra query) or open the page (the caller does).
// Owner layer: renderer/pages/analyses. Why: the six analyses are the first thing a new user should see.
// Covering test: test/analyses-ready.test.ts.
import { READY_SETS } from '../../../../core/analytics/ready';

/** The six cards; `onOpen(id)` opens the page of the analysis. */
export function ReadyCards({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <div className="an__ready">
      <h2 className="an__ready-title">Έτοιμες αναλύσεις</h2>
      <div className="an__rcards">
        {READY_SETS.map((s) => (
          <article key={s.id} className="an__rcard" data-ready={s.id}>
            <h3 className="an__rcard-title">{s.title}</h3>
            <p className="an__rcard-line">{s.line}</p>
            <button
              type="button"
              className="an__card-open"
              aria-label={'Άνοιξε: ' + s.title}
              onClick={() => onOpen(s.id)}
            >
              Άνοιξε ›
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
