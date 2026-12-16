// The page of a ready analysis: the title, what it answers, and all its parts one under the other.
//
// Purpose: `ReadyPage` draws «‹ Οι ερωτήσεις μου», the title and the sentence, «Αποθήκευση σε Excel», and a `ReadyPart` for each part.
// Does NOT: ask the questions (useReady.ts), keep or rename the analysis (a ready analysis is never saved: «Άνοιξε στην
//   επεξεργασία» of a part makes a new analysis of the user's).
// Owner layer: renderer/pages/analyses. Why: it opens in read-only scopes too: «Αποθήκευση σε Excel» writes a NEW file only.
// Covering test: test/analyses-ready.test.ts.
import { useRef } from 'react';
import { Button, PageHeader } from '../../../shared/ui';
import { isSpecial } from '../../../../core/analytics/ready';
import type { AnalysisModel } from '../model/useAnalysis';
import { useReady } from '../model/useReady';
import { ReadyPart } from './ReadyPart';

/** The open ready analysis. */
export function ReadyPage({ m }: { m: AnalysisModel }) {
  const r = useReady(m);
  const root = useRef<HTMLDivElement>(null);
  if (!r.set) return null;
  return (
    <div className="an__main an__ready-page" ref={root}>
      <PageHeader title={r.set.title} sub={r.set.line}>
        <Button variant="ghost" onClick={m.fresh}>
          ‹ Οι ερωτήσεις μου
        </Button>
        <Button
          disabled={!r.complete || r.busy}
          why="Περίμενε να τελειώσουν οι υπολογισμοί"
          onClick={() => r.save(root.current)}
        >
          Αποθήκευση σε Excel
        </Button>
      </PageHeader>
      {r.parts.map((item) => (
        <ReadyPart
          key={item.part.id}
          item={item}
          onEdit={(a) => !isSpecial(item.part) && r.edit(a.q, item.part.chart)}
        />
      ))}
    </div>
  );
}
