// «Η εφαρμογή στήθηκε. Τι θέλεις να κάνεις μετά;» (mockup A9): the links to the next jobs.
//
// Purpose: `StepNext`, shown in the same window after «Τέλος». A link closes the wizard and goes to the place.
// Does NOT: start a wizard that does not exist yet (the list is `nextLinks`: only places of today).
// Owner layer: renderer/features/first-start. Why: PB.1a.
// Covering test: test/pb1-first-start-ui.test.ts.
import { useNav } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { nextLinks } from '../model/next';
import type { FirstDraft } from '../model/draft';

/** The tiles; the first one is «Πρώτα αυτό». */
export function StepNext({ d, onClose }: { d: FirstDraft; onClose: () => void }) {
  const nav = useNav();
  return (
    <div className="fs-step">
      <div className="fs-done">
        <span className="fs-done__mark" aria-hidden="true">
          ✓
        </span>
        <div>
          <div className="fs-q">Η εφαρμογή στήθηκε. Τι θέλεις να κάνεις μετά;</div>
          <p className="fs-help">Όλα αυτά τα βρίσκεις και αργότερα στις Ρυθμίσεις › Αρχή.</p>
        </div>
      </div>
      <div className="fs-tiles fs-tiles--3">
        {nextLinks(d).map((x) => (
          <div key={x.key} className="fs-tile fs-tile--box" data-first={x.first ? '' : undefined}>
            {x.first && <span className="fs-tile__tag">Πρώτα αυτό</span>}
            <b>{x.title}</b>
            <span className="fs-tile__help">{x.text}</span>
            <Button
              size="sm"
              variant={x.first ? 'default' : 'outline'}
              onClick={() => {
                onClose();
                nav.go(x.view, x.params);
              }}
            >
              {x.button}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
