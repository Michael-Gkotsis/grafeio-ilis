// What the search found: jobs first, then reference topics with the lines that hold the word.
// Purpose: `SearchView`.
// Does NOT: search (model/useGuide.ts, help/search.ts, model/view.ts).
// Owner layer: renderer/pages/guide. Why: split from GuideScreen.
// Covering test: test/help-screen.test.ts.
import { areaOfTask } from '../../../help';
import { hkText } from '../../../help/view';
import type { GuideModel } from '../model/useGuide';
import { Mark } from './Inline';

/** The answers, or the sentence that says how to ask again. */
export function SearchView({ model }: { model: GuideModel }) {
  const { jobs, hits, first, view, open } = model;
  const count = jobs.length + hits.length;
  return (
    <div className="ui-card guide__card">
      {count === 0 ? (
        <p>Δεν βρέθηκε. Γράψε μία λέξη, π.χ. «άδεια», «γράφημα» ή «υπογραφή».</p>
      ) : (
        <h2 className="guide__title">{count === 1 ? '1 απάντηση' : `${count} απαντήσεις`}</h2>
      )}
      <ul className="guide__hits">
        {jobs.map((t) => (
          <li key={t.id}>
            <button type="button" className="guide__link guide__hit" onClick={() => open({ task: t.id })}>
              {hkText(t.title)}
            </button>
            <p className="guide__snip">{hkText(areaOfTask(t.id)?.title ?? '')}</p>
          </li>
        ))}
        {hits.map((h) => (
          <li key={h.topic.id}>
            <button type="button" className="guide__link guide__hit" onClick={() => open({ topic: h.topic.id })}>
              {hkText(view.title(h.topic.id, h.topic.title))}
            </button>
            {h.lines.map((l, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: snippets have no id, they keep their order
              <p key={j} className="guide__snip">
                {Mark(hkText(l), first)}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
